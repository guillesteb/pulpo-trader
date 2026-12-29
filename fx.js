// Anuncios en grande: escucha la lista de compras y ventas y monta el espectáculo
{
const $=i=>document.getElementById(i),calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
let set={fx:1,snd:0};try{Object.assign(set,JSON.parse(localStorage.getItem('enjambre-fx')))}catch{}
document.head.insertAdjacentHTML('beforeend',`<style>
#fx{position:fixed;inset:0;z-index:8;pointer-events:none;overflow:hidden}#fx>canvas{position:absolute;inset:0;width:100%;height:100%}
.an{position:absolute;left:-6%;right:-6%;top:34%;padding:20px 9%;transform:rotate(-4deg);display:flex;align-items:center;justify-content:center;gap:clamp(14px,3vw,40px);color:#07090c;font-family:"Space Grotesk",system-ui;overflow:hidden;box-shadow:0 0 90px var(--k)}
.an{background:var(--k);animation:in .32s cubic-bezier(.1,1.4,.4,1),out .25s var(--d) forwards}
.an canvas{position:static;width:clamp(64px,13vw,130px);height:clamp(64px,13vw,130px);image-rendering:pixelated;flex:none;filter:brightness(0)}
.an b{display:block;font-size:clamp(38px,9vw,104px);line-height:.95;letter-spacing:-.04em;white-space:nowrap}.an span{display:block;font-size:clamp(15px,2.4vw,24px);font-weight:700;margin-top:6px}
.an i{position:absolute;bottom:0;width:3.2%;background:#07090c1f;animation:up .7s cubic-bezier(.2,.9,.3,1) backwards}.an.dw i{bottom:auto;top:0}
.rs{position:absolute;left:0;right:0;top:27%;text-align:center;font-family:"Space Grotesk",system-ui;color:var(--k);animation:pop .4s cubic-bezier(.2,1.7,.4,1),fly .35s var(--d) forwards;text-shadow:0 0 50px var(--k),0 4px 0 #07090c}
.rs b{display:block;font-size:clamp(66px,17vw,210px);line-height:1;letter-spacing:-.05em;white-space:nowrap}.rs span{display:inline-block;background:#07090c;border:2px solid var(--k);border-radius:10px;padding:8px 16px;font-size:clamp(16px,2.6vw,26px);font-weight:700;text-shadow:none}
.gl{position:absolute;inset:0;box-shadow:inset 0 0 190px var(--k);animation:gl var(--d) ease-out forwards}
.sh{animation:sh .38s linear}.an em{font:700 1.7em/1 "Space Grotesk",system-ui;background:#07090c;color:var(--k);border-radius:8px;padding:2px 10px;margin-right:10px;display:inline-block;vertical-align:middle}
@keyframes in{from{transform:rotate(-4deg) translateX(-110%)}}@keyframes out{to{transform:rotate(-4deg) translateX(110%)}}@keyframes up{from{height:0!important}}
@keyframes pop{from{transform:scale(2.6);opacity:0}}@keyframes fly{to{transform:translateY(-120px) scale(.5);opacity:0}}@keyframes gl{from{opacity:.9}to{opacity:0}}
@keyframes sh{20%{transform:translate(-9px,4px)}40%{transform:translate(8px,-5px)}60%{transform:translate(-6px,-3px)}80%{transform:translate(4px,3px)}}
.tg{font:13px "JetBrains Mono",monospace;min-height:36px;padding:2px 10px;margin-left:6px}.tg[aria-pressed=true]{background:#222b36;border-color:#eef2f6}
header{white-space:nowrap}@media(max-width:520px){#net{width:1.1em;overflow:hidden}}
</style>`);
document.body.insertAdjacentHTML('beforeend','<div id="fx" aria-hidden="true"><canvas></canvas></div>');
const L=$('fx'),cv=L.firstChild,x=cv.getContext('2d');
const box=document.createElement('span');box.innerHTML='<button class="tg" id="tfx">Efectos</button><button class="tg" id="tsn">Sonido</button>';document.querySelector('header').insertBefore(box,$('net'));
const keep=()=>{$('tfx').setAttribute('aria-pressed',!!set.fx);$('tsn').setAttribute('aria-pressed',!!set.snd);try{localStorage.setItem('enjambre-fx',JSON.stringify(set))}catch{}};
$('tfx').onclick=()=>{set.fx^=1;q.length=0;keep()};$('tsn').onclick=()=>{set.snd^=1;keep();if(set.snd){au();tone([660,880])}};

// ---- Sonido ----
let ac;const au=()=>{try{ac??=new(window.AudioContext||webkitAudioContext)();ac.resume()}catch{}};
addEventListener('pointerdown',()=>set.snd&&au());
function tone(f,type='square',g=.05){if(!set.snd||!ac)return;f.forEach((h,i)=>{const o=ac.createOscillator(),v=ac.createGain(),t=ac.currentTime+i*.075;o.type=type;o.frequency.value=h;v.gain.setValueAtTime(g,t);v.gain.exponentialRampToValueAtTime(.0001,t+.16);o.connect(v).connect(ac.destination);o.start(t);o.stop(t+.17)})}

// ---- Partículas de píxel ----
let ps=[],on=false;
function burst(n,cols,y=.4,rain){if(calm)return;const W=innerWidth,H=innerHeight;for(let i=0;i<n;i++){const a=Math.random()*6.283,v=4+Math.random()*13;ps.push(rain?{x:Math.random()*W,y:-Math.random()*H*.6,vx:0,vy:3+Math.random()*5,s:5+Math.random()*8,c:cols[i%cols.length],l:160}:{x:W/2,y:H*y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-5,s:5+Math.random()*9,c:cols[i%cols.length],l:55+Math.random()*30})}
 if(ps.length>500)ps.splice(0,ps.length-500);if(!on){on=true;requestAnimationFrame(tick)}}
function tick(){const W=innerWidth,H=innerHeight;if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}x.clearRect(0,0,W,H);ps=ps.filter(p=>p.l-->0&&p.y<H+20);for(const p of ps){p.vy+=.32;p.x+=p.vx;p.y+=p.vy;p.vx*=.985;x.globalAlpha=Math.min(1,p.l/18);x.fillStyle=p.c;const w=p.s*Math.abs(Math.cos(p.l*.16))+1;x.fillRect(p.x-w/2,p.y,w,p.s)}x.globalAlpha=1;if(ps.length)requestAnimationFrame(tick);else on=false}

