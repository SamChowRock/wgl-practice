import * as T from './vendor/three.module.min.js';
import {clearRGB, shapes} from './scene.js';

export function createThree(canvas) {
  const renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:false});
  renderer.info.autoReset=false;
  renderer.autoClear=false;
  const scene=new T.Scene(), camera=new T.OrthographicCamera(-1,1,1,-1,0.1,20);
  camera.position.z=5;
  const meshes=new Map(), temp=new T.Object3D(), color=new T.Color();
  for (const [order,[name,data]] of Object.entries(shapes).entries()) {
    const position=[];
    for(let i=0;i<data.length;i+=2) position.push(data[i],data[i+1],0);
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(position,3));
    // instanceColor contains RGB; this extra channel carries exhaust opacity.
    const opacity=new T.InstancedBufferAttribute(new Float32Array(1000),1);
    geometry.setAttribute('aOpacity',opacity);
    const material=new T.ShaderMaterial({
      glslVersion:T.GLSL3,transparent:true,depthTest:false,depthWrite:false,side:T.DoubleSide,
      vertexShader:`in float aOpacity; out vec4 vColor;
        void main(){vColor=vec4(instanceColor,aOpacity);
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
      fragmentShader:`in vec4 vColor; out vec4 frag; void main(){frag=vColor;}`
    });
    material.forceSinglePass=true;
    const mesh=new T.InstancedMesh(geometry,material,1000);
    mesh.setColorAt(0,color.setRGB(1,1,1));
    mesh.frustumCulled=false; mesh.count=0; mesh.renderOrder=order;
    scene.add(mesh); meshes.set(name,mesh);
  }
  const target=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
  const displayScene=new T.Scene(), displayCamera=new T.Camera();
  const post=new T.ShaderMaterial({glslVersion:T.GLSL3,depthTest:false,depthWrite:false,
    uniforms:{uScene:{value:target.texture},uGray:{value:0}},
    vertexShader:'out vec2 vUV; void main(){vUV=uv; gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`in vec2 vUV; uniform sampler2D uScene; uniform float uGray; out vec4 frag;
      void main(){vec3 c=texture(uScene,vUV).rgb;frag=vec4(mix(c,vec3(dot(c,vec3(.2126,.7152,.0722))),uGray),1.);}`});
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),post);
  quad.frustumCulled=false; displayScene.add(quad);
  const previewScene=new T.Scene();
  const station=new T.Mesh(new T.TorusGeometry(1,0.21,14,8),new T.MeshStandardMaterial({color:0x60d5c6,metalness:0.45,roughness:0.33}));
  const hub=new T.Mesh(new T.BoxGeometry(.72,.72,.6),new T.MeshStandardMaterial({color:0xffb74d}));
  station.add(hub); previewScene.add(station);
  const lamp=new T.DirectionalLight(0xffffff,3);
  lamp.position.set(3,4,6); previewScene.add(lamp,new T.AmbientLight(0xd6efff,1));
  const orbit=new T.PerspectiveCamera(38,1,0.1,20);
  // The post shader copies stored numeric RGB. Match the native clear bytes in both
  // a linear offscreen target and the sRGB default framebuffer.
  const targetBackground=new T.Color().setRGB(...clearRGB);
  const screenBackground=new T.Color().setRGB(...clearRGB,T.SRGBColorSpace);
  function resize(w,h){renderer.setSize(w,h,false);target.setSize(w,h);}
  function render(frame,options){
    renderer.info.reset();
    camera.left=-frame.view[0];camera.right=frame.view[0];
    camera.top=frame.view[1];camera.bottom=-frame.view[1];
    camera.position.x=frame.cameraX;camera.updateProjectionMatrix();
    for(const m of meshes.values()) m.count=0;
    for (const [order,[name,items]] of frame.groups.entries()) {
      const m=meshes.get(name), opacity=m.geometry.getAttribute('aOpacity');
      m.renderOrder=order; m.count=items.length;
      items.forEach((p,i)=>{
        temp.position.set(p.x,p.y,0);temp.scale.setScalar(p.size);temp.rotation.z=p.angle;
        temp.updateMatrix();m.setMatrixAt(i,temp.matrix);
        m.setColorAt(i,color.setRGB(...p.rgb));
        opacity.setX(i,p.alpha);
      });
      m.instanceMatrix.needsUpdate=true; m.instanceColor.needsUpdate=true; opacity.needsUpdate=true;
    }
    renderer.setViewport(0,0,canvas.width,canvas.height);
    renderer.setRenderTarget(options.post?target:null);
    renderer.setClearColor(options.post ? targetBackground : screenBackground); renderer.clear();renderer.render(scene,camera);
    if(options.post){
      renderer.setRenderTarget(null);post.uniforms.uGray.value=frame.gray;
      renderer.render(displayScene,displayCamera);
    }
    if(options.preview){
      const side=Math.round(Math.min(canvas.width,canvas.height)*0.36);
      const pad=12;
      renderer.setScissorTest(true);renderer.setScissor(canvas.width-side-pad,pad,side,side);
      renderer.setViewport(canvas.width-side-pad,pad,side,side);
      renderer.setClearColor(0x203249);renderer.clear();
      orbit.position.set(3.2*Math.sin(options.orbit),1.7,3.2*Math.cos(options.orbit));
      orbit.lookAt(0,0,0); renderer.render(previewScene,orbit);
      renderer.setScissorTest(false); renderer.setViewport(0,0,canvas.width,canvas.height);
    }
    return {calls:renderer.info.render.calls,bytes:null};
  }
  return {resize,render,dispose(){
    for(const m of meshes.values()){m.dispose(); m.geometry.dispose();m.material.dispose();}
    for(const m of [quad,station,hub]){m.geometry.dispose();m.material.dispose();}
    target.dispose();renderer.dispose();
  }};
}
