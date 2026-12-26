# 移动端工具

当前应用入口为 [Expo 项目](../xishuipang-flat/README.md)。首次编译、iPhone 签名、Android 安装和热更新见[开发手册](../docs/EXPO.md)。

- `Live-Preview.command` 和 `Install-OPPO.command` 转到新版的 Preview、OPPO 脚本。
- `Check-GraphQL.command` 通过新版 Apollo 查询验收数据，启动网页需单独运行 Preview。
- `tools/audio.cjs`、`tools/handoff.cjs` 导出[配音稿与演示包](../README.md)。`tools/film/` 保存演示取景与原配乐，`store/` 保留图标原件。
- 新版原生播放器在 `../xishuipang-flat/modules/stream-playback/`。这里的 ios、android 工程及旧商店脚本只供历史对照，旧版构建入口已停用。

如需恢复旧工程，请在带迁移历史的仓库中另建工作树，执行 `git worktree add --detach ../StreamReader-history a7b347f`。旧设备完成资料导出和核对前，请保留已安装的 App。
