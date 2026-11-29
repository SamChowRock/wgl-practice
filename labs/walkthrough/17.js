import {createNative} from '../../game/native.js';
export function start(page) {
  page.heading('17 · 从一艘船开始组装一帧','每次只改变一种数据。先预测船心、船尖与绘制次数，再看像素读数。');
  const canvas=page.surface(), r=createNative(canvas), gl=canvas.getContext('webgl2');
  r.resize(600,300);
  let angle=0, cameraX=0, copies=1;
  function draw(){
    const ship={x:0,y:0,size:35,angle,rgb:[0.47,1,0.93],alpha:1};
    const ships=[ship];if(copies===2)ships.push({...ship,x:90,rgb:[1,.65,.1]});
    const stats=r.render({groups:[['ship',ships]],view:[300,150],cameraX,gray:0},{batch:true,post:false});
    const centerX=300-cameraX,tipX=centerX+1.3*ship.size*Math.cos(angle),tipY=150+1.3*ship.size*Math.sin(angle);
    const sample=new Uint8Array(4);
    gl.readPixels(centerX,150,1,1,gl.RGBA,gl.UNSIGNED_BYTE,sample);
    page.report('局部船尖 (1.3, 0)　显示中心 ('+centerX+', 150)　尖端边界 ('+tipX.toFixed(1)+', '+tipY.toFixed(1)+')\n世界单位与绘图像素在此页为 1∶1。船心 RGBA '+sample.join(', ')+'\n绘制 '+stats.calls+' 次　上传 '+stats.bytes+' B');
  }
  page.button('旋转 90°',()=>{angle+=Math.PI/2;draw();});
  page.button('移动相机 50',()=>{cameraX=cameraX===0?50:0;draw();});
  page.button('增加／移除第二艘船',()=>{copies=3-copies;draw();});
  page.button('重置',()=>{angle=0;cameraX=0;copies=1;draw();});draw();
}
