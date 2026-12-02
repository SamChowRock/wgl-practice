# 从前端到 WebGL 2

[在线阅读教程](https://samchowrock.github.io/wgl-practice/) · [在线运行《星港回收》](https://samchowrock.github.io/wgl-practice/game/?chapter=25) · [试玩《雾港引航》](https://samchowrock.github.io/wgl-practice/game/harbor/)

用 JavaScript、GLSL ES 3.00 和一块画布开始，最后用 RxJS 完成《星港回收》，再用 Three.js 重做同一个场景。课程按有 JavaScript 经验、初次接触图形管线的读者编写。

初次阅读请从[第零章　从你熟悉的网页，到一艘会动的飞船](chapters/00.md)开始。

## 打开教程

双击根目录的 **index.html** 可以离线阅读整本书、看图和浏览章节。要运行全部实验与游戏，请在本目录启动静态服务：

```sh
python3 -m http.server 8784 --bind 127.0.0.1
```

浏览器打开 [教程首页](http://127.0.0.1:8784/) 或 [完整游戏](http://127.0.0.1:8784/game/?chapter=25)。若端口被占用且未运行本教程，可换成 8785 并相应修改地址。无需 npm install 或外部 CDN。建议使用支持 WebGL 2 的桌面浏览器、键盘和开发者工具。Chrome 中如上下文创建失败，检查图形加速设置或设备限制。

第 7–12 章先复制章首的动手起始页，再按正文逐步修改，完成版可另开对照。带手动工作台的游戏章先在分步实验里发一次输入或画一帧，再进入该阶段游戏。每次动手前先预测会改变的数值或区域。发生黑屏时保留控制台与页面状态。书中 SVG 是按数值绘制的解释图，PNG 是样例实际运行图，图注说明观察重点。界面表现和驱动日志可能随设备而异。按章节标题旁的实验入口，可以从对应进度进入任务。

## 带着问题读基础篇

| 如果你能照着画出来，但还说不清原因 | 从这道小题开始 |
| --- | --- |
| 程序只给了三个角，怎么知道该涂哪一格？ | 在一张 8×8 的方格纸上，沿三条边判断一个像素中心是否被覆盖。[第 2 章 · 从边判断覆盖](chapters/02.md#triangle-coverage) |
| 两个浮点坐标交给 `Uint8Array`，为什么一种写法得到两个零，另一种能看见八个字节？ | 对比转换数组里的数值与给同一块内存换一种读法。[第 5 章 · 数值与字节视图](chapters/05.md#typed-array-views) |
| 为什么箭尖转对了，箭身却仍可能画歪？ | 用矩阵的前两列分别追踪横、纵两个方向，再算箭身上一个偏离中线的角。[第 10 章 · 从矩阵读出方向](chapters/10.md#matrix-columns) |
| 半透明红画在黑底上，红通道读到 128，为什么一半光强的红却是 188？ | 在浏览器控制台把线性强度换成 sRGB 字节，再回到透明卡片看读数。[第 13 章 · 比较两种红](chapters/13.md#srgb-midpoint) |
| 滤镜只看紧邻一格，为什么原地更新能让最远的一格也变亮？ | 用四个灰度值分别做一遍原地更新和另存输出，沿数组追出差异。[第 15 章 · 邻居读取与中间图](chapters/15.md#neighbor-filter) |

## 在线阅读与发布

在章首页选择「主题」，可跟随系统或指定深色、浅色，同一浏览器会记住选择。宽屏左侧有固定的本页目录，手机上点开正文的「本页目录」即可跳到小节。读代码时，JavaScript 与 GLSL 示例都有语法高亮。实验按钮通往当前章节的起始页或对应游戏阶段。

向 `main` 推送书稿后，[发布工作流](https://github.com/SamChowRock/wgl-practice/actions/workflows/pages.yml) 会从 Markdown 重新生成阅读页，检查游戏规则、配图、站内链接与锚点，然后部署到 GitHub Pages。更新离线阅读版时，在仓库根目录运行 `node tools/build-book.mjs`，将生成的 HTML 和书稿一起提交。

## 从空白状态做第 26–33 章的实验

打开章节顶部的「打开动手起始页」，并排保留正文和实验。第 26、27、30、31、32 章可以直接在页面的编辑框输入代码并运行；第 28、29、33 章按正文在本地同目录复制起始页，编辑副本并刷新。如需本地书稿和实验，可以[下载完整仓库 ZIP](https://github.com/SamChowRock/wgl-practice/archive/refs/heads/main.zip)，解压后在仓库根目录启动上面的静态服务。每章的「对照完成版」能单独打开。

## 怎样做跨场景练习

第一次阅读时，把实验结果盖住，先画数据的输入、单位和最终归属。学过一组接口之后，进入[跨场景检索练习](chapters/retrieval.md)，只读任务与验收条件，写下会改变哪些数据、什么能够复用，再展开提示和答案。回查本章调用时，点章首的「本章 API 附录」即可查看参数单位、返回值、状态归属与使用场景。记不起接口名时，可从[按任务查 API](chapters/api-index.md)反查。

## 工程地图

- `chapters/` 保存可编辑的 Markdown 正文及对应的浏览器阅读版 HTML。
- `labs/01/` 至 `labs/16/` 是各章独立的原生实验。源码就在对应的 index.html 中，可直接修改并刷新。
- `labs/26/` 至 `labs/33/` 是地图与模型编辑器的八个独立实验。每页提供固定探针或对照读数，可与本章的手算结果逐项比较。
- `labs/walkthrough/` 提供逐步发送输入、累计时间、检查规则和实例数据的工作台；从各章页首或正文进入。
- `labs/selection/` 是签字板迁移题。编辑 practice.js 后刷新，页面会在三种测试条件下分别核对像素和绘制状态。
- 改完 Markdown 后，可在项目根目录执行 `node tools/build-book.mjs` 重新生成浏览器阅读版，构建工具也随书提供。
- `game/` 为共用同一世界状态的两个实现。`world.js` 管规则，`scene.js` 生成渲染数据，`main.js` 管 RxJS 和生命周期，`native.js` 与 `three-renderer.js` 负责绘制。游戏页的 chapter 参数选择第 17–25 章阶段。
- `game/harbor/` 是从相邻 RxJS 教程移植的《雾港引航》。`game.js` 处理换舷、救援和点灯，`chart.js` 将航程状态转换为海图几何，`mesh.js` 和 `gpu.js` 负责三角化和 WebGL 2 批量绘制。可用 `node --test tools/harbor/*.test.mjs` 重跑航线与存档测试。
- `game/vendor/` 自带 RxJS 7.8.2 和 Three.js r170 的分发文件与许可证。教程锁定这一组合以方便复现。
- `figures/` 保存正文引用的运行图、对照图与数据图。
- `tools/check-world.mjs` 是无第三方依赖的规则核验脚本。用 Node.js 24 运行 `node tools/check-world.mjs`。

## 章节

- [00　从你熟悉的网页，到一艘会动的飞船](chapters/00.md)

### 基础篇

- [01　画布、上下文与第一帧](chapters/01.md)
- [02　一个三角形经过哪些坐标](chapters/02.md)
- [03　把 GLSL 源码交给编译器](chapters/03.md)
- [04　链接程序并发出绘制命令](chapters/04.md)
- [05　把顶点上传到缓冲区](chapters/05.md)
- [06　让 VAO 记住字节布局](chapters/06.md)
- [07　插值与 uniform：两艘船共用一个程序](chapters/07.md)
- [08　用四个顶点拼成一个矩形](chapters/08.md)
- [09　找到指针下的像素](chapters/09.md)
- [10　用一个箭尖读懂模型、视图与投影](chapters/10.md)
- [11　从四个纹素到一张精灵图集](chapters/11.md)
- [12　让立方体有远近、遮挡和明暗](chapters/12.md)
- [13　半透明卡片为什么要排队](chapters/13.md)
- [14　一次提交，画出一千个物体](chapters/14.md)
- [15　先画进纹理，再处理整幅画](chapters/15.md)
- [16　黑屏现场：抓住一帧，再重建上下文](chapters/16.md)

### 实战篇 · 游戏

- [17　从三角形实验到星港第一屏](chapters/17.md)
- [18　按住移动与按下暂停，需要两种输入语义](chapters/18.md)
- [19　一秒走多远：把模拟时间从显示帧率中分出来](chapters/19.md)
- [20　一局游戏怎样开始、输掉、通关和重开](chapters/20.md)
- [21　一千颗星、相机跟随和暂停灰度](chapters/21.md)
- [22　从能玩到能恢复：生命周期、回归与一帧的证据](chapters/22.md)
- [23　把一艘船交给 Three.js，保留原来的世界坐标](chapters/23.md)
- [24　替换整套渲染层：实例、离屏目标和资源释放](chapters/24.md)
- [25　在同一张画布里增加可旋转的 3D 停靠舱](chapters/25.md)

### 实战篇 · 地图与模型编辑器

- [26　同一张海岸地图，怎样同时画出硬边和渐变？](https://samchowrock.github.io/wgl-practice/chapters/26.html)
- [27　把六个高度值写进地图，为什么会少一个字节？](https://samchowrock.github.io/wgl-practice/chapters/27.html)
- [28　镜像后消失的三角形：面朝向与背面剔除](https://samchowrock.github.io/wgl-practice/chapters/28.html)
- [29　把斜面拉宽后，法线该往哪边转？](https://samchowrock.github.io/wgl-practice/chapters/29.html)
- [30　在圆形舷窗里绘制一张完整航图](https://samchowrock.github.io/wgl-practice/chapters/30.html)
- [31　把斜边画进多重采样附件，再还原成纹理](https://samchowrock.github.io/wgl-practice/chapters/31.html)
- [32　给地图中的每个可见像素一个对象编号](https://samchowrock.github.io/wgl-practice/chapters/32.html)
- [33　用 RxJS 接住高频指针，让 GPU 稍后交回编号](https://samchowrock.github.io/wgl-practice/chapters/33.html)

[选读：WebGL 2 进阶资源与数据流](chapters/advanced.md) · [按任务查 API](chapters/api-index.md)
