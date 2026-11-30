import {readFileSync as read,writeFileSync as write,existsSync} from 'node:fs';
import {marked} from './vendor/marked.esm.js';
import Prism from './vendor/prism.cjs';
import {createHash} from 'node:crypto';

const cssVersion = createHash('sha256').update(read('book.css')).digest('hex').slice(0, 12);

const codeLanguages = new Map([['js', 'javascript'], ['html', 'markup'], ['glsl', 'glsl'], ['sh', 'bash']]);
marked.use({renderer: {
  code({text, lang}) {
    const language = codeLanguages.get(lang);
    if (!language) return false;
    const tokens = Prism.highlight(text, Prism.languages[language], language);
    return `<pre><code class="language-${lang}">${tokens}\n</code></pre>\n`;
  }
}});
const groups=[['基础篇 · 管线与第一次绘制',1,4],['基础篇 · 顶点数据与几何',5,8],['基础篇 · 坐标、表面与空间',9,13],['基础篇 · 组织和诊断一帧',14,16],['实战篇 · 原生 WebGL 2 与 RxJS',17,22],['实战篇 · 迁移到 Three.js',23,25],['实战篇 · 地图与模型编辑器',26,33]];
const entries=['00',...Array.from({length:groups.at(-1)[2]},(_,i)=>String(i+1).padStart(2,'0')),'advanced','api-index'];
const hasRetrieval = existsSync('chapters/retrieval.md');
if (hasRetrieval) entries.push('retrieval');
const docs=Object.fromEntries(entries.map(n=>[n,read('chapters/'+n+'.md','utf8')]));
const titles=Object.fromEntries(entries.map(n=>[n,docs[n].split('\n')[0].replace(/^# /,'')]));
const esc=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
function shell(title,dir,body){
return `<!doctype html><html class="reader" lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title><script src="${dir}theme.js"></script><link rel="stylesheet" href="${dir}book.css?v=${cssVersion}"></head><body>
<header class="bar"><div><a href="${dir}index.html">从前端到 WebGL 2</a><nav class="refs" aria-label="阅读导航"><a href="${dir}index.html#contents">全书目录</a><a href="${dir}chapters/api-index.html">查 API</a><a href="${dir}chapters/16.html">查黑屏</a><a href="https://github.com/SamChowRock/wgl-practice">GitHub</a><label hidden>主题 <select id="theme"><option value="system">跟随系统</option><option value="light">浅色</option><option value="dark">深色</option></select></label></nav></div></header>
${body}<script>if(location.protocol==="file:"){document.querySelectorAll(".localnote").forEach(e=>e.hidden=false)}</script></body></html>`;
}
const local='<p class="localnote" hidden>当前为文件阅读模式。要运行所有实验，在项目根目录执行 <code>python3 -m http.server 8784 --bind 127.0.0.1</code>，然后访问 <a href="http://127.0.0.1:8784/">本地教程</a>。</p>';
function sidebar(current, sections){
const outline = sections.map(({id,label}) => `<a href="#${id}">${label}</a>`).join('');
let s=`<aside aria-label="目录"><nav class="outline" aria-label="本页目录"><h2>本页目录</h2>${outline}</nav><details class="book-sections"><summary>全书目录</summary>`+'<a '+(current==='00'?'aria-current="page"':'')+' href="00.html">'+titles['00']+'</a>';
for(const [g,a,b] of groups){
s+='<details '+(Number(current)>=a&&Number(current)<=b?'open':'')+'><summary>'+g+'</summary>';
for(let i=a;i<=b;i++){const n=String(i).padStart(2,'0');s+='<a '+(current===n?'aria-current="page"':'')+' href="'+n+'.html">'+titles[n]+'</a>';}
s+='</details>';}
return s+(hasRetrieval ? '<a href="retrieval.html">跨场景检索练习</a>' : '')+'<a href="advanced.html">选读 · GPU 资源与数据流</a><a href="api-index.html">按任务查 API</a></details></aside>';
}
function practiceLinks(n) {
  const chapter = Number(n);
  if (!chapter) return '';
  const hasLab = existsSync('labs/'+n+'/index.html');
  const finished = hasLab ? '../labs/'+n+'/index.html' : '../game/index.html?chapter='+chapter;
  let primary = finished;
  let label = hasLab ? '打开本章实验' : '打开本章游戏';
  const fromStart = existsSync('labs/'+n+'/start.html');
  if (fromStart) {
    primary = '../labs/'+n+'/start.html';
    label = '打开动手起始页';
  } else if (existsSync('labs/walkthrough/'+n+'.js')) {
    primary = '../labs/walkthrough/index.html?chapter='+chapter;
    label = '打开分步实验';
  }
  return '<a class="button" href="'+primary+'">'+label+'</a>'+
    (primary === finished ? '' : '<a href="'+finished+'">'+(fromStart?'对照完成版':'查看本阶段游戏')+'</a>');
}
const checkpoints = {
  '09': ['task-1','试做签字板、材质编辑器与几何编辑题'],
  '16': ['task-5','试做坐标、纹理与合成题'],
  '25': ['task-9','试做性能、时钟、恢复与迁移题'],
  '33': ['task-13','试做地图编辑器的三道交付验收题'],
};
for(const [i,n] of entries.entries()){
let html=marked.parse(docs[n]).replace(/href="([^"]*?)\.md(#[^"]+)?"/g,(_,p,h)=>'href="'+p+'.html'+(h||'')+'"').replace(/<p><img src="([^"]+)" alt="([^"]*)"\s*\/?><\/p>/g,(_,src,alt)=>'<figure><a href="'+src+'"><img loading="lazy" src="'+src+'" alt="'+alt+'"></a><figcaption>'+alt+'</figcaption></figure>');
// A chapter often spans multiple lab sessions. Preserve direct section links in the static reader.
if (n === 'retrieval') {
  html=html.replace(/<h3>([0-9]+)　/g, '<h3 id="task-$1">$1　');
}
const sections=[];
html=html.replace(/<h2>([\s\S]*?)<\/h2>/g, (heading, label)=>{
  const id=label==='本章 API 附录' ? 'api-appendix' : 'section-'+(sections.length+1);
  sections.push({id,label});
  return '<h2 id="'+id+'">'+label+'</h2>';
});
const appendixStart=html.indexOf('<h2 id="api-appendix">');
const hasAppendix=appendixStart!==-1;
if (hasAppendix) {
  const topics=[];
  let appendix=html.slice(appendixStart).replace(/<h3>([\s\S]*?)<\/h3>/g,(_,label)=>{
    const id='api-topic-'+(topics.length+1);
    topics.push({id,label});
    return '<h3 id="'+id+'">'+label+'</h3>';
  });
  if (topics.length>1) {
    const links=topics.map(({id,label})=>'<li><a href="#'+id+'">'+label+'</a></li>').join('');
    appendix=appendix.replace('</h2>','</h2><details class="inside-toc"><summary>按问题跳到本章接口</summary><ul>'+links+'</ul></details>');
  }
  html=html.slice(0,appendixStart)+appendix;
}
if (sections.length>1) {
  const contents='<details class="inside-toc mobile-outline"><summary>本页目录（'+sections.length+'）</summary><ol>'+
    sections.map(({id,label})=>'<li><a href="#'+id+'">'+label+'</a></li>').join('')+'</ol></details>';
  html=html.replace(/<h2 id=/,contents+'<h2 id=');
}
const pager='<div class="pager">'+(i>0?'<a href="'+entries[i-1]+'.html">← '+titles[entries[i-1]]+'</a>':'<a href="../index.html">← 全书目录</a>')+(i<entries.length-1?'<a href="'+entries[i+1]+'.html">'+titles[entries[i+1]]+' →</a>':'')+'</div>';
const checkpoint=checkpoints[n];
if(checkpoint) html+='<p class="start"><a href="retrieval.html#'+checkpoint[0]+'">'+checkpoint[1]+'</a>。先写自己的预测，再看提示。</p>';
const quick='<div class="chaptertools">'+practiceLinks(n)+(hasAppendix?'<a href="#api-appendix">本章 API 附录</a>':'')+'<a href="'+n+'.md">Markdown 源文</a><a href="../index.html">全书目录</a></div>';
write('chapters/'+n+'.html',shell(titles[n],'../','<div class="layout">'+sidebar(n, sections)+'<main class="read">'+local+quick+'<article>'+html+'</article>'+pager+'</main></div>'));
}
let cards='<section class="toc-group"><h2>全书导读</h2><div class="cards"><a href="chapters/00.html"><span class="num">00</span>'+titles['00'].slice(3)+'</a></div></section>';
for(const [g,a,b] of groups){cards+='<section class="toc-group"><h2>'+g+'</h2><div class="cards">';
for(let i=a;i<=b;i++){const n=String(i).padStart(2,'0');cards+='<a href="chapters/'+n+'.html"><span class="num">'+n+'</span>'+titles[n].replace(/^\d+\s*/,'')+'</a>';}cards+='</div></section>';}
const retrievalLink=hasRetrieval?'<a href="chapters/retrieval.html">跨场景检索练习 · 先判断，再展开解法</a>':'';
const hero='<section class="hero"><div><h1>从前端到<br>WebGL 2</h1><p>从画布上的第一个三角形开始，亲手追踪顶点、纹理和每一条绘制命令。用 RxJS 完成《星港回收》，再用 Three.js 重做同一帧画面。随后为地图与模型编辑器实现笔刷、选区和对象拾取。</p><div class="actions"><a class="button" href="chapters/00.html">从第零章开始</a><a href="game/index.html?chapter=25">试玩《星港回收》</a><a href="game/harbor/index.html">试玩《雾港引航》</a></div></div><a href="chapters/25.html"><img class="shot" alt="最终游戏中的星港与可旋转停靠舱" src="figures/25-run.png"></a></section>';
write('index.html',shell('从前端到 WebGL 2 · 图解与实验','','<main>'+hero+'<div class="toc" id="contents">'+local+cards+'<section class="toc-group"><h2>查阅与扩展</h2><div class="cards">'+retrievalLink+'<a href="chapters/api-index.html">按任务查 API 与参数</a><a href="chapters/advanced.html">UBO、纹理数组、多渲染目标与 Transform Feedback</a></div></section><footer>实验依赖随书提供 · RxJS 7.8.2 · Three.js r170</footer></div></main>'));
