import * as T from '../../game/vendor/three.module.min.js';
export function start(page){
  page.heading('25 · 双视口中的点选与深度','点击右下小窗选取舱体。也可以点主视图区，观察事件为什么没有交给检视相机。');
  const canvas=page.surface(),r=new T.WebGLRenderer({canvas,alpha:false,antialias:false});
  r.setSize(600,300,false);r.autoClear=false;
  const scene=new T.Scene(),station=new T.Mesh(new T.TorusGeometry(1,.22,12,12),new T.MeshNormalMaterial());
  const hub=new T.Mesh(new T.BoxGeometry(.65,.65,.65),new T.MeshNormalMaterial());
  station.name='外环';hub.name='中心舱';scene.add(station,hub);
  const camera=new T.PerspectiveCamera(38,1,.1,20), ray=new T.Raycaster();
  const side=150,pad=12,left=600-pad-side,bottom=pad;
  let angle=0,scissor=true,notice='等待点选';
  function render(){
    r.setScissorTest(false);r.setViewport(0,0,600,300);r.setClearColor(0x173e41);r.clear();
    r.setViewport(left,bottom,side,side);r.setScissor(left,bottom,side,side);r.setScissorTest(scissor);
    r.setClearColor(0x1f2b40);r.clear();
    camera.position.set(3.2*Math.sin(angle),1.7,3.2*Math.cos(angle));camera.lookAt(0,0,0);
    r.render(scene,camera);r.setScissorTest(false);r.setViewport(0,0,600,300);
    page.report('小窗：左下 (438,12)，尺寸 150 × 150　裁剪 '+(scissor?'开启':'关闭')+'\n'+notice);
  }
  canvas.addEventListener('pointerdown',event=>{
    const box=canvas.getBoundingClientRect();
    const px=(event.clientX-box.left)*canvas.width/box.width;
    const py=(box.bottom-event.clientY)*canvas.height/box.height;
    if(px<left||px>=left+side||py<bottom||py>=bottom+side){notice='命中主视图区；不做舱体拾取';render();return;}
    const ndc=new T.Vector2(2*(px-left)/side-1,2*(py-bottom)/side-1);
    ray.setFromCamera(ndc,camera);
    const [hit]=ray.intersectObjects([station,hub],false);
    notice='局部 NDC ('+ndc.x.toFixed(2)+', '+ndc.y.toFixed(2)+')　'+(hit?'命中 '+hit.object.name+'，距离 '+hit.distance.toFixed(2):'命中小窗背景');
    render();
  });
  page.button('转相机 30°',()=>{angle+=Math.PI/6;render();});
  page.button('切换裁剪',()=>{scissor=!scissor;render();});
  page.button('重置',()=>{angle=0;scissor=true;notice='等待点选';render();});render();
}
