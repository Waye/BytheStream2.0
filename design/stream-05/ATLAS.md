# 圣经时空 · 给编辑与技术同工

圣经页选择时间线，按时期展开事件。选择带有地图的事件，转动地球或双指缩放，点「看行程」重新定位。可从地点回到事件，再打开经文。先试「使徒与教会 → 保罗前往罗马 → 使徒行传 28 章 11–16 节」。

每条记录在 `catalog/atlas.json` 中保存时期、时间说明、事件名、摘要、书卷编号、章节、节号范围及地点顺序。地图为现代地理参照，连线只表达先后关系。古城定位、年代和地名对照可能有多种解释。无足够把握的事件只显示叙事和经文，不添加推测坐标。例如西奈山立约。上线前请教牧同工核读每条经文和摘要。年代可对照 [Enter the Bible 时间线](https://enterthebible.org/timeline/) 复核。

海岸数据取自 [Natural Earth](https://www.naturalearthdata.com/) 1:110m land，经 [world-atlas 2](https://github.com/topojson/world-atlas) 整理，局部海岸做了示意性修整。数据在 `catalog/coasts.json`，版权及许可全文随 `catalog/COASTS-LICENSE.txt` 进入应用。地形为代码绘制的视觉提示，不能用作地形测量、古代疆界或考古复原。没有调用卫星瓦片或设备定位。

在 `xishuipang-flat` 运行 `npm run reader:prepare && npm run reader:test`。检查三份离线文本中的经文与路线坐标。新增地点还要在真机检查小屏标签、横竖屏切换、地图与正文手势冲突、关闭页面后的资源释放。
