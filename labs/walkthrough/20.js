import {newWorld,update,ENERGY,DOCK,rocks,STEP} from '../../game/world.js';
export function start(page) {
  page.heading('20 · 游戏规则试验台','构造可重复的上一步世界，推进一次，对照规则优先级和边界。');
  const idle={x:0,y:0};
  const make=(x,y,ids=[])=>({...newWorld(),time:1,collected:ids,ship:{x,y,angle:0}});
  function run(label,before,dt=0){
    const after=update(before,idle,dt);
    const row=w=>[w.ship.x.toFixed(3),w.ship.y.toFixed(3),w.time.toFixed(4),w.remaining.toFixed(4),JSON.stringify(w.collected),w.phase];
    page.table(['快照','x','y','模拟时间','余秒','已收集 ID','阶段'],[['更新前',...row(before)],['更新后',...row(after)]]);
    page.report(label+'　dt = '+dt+' s。检查同一份输入对象是否被写回：前后快照分别读取。');
  }
  const [ex,ey]=ENERGY[0];
  page.button('离能源恰好 22',()=>run('包含等号的边界',make(ex-22,ey)));
  page.button('离能源 22.001',()=>run('超过半径',make(ex-22.001,ey)));
  page.button('重复拾取',()=>run('同一 ID 已存在',make(ex,ey,[0])));
  page.button('带齐能源返港',()=>run('进入停靠区',make(...DOCK,[0,1,2])));
  page.button('返港与超时同一步',()=>run('超时先于返港',{...make(...DOCK,[0,1,2]),remaining:STEP/2},STEP));
  page.button('与碎片中心重合',()=>{const r=rocks(1)[0];run('击中第一块碎片',make(r.x,r.y));});
  run('初始，尚未拾取',make(ex-22.001,ey));
}
