# API 索引　从当前要做的事回到案例

查参数时先问三个问题：这个数的单位是什么？调用改变哪个对象或上下文状态？下一次绘制会从哪里读它？下表采用教材实际用到的调用形式，省略共同的 `gl.` 前缀。每行末尾链接到有解释或可运行实验的章节。

## 一时叫不出 API 名，可以从现象反查

| 接到的改动 | 先做一个判别 | 该沿哪条路查 |
|---|---|---|
| “把编辑器右侧四分之一变成预览窗。” | 清掉预览底色时，左边的笔画应当保留吗？窗内的物体是否还要按整个预览窗重新取景？ | 限制写入矩形查裁剪；让几何映射到新矩形查视口；要同时清底和重新取景，两者都要设置。把背景清成醒目的颜色，再画一个已知大小的三角形，分别验收这两步。[局部擦除实验](../labs/selection/index.html) · [双视口](25.md) |
| “这一批标记里，只有第 2 号换了颜色。” | 一次绘制要让其他标记仍保留各自颜色吗？新颜色由整枚标记共用，还是三角形三个角的颜色还要渐变？ | 整次 draw 共用的值可用 uniform；每个角各一份，按顶点取数；同一几何重复很多次，每个标记一份，则按实例取数。找对记录以后，再用局部上传覆盖那一段。[uniform 与顶点色](07.md) · [按实例取数](14.md) |
| “拖动控制点后，数据面板更新了，屏幕没动。” | 为这个点算一个字节地址。先比 JS 数值与缓冲读回，再比缓冲读回与预期顶点，最后查它是否落在屏幕内。 | 第一处不一致指向上传范围或绑定对象；数据正确却读错点，查 VAO 的步长与偏移；前两处都对，再算观察坐标。换成折线、地图或网格仍然能用相同顺序定位。[缓冲更新](05.md) · [顶点布局](06.md) · [相机](10.md) |
| “手一直按着，物体应该持续移动。” | 在两次绘制之间按下再松开。下一帧是否应该继续向右？若两次绘制之间按的是暂停，是否允许漏掉这次命令？ | 方向可以在帧到来时取最新状态；暂停应消费一次按下的边沿。先在手动帧里检验两种预测，再接真实刷新时钟。[手动发送按键与帧](../labs/walkthrough/index.html?chapter=18) · [RxJS 输入](18.md) |

## 开一张画布，定位一个像素

| 调用或字段 | 参数与状态 | 案例 |
|---|---|---|
| `canvas.getContext('webgl2', options)` | 在该画布上获取上下文，失败返回 null。深度、透明等创建选项要在第一次创建时提交。 | [搭建第一屏](01.md) |
| `canvas.width / height`、`getBoundingClientRect()` | 绘图缓冲用像素，布局矩形用 CSS 像素。高像素密度下两者可相差数倍。改变画布尺寸后重新设置视口。 | [两套尺寸](01.md) · [指针换算](09.md) |
| `viewport(x,y,width,height)` | 四项均为窗口像素，原点在左下。它是上下文状态，切换 FBO 时要按新目标尺寸重设。 | [坐标映射](02.md) · [分辨率切换](15.md) |
| `enable(SCISSOR_TEST)`、`scissor(x,y,w,h)`、`disable(SCISSOR_TEST)` | 用左下角和像素宽高指定可写矩形；设置矩形后还要开启测试。清除也受它约束。若下一遍需要整幅输出，在调用处恢复约定的状态。 | [清一块保留其余](01.md) · [在已知边界实测](../labs/selection/index.html) |
| `clearColor(r,g,b,a)`、`clear(mask)` | 前者设置后续清除颜色，后者向当前绘制目标执行清除。用位或合并颜色与深度位；清除受相应写掩码与剪裁测试影响。 | [清屏实验](01.md) · [深度清除](12.md) |
| `readPixels(x,y,w,h,format,type,dst)` | 从当前读取目标按像素取矩形，`RGBA/UNSIGNED_BYTE` 的 1×1 结果需要 4 字节。DOM 的上方行转换为 `h-1-row`。 | [指针读像素](09.md) · [黑屏读数](16.md) |

## 编译、传参和定位数据

