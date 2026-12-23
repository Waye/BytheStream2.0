# 从一篇文章到一段可听的录音

用 Windows 上 **RTX 5070 已有的 IndexTTS 环境**。先做第 85 期《心灵祷告》一篇。当前没有连接该电脑，尚未确定安装版本、实际显存用量或朗读质量。随包没有模型、配音样本、账号或密钥。

## 1　编辑同工准备文字

直接解压 StreamReader-Voice.zip，内含 97 篇文章及两份脚本。也可在 Mac 项目根目录运行以下命令重新导出，给配音同工 `handoff/articles.json`。

```sh
node mobile/tools/audio.cjs export all
```

只要一期可将 all 换成 85。脚本按简体文章编号导出标题及正文，跳过图片标签，繁体共用录音。先读一遍待录文字，检查人名、章节、数字和图注。改稿请回到内容源重新导出。不要把读者笔记送入合成流程。

## 2　确认现有环境

在已安装的 IndexTTS 仓库根目录打开 PowerShell，激活原来能够运行它的 Python 环境。若原来使用 uv，可将下文的 python 换成 `uv run python`。示例假设语音包解压到 D:\StreamVoice。按本机实际路径改前四项。使用已单独授权的配音样本。使用前核对所装版本的模型条款和 [IndexTTS 官方项目](https://github.com/index-tts/index-tts)。

```powershell
$kit = 'D:\StreamVoice'
$model = '.\checkpoints'
$voice = 'D:\Voice\approved.wav'
$version = '2'
$job = @("$kit\stream_index.py", '--source', "$kit\articles.json", '--out', "$kit\review", '--volume', '85')
$engine = @('--model-dir', $model, '--version', $version, '--voice', $voice)
python @job
python @job @engine --check
```

第一条仅列计划。第二条检查 FFmpeg、ffprobe、配置、候选权重、接口和 CUDA。版本 1.5 对应 infer.IndexTTS，2 对应 infer_v2.IndexTTS2，2.5 为 infer_v2_5.IndexTTS2 适配候选。不同分支以本机导入结果为准。若导入失败先核对原有仓库和启动方式。若提示 CUDA 为 False，先检查原环境和驱动。检查成功仍需跑样音确认权重齐全。缺模型缓存时上游可能尝试下载依赖，离线环境先备齐。

## 3　合成和审听

```powershell
python @job @engine --render
```

默认仅第一篇。查看 `review\volume_85\1_prayer_s.mp3`。核对开头、最后一句、音量、停顿和经文引用。按篇串行，超过约 108 字的段落分开推理，再转单声道 24 kHz、64 kbps MP3。若显存不足先关闭其他 GPU 程序，再按本机版本尝试加 `--fp16`。改变模型、参数或配音时请另选空输出目录。脚本会保留已有文件，逐篇更新 state.json，同稿同参数可续跑，替换权重时也请更换目录。

```powershell
python @job --approve '85:1_prayer_s'
python @job @engine --limit 0 --render
python "$kit\r2.py" --review "$kit\review" --prefix reader-v1
```

第一条只在人工听完且同意使用后执行。第二条为可选的整期制作，耗时取决于本机。每篇分别执行 approve。第三条**仅预演**，不需要网络。只列出已审核、未失败且摘要、时长、路径和大小匹配的文件，输出 `plan.json`。仅将 review 目录交给获授权的技术同工，配音样本和权重留在制作机。

## 4　后续获准后才使用 R2

当前停在预演。建议先建独立的测试桶和媒体域名，确认允许公开播放的范围。私有内容需另做鉴权，不能把桶密钥写入 App。使用只能访问指定桶的对象读写凭据。配置在上传机的临时环境中，客户端只读 HTTPS 音频。正式内容使用自定义域名。网页跨域播放及下载按 [R2 CORS 说明](https://developers.cloudflare.com/r2/buckets/cors/) 配置测试站和正式站的确切来源，允许 GET、HEAD、Range，暴露 Content-Length、Content-Range、Accept-Ranges、ETag。参考 [存储桶域名](https://developers.cloudflare.com/r2/buckets/public-buckets/) 和 [Boto3 接口](https://developers.cloudflare.com/r2/examples/aws/boto3/)。

上传脚本只需要支持 IfNoneMatch 的 boto3、FFmpeg、Python 3.10+，可在单独的虚拟环境运行。需配置 R2_ACCOUNT_ID、R2_BUCKET、R2_ACCESS_KEY_ID、R2_SECRET_ACCESS_KEY。以下命令会实际写入，未获批准时跳过。

```powershell
python "$kit\r2.py" --review "$kit\review" --prefix reader-v1 --upload
```

仅上传 MP3。相同路径用条件写入防止覆盖，校验远端长度与摘要元数据，成功后在本地输出 published.json。若桶或 SDK 不支持条件写入，停止并检查接口，保留旧版。用真实 HTTPS 链接检查响应 Content-Type、范围请求 206、跳播、拖动和下载。抽查远端文件与原 MP3 的 SHA-256。测试后再切换内容。

## 5　让客户端和服务器读到新录音

在 Mac 上把 published.json 存于项目外，环境变量中的域名替换为实际受控的媒体域名，前缀要和上传一致。仅本地验证时可临时使用 plan.json，预演地址无法播放。构建会拒绝未审核、正文改变或前缀不一致的条目，并保留两段内置录音。

```sh
export STREAM_AUDIO_BASE_URL='https://media.example.org/reader-v1'
export STREAM_AUDIO_STATE="$HOME/StreamReview/published.json"
cd mobile
STREAM_RELEASE=1 node build.cjs
```

随后用同一环境重建 Android 与 iOS。服务端另设 AUDIO_BASE_URL 和 AUDIO_STATE_PATH，指向相同前缀及服务端那份已审核清单，重启后查 audioEpisodes。不要将含未审核记录的 state.json 配给服务端。换版使用 reader-v2 等新路径，同时保留旧资源及旧清单。异常时切回旧配置并重建，移除以上两个 STREAM_AUDIO 变量可恢复内置版。
