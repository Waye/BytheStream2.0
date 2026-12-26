// Guard the historical native build scripts from shipping a stale Site folder.
console.error('旧 WebView 构建已停用。请在仓库根目录运行 bash xishuipang-flat/Preview.command。旧版见提交 a7b347f。')
process.exitCode = 1
