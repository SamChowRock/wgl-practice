# 选读　把每帧反复搬运的数据留在 GPU

当一张位置表已能驱动千个实例，接下来值得问的是：哪些程序共享数据？一张图需要哪些层级？一次绘制能否写下两种结果？以下五个小改造分别从具体需求出发。首次阅读可以直接进入第 17 章；做过第 11 章纹理、第 14 章实例和第 15 章离屏之后，才需要按眼前的问题选一节。每节可以独立跟做：复制[第 11 章单三角形起始页](../labs/11/start.html)，保留原有 script 直到起始三角形成功画出。下面每一节都从这份**干净副本**出发，把该节 JS 按出现顺序追加在原 script 的结束标签前。它已提供 gl、canvas、statusLine、可接受两个带版本号 GLSL 字符串的 makeProgram，以及绑定到槽 0 的三个二维顶点。二维输入在 vec3 变量中取得缺少的 z=0。课堂片段只运行一帧；另开一份副本可避免前一个试验留下的绑定影响下一项。规范中的绑定与限制可对照 [Khronos WebGL 2.0 规范](https://registry.khronos.org/webgl/specs/2.0.0/)。

## A　两个程序共用一台相机：uniform buffer

想让地面和人物程序同帧收到相同的相机矩阵和时间。可以把这组常量打包到一个 uniform buffer object（UBO）。普通 uniform 的位置属于各自程序；同一时刻要更新几套程序时，一处漏写便会产生镜头错位。我们希望两支程序都指向同一段能够局部更新的字节。先准备两套颜色不同、相机入口相同的程序。下列 JS 生成两个可链接程序，沿用起始页已有的三角形。

```js
const cameraVS = `#version 300 es
layout(location=0) in vec3 pos;
layout(std140) uniform Frame {
  mat4 viewProj;
  vec4 clock;
};
void main() {
  gl_Position = viewProj * vec4(pos + vec3(0., sin(clock.x)*0.05, 0.), 1.);
}`;
function coloredProgram(rgb) {
  return makeProgram(cameraVS, `#version 300 es
precision highp float;
out vec4 c;
void main(){c=vec4(${rgb},1.);}`);
}
const groundProgram = coloredProgram('0.1,0.8,0.65');
const actorProgram = coloredProgram('0.95,0.5,0.2');
const viewProjectionMatrix = new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
const seconds = 0;
```

std140 是 CPU 与 GPU 约定的内存布局。这里 mat4 是四列 vec4，一列 16 字节，合计 64 字节，clock 从偏移 64 开始，总共 80 字节。若加 float[3]，在 std140 下标量数组元素跨步为 16 字节；不要照 JS 的紧密 float 数组想当然地排成 12 字节。可以用 getUniformIndices 与 getActiveUniforms 查询活动成员的 UNIFORM_OFFSET、UNIFORM_ARRAY_STRIDE，用 getActiveUniformBlockParameter 查询 UNIFORM_BLOCK_DATA_SIZE。

```js
const frameBuffer = gl.createBuffer();
gl.bindBuffer(gl.UNIFORM_BUFFER, frameBuffer);
gl.bufferData(gl.UNIFORM_BUFFER, 80, gl.DYNAMIC_DRAW);
const point = 0;
gl.bindBufferBase(gl.UNIFORM_BUFFER, point, frameBuffer);
for (const p of [groundProgram, actorProgram]) {
  const index = gl.getUniformBlockIndex(p, 'Frame');
  if (index === gl.INVALID_INDEX) throw Error('Frame 块未激活');
  gl.uniformBlockBinding(p, index, point);
}
const frame = new Float32Array(20);
frame.set(viewProjectionMatrix, 0); // 16 个数，按列排列
frame[16] = seconds;
gl.bindBuffer(gl.UNIFORM_BUFFER, frameBuffer);
gl.bufferSubData(gl.UNIFORM_BUFFER, 0, frame);
```

index 是**该程序内**块的编号，point 是**上下文中**的绑定点。程序可以有不同的 index 却指向同一个 point。上例两次 draw 之间切换程序即可；下一帧若只改时间，调用 bufferSubData(...,64,new Float32Array([seconds]))，第二个实参以字节计。若其中一个程序不动，先查它的块编号以及是否也关联到 point。把 frame[16] 误当成字节偏移 16，会改写矩阵第二列。

把两个程序分别画到左、右半屏，避免后一支把前一支盖住。先运行一次，再把两边共享的时间改成 π/2，两个三角形都应上移 0.05 NDC，即 320 高视口中的 8 个绘图像素。只移动一个时，先查两个块与绑定点的关联。

```js
function drawPair() {
  begin();
  for (const [i, p] of [groundProgram, actorProgram].entries()) {
    gl.viewport(i * 320, 0, 320, 320);
    gl.useProgram(p);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
drawPair();
canvas.onclick = () => {
  gl.bindBuffer(gl.UNIFORM_BUFFER, frameBuffer);
  gl.bufferSubData(gl.UNIFORM_BUFFER, 64, new Float32Array([Math.PI/2]));
  drawPair();
};
```

## B　一次定下层级：texStorage2D

给 256×128 的 RGBA8 图标创建完整 mip 链，尺寸依次为 256×128、128×64、…、2×1、1×1。每次宽高各除二并向下取整，最小为 1；层数等于 1+floor(log2(max(256,128)))=9。用不可变存储可以在上传前一次确定每层尺寸与格式，缩放时需要的小图层也有明确位置。对动态 FBO 若只读取基础层，分配 1 层、设置 LINEAR 或 NEAREST 即可。

```js
const pixels = new Uint8Array(256 * 128 * 4);
for (let i = 0; i < pixels.length; i += 4) pixels.set([26, 180, 150, 255], i);
const icon = gl.createTexture();
gl.bindTexture(gl.TEXTURE_2D, icon);
gl.texStorage2D(gl.TEXTURE_2D, 9, gl.RGBA8, 256, 128);
gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 128,
                 gl.RGBA, gl.UNSIGNED_BYTE, pixels); // 131072 字节
gl.generateMipmap(gl.TEXTURE_2D);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
```

texStorage2D 固定的是尺寸、层数与格式；内容可以继续更新。例如 32×16 的区域需要 2048 个 RGBA 字节，可用 texSubImage2D 写入第 0 层指定的矩形。若希望低层级也反映改动，重建 mip 或单独更新各级。再次对这个对象执行 texImage2D 试图改尺寸会失败。把第 15 章改成不可变存储时，尺寸变化应新建纹理、分配、挂到旧 FBO、检查完整性，再删除被替代的旧纹理。保留原先“同尺寸跳过分配”的判断。要证明最小层也有内容，可将第 8 层接为临时读取目标，读左下一个像素，此处必然是这层唯一的纹素。原图全为同色，平均之后应仍接近 [26,180,150,255]。这比只查询过滤枚举更能验证“分配后又填过内容”。

```js
const levelProbe = gl.createFramebuffer();
gl.bindFramebuffer(gl.FRAMEBUFFER, levelProbe);
gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, icon, 8);
const result = new Uint8Array(4);
if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE)
  gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,result);
statusLine.textContent = '第 8 层单像素 RGBA '+result.join(', ');
gl.bindFramebuffer(gl.FRAMEBUFFER,null);
```

## C　为实例选择图案：二维纹理数组

假设每个标记使用 16×16 的 RGBA 图，有三种图案。将三张同尺寸、同格式的小图放进同一张 TEXTURE_2D_ARRAY 的三层，绑定一个纹理单元即可绘制混合图案。每层占 1024 字节，三层主层级共 3072 字节。图层不是纹理单元；单元号选择哪一个数组，层号选择这个数组内的哪一张图。

```js
const atlasArray = gl.createTexture();
const images = [[255,0,0,255],[0,255,0,255],[0,0,255,255]].map(rgba => {
  const tile = new Uint8Array(16*16*4);
  for (let i=0; i<tile.length; i+=4) tile.set(rgba, i);
  return tile;
});
const markerProgram = makeProgram(`#version 300 es
layout(location=0) in vec2 position;
out vec2 uv; flat out int layer;
void main(){
  layer=gl_InstanceID%3;
  uv=position*.5+.5;
  gl_Position=vec4(position*.24 + vec2((float(gl_InstanceID)-1.5)*.5,0),0,1);
}`, `#version 300 es
precision highp float;
uniform highp sampler2DArray tiles;
in vec2 uv; flat in int layer; out vec4 c;
void main(){c=texture(tiles,vec3(uv,float(layer)));}`);
gl.activeTexture(gl.TEXTURE0);
gl.bindTexture(gl.TEXTURE_2D_ARRAY, atlasArray);
gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, 16, 16, 3);
for (let layer = 0; layer < 3; layer++) {
  gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, 16, 16, 1,
                   gl.RGBA, gl.UNSIGNED_BYTE, images[layer]);
}
gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
gl.useProgram(markerProgram);
gl.uniform1i(gl.getUniformLocation(markerProgram, 'tiles'), 0);
begin();
gl.drawArraysInstanced(gl.TRIANGLES,0,3,4);
```

刷新应见从左到右红、绿、蓝、红四个三角形。记录了四个实例，却只需三层；最后一个编号取模后回到红层。images 的每一项是 1024 字节的 Uint8Array。顶点着色器定义 flat out int layer，main 中写 layer = gl_InstanceID % 3；片元着色器声明 flat in int layer、uniform highp sampler2DArray tiles。用 texture(tiles,vec3(uv,float(layer))) 采样。flat 让整个图元接收同一整数值。相邻实例编号 2 和 3 分别会取层 2 和层 0；纹理坐标 uv 仍只在一张小图内部变化。若所有实例图案一样，先把采样临时换成按层显示红绿蓝，区分层号传递问题与上传内容错误。若尺寸不一致，要先重采样或分组，纹理数组的每一层在同一级别都必须同尺寸。

## D　一遍得到颜色和选择编号：drawBuffers

要点选地图上的第 42 个对象，画彩色场景的同时为每个像素记下对象编号，可省掉重复提交同一批几何的第二遍。先准备两个同尺寸、可作为颜色附件的 RGBA8 纹理。将编号编码在第二张纹理的红通道，0 留给背景，示例可容纳编号 1–255。着色器中 location 与 drawBuffers 列表中的索引对应。

```js
const pickFbo = gl.createFramebuffer();
function rgbaTarget() {
  const t=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,t);
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,canvas.width,canvas.height);
  return t;
}
const sceneColor=rgbaTarget(), idColor=rgbaTarget();
gl.bindFramebuffer(gl.FRAMEBUFFER, pickFbo);
for (const [i,t] of [sceneColor, idColor].entries()) {
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0+i, gl.TEXTURE_2D,t,0);
}
gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);
if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)
  throw Error('选择缓冲附件不完整');
gl.disable(gl.BLEND);
gl.disable(gl.DITHER);
gl.clearBufferfv(gl.COLOR,1,new Float32Array([0,0,0,0]));
```

```js
const pickProgram=makeProgram(`#version 300 es
layout(location=0) in vec2 pos;
flat out int objectId;
void main(){objectId=42;gl_Position=vec4(pos,0,1);}`,
`#version 300 es
precision highp float;
flat in int objectId;
layout(location=0) out vec4 visible;
layout(location=1) out vec4 identity;
void main(){
  visible=vec4(.2,.8,.7,1.);
  identity=vec4(float(objectId)/255.,0.,0.,1.);
}`);
gl.useProgram(pickProgram);
gl.viewport(0,0,canvas.width,canvas.height);
gl.clearBufferfv(gl.COLOR,0,new Float32Array([0,0,0,1]));
gl.drawArrays(gl.TRIANGLES,0,3);
const idProbe=new Uint8Array(4);
gl.readBuffer(gl.COLOR_ATTACHMENT1);
gl.readPixels(320,160,1,1,gl.RGBA,gl.UNSIGNED_BYTE,idProbe);
statusLine.textContent='中心对象编号 '+idProbe[0];
gl.bindFramebuffer(gl.FRAMEBUFFER,null);
```

单张三角形不需要深度附件；只需分别清两张颜色附件。此例保留了默认画布上的起始三角形，命中证据看下面文字中的 42。若需要正确识别互相遮挡的不透明物体，再附深度存储并用常规深度测试、清除和写入。读数时将同一个 FBO 绑在 READ_FRAMEBUFFER，执行 gl.readBuffer(gl.COLOR_ATTACHMENT1)，再用 readPixels(x,y,1,1,gl.RGBA,gl.UNSIGNED_BYTE,bytes) 取 bytes[0]，应为 42。面向 CSS 点击，使用相对画布左上的坐标，x=floor(localX × w / CSS宽)，y=h-1-floor(localY × h / CSS高)，排除越界。把 readBuffer 误选到附件 0，会读到可见颜色的红通道。例中关混合和抖动，以保留编号；通用大编号方案可采用整数颜色附件、整数片元输出及匹配的整数读取格式。第二张附件增加每像素四个字节和一次附件写入。例如 1280×720 的两张 RGBA8 共需 7,372,800 字节。渲染大量透明表面时还要先定义命中哪一个对象。

## E　在 GPU 上更新粒子位置：transform feedback

设 10,000 个粒子各有二维位置，速度由顶点着色器根据位置算出。每帧给出步长 dt，就能在 GPU 上产生下一帧的位置。transform feedback 捕获**顶点着色器的输出**并顺序写入目标 buffer。每个粒子的 vec2 占 8 字节，一帧输出至少 80,000 字节。准备独立缓冲 A、B，初始位置写入 A，B 分配等量空间。两个 VAO 分别将槽 0 配成读取 A、B 的 vec2。准备一个 transform feedback 对象 tf 管理输出绑定。这节不能直接使用起始页的 makeProgram，因为它会在函数返回前完成链接，而我们要在链接前声明捕获哪一项。复用起始页已有的 compile，按下方步骤建立输入、输出及程序。先把下面的 GLSL 放进名为 updateVS 的 JS 模板字符串（首行从版本号开始）。

```glsl
#version 300 es
layout(location=0) in vec2 position;
uniform float dt;
out vec2 nextPos;
void main() {
  vec2 velocity = vec2(-position.y, position.x);
  nextPos = position + dt * velocity;
  gl_Position = vec4(nextPos,0.,1.);
}
```

为 updateProgram 附上该顶点着色器与可编译的片元着色器。**在 linkProgram 之前**调用 gl.transformFeedbackVaryings(updateProgram,['nextPos'],gl.INTERLEAVED_ATTRIBS)，再链接并检查链接结果。这样驱动知道要保留哪个输出并按什么顺序摆放。若位置 (0.5,0)、dt=0.02，速度为 (0,0.5)，第一次输出应为 (0.5,0.01)。这是显式欧拉步进，时间久了半径会缓慢增大，若需要匀速圆周运动可以改用二维旋转矩阵。

```js
const updateProgram = gl.createProgram();
gl.attachShader(updateProgram, compile(gl.VERTEX_SHADER,updateVS));
gl.attachShader(updateProgram, compile(gl.FRAGMENT_SHADER,`#version 300 es
precision highp float; out vec4 c; void main(){c=vec4(1.);}`));
gl.transformFeedbackVaryings(updateProgram,['nextPos'],gl.INTERLEAVED_ATTRIBS);
gl.linkProgram(updateProgram);
if (!gl.getProgramParameter(updateProgram,gl.LINK_STATUS))
  throw Error(gl.getProgramInfoLog(updateProgram));
const dt = .02, dtLocation = gl.getUniformLocation(updateProgram,'dt');
const tf = gl.createTransformFeedback();
const initial = new Float32Array(2*10000);
initial.set([.5,0]);
const buffers = [gl.createBuffer(), gl.createBuffer()];
const readVAO = buffers.map((buffer,i)=>{
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,i===0 ? initial : initial.byteLength,gl.DYNAMIC_COPY);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  return vao;
});
gl.bindBuffer(gl.ARRAY_BUFFER,null);
let src=0;
const dst = 1-src;
gl.useProgram(updateProgram);
gl.uniform1f(dtLocation, dt);
gl.bindVertexArray(readVAO[src]);
gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, tf);
gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,buffers[dst]);
gl.enable(gl.RASTERIZER_DISCARD);
gl.beginTransformFeedback(gl.POINTS);
gl.drawArrays(gl.POINTS,0,10000);
gl.endTransformFeedback();
gl.disable(gl.RASTERIZER_DISCARD);
gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,null);
gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,null);
src=dst;
gl.bindBuffer(gl.COPY_READ_BUFFER,buffers[src]);
const firstParticle=new Float32Array(2);
gl.getBufferSubData(gl.COPY_READ_BUFFER,0,firstParticle);
statusLine.textContent='新位置 '+Array.from(firstParticle,v=>v.toFixed(3)).join(', ');
gl.bindBuffer(gl.COPY_READ_BUFFER,null);
```

更新阶段只关心顶点输出，RASTERIZER_DISCARD 跳过光栅化。本次独立练习只验证第一个粒子的一步，其他位置初始化为零。应读到 0.500, 0.010；画布本身仍保留旧图或背景，不能用“看没看到新三角形”判断数值更新成败。需要动画时，把创建程序、VAO 和缓冲留在初始化，仅把从 const dst=1−src 到 src=dst 的捕获过程放进每次步进；不要每帧重新令 src=0。紧接着用显示粒子的程序和 readVAO[src] 正常绘制；下一次更新的输入输出自然互换。若第一步就报错，核对输出缓冲容量、begin 的图元类型和 draw 的类型，以及输入输出是否误指向同一个缓冲。若位置数据正确却始终黑屏，查是否忘记关闭 RASTERIZER_DISCARD。开发时可在结束捕获后绑定输出到 COPY_READ_BUFFER，用 getBufferSubData 只读开头两个 float 验证上面的手算值；每帧把所有位置下载回来会丢掉将更新留在 GPU 的好处。

**迁移练习。** 把粒子更新与第 14 章的实例三角形结合，屏幕上每个粒子应成为一枚三角形。更新阶段保留按顶点推进、每粒子处理一个 POINT；显示阶段另建两套实例 VAO，将 A 或 B 绑定到中心槽，设置 divisor=1，局部三角形槽 divisor=0。每帧交换后选择指向新缓冲的实例 VAO，调用 drawArraysInstanced(TRIANGLES,0,3,10000)。预测两个阶段分别消费 10,000 与 30,000 个顶点，且无需 CPU 把新位置搬回内存。若所有三角形都堆在旧位置，检查显示用 VAO 记录的是哪一帧的源缓冲。

## 本章 API 附录

五个实验真正要决定的是**数据从谁流向谁**。两套程序读同一组常量，要建立程序与绑定点之间的关系；同一几何产生颜色和编号，要给两个输出安排目的地；下一帧还要继续更新粒子，则需要把这一帧算出的顶点数据写进另一块缓冲。下列签名取本章实际使用的重载。`void` 在 JS 中表现为 `undefined`；这些命令的结果要到它们改变的对象、状态或存储中去找。

### 两个程序怎么找到同一台相机？

| 方法、返回值 | 实参和作用对象 | 本章怎么填，换什么需求还会用 |
|---|---|---|
| `gl.getUniformBlockIndex(program, name) → number` | 已经链接成功的程序，以及 GLSL 中块的名称字符串。取得该程序内活动块的无符号编号；找不到返回 `gl.INVALID_INDEX`。0 是合法编号。 | 对地面程序、人物程序分别查询 `'Frame'`。把场景改为地图底图和文字两套程序时，也应为每个程序各查一次。 |
| `gl.uniformBlockBinding(program, index, point) → void` | 给指定程序的块编号登记一个整数绑定点，范围为 0 到 `MAX_UNIFORM_BUFFER_BINDINGS - 1`。可在该程序未作为当前程序时设置。 | 两个程序各自登记 `point=0`。若新加的小地图程序也要跟随相机，这一步需要给它补上。 |
| `gl.bindBufferBase(target, point, buffer) → void` | 把整块缓冲连到指定目标的索引绑定点，同时更新该目标的通用绑定。传 `null` 解除这个绑定。 | `gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, frameBuffer)` 把字节送到前两行约好的位置。在粒子实验里，目标换成 `TRANSFORM_FEEDBACK_BUFFER`，绑定的是写出目的地。 |
| `gl.getUniformIndices(program, names) → 序列或 null` | `names` 是成员名称字符串序列。结果与输入同序，未找到的成员对应 `gl.INVALID_INDEX`；出错或上下文丢失时先判空。 | `gl.getUniformIndices(groundProgram, ['viewProj', 'clock'])` 用于本章没有实例名的块。名称与着色器的活动成员一致时，再用所得编号查偏移。 |
| `gl.getActiveUniforms(program, indices, pname) → 序列或 null` | 传同一程序内的有效成员编号数组及查询枚举。取 `UNIFORM_OFFSET` 返回各成员的字节偏移；取 `UNIFORM_ARRAY_STRIDE` 返回数组元素间字节跨度。 | 查前两项的 OFFSET 应得到 0、64。字段换成数组后即使 JS 里的数是连续的，也要按查得的跨度打包。 |
| `gl.getActiveUniformBlockParameter(program, index, pname) → 依 pname 而定` | 传有效的块编号，而非成员编号。取 `UNIFORM_BLOCK_DATA_SIZE` 得到数字，单位是字节。 | 对本章活动块应查到 80。拿这个值向 `bufferData` 申请存储，仅更新时间时向偏移 64 写一个 float。 |

可以把下面的诊断接在 A 节创建两支程序之后。若把 clock 删掉或不再使用它，先检查查回的编号再推导布局，别把无效编号传进成员查询。

```js
const blockIndex = gl.getUniformBlockIndex(groundProgram, 'Frame');
const members = gl.getUniformIndices(groundProgram, ['viewProj', 'clock']);
if (blockIndex !== gl.INVALID_INDEX && members && !members.includes(gl.INVALID_INDEX)) {
  console.log(gl.getActiveUniformBlockParameter(groundProgram, blockIndex, gl.UNIFORM_BLOCK_DATA_SIZE));
  console.log(Array.from(gl.getActiveUniforms(groundProgram, members, gl.UNIFORM_OFFSET)));
}
```

### 贴图库要缩小、换局部，还是要切换整张图案？

| 方法、返回值 | 参数逐项读 | 调用后的证据 |
|---|---|---|
| `gl.texStorage2D(target, levels, internalformat, width, height) → void` | 作用于当前活动单元上绑到 target 的纹理。levels 为层**数**，internalformat 要给带尺寸的格式如 RGBA8，width、height 是第 0 层的纹素宽高。 | `gl.texStorage2D(gl.TEXTURE_2D,9,gl.RGBA8,256,128)` 固定 9 层存储。最后一层的编号是 8；分配之后还需上传内容。适合尺寸已知、像素将陆续到达的资源。 |
| `gl.texSubImage2D(target, level, x, y, w, h, format, type, data) → void` | level 为要写的已有层，x/y 是该层内的纹素偏移，w/h 是更新区域的纹素宽高，format/type 描述来源排列与分量类型，data 为对应视图。更新矩形须在该层内。 | 传 `0,32,8,32,16` 作为 level 到 h，将 2048 个 RGBA8 字节覆盖基础层的小块；同级其他纹素应保留，派生的低分辨率层需要另行更新。适合局部改图标。 |
| `gl.generateMipmap(target) → void`、`gl.texParameteri(target, pname, value) → void` | 前者从绑定纹理的基础层生成后续 mip；后者给这张纹理登记一个采样参数，pname 指过滤或环绕项，value 取对应枚举。 | 基础层已填满后生成 mip，再设 `TEXTURE_MIN_FILTER = LINEAR_MIPMAP_LINEAR`；纹理缩小时有相邻两级可采样。点读最后一级可区分“给层留了空间”和“生成了内容”。 |
| `gl.texStorage3D(target, levels, internalformat, w, h, depth) → void` | 本例 target 为 `TEXTURE_2D_ARRAY`；前五项与二维存储同义，最后的 depth 表示每个 mip 中含几张同尺寸的图。 | `(TEXTURE_2D_ARRAY,1,RGBA8,16,16,3)` 固定三层图案，每张 1024 字节。换成地块皮肤，草、沙、雪可以各占一层。 |
| `gl.texSubImage3D(target, level, x, y, z, w, h, d, format, type, data) → void` | x/y 为层内起点，z 为起始图层；w/h 是纹素宽高，d 是本次连续写几层，其余项决定来源格式、分量类型及字节来源。 | `(TEXTURE_2D_ARRAY,0,0,0,2,16,16,1,RGBA,UNSIGNED_BYTE,images[2])` 只改第 2 号皮肤。四个实例显示红、绿、蓝、红时，仅第三个应读到这份改动。 |

GLSL 的 `texture(sampler2DArray s, vec3 coord) → vec4` 在本章读取 RGBA8 的归一化颜色。前两项坐标在单张图片里寻址，第三项取图层，选离散图层时传整数层号的浮点表示。JS 中 `gl.activeTexture(gl.TEXTURE0+i)` 选**在哪个单元做绑定**，`gl.bindTexture(gl.TEXTURE_2D_ARRAY, t)` 在该单元安装纹理对象；`gl.uniform1i(location, i)` 把单元的整数编号写给当前程序里的采样器。三次调用都返回 void。更换第三种皮肤的内容、让某个角色换皮肤、给整批角色换一套皮肤库，分别对应更新第 2 层的字节、修改角色的层号、修改单元所绑定的纹理。

### 同一帧怎样分别保留颜色和命中编号？

| 方法、返回值 | 读写谁，要填什么 | 场景与验证 |
|---|---|---|
| `gl.framebufferTexture2D(target, attachment, textarget, texture, level) → void` | 在 target 当前绑定的 FBO 上，把 texture 对象由 textarget 指定的图像在 level 级接到 attachment。level 是 mip 编号。 | B 节用 COLOR_ATTACHMENT0 接图标第 8 级；D 节用 COLOR_ATTACHMENT1 接编号纹理的第 0 级。同一个接口，前者要读最小图，后者要把第二个结果留下。 |
| `gl.checkFramebufferStatus(target) → 枚举数值` | target 指要检查的已绑定帧缓冲，返回 `FRAMEBUFFER_COMPLETE` 才能把它当成本次有效目标。 | 每当新建或改接附件，特别是 resize 后重建编号图，先检查。它能检出附件组合不完整；接上一张合法但身份错误的图仍可能完整。 |
| `gl.drawBuffers(buffers) → void` | buffers 是按片元输出位置排列的枚举列表。对本例自建 FBO，第 i 项可为 COLOR_ATTACHMENTi 或 NONE。选择保存在这个 FBO 中。 | `[gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]` 同时记录可见色与 ID。要暂停记录 ID，可把第二项设为 NONE。 |
| `gl.clearBufferfv(buffer, drawbuffer, values, srcOffset=0) → void` | 对 RGBA8 附件，buffer 取 COLOR；drawbuffer 为整数槽号；values 从 srcOffset **元素**起给出四个浮点颜色分量。 | `gl.clearBufferfv(gl.COLOR,1,[0,0,0,0])` 把编号图背景单独清为“无对象”。若传槽 0，会擦掉可见颜色，编号图可能遗留上一帧的 ID。 |
| `gl.readBuffer(src) → void`、`gl.readPixels(x,y,w,h,format,type,dst) → void` | 前者选择当前读 FBO 的来源附件，后者将左下原点像素矩形按 format/type 写进现有 dst 视图。w、h 以像素计。 | 先 `gl.readBuffer(gl.COLOR_ATTACHMENT1)`，再读取中心的 1×1 个 RGBA/UNSIGNED_BYTE 像素到长度 4 的 Uint8Array。首字节应为 42。把 src 换成附件 0，读到的就是可见颜色的红分量。 |

选择编号是离散数据，所以这次绘制还用 `gl.disable(cap) → void` 依次关闭 BLEND、DITHER，阻止数值在合成或抖动中改变。在多个绘制阶段共享一个上下文时，下一阶段应据自身要求重新启用所需状态。以相同方式渲染 1,000 个对象时，单个八位红通道装不下全部编号，需要重新设计编码和对应的读取格式。

### 怎样把顶点计算的结果写回另一块缓冲？

| 方法、返回值 | 参数和调用时机 | 可以怎么检验 |
|---|---|---|
| `gl.transformFeedbackVaryings(program, names, mode) → void` | 链接前给 program 指定要捕获的顶点输出名称序列。INTERLEAVED_ATTRIBS 按 names 的顺序将各字段交错存入一个绑定槽；SEPARATE_ATTRIBS 将字段分配到不同槽。 | 本章 `['nextPos']` 只存 vec2，每粒子占 8 字节。如果再捕获一个 vec2 速度，用交错布局后每粒子得留 16 字节。拼错输出名应查链接状态及 program 日志。 |
| `gl.createTransformFeedback() → WebGLTransformFeedback 或 null`、`gl.bindTransformFeedback(target, tf) → void` | 创建对象不需传参；绑定时 target 取 TRANSFORM_FEEDBACK，第二项传对象或 null。该对象记住捕获的输出缓冲绑定。 | 在这台粒子更新器里先选 tf，再用 `bindBufferBase(TRANSFORM_FEEDBACK_BUFFER,0,buffers[dst])` 安装本步目的地。换一台更新器，可以用另一个反馈对象保管自己的目的地。 |
| `gl.beginTransformFeedback(mode) → void`、`gl.endTransformFeedback() → void` | 开始时传捕获的图元类别 POINTS、LINES 或 TRIANGLES，要和随后的绘制模式兼容；结束时不传参。程序需已链接并使用，目标缓冲需已分配、装得下全部输出。 | 每粒子处理一次选择 POINTS。先开启 RASTERIZER_DISCARD、开始捕获，再画 10000 点、结束捕获、关闭丢弃。只做更新时画布可以完全不变。 |
| `gl.getBufferSubData(target, srcByteOffset, dst) → void` | target 是当前绑定的读源，第二项以**字节**计，dst 是已存在的接收视图，这个重载填满它。与当前捕获过程分开使用。 | 输出解绑后把新缓冲绑到 COPY_READ_BUFFER，偏移 0、接收 `new Float32Array(2)`。一步之后第一粒子应近似 (0.5,0.01)。检查第二粒子则从字节 8 读起。 |

有两个容易混淆的“交换”。换 `readVAO[src]` 决定下一次顶点输入读哪一份；换 `buffers[dst]` 决定反馈结果存哪一份。一个绑定动作不能代替另外一个。要把这个机制用于风场轨迹，可先只让第一条轨迹的起点和速度非零，手算一步；证实写进目的缓冲后，再开启可见的轨迹绘制。[WebGL 2 的方法定义与查询返回类型](https://registry.khronos.org/webgl/specs/2.0.0/)

### 本章示例还调用了哪些基础接口？

读配套源码时，可按执行阶段展开。签名中的 `void` 表示 JS 得到 `undefined`。下表的 p、vs、fs 分别代表已创建的程序、顶点及片元着色器，b、t、vao 分别代表缓冲、纹理及顶点数组对象。

<details><summary>源字符串怎样变成可使用的程序？</summary>

| 调用签名与返回 | 参数与作用位置 | 使用场景与核对方法 |
|---|---|---|
| `gl.createShader(stage)` → WebGLShader 或 null | stage 是阶段枚举，传 VERTEX_SHADER 或 FRAGMENT_SHADER。对象先有阶段，稍后才接源码。 | `gl.createShader(gl.VERTEX_SHADER)` 为计算顶点位置取得句柄。若为空，停止用它组装程序。 |
| `gl.shaderSource(shader, source)` → void | shader 是已创建的阶段对象，source 是完整 GLSL 字符串，替换这个对象待编译的文本。 | `gl.shaderSource(vs, vertexSource)` 用于首次载入或编辑源码；真正被驱动分析的字符串才有可靠的报错行号。 |
| `gl.compileShader(shader)` → void | 唯一参数是已登记源码的阶段对象。提交该阶段的编译；此调用没有布尔返回值。 | `gl.compileShader(vs)` 后查询该对象的 COMPILE_STATUS，再决定是否用它链接。 |
| `gl.getShaderParameter(shader, pname)` → 依 pname 而定 | shader 是查询对象，pname 指要取的字段。COMPILE_STATUS 取布尔值，SHADER_TYPE 取阶段枚举。 | `gl.getShaderParameter(vs,gl.COMPILE_STATUS)` 判断顶点阶段是否能单独通过编译。失败再读该阶段日志。 |
| `gl.getShaderInfoLog(shader)` → string 或 null | 唯一参数是刚检查过的阶段对象；返回编译/诊断文本，可能是空串。 | `gl.getShaderInfoLog(vs)` 配合实际 GLSL 的行号定位拼写或类型问题；有警告的成功编译也可能留下文本。 |
| `gl.createProgram()` → WebGLProgram 或 null | 无参数；新对象用来保存要共同链接的着色阶段和它们的接口。 | `gl.createProgram()` 为一个材质创建容器。要在编辑器中保留旧预览，可另建候选程序再尝试链接。 |
| `gl.attachShader(program, shader)` → void | 把指定阶段对象挂到 program 上。程序持有这份关联，调用后尚需链接。 | `gl.attachShader(p,vs)` 后给同一个 p 挂片元阶段 fs。用不同着色计算的材质可组装另一套程序。 |
| `gl.linkProgram(program)` → void | 以这个程序现有的阶段生成可执行组合，检查跨阶段接口。成功重新链接后需要重新查 uniform location。 | `gl.linkProgram(p)` 后查 LINK_STATUS；两段单独编译通过仍可能因接口不相配而链接失败。 |
| `gl.getProgramParameter(program, pname)` → 依 pname 而定 | program 是已创建的组合，pname 指查询项。LINK_STATUS 得布尔值，ACTIVE_UNIFORMS 得数量。 | `gl.getProgramParameter(p,gl.LINK_STATUS)` 决定能否用新组合替换已有材质。 |
| `gl.getProgramInfoLog(program)` → string 或 null | 取指定程序的链接或校验诊断文本，可能为空。 | `gl.getProgramInfoLog(p)` 能解释例如上一阶段输出 vec3 而下一阶段读取同名 vec2 的链接故障。 |
| `gl.useProgram(programOrNull)` → void | 选择供后续 uniform 写入和绘制的已链接程序；传 null 清除当前程序选择。 | `gl.useProgram(p)` 后再写该程序的位置参数。绘制另一种材质只需选其已链接的程序。 |

</details>

<details><summary>顶点从哪块存储、按什么规则取？</summary>

| 调用签名与返回 | 参数与作用位置 | 使用场景与核对方法 |
|---|---|---|
| `gl.createBuffer()` → WebGLBuffer 或 null | 无参数。新建缓冲对象；容量要在绑定后另行申请。 | `gl.createBuffer()` 可用来分开保存固定角点和频繁更新的实例位置。 |
| `gl.bindBuffer(target, bufferOrNull)` → void | target 是操作的绑定点，第二项为本上下文的缓冲或 null。ARRAY_BUFFER 选择上传、配置顶点的源；ELEMENT_ARRAY_BUFFER 的绑定随当前 VAO 保存。 | `gl.bindBuffer(gl.ARRAY_BUFFER,b)` 后，针对该目标的上传才会落到 b。 |
| `gl.bufferData(target, dataOrSize, usage)` → void | 给当前绑定对象创建或替换存储。数字表示总字节数，视图表示从其数据复制。usage 是访问模式提示，例如 STATIC_DRAW 或 DYNAMIC_DRAW。 | `gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,1]),gl.STATIC_DRAW)` 复制 8 字节。若只想改其中一个值，可保留存储做局部更新。 |
| `gl.bufferSubData(target, dstByteOffset, src, srcOffset=0, length=0)` → void | target 指已绑定且已有存储的目标，目标偏移按字节；src 为数据视图。对本书的 TypedArray，后两项按元素，length 为 0 表示从 srcOffset 写到末尾，写入不能越出已有容量。 | `gl.bufferSubData(gl.ARRAY_BUFFER,8,new Float32Array([0.5]))` 把第三个 float 换成 0.5，其余字节保留。 |
| `gl.createVertexArray()` → WebGLVertexArrayObject 或 null | 无参数。创建一份用于保留顶点属性槽配置和索引缓冲绑定的对象。 | `gl.createVertexArray()` 为一种网格记录取数布局。仅创建不会让它立即成为当前 VAO。 |
| `gl.bindVertexArray(vaoOrNull)` → void | 选用这份 VAO 作为当前顶点取数配置；传 null 选择默认 VAO。 | `gl.bindVertexArray(vao)` 后再登记布局，或在已登记后切回这份布局绘制另一组物体。 |
| `gl.enableVertexAttribArray(index)` → void | 整数 index 是当前 VAO 的属性槽号。开启后按该槽记录的指针从缓冲取值；布局另行配置。 | `gl.enableVertexAttribArray(0)` 让 0 号输入逐项取位置。槽关闭时它会使用该槽的当前常量值。 |
| `gl.vertexAttribPointer(index, size, type, normalized, stride, offset)` → void | 给当前 VAO 的 index 槽记录当前 ARRAY_BUFFER。size 为每条分量数，type 是存储类型；normalized 控制整型转浮点时是否归一化；stride 与 offset 分别为记录间隔与首项起点，单位均为字节。stride=0 代表紧密排列。 | `gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0)` 按每 8 字节取一对坐标。若每行还夹带颜色，stride 应改为整条记录的字节数。 |
| `gl.drawArrays(mode, first, count)` → void | 用当前程序、VAO 和绘制目标提交图元。mode 规定连接规则，first 是首个顶点编号，count 是顶点数。 | `gl.drawArrays(gl.TRIANGLES,0,3)` 取编号 0、1、2 围成一个面；同一数据可按其他模式提交以检查位置。 |
| `gl.drawArraysInstanced(mode, first, count, instanceCount)` → void | 前三项为图元模式、起始顶点编号、每实例顶点数；最后一项为实例数。按槽上的 divisor 决定何时换到下一个属性记录。 | `gl.drawArraysInstanced(gl.TRIANGLES,0,3,4)` 把三角形提交四遍。要看到四个位置，还需用实例数据或实例编号定位。 |

</details>

<details><summary>向哪个程序写参数，哪一次操作会影响整幅图？</summary>

| 调用签名与返回 | 参数与作用位置 | 使用场景与核对方法 |
|---|---|---|
| `gl.getUniformLocation(program, name)` → WebGLUniformLocation 或 null | program 须成功链接，name 为活动 uniform 的名称字符串；结果只对该程序的这次链接有效。 | `gl.getUniformLocation(p,'uCameraX')` 获取相机横坐标的写入位置。若拼写错误或变量未参与最终计算，就要检查 null。 |
| `gl.uniform1f(location, value)` → void | 把 JS 数值按 float 写入当前程序对应的标量 uniform。location 为 null 时忽略；有效句柄须属于当前程序。 | `gl.uniform1f(loc,0.5)` 可令已约定为强度的参数取一半。只有下一次使用该程序绘制时才看得到效果。 |
| `gl.clearColor(r, g, b, a)` → void | 四个数分别给出随后清颜色时用的红、绿、蓝、透明度，设定值钳制到 0 至 1；状态保存在上下文。 | `gl.clearColor(0.1,0.2,0.3,1)` 设定深蓝背景，下一次清颜色时才会写进当前绘制目标。 |
| `gl.clear(mask)` → void | mask 是位掩码，颜色、深度等位可按位或合并。清除受裁剪测试及相应写掩码约束。 | `gl.clear(gl.COLOR_BUFFER_BIT)` 只清颜色；有深度且需要新开一帧时，还应决定是否同时清深度。 |
| `gl.viewport(x, y, width, height)` → void | 四项均以绘制目标的像素计，x/y 为左下起点，宽高非负。改变的是裁剪后几何映入窗口的矩形。 | `gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight)` 用于回到主画布后恢复映射；单独 clear 不受这个矩形限制。 |
| `gl.enable(cap)` → void | cap 是一个可开关的能力枚举，如 BLEND、DEPTH_TEST 或 RASTERIZER_DISCARD。开启上下文中对应状态。 | `gl.enable(gl.BLEND)` 适合透明绘制，还要配置混合因子；`gl.enable(gl.RASTERIZER_DISCARD)` 适合只捕获顶点结果的阶段。 |

</details>

<details><summary>如何把一遍的颜色留给下一遍？</summary>

| 调用签名与返回 | 参数与作用位置 | 使用场景与核对方法 |
|---|---|---|
| `gl.createTexture()` → WebGLTexture 或 null | 无参数。创建纹理对象，图像存储需在绑定后另行分配。 | `gl.createTexture()` 为场景颜色准备独立对象，下一遍可以把它当图片读取。 |
| `gl.createFramebuffer()` → WebGLFramebuffer 或 null | 无参数。得到用来记录附件连接的容器，颜色存储来自之后接入的纹理或渲染缓冲。 | `gl.createFramebuffer()` 可以为地图预览创建一个独立输出目的地，取得句柄后还要接入颜色图像。 |
| `gl.bindFramebuffer(target, fboOrNull)` → void | target 为 FRAMEBUFFER 时同时选择读、写对象，READ_FRAMEBUFFER 与 DRAW_FRAMEBUFFER 可分别选择；传 null 回到对应默认目标。 | `gl.bindFramebuffer(gl.FRAMEBUFFER,null)` 从离屏阶段回到画布，再更新 viewport 以适配画布尺寸。 |

</details>