| 调用或字段 | 参数与状态 | 案例 |
|---|---|---|
| `createShader(type)`、`shaderSource(s,src)`、`compileShader(s)` | 阶段由 VERTEX_SHADER 或 FRAGMENT_SHADER 指定。以 COMPILE_STATUS 查该 shader，用 getShaderInfoLog 定位 GLSL 源码错误。 | [编译诊断](03.md) |
| `createProgram()`、`attachShader(p,s)`、`linkProgram(p)`、`useProgram(p)` | 链接核对两个阶段的接口并生成可执行程序。检查 LINK_STATUS 与 getProgramInfoLog，绘制前切到正确的当前程序。 | [程序链接](04.md) |
| `getUniformLocation(p,name)`、`uniform2f(loc,x,y)` | location 属于指定程序及其当前链接结果。写值前 useProgram；未激活的 uniform 查询结果为 null。uniform 值可跨该程序的多次 draw 保留。 | [两艘船的位置](07.md) |
| `uniformMatrix4fv(loc,false,array)` | 每个 mat4 提供 16 个 float，按列排列。本书按列打包，传 false；WebGL 2 也接受 true，此时按行解释输入数组；裁剪位置按所选坐标约定依次应用模型、视图及投影。 | [模型与相机](10.md) · [透视](12.md) |
| `bindBuffer(target,b)`、`bufferData(target,dataOrBytes,usage)` | 修改当前绑到 target 的缓冲存储。传整数时为**字节数**；传 TypedArray 时复制该视图的数据。usage 表达使用意图。 | [24 字节的三角形](05.md) |
| `bufferSubData(target,dstByteOffset,src)` | 目标缓冲内偏移以字节计，已有存储须足够。向 Float32Array 的第 3 个 float 写一项，目标偏移为 8。 | [局部更新](05.md) |
| `getBufferSubData(target,srcByteOffset,dst)` | 将已绑定缓冲的一段字节复制进现有视图，覆盖 dst。查第 3 个 float 时传源偏移 8，提供长度为 1 的 Float32Array。先确认读的是绘制用的那块缓冲。 | [上传和读回对照](05.md) |
| `vertexAttribIPointer(slot,size,type,stride,offset)` | 给着色器的整数输入读取整数标记。值 128 要用作分类编号时原样传 128；若字节表示亮度并期望约 0.502，则应给浮点输入配置普通指针并启用归一化。 | [同一字节的两种含义](06.md) |
| `bindVertexArray(vao)`、`enableVertexAttribArray(slot)`、`vertexAttribPointer(slot,size,type,normalized,stride,offset)` | 当前 VAO 记住属性槽、启用状态、当时绑定的源缓冲和取数格式。size 是分量数，stride 和 offset 均为字节。stride=0 表示该属性紧密排列。 | [交错顶点布局](06.md) |
| `bindBuffer(ELEMENT_ARRAY_BUFFER,indices)` | 索引缓冲绑定记在当前 VAO 中。每个索引选择同一个顶点编号的各项属性。 | [四顶点矩形](08.md) |

## 提交几何，控制遮挡与合成

| 调用或字段 | 参数与状态 | 案例 |
|---|---|---|
| `drawArrays(mode,first,count)` | first 是起始顶点编号，count 是顶点数。TRIANGLES 的每三项组成一个三角形。 | [第一次 draw](04.md) |
| `drawElements(mode,count,type,offset)` | count 是索引项数，offset 是索引缓冲中的**字节偏移**，并须按 type 对齐。跳过三个 UNSIGNED_SHORT 索引应传 6。 | [索引与偏移](08.md) |
| `vertexAttribDivisor(slot,d)`、`drawArraysInstanced(mode,first,vertexCount,instanceCount)` | divisor 属于 VAO 属性槽，0 按顶点推进，正值 d 每 d 个实例推进一行。最后两个计数分别给出每实例的顶点数和实例总数。 | [实例取数与实测](14.md) · [游戏星群](21.md) |
| `enable(DEPTH_TEST)`、`depthFunc(func)`、`depthMask(flag)` | 比较函数决定片元是否通过测试，掩码决定能否写深度。透明 pass 关闭深度写入后，下一次清深度或画不透明物体前恢复写入。 | [立方体遮挡](12.md) · [透明排序](13.md) |
| `enable(BLEND)`、`blendFunc(src,dst)`、`blendFuncSeparate(srcRGB,dstRGB,srcA,dstA)` | 上下文中的混合因子决定源与目标的权重；选因子前核对 RGB 是否已乘 alpha，需要独立合成目标 alpha 时使用四参数版本。 | [两层卡片](13.md) |
| `gl_Position`、`gl_VertexID`、`gl_InstanceID` | 顶点阶段分别写出齐次裁剪坐标、读取顶点编号及实例编号；实例编号从本次 draw 的 0 起步。 | [裁剪坐标](02.md) · [实例表](14.md) · [覆盖全屏的三角形](15.md) |

