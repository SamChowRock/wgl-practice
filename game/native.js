import {clearRGB, shapes} from './scene.js';

function program(gl, vertex, fragment) {
  const shaders = [];
  const result = gl.createProgram();
  try {
    for (const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const shader = gl.createShader(type);
      shaders.push(shader);
      gl.shaderSource(shader, '#version 300 es\n'+source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(result,shader);
    }
    gl.linkProgram(result);
    if (!gl.getProgramParameter(result,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(result));
    return result;
  } catch (error) {
    gl.deleteProgram(result);
    throw error;
  } finally { shaders.forEach(shader=>gl.deleteShader(shader)); }
}

export function createNative(canvas) {
  const gl = canvas.getContext('webgl2',{alpha:false,antialias:false});
  if (!gl) throw Error('无法创建 WebGL 2 上下文。检查浏览器硬件加速设置。');
  const objects = program(gl,`
    layout(location=0) in vec2 aLocal;
    layout(location=1) in vec4 aPose;
    layout(location=2) in vec4 aTint;
    uniform vec2 uHalfView;
    uniform float uCameraX;
    out vec4 vColor;
    void main(){
      float c=cos(aPose.w), s=sin(aPose.w);
      vec2 rotated=mat2(c,s,-s,c)*aLocal*aPose.z;
      vec2 screen=(rotated+aPose.xy-vec2(uCameraX,0.0))/uHalfView;
      gl_Position=vec4(screen,0.0,1.0);
      vColor=aTint;
    }`, `
    precision highp float;
    in vec4 vColor; out vec4 outColor;
    void main(){ outColor=vColor; }`);
  const post = program(gl,`
    out vec2 uv;
    void main(){
      vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
      uv=p; gl_Position=vec4(p*2.0-1.0,0.0,1.0);
    }`, `
    precision highp float; uniform sampler2D uScene; uniform float uGray;
    in vec2 uv; out vec4 frag;
    void main(){vec3 c=texture(uScene,uv).rgb;
      frag=vec4(mix(c,vec3(dot(c,vec3(.2126,.7152,.0722))),uGray),1.0);}`);
  const half=gl.getUniformLocation(objects,'uHalfView'), cam=gl.getUniformLocation(objects,'uCameraX');
  const gray=gl.getUniformLocation(post,'uGray');
  gl.useProgram(post);
  gl.uniform1i(gl.getUniformLocation(post,'uScene'),0);
  const meshes = new Map();
  const scratch = new Float32Array(1000*8);
  for (const [name,coordinates] of Object.entries(shapes)) {
    const vao=gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vertex=gl.createBuffer(), instances=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,vertex);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(coordinates),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ARRAY_BUFFER,instances);
    gl.bufferData(gl.ARRAY_BUFFER,scratch.byteLength,gl.DYNAMIC_DRAW);
    for (const location of [1,2]) {
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location,4,gl.FLOAT,false,32,(location-1)*16);
      gl.vertexAttribDivisor(location,1);
    }
    meshes.set(name,{vao,vertex,instances,count:coordinates.length/2});
  }
  const screenVao=gl.createVertexArray();
  const target=gl.createFramebuffer(), texture=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  function resize(w,h) {
    canvas.width=w; canvas.height=h;
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.bindFramebuffer(gl.FRAMEBUFFER,target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) throw Error('离屏目标不完整');
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  }
  function render(frame, options) {
    const usePost=options.post;
    gl.bindFramebuffer(gl.FRAMEBUFFER,usePost ? target : null);
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clearColor(...clearRGB,1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(objects);
    gl.uniform2fv(half,frame.view);
    gl.uniform1f(cam,frame.cameraX);
    let calls=0, bytes=0;
    for (const [name,items] of frame.groups) {
      if (!items.length) continue;
      const mesh=meshes.get(name);
      gl.bindVertexArray(mesh.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER,mesh.instances);
      items.forEach((p,i)=>scratch.set([p.x,p.y,p.size,p.angle,...p.rgb,p.alpha],8*i));
      if (options.batch) {
        gl.bufferSubData(gl.ARRAY_BUFFER,0,scratch,0,items.length*8);
        gl.drawArraysInstanced(gl.TRIANGLES,0,mesh.count,items.length);
        calls++;
      } else {
        for (let i=0;i<items.length;i++) {
          gl.bufferSubData(gl.ARRAY_BUFFER,0,scratch,i*8,8);
          gl.drawArraysInstanced(gl.TRIANGLES,0,mesh.count,1);
          calls++;
        }
      }
      bytes+=items.length*32;
    }
    if (usePost) {
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.disable(gl.BLEND);
      gl.useProgram(post);
      gl.uniform1f(gray,frame.gray);
      gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.bindVertexArray(screenVao);
      gl.drawArrays(gl.TRIANGLES,0,3);
      calls++;
    }
    return {calls,bytes};
  }
  return {resize,render,dispose(){
    for (const m of meshes.values()) {
      gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.vertex); gl.deleteBuffer(m.instances);
    }
    gl.deleteVertexArray(screenVao); gl.deleteFramebuffer(target); gl.deleteTexture(texture);
    gl.deleteProgram(objects); gl.deleteProgram(post);
  }};
}