// ---- Cola: uno detrás de otro, sin agobiar ----
const q=[];let busy=false;
function next(){const e=q.shift();if(!e){busy=false;return}busy=true;const ms=q.length>1?750:e.big||1350;show(e,ms);setTimeout(next,ms)}
function add(e){if(!set.fx||document.hidden)return;q.push(e);while(q.length>3)q.shift();if(!busy)next()}
function show(e,ms){const d=document.createElement('div');d.style.setProperty('--d',(ms-(e.open?250:350))+'ms');
 if(e.open){d.className='an'+(e.up?'':' dw');d.style.setProperty('--k',e.k);
  if(!calm&&!e.plain)for(let i=0;i<14;i++){const b=document.createElement('i');b.style.cssText=`left:${3+i*7}%;height:${18+(e.up?i:13-i)*5+Math.random()*12}%;animation-delay:${i*22}ms`;d.append(b)}
  const c=e.s&&document.querySelector(`#a-${e.s} .h canvas`);if(c){const n=document.createElement('canvas');n.width=n.height=9;n.getContext('2d').drawImage(c,0,0);d.append(n)}
  const t=document.createElement('div');t.style.position='relative';t.innerHTML='<b></b><span></span>';t.firstChild.textContent=e.t;t.lastChild.textContent=e.sub;if(e.lev){const m=document.createElement('em');m.textContent=e.lev;t.lastChild.prepend(m)}d.append(t);tone(e.up?[330,494,659]:[659,494,330],'triangle',.09)}
 else{const win=e.v>=0,k=win?'#17d991':'#ff4263';d.className='rs';d.style.setProperty('--k',k);d.innerHTML='<b></b><span></span>';d.firstChild.textContent=e.p;d.lastChild.textContent=`${e.s} · ${e.sub}`;
  const g=document.createElement('div');g.className='gl';g.style.setProperty('--k',k);g.style.setProperty('--d',ms+'ms');L.append(g);setTimeout(()=>g.remove(),ms);
  if(win){burst(90,['#17d991','#d3ff3a','#ffd84d','#eef2f6']);tone([784,988,1319,1568])}
  else{burst(34,['#ff4263','#7a1427']);tone([220,165,110],'sawtooth');if(!calm){const m=document.querySelector('main');m.classList.remove('sh');void m.offsetWidth;m.classList.add('sh')}}}
 L.append(d);setTimeout(()=>d.remove(),ms)}

new MutationObserver(M=>{for(const m of M)for(const n of m.addedNodes){if(n.className!=='f')continue;const[,s,t,p]=n.children,open=!p.textContent,sub=t.textContent.split(' · ');
 if(open){const up=!!t.querySelector('.up');add({open,up,s:s.textContent,k:up?'#d3ff3a':'#ff9f1c',t:(up?'COMPRA ':'CORTO ')+s.textContent,lev:(sub[0].match(/x\d+/)||[''])[0],sub:sub[0].replace(/^.*x\d+ /,'')})}
 else add({s:s.textContent,p:p.textContent,v:p.classList.contains('dn')?-1:1,sub:sub[0]+' · '+sub[2]})}}).observe($('feed'),{childList:true});
new MutationObserver(()=>{if(!$('stop').hidden)add({open:1,up:1,plain:1,k:'#eef2f6',t:'EMPIEZA',sub:'Los agentes ya están operando'})}).observe($('stop'),{attributes:true,attributeFilter:['hidden']});
new MutationObserver(()=>{if($('end').hidden||!set.fx)return;q.length=0;if(document.querySelector('#ec p.up')){burst(180,['#17d991','#d3ff3a','#ffd84d','#eef2f6'],0,1);tone([523,659,784,1047,1319])}}).observe($('end'),{attributes:true,attributeFilter:['hidden']});
keep();
}