## 上传纹理，切换输出

| 调用或字段 | 参数与状态 | 案例 |
|---|---|---|
| `activeTexture(TEXTURE0+i)`、`bindTexture(target,t)`、`uniform1i(samplerLoc,i)` | 上下文中每个单元按纹理目标记录绑定。前者用枚举值选择单元；采样器 uniform 接收整数 i，例如单元 0 传 0。 | [精灵图集](11.md) · [读取离屏图](15.md) |
| `texImage2D(target,level,internal,w,h,0,format,type,src)` | w、h 为纹素数。指定目标与层级后分配或上传图像，null 可只分配。DOM 图片上传另有直接接收图像源的重载。 | [四个纹素](11.md) · [离屏分配](15.md) |
| `pixelStorei(UNPACK_FLIP_Y_WEBGL,flag)` | 本书从 DOM 图片向纹理上传时，用它控制行方向。设置作用于之后的上传，改回 false 不会翻转已经传完的图；先用四角各异的图片确认哪端算顶。 | [PNG 与 UV](11.md) |
| `texParameteri(target,pname,param)`、`generateMipmap(target)` | 给当前绑定纹理设置过滤和环绕方式，生成后续 mip 层级。仅提供第 0 层时应检查缩小过滤与纹理完整性。 | [缩小时采什么](11.md) |
| `bindFramebuffer(FRAMEBUFFER,fbo)`、`framebufferTexture2D(target,attachment,textarget,t,level)` | 用 FRAMEBUFFER 同时选作读写目标，再把纹理指定层接到当前 FBO 的附件。若只绑定 DRAW_FRAMEBUFFER，原先的读取目标仍然有效；读像素前检查 READ_FRAMEBUFFER。用 FRAMEBUFFER 绑定 null 时，读写都回到画布。重分配后用 checkFramebufferStatus 检查完整性。 | [两遍后处理](15.md) |
| `texture(s,uv)`、`textureSize(s,lod)` | 着色器中前者按纹理坐标和采样状态取样，后者返回该层尺寸。右邻一个纹素在 u 上相距 1/width。 | [差分与 resize](15.md) |
| `getParameter(pname)`、`getError()`、`isContextLost()` | 状态查询在调用时取值；getError 消耗一个待取错误。裁剪后画面全黑也可能没有 GL 错误。丢失恢复后，重建资源及其绑定。 | [抓住黑屏的一帧](16.md) · [项目恢复](22.md) |

## 在多个程序、附件和缓冲之间传递结果

