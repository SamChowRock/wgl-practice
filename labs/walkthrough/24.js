import * as T from '../../game/vendor/three.module.min.js';
export function start(page){
  page.heading('24 · JS 已经改了，GPU 什么时候看到？','先完成一次绘制，再只改第二个实例的 CPU 数据。分别读取旧位置和新位置的像素。');
  const canvas=page.surface(), renderer=new T.WebGLRenderer({canvas,antialias:false});
  renderer.setSize(600,300,false);renderer.setClearColor(0x102631);
  const gl=renderer.getContext(),s=new T.Scene(),c=new T.OrthographicCamera(-100,100,50,-50,.1,10);
  c.position.z=2;
  const geometry=new T.PlaneGeometry(14,14), material=new T.MeshBasicMaterial({color:0x74edcf});
  const mesh=new T.InstancedMesh(geometry,material,2);
  mesh.frustumCulled=false;s.add(mesh);
  const matrix=new T.Matrix4();let x=-20;
  function write(i,value){mesh.setMatrixAt(i,matrix.makeTranslation(value,0,0));}
  function pixel(px){const a=new Uint8Array(4);gl.readPixels(px,150,1,1,gl.RGBA,gl.UNSIGNED_BYTE,a);return a.slice(0,3).join(', ');}
  function frame(){
    renderer.render(s,c);
    const m=new T.Matrix4();mesh.getMatrixAt(1,m);
    page.table(['JS 中第二个实例的 x','矩阵属性版本','像素 x=240（世界 −20）','像素 x=420（世界 40）'],[
      [m.elements[12],mesh.instanceMatrix.version,pixel(240),pixel(420)]]);
    page.report('当前绘制实例 '+mesh.count+' / 数组容量 '+mesh.instanceMatrix.count+'。暗色表示背景，青色表示方块。');
  }
  function reset(){x=-20;mesh.count=2;write(0,-60);write(1,x);mesh.instanceMatrix.needsUpdate=true;frame();}
  page.button('① 只写 x=40',()=>{x=40;write(1,x);frame();});
  page.button('② 提交矩阵更新',()=>{mesh.instanceMatrix.needsUpdate=true;frame();});
  page.button('③ 仅画第一个实例',()=>{mesh.count=1;frame();});
  page.button('画两个实例',()=>{mesh.count=2;frame();});page.button('重置',reset);reset();
}
