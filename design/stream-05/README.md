# 溪水旁内容与插画

此目录供 Expo 的 `scripts/prepare-reader.cjs` 读取。内置期刊、经文、授权材料、插画、教会录音目录与[地图数据](ATLAS.md)保存在这里。效果图和历史压力测试结果仅供对照。当前运行入口见[开发手册](../../docs/EXPO.md)。

- `catalog/base.json.gz` 保存离线内容快照。更换前核对期号、正文、简繁、图片和音频摘要。
- `catalog/services.json` 保存聚会信息。核对官网和时区后再调整，勿加入成员资料。
- `node source/sync.cjs --list --sunday` 本地列出主日信息。`--refresh --list` 联网更新来源。检查差异后再执行 `node source/sync.cjs --apply` 更新 Expo 的录音索引，保留原有下载对应的历史条目。
- 回到 `xishuipang-flat` 运行 `bash scripts/check-reader.sh`。此前的整页 SVG 和 WebView 运行时代码可从迁移分支提交 `a7b347f` 查阅。