| 调用组合 | 最容易写错的关系 | 案例 |
|---|---|---|
| `getUniformBlockIndex(p,name)`、`uniformBlockBinding(p,index,point)`、`bindBufferBase(UNIFORM_BUFFER,point,b)` | index 属于程序，point 属于上下文的索引绑定。按 std140 布局计算成员字节偏移。 | [附录 A · 共用相机](advanced.html#section-1) |
| `texStorage2D(target,levels,format,w,h)`、`texSubImage2D(...)` | levels 是包含基础层在内的层数。存储格式、尺寸固定后仍可更新内部矩形，偏移与宽高均以纹素计。 | [附录 B · mip 链](advanced.html#section-2) |
| `texStorage3D(TEXTURE_2D_ARRAY,levels,format,w,h,layers)`、`texSubImage3D(...)` | 二维数组的最后一维是图层数，更新时 zoffset 指定起始层。GLSL 的 sampler2DArray 用第三坐标选层。 | [附录 C · 三层图案](advanced.html#section-3) |
| `drawBuffers(list)`、`readBuffer(attachment)` | 对自建 FBO，列表的第 i 项只能是 NONE 或 COLOR_ATTACHMENTi，分别表示丢弃或写入该位置的结果。要读其中一个附件，另用 readBuffer 指定。 | [附录 D · 点选编号](advanced.html#section-4) |
| `transformFeedbackVaryings(p,names,mode)`、`beginTransformFeedback(mode)`、`endTransformFeedback()` | 链接前指定捕获的输出。开始捕获前把独立目标缓冲绑定到当前反馈对象对应槽，结束后交换源与目标，并恢复光栅化。 | [附录 E · 更新粒子](advanced.html#section-5) |

## 读取按键、推进时间和清理订阅（RxJS）

| 调用或组合 | 数据与生命周期 | 案例 |
|---|---|---|
| `fromEvent(target,type)`、`filter(test)`、`map(project)`、`merge(...sources)` | 订阅时注册监听。把键盘按下、松开和窗口失焦归并成同一输入序列，离散暂停命令用 repeat 过滤重复按下。 | [输入边沿](18.md) |
| `scan(reduce,seed)`、`startWith(initial)` | scan 的 seed 是累积起点；要让第一帧在尚无输入事件时取得初值，需要显式发出 initial。按物理键保存 Set，再换算轴方向。 | [按住与松开](18.md) |
| `animationFrames().pipe(withLatestFrom(input))` | 帧流触发一次采样；在 input 至少发出一次之后，结果含帧对象及最新输入。timestamp 是毫秒，速度若按秒定义，则两帧之差除以 1000。 | [帧采样](18.md) · [固定步累加](19.md) |
| `subscribe(tick)`、`subscription.add(child)`、`unsubscribe()` | 每次订阅有自己的执行与清理，统一持有根订阅可在退出页面时撤销其管理的输入与时钟。 | [项目生命周期](22.md) · [输入控制器源码](../game/main.js) |

## 用 Three.js 表达同一帧

| 调用或字段 | 参数、单位与状态出处 | 案例 |
|---|---|---|
| `new WebGLRenderer({canvas})`、`setSize(w,h,false)`、`render(scene,camera)` | setSize 使用逻辑尺寸，并按 renderer 的 pixelRatio 决定绘图缓冲尺寸；false 保留 CSS 布局。本项目外部已乘 DPR，渲染器保持像素比 1。 | [单船迁移](23.md) |
| `new BufferGeometry()`、`setAttribute('position',new Float32BufferAttribute(data,3))` | 3 为每顶点的分量个数，几何对象拥有属性的布局。由二维位置扩展到 (x,y,0)，同一网格可交给多艘船使用。 | [单船迁移](23.md) · [渲染器源码](../game/three-renderer.js) |
| `OrthographicCamera(left,right,top,bottom,near,far)`、`updateProjectionMatrix()` | 边界是相机空间的世界单位，改变边界后更新投影。相机位置与可见半宽分别控制跟随中心与取景范围。 | [正交相机](23.md) · [场景迁移](24.md) |
| `new InstancedMesh(g,m,count)`、`setMatrixAt(i,M)`、`setColorAt(i,C)` | i 为零起始实例编号。构造时分配容量，逐帧设置 mesh.count 与各槽，批量写完标记 instanceMatrix、instanceColor 的 needsUpdate。 | [星群和材质](24.md) |
| `new ShaderMaterial(options)`、`material.uniforms.name.value` | 着色器、uniform 和透明、深度写入等设置属于材质；以 GLSL3 模式编写时，核对库注入的变量与自定义属性名。 | [材质与实例数据](24.md) |
| `new WebGLRenderTarget(w,h)`、`setRenderTarget(target)`、`target.setSize(w,h)` | 离屏目标尺寸用纹素数；设为 null 恢复画布。后处理材质采样 target.texture，改变尺寸时画布和目标均须更新。 | [Three.js 后处理](24.md) · [原生对照](15.md) |
| `PerspectiveCamera(fov,aspect,near,far)`、`lookAt(x,y,z)`、`Object3D.rotation.z` | fov 是**垂直视场角的度数**，aspect 为宽/高；物体 rotation.z 使用弧度。lookAt 的目标是世界空间位置。 | [三维空间站预览](25.md) |
| `setScissorTest(flag)`、`setScissor(x,y,w,h)`、`setViewport(x,y,w,h)` | 小预览先限制清屏与绘制区域，再让相机将图像映射到对应视口；回到主画面前关闭剪裁并恢复视口。 | [双视图](25.md) |
| `renderer.info.render.calls`、`renderer.info.reset()`、`dispose()` | 需要统计多个 pass 时关闭 info.autoReset 并每显示帧统一重置。退出时分别释放归应用所有的几何、材质、纹理、目标及渲染器。 | [生命周期](22.md) · [迁移结果对照](25.md) |

进一步核对平台约定可查 [WebGL 2.0 规范](https://registry.khronos.org/webgl/specs/2.0.0/)、[RxJS withLatestFrom](https://rxjs.dev/api/operators/withLatestFrom)、[Three.js InstancedMesh](https://threejs.org/docs/pages/InstancedMesh.html) 与 [Three.js WebGLRenderer](https://threejs.org/docs/pages/WebGLRenderer.html)。

## 直接去一章的 API 附录

- [00 画布与上下文](00.html#api-appendix) · [01 尺寸与清屏](01.html#api-appendix) · [02 从顶点到像素](02.html#api-appendix) · [03 阶段编译](03.html#api-appendix) · [04 链接与绘制](04.html#api-appendix)
- [05 缓冲与局部更新](05.html#api-appendix) · [06 属性与字节布局](06.html#api-appendix) · [07 插值与 uniform](07.html#api-appendix) · [08 索引](08.html#api-appendix) · [09 指针与像素](09.html#api-appendix)
- [10 矩阵与变换](10.html#api-appendix) · [11 纹理与采样](11.html#api-appendix) · [12 透视与深度](12.html#api-appendix) · [13 透明合成](13.html#api-appendix) · [14 实例](14.html#api-appendix) · [15 离屏处理](15.html#api-appendix) · [16 诊断与恢复](16.html#api-appendix)
- [17 原生渲染入口](17.html#api-appendix) · [18 RxJS 输入](18.html#api-appendix) · [19 时钟与步进](19.html#api-appendix) · [20 游戏规则](20.html#api-appendix) · [21 批量绘制](21.html#api-appendix) · [22 生命周期](22.html#api-appendix)
- [23 Three.js 几何与相机](23.html#api-appendix) · [24 材质、实例与目标](24.html#api-appendix) · [25 三维窗口与点选](25.html#api-appendix) · [GPU 数据流](advanced.html#api-appendix) · [迁移练习](retrieval.html#api-appendix)

- [26 采样器](26.html#api-appendix) · [27 像素解包](27.html#api-appendix) · [28 朝向与剔除](28.html#api-appendix) · [29 法线矩阵](29.html#api-appendix)
- [30 模板选区](30.html#api-appendix) · [31 多样本解析](31.html#api-appendix) · [32 整数拾取](32.html#api-appendix) · [33 异步读回](33.html#api-appendix)

## 编辑器里看到这些现象，先查什么？

|现象|先分清哪两个量|回到接口与实际探针|
|---|---|---|
|像素预览和平滑预览一起变化|纹理存储属于对象，采样覆盖取决于单元上绑定的 sampler|[createSampler、samplerParameteri、bindSampler](26.md#api-appendix)|
|笔刷第一行正确，第二行错位|目的纹理坐标以纹素计，源的行距还受字节对齐影响|[pixelStorei、texSubImage2D](27.md#api-appendix)|
|网格镜像后单面消失|改变绕序会改变 front/back 判定，法线只参与着色|[frontFace、cullFace](28.md#api-appendix)|
|斜面拉伸后光照反向|位置按模型矩阵变换，法线需与变换后的切线垂直|[uniformMatrix3fv、inverse、transpose](29.md#api-appendix)|
|舷窗外也出现航线|写入模板标签、比较标签、写入颜色是独立步骤|[stencilMask、stencilFunc、stencilOp](30.md#api-appendix)|
|默认画布边缘平滑，离屏图标出现锯齿|离屏存储有自己的采样数，要从多样本源解析到单样本目标|[getInternalformatParameter、renderbufferStorageMultisample、blitFramebuffer](31.md#api-appendix)|
|同色对象不能区分|显示槽与编号槽分开，明确被读取的整数附件和目标数组|[drawBuffers、clearBufferuiv、readBuffer、uniform1ui](32.md#api-appendix)|
|悬停面板偶尔退回到前一个物体|读工作完成和结果仍对应最新请求，是两项条件|[PIXEL_PACK_BUFFER、fenceSync、clientWaitSync、getBufferSubData](33.md#api-appendix)|
