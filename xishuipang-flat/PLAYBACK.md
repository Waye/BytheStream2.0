# 溪水旁 · 聆听与离线播放

## 运行

在 xishuipang-flat 目录使用已经安装的依赖，或按锁文件运行 npm ci。新模块位于 modules/stream-playback，已纳入 Expo 本地模块扫描。原生工程需要包含新模块的开发构建或发布构建。Expo Go 和浏览器只能检查部分交互。开发构建可用以下命令生成并运行。

```sh
npx expo run:ios
npx expo run:android
```

开发模式沿用原有本地杂志后端。真机或发布环境应通过 EXPO_PUBLIC_GRAPHQL_URL 提供实际的 GraphQL 地址，服务端返回的 streamUrl 也要能从设备访问。原工程的生产地址是占位地址。主日录音和听经直接使用各自音源。

## 播放和存储

- App 启动和登录完成后进入首页。点刊名回首页。聆听按主日信息、期刊、圣经、歌单和已下载分类。首次点加号放进喜欢，也能新建个人歌单。歌单与音频喜欢保存在设备上的 AsyncStorage。删除录音不会更改歌单。
- iOS 使用 AVPlayer、AVAudioSession、MPNowPlayingInfoCenter 和 MPRemoteCommandCenter。Android 使用私有前台服务、MediaPlayer、MediaSession 和媒体通知。系统从当前队列中取得标题、作者、封面、进度、播放和暂停、上下首及可定位的时间范围。队列首尾和时长未知的音轨会限制相应操作。播放服务独立于 React 页面，前台恢复时读取原生状态。
- 播放仅由用户发起。耳机断开时暂停，临时音频中断结束且系统允许恢复时才继续。Android 暂停 30 分钟后释放空闲服务。强制结束 App、重启系统后不自动播放。网页在可用时接入 Media Session。
- 每条主日音频及每章国语、英文录音可独立下载。设备先写 .part，校验 HTTP 状态、大小和文件头后移到文档目录下的 stream-audio。重启先列文件名，播放优先读本机。网页使用 IndexedDB，受跨域策略与本机配额限制。网页离线播放需要已经能打开应用页面。
- 双语阅读按卷读取 lib/scripture/text 下的本地资源。中文为和合本，英文对照为 ASV。英语音频使用 WEB，部分措辞有差别。真人音轨按整章时长估算逐节位置。网页原型另有逐节系统朗读。
- 主日目录来自 design/stream-05/catalog/recordings.json，刷新原型后可用下列命令同步 App 目录。已下载条目依赖稳定的音轨编号。

```sh
node scripts/sync-audio.cjs
```

## 自动验证

```sh
npx tsc --noEmit
node tests/playback.cjs
npx expo export --platform all --max-workers 1
cd ../design/stream-05
node source/test.cjs
node source/measure.cjs
node source/stress.cjs
```

tests/playback.cjs 用隔离目录、模拟音频文件和系统桥接接口测试真实的存储和队列控制代码。stress-results.json 记录 Node 中布局计算和经节查找耗时。Expo 导出验证资源与脚本打包，实际系统通知、音响输出、签名和安装需要另外验收。

## 真机验收

1. 分别下载一篇 MP3、一篇 M4A、诗篇 23 篇国语与英文，加入同一歌单。开启飞行模式，关闭再打开已安装的独立构建，从「已下载」播放。
2. 点击歌单播放全部，锁屏并保持熄屏跨过曲目切换。核对当前标题、作者、封面和进度。试播放、暂停、定位、上一首、下一首，再回到应用核对当前播放位置。
3. 接听电话、拔掉耳机或断开蓝牙，检查暂停和恢复。确认主动暂停的内容不会自行播放。Android 从媒体通知返回时检查是否保留队列和进度。
4. 删除一份已下载的国语录音，确认英文录音仍可离线播放且歌单仍保留两条。断网、存储不足或返回网页时，不应把半成品展示为可播放文件。
5. 打开长章，拖动播放器、手动滚动、恢复跟读，再切换横竖屏检查逐节高亮。
