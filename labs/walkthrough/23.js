import * as T from '../../game/vendor/three.module.min.js';
export function start(page){
  page.heading('23 · 对照局部、世界和像素坐标','青色三角形的第一个顶点是船尖。一列数值变化时，先判断它是否该影响后面的列。');
  const canvas=page.surface();
  const renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:false});
  renderer.setSize(600,300,false);renderer.setClearColor(0x102631);
  const scene=new T.Scene(), camera=new T.OrthographicCamera(-100,100,50,-50,.1,10);
  camera.position.z=2;
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute([15,0,0,-9,8,0,-9,-8,0],3));
  const material=new T.MeshBasicMaterial({color:0x74edcf,side:T.DoubleSide});
  const mesh=new T.Mesh(geometry,material);scene.add(mesh);
  function render(){
    renderer.render(scene,camera);
    const local=new T.Vector3().fromBufferAttribute(geometry.getAttribute('position'),0);
    const world=mesh.localToWorld(local.clone()), ndc=world.clone().project(camera);
    const format=v=>'('+[v.x,v.y,v.z].map(n=>n.toFixed(3)).join(', ')+')';
    page.table(['局部','世界','NDC','绘图像素（左下原点）'],[[format(local),format(world),format(ndc),
      ((ndc.x+1)*300).toFixed(1)+', '+((ndc.y+1)*150).toFixed(1)]]);
    page.report('模型 x '+mesh.position.x+'　旋转 '+(mesh.rotation.z/Math.PI*180).toFixed(0)+'°　相机 x '+camera.position.x+'　视野宽 '+(camera.right-camera.left));
  }
  page.button('船平移 20',()=>{mesh.position.x+=20;render();});
  page.button('转 90°',()=>{mesh.rotation.z+=Math.PI/2;render();});
  page.button('相机右移 20',()=>{camera.position.x+=20;render();});
  page.button('视野加倍／还原',()=>{const wide=camera.right===100;camera.left=wide?-200:-100;
    camera.right=-camera.left;camera.top=camera.right/2;camera.bottom=-camera.top;
    camera.updateProjectionMatrix();render();});
  page.button('重置',()=>{mesh.position.x=0;mesh.rotation.z=0;camera.position.x=0;
    camera.left=-100;camera.right=100;camera.top=50;camera.bottom=-50;camera.updateProjectionMatrix();render();});render();
}
