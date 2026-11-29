import {newWorld,update,advance} from '../../game/world.js';
export function start(page) {
  page.heading('19 · 拨动显示时钟，观察模拟步数','船始终向右，物理步固定为 1/60 s。按钮代表两个显示回调之间经过的时间。');
  let bank=0,w=newWorld(),moves=[],wall=0;
  function show(){
    page.table(['显示间隔 ms','接收 ms','走几步','步后余额 ms','船 x'],moves.slice(-12));
    page.report('显示侧累计 '+wall.toFixed(2)+' ms　模拟累计 '+(w.time*1000).toFixed(2)+' ms　初始 x = −320，速度 = 135 单位/s');
  }
  function push(ms){
    let steps=0;bank=advance(bank,ms/1000,dt=>{w=update(w,{x:1,y:0},dt,false);steps++;});
    wall+=ms;moves.push([ms.toFixed(2),Math.min(ms,100).toFixed(2),steps,(bank*1000).toFixed(3),w.ship.x.toFixed(2)]);
    show();
  }
  for(const n of [10,12,28,1000/60,600])page.button('+'+n.toFixed(n%1?2:0)+' ms',()=>push(n));
  page.button('重置',()=>{moves=[];w=newWorld();bank=0;wall=0;show();});show();
}
