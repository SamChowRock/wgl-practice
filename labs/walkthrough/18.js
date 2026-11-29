export function start(page) {
  page.heading('18 · 手动发送事件，亲自决定何时产生一帧','先按下 D，再按一帧，然后在两帧间发送 P。每一行对应一次事件。');
  const {Subject, scan, startWith, withLatestFrom}=window.rxjs;
  const edge=new Subject(), frame=new Subject(), command=new Subject();
  let paused=false,x=0,recent=[];
  function line(kind,result){recent.push([recent.length+1,kind,result]);page.table(['序号','输入事件','可见结果'],recent.slice(-14));}
  const held=edge.pipe(scan((prev,e)=>{
    if(e===null)return new Set();
    const next=new Set(prev);
    if(e.down)next.add(e.code);else next.delete(e.code);
    return next;
  },new Set()),startWith(new Set()));
  command.subscribe(()=>{paused=!paused;line('P 按下',paused?'切换到暂停':'恢复运行');});
  frame.pipe(withLatestFrom(held)).subscribe(([,keys])=>{
    const right=keys.has('KeyD')||keys.has('ArrowRight');
    if(!paused&&right)x+=2.25;
    line('显示帧', '按下集合 ['+[...keys].join(', ')+']，x = '+x.toFixed(2));
  });
  function send(code,down){edge.next({code,down});line(code+(down?' ↓':' ↑'),'仅更新已按下的键，x = '+x.toFixed(2));}
  for(const [label,code,down] of [['按下 D','KeyD',true],['按下 →','ArrowRight',true],['松开 D','KeyD',false],['松开 →','ArrowRight',false]]){
    page.button(label,()=>send(code,down));
  }
  page.button('一帧（1/60 s）',()=>frame.next());page.button('按一次 P',()=>command.next());
  page.button('模拟失焦',()=>{edge.next(null);line('blur','清空已按键');});
  page.button('重置',()=>{paused=false;x=0;recent=[];edge.next(null);line('重置','x = 0');});
  line('开始','x = 0');page.report('这里的帧由按钮逐个发出，可逐事件核对；游戏中同一位置使用 animationFrames()。');
}
