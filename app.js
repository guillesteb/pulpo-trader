{
const $=i=>document.getElementById(i),SY=['BTC','ETH','SOL','XRP','DOGE','ADA','LINK','AVAX','LTC','DOT','BCH','UNI'];
// Cada fuente sabe pedir velas cerradas y escuchar el precio en directo
const iso=t=>new Date(t).toISOString();
const SRC={
 coinbase:{n:'Coinbase',size:300,gap:140,rest:['https://api.exchange.coinbase.com'],ws:['wss://ws-feed.exchange.coinbase.com'],
  path:(s,ms,f)=>`/products/${s}-USD/candles?granularity=${ms/1000}&start=${iso(f)}&end=${iso(f+299*ms)}`,
  row:k=>({t:k[0]*1000,l:+k[1],h:+k[2],o:+k[3],c:+k[4]}),
  open(w,sy){w.send(JSON.stringify({type:'subscribe',product_ids:sy.map(s=>s+'-USD'),channels:['ticker','heartbeat']}))},
  tick:m=>m.type==='ticker'?[m.product_id.split('-')[0],+m.price]:null},
 binance:{n:'Binance',size:1000,gap:40,rest:['https://data-api.binance.vision','https://api.binance.com'],ws:['wss://data-stream.binance.vision/ws','wss://stream.binance.com:9443/ws'],
  path:(s,ms,f)=>`/api/v3/klines?symbol=${s}USDT&interval=${Object.keys(TF).find(k=>TF[k]===ms)}&startTime=${f}&endTime=${f+999*ms}&limit=1000`,
  row:k=>({t:+k[0],o:+k[1],h:+k[2],l:+k[3],c:+k[4]}),
  open(w,sy){w.send(JSON.stringify({method:'SUBSCRIBE',params:sy.map(s=>s.toLowerCase()+'usdt@miniTicker'),id:1}))},
  tick:m=>m.e==='24hrMiniTicker'?[m.s.replace('USDT',''),+m.c]:null}};
const DEF={src:'coinbase',start:100,lev:1,fund:.0003,tf:'15m',risk:.01,max:4,fee:.001,slip:.0005},KEY='pulpo-trader-v3';
let st;try{st=JSON.parse(localStorage.getItem(KEY))}catch{}
if(!st?.acc)st={cfg:DEF,acc:STR.map(()=>newAcc(DEF)),last:0,began:Date.now(),sel:0,coin:'BTC',paused:false};
let bars={},live={},px={},ready=false,ws,wsi=0,lastMsg=0,saveOk=true,gen=0;
const save=()=>{for(const a of st.acc){if(a.curve.length>3000)a.curve=a.curve.filter((_,i)=>i%2===0||i>2500);if(a.trades.length>3000)a.trades.splice(0,a.trades.length-3000)}try{localStorage.setItem(KEY,JSON.stringify(st))}catch{saveOk=false}};
const nf=(x,d=2)=>x.toLocaleString('es-ES',{minimumFractionDigits:d,maximumFractionDigits:d,useGrouping:'always'}),usd=x=>nf(x)+' €',sg=x=>(x>=0?'+':'−')+nf(Math.abs(x))+' €',pc=x=>isFinite(x)?(x>=0?'+':'−')+nf(Math.abs(x)*100,1)+' %':'–',p0=x=>isFinite(x)?nf(x*100,0)+' %':'–',pr=x=>x==null?'–':nf(x,x>=1000?0:x>=10?2:x>=1?3:5),cl=x=>x>=0?'win':'loss',tm=t=>new Date(t).toLocaleString('es-ES',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
const wait=ms=>new Promise(r=>setTimeout(r,ms)),say=t=>$('say').textContent=t;
const net=(ok,t)=>{$('net').className=ok?'on':'';$('net').textContent=t};

// ---------- Datos de mercado ----------
const slot={};async function turn(src){const g=SRC[src].gap,now=Date.now(),t=Math.max(now,slot[src]||0);slot[src]=t+g;if(t>now)await wait(t-now)}
async function get(src,path){const H=SRC[src].rest;let err;for(let n=0;n<4;n++){await turn(src);try{const r=await fetch(H[n%H.length]+path,{signal:AbortSignal.timeout(15000)});if(r.status===429||r.status===418){await wait(1000*(+r.headers.get('retry-after')||3*(n+1)));continue}if(!r.ok)throw Error('HTTP '+r.status);return await r.json()}catch(e){err=e;await wait(400*(n+1))}}throw err||Error('límite de peticiones')}
async function history(src,s,tf,from,tick){const S=SRC[src],ms=TF[tf],raw=new Map(),end=Date.now();
 for(let f=Math.floor(from/ms)*ms;f+ms<=end;f+=S.size*ms){const d=await get(src,S.path(s,ms,f));tick?.();for(const k of d){const b=S.row(k);if(b.t>=from-ms&&b.t+ms<=end)raw.set(b.t,b)}}
 // sin operaciones en un tramo no hay vela: se rellena con el último precio
 const out=[];for(const b of[...raw.values()].sort((a,b)=>a.t-b.t)){let p=out.at(-1);while(p&&p.t+ms<b.t){p={t:p.t+ms,o:p.c,h:p.c,l:p.c,c:p.c};out.push(p)}out.push(b)}return out}
async function pool(jobs,n){const q=[...jobs];await Promise.all(Array.from({length:n},async()=>{while(q.length)await q.shift()()}))}
async function loadAll(src,tf,from,onTick){const d={},bad=[];await pool(SY.map(s=>async()=>{try{const h=await history(src,s,tf,from,onTick);if(h.length)d[s]=h;else bad.push(s)}catch{bad.push(s)}}),4);
 const o={};for(const s of SY)if(d[s])o[s]=d[s];return{d:o,bad}}

// ---------- Directo ----------
function runStep(t,useLive){const ms=TF[st.cfg.tf],b={},s=[[],[],[]],p={...px};
 for(const y in bars){const a=bars[y],i=a.findLastIndex(x=>x.t===t);if(i<0)continue;b[y]=a[i];if(!useLive)p[y]=a[i].c;const g=sigc[y]||(sigc[y]=signals(a));for(let k=0;k<3;k++)if(g.s[k][i])s[k].push({s:y,atr:g.atr[i]})}
 st.acc.forEach((a,k)=>announce(k,step(a,k,t+ms,b,s[k],p,st.cfg,!st.paused)));st.last=t}
let sigc={};
function announce(k,ev){for(const e of ev){if(k!==st.sel)continue;say(e.buy?`He comprado ${e.s} a ${pr(e.e)} $. Salgo si baja a ${pr(e.sl)} o si llega a ${pr(e.tp)}.`:`He vendido ${e.s}: ${sg(e.pnl)}. ${e.why==='Stop'?'Saltó el stop.':e.why==='Objetivo'?'Llegó al objetivo.':'Liquidación: el apalancamiento se ha comido la cuenta.'}`)}}
async function sync(){const g=++gen,ms=TF[st.cfg.tf],now=Date.now(),last=st.last||Math.floor(now/ms)*ms-ms;ready=false;
 const{d,bad}=await loadAll(st.cfg.src,st.cfg.tf,Math.min(last,now-150*ms)-WARM*ms);if(g!==gen)return;
 // si falta una moneda con posición abierta, no avanzamos: perderíamos su stop
 if(!Object.keys(d).length||(bad.length&&st.acc.some(a=>a.pos.some(p=>bad.includes(p.s)))))throw Error('sin datos');
 bars=d;sigc={};px={};const todo=new Set();for(const y in d){px[y]=d[y].at(-1).c;for(const x of d[y])if(x.t>last)todo.add(x.t)}
 if(!st.last)st.last=last;else{const n=[...todo].sort((a,b)=>a-b);for(const t of n)runStep(t,false);if(n.length)say(`He repasado ${n.length} velas que me había perdido.`)}
 for(const y in bars)px[y]=bars[y].at(-1).c;ready=true;save();
 if(bad.length)say('Sin datos de '+bad.join(', ')+'. Sigo con las demás.');draw()}
const goodNet=()=>net(true,'En directo desde '+SRC[st.cfg.src].n);
function connect(){const g=gen,S=SRC[st.cfg.src],w=ws=new WebSocket(S.ws[wsi%S.ws.length]);lastMsg=Date.now();w.onopen=()=>S.open(w,Object.keys(bars));
 w.onmessage=m=>{if(w!==ws||g!==gen)return;lastMsg=Date.now();const k=S.tick(JSON.parse(m.data));if(!k)return;goodNet();const[y,c]=k;if(!bars[y]||!(c>0))return;
  const ms=TF[st.cfg.tf],t=Math.floor(Date.now()/ms)*ms,b=live[y];px[y]=c;if(b?.t===t){b.h=Math.max(b.h,c);b.l=Math.min(b.l,c);b.c=c}else live[y]={t,o:c,h:c,l:c,c};let hit=false;
  st.acc.forEach((a,i)=>{const p=a.pos.find(p=>p.s===y);if(!p)return;const why=c<=p.sl?'Stop':c>=p.tp?'Objetivo':0;if(why){announce(i,[close(a,p,why==='Stop'?c:p.tp,Date.now(),why,st.cfg)]);hit=true}else{const q=liquidate(a,px,Date.now(),st.cfg);if(q.length){announce(i,q);hit=true}}});
  if(hit){save();draw()}};
 w.onclose=w.onerror=()=>{if(w===ws)restart()}}
// Al cerrar cada vela se pide la versión oficial y se aplican las reglas
let closing=false,fails=0;
async function closeBar(){const g=gen,ms=TF[st.cfg.tf],src=st.cfg.src,t=Math.floor(Date.now()/ms)*ms-ms;closing=true;
 try{for(let n=0;n<3;n++){const miss=Object.keys(bars).filter(y=>bars[y].at(-1).t<t);if(!miss.length)break;if(n)await wait(3000);
   await pool(miss.map(y=>async()=>{const h=await history(src,y,st.cfg.tf,bars[y].at(-1).t+ms);if(g!==gen)return;for(const b of h)if(b.t>bars[y].at(-1).t)add(y,b,ms)}),4);if(g!==gen)return}
  for(const y in bars)while(bars[y].at(-1).t<t){const p=bars[y].at(-1);add(y,{t:p.t+ms,o:p.c,h:p.c,l:p.c,c:p.c},ms)}
  for(let x=st.last+ms;x<=t;x+=ms)runStep(x,x===t);fails=0;save();draw()}
 catch{if(g===gen&&++fails>3){fails=0;restart()}else await wait(4000)}finally{closing=false}}
function add(y,b,ms){let p=bars[y].at(-1);while(p.t+ms<b.t){p={t:p.t+ms,o:p.c,h:p.c,l:p.c,c:p.c};bars[y].push(p)}bars[y].push(b);if(bars[y].length>WARM+400)bars[y].shift();delete sigc[y]}
setInterval(()=>{if(ready&&ws&&!busy&&!closing&&Date.now()>=st.last+2*TF[st.cfg.tf]+4000)closeBar()},1000);
let busy=false;
async function restart(){if(busy)return;busy=true;const w=ws;ws=null;w?.close();for(let n=0;;n++){net(false,n?'Sin conexión, reintentando':'Conectando con el mercado');try{await sync();break}catch{if(n===1){const virgin=st.acc.every(a=>!a.pos.length&&!a.trades.length);if(virgin){st.cfg.src=st.cfg.src==='coinbase'?'binance':'coinbase';st.last=0;fill();say(`No me responde la fuente de precios. Pruebo con ${SRC[st.cfg.src].n}.`);continue}say('No consigo leer los precios. Comprueba internet o si un bloqueador o VPN los corta.')}await wait(Math.min(30000,2000*2**n))}}busy=false;wsi++;connect()}
setInterval(()=>{if(ws&&Date.now()-lastMsg>30000)restart()},5000);

// ---------- Escena ----------
const NS='http://www.w3.org/2000/svg',art=$('art');let C={},W=0,H=0,arms=[],eye={x:0,y:0},scan=0;
$('coins').innerHTML=SY.map(s=>`<button class="coin" id="k-${s}"><b>${s}</b><span>–</span><br><small></small></button>`).join('');
for(const s of SY)$('k-'+s).onclick=()=>{st.coin=s;save();draw()};
function layout(){W=$('sea').clientWidth;H=$('sea').clientHeight;const n=W<760?4:6;SY.forEach((s,i)=>{const c=i%n,r=i/n|0;const x=W*(c+.5)/n,y=(n===4?56:64)+r*(n===4?84:106)+(n===6?Math.abs(c-2.5)*14:0);C[s]={x,y};const e=$('k-'+s).style;e.left=x+'px';e.top=y+'px'});
 const cx=W/2,cy=H*(n===4?.56:.64),R=n===4?64:92;
 art.setAttribute('viewBox',`0 0 ${W} ${H}`);
 art.innerHTML=`<path d="M0 ${H*.87} Q${W*.25} ${H*.79} ${W*.5} ${H*.87} T${W} ${H*.85} V${H} H0Z" fill="#042322"/><g id="ar" fill="none" stroke-linecap="round"></g>
 <g transform="translate(${cx} ${cy}) scale(${R/92})"><ellipse cy="96" rx="104" ry="16" fill="#042322" opacity=".5"/><path d="M-84 60C-122-30-92-128 0-128S122-30 84 60C60 98-60 98-84 60Z" fill="#ffd257"/><path d="M84 60C122-30 92-128 0-128C62-104 74-20 34 84C58 80 74 74 84 60Z" fill="#eeb233"/><ellipse cx="-42" cy="-84" rx="20" ry="11" fill="#ffe9a8" transform="rotate(-32 -42 -84)"/>
 <circle cx="-34" cy="4" r="25" fill="#fff"/><circle cx="34" cy="4" r="25" fill="#fff"/><g id="pu" fill="#042322"><circle cx="-34" cy="4" r="12"/><circle cx="34" cy="4" r="12"/></g><path d="M-18 46Q0 62 18 46" stroke="#7a5200" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="-62" cy="38" r="10" fill="#ff9d6e"/><circle cx="62" cy="38" r="10" fill="#ff9d6e"/></g>`;
 const g=$('ar');arms=Array.from({length:8},(_,i)=>{const o=document.createElementNS(NS,'path'),l=document.createElementNS(NS,'path');o.setAttribute('stroke-width',R*.24);l.setAttribute('stroke-width',5);l.setAttribute('stroke-dasharray','1 13');g.append(o,l);const sd=i<4?-1:1,j=i<4?3-i:i-4;return{o,l,bx:cx+sd*R*(.18+j*.17),by:cy+R*.62,ix:cx+sd*R*(.55+j*.62),iy:cy+R*(1.35-j*.13),x:cx,y:cy+R,i}});eye.cx=cx;eye.cy=cy}
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;let held=Array(8).fill(null);
function hold(){const a=st.acc[st.sel],o=a.pos.map(p=>p.s);held=held.map(s=>o.includes(s)?s:null);for(const s of o)if(!held.includes(s)){let b=-1,bd=1e9;held.forEach((h,i)=>{if(h)return;const d=Math.abs(arms[i].ix-C[s].x);if(d<bd){bd=d;b=i}});if(b>=0)held[b]=s}}
function frame(now){const a=st.acc[st.sel];for(const m of arms){const s=held[m.i],p=s&&a.pos.find(p=>p.s===s),w=still?0:Math.sin(now/900+m.i*1.3);let tx=m.ix+w*9,ty=m.iy+w*7,col='#ffd257',dot='#c98a14';
  if(p){tx=C[s].x;ty=C[s].y+34;const g=(px[s]??p.e)*(1-st.cfg.slip-st.cfg.fee)>=p.e*(1+st.cfg.fee);col=g?'#74e6b6':'#ff8577';dot='#07302f'}
  const v=still?1:.09;m.x+=(tx-m.x)*v;m.y+=(ty-m.y)*v;const d=`M${m.bx} ${m.by}C${m.bx+(m.ix-m.bx)*1.1} ${m.by+70} ${m.x+(p?(m.ix-m.x)*.35:w*12)} ${m.y+(p?150:26)} ${m.x} ${m.y}`;m.o.setAttribute('d',d);m.l.setAttribute('d',d);m.o.setAttribute('stroke',col);m.l.setAttribute('stroke',dot)}
 const t=C[SY[scan]],dx=t.x-eye.cx,dy=t.y-eye.cy,l=Math.hypot(dx,dy)||1;eye.x+=(dx/l*11-eye.x)*.08;eye.y+=(dy/l*11-eye.y)*.08;$('pu').setAttribute('transform',`translate(${eye.x} ${eye.y})`);requestAnimationFrame(frame)}

// ---------- Interfaz ----------
function draw(){const a=st.acc[st.sel],S=STR[st.sel],eq=equity(a,px),r=stats(a,st.cfg.start,eq);
 $('strats').innerHTML=STR.map((s,i)=>`<button data-i="${i}" id="s-${i}" aria-pressed="${i===st.sel}">${s.n} ${pc(equity(st.acc[i],px)/st.cfg.start-1)}</button>`).join('');
 $('hudn').textContent=`Estrategia ${S.n}, apalancamiento x${st.cfg.lev}`;$('bal').textContent=usd(eq);$('ret').textContent=`${sg(eq-st.cfg.start)} (${pc(r.ret)})`;$('ret').className=cl(eq-st.cfg.start);
 $('stats').innerHTML=[[`${a.pos.length} de ${st.cfg.max}`,'abiertas'],[r.n,'cerradas'],[p0(r.win),'acertadas'],[isFinite(r.pf)?nf(r.pf):r.pf===Infinity?'∞':'–','ganado por cada € perdido'],[p0(r.mdd),'peor caída'],[usd(r.costs),'gastado en costes']].map(x=>`<div><b>${x[0]}</b>${x[1]}</div>`).join('');
 $('rule').textContent=`${S.d} El stop va a ${nf(S.stop,1)} veces el movimiento medio de una vela y el objetivo a ${nf(S.tgt,1)}. Cada stop cuesta como mucho un ${nf(st.cfg.risk*st.cfg.lev*100,1)} % de la cuenta. Si pierde un ${nf(dayStop(st.cfg)*100,0)} % en el día, no abre más hasta el siguiente. En marcha desde el ${tm(st.began)}.${saveOk?'':' Este navegador no deja guardar: si cierras, se pierde.'}`;
 $('pause').textContent=st.paused?'Reanudar entradas':'Pausar entradas';
 $('open').innerHTML=a.pos.length?`<table><tr><th>Moneda<th>Invertido<th>Entrada<th>Stop<th>Objetivo<th>Ahora</tr>${a.pos.map(p=>{const g=p.q*((px[p.s]??p.e)*(1-st.cfg.slip)*(1-st.cfg.fee)-p.e)-p.fee;return`<tr><td>${p.s}<td>${usd(p.q*p.e)}<td>${pr(p.e)}<td>${pr(p.sl)}<td>${pr(p.tp)}<td class="${cl(g)}">${sg(g)}</tr>`}).join('')}</table>`:'<p class="soft" style="padding:12px 0">Ninguna. Espera a que se cumplan las reglas; puede tardar horas.</p>';
 $('closed').innerHTML=a.trades.length?`<table><tr><th>Moneda<th>Salida<th>Motivo<th>Resultado</tr>${a.trades.slice(-8).reverse().map(t=>`<tr><td>${t.s}<td>${tm(t.t)}<td>${t.why}<td class="${cl(t.pnl)}">${sg(t.pnl)}</tr>`).join('')}</table>`:'<p class="soft" style="padding:12px 0">Aquí saldrá cada operación con su resultado.</p>';
 for(const s of SY){const e=$('k-'+s),p=a.pos.find(p=>p.s===s),b=bars[s],n=Math.round(864e5/TF[st.cfg.tf]),ref=b&&b[b.length-1-Math.min(n,b.length-1)]?.c,ch=ref?px[s]/ref-1:NaN;e.children[1].textContent=pr(px[s]);const sm=e.querySelector('small');sm.textContent=b?pc(ch):'sin datos';sm.className=cl(ch);
  const g=p&&(px[s]??p.e)*(1-st.cfg.slip)*(1-st.cfg.fee)>=p.e*(1+st.cfg.fee);e.className='coin'+(p?g?' up':' dn':'')+(s===st.coin?' sel':'')+(SY[scan]===s?' scan':'')}
 hold();candles(a)}
function ctx(cv){const w=cv.clientWidth,h=cv.clientHeight,d=devicePixelRatio||1;cv.width=w*d;cv.height=h*d;cv.style.height=h+'px';const x=cv.getContext('2d');x.scale(d,d);x.font='13px Figtree,system-ui';return[x,w,h]}
function candles(a){const s=st.coin,[x,w,h]=ctx($('candles')),b=[...(bars[s]||[])];if(live[s]&&live[s].t>(b.at(-1)?.t??0))b.push(live[s]);$('ctitle').textContent=s;$('cinfo').textContent=px[s]?`${pr(px[s])} $ · velas de ${st.cfg.tf}`:'';
 const n=Math.max(20,Math.floor((w-70)/9)),v=b.slice(-n);if(!v.length)return;const p=a.pos.find(p=>p.s===s),L=p?[[p.tp,'Objetivo','#74e6b6'],[p.e,'Entrada','#eef7f1'],[p.sl,'Stop','#ff8577']]:[];
 const lo=Math.min(...v.map(k=>k.l),...L.map(l=>l[0])),hi=Math.max(...v.map(k=>k.h),...L.map(l=>l[0])),Y=q=>h-16-(q-lo)/(hi-lo||1)*(h-36);
 v.forEach((k,i)=>{const X=i*9+4;x.fillStyle=k.c>=k.o?'#74e6b6':'#ff8577';x.fillRect(X-.5,Y(k.h),1,Y(k.l)-Y(k.h));x.fillRect(X-3,Math.min(Y(k.o),Y(k.c)),6,Math.max(1,Math.abs(Y(k.o)-Y(k.c))))});
 x.textBaseline='middle';for(const[q,t,c]of L){x.strokeStyle=x.fillStyle=c;x.setLineDash([5,5]);x.beginPath();x.moveTo(0,Y(q));x.lineTo(w-68,Y(q));x.stroke();x.setLineDash([]);x.fillText(t,w-62,Y(q))}
 if(!p){x.fillStyle='#a5c6bf';x.fillText(pr(hi),w-62,Y(hi));x.fillText(pr(lo),w-62,Y(lo))}}
$('strats').onclick=e=>{const i=e.target.dataset?.i;if(i){st.sel=+i;save();draw();$('s-'+i).focus()}};
$('pause').onclick=()=>{st.paused=!st.paused;save();draw()};
$('csv').onclick=()=>{const q=n=>String(n).replace('.',','),r=['Estrategia;Moneda;Entrada;Salida;Precio entrada;Precio salida;Tamaño;Resultado;Motivo'];st.acc.forEach((a,k)=>a.trades.forEach(t=>r.push([STR[k].n,t.s,tm(t.t0),tm(t.t),q(t.e),q(t.x),q((t.q*t.e).toFixed(2)),q(t.pnl.toFixed(4)),t.why].join(';'))));const l=document.createElement('a');l.href=URL.createObjectURL(new Blob(['\ufeff'+r.join('\n')],{type:'text/csv'}));l.download='historial-pulpo.csv';l.click();setTimeout(()=>URL.revokeObjectURL(l.href),5000)};

// ---------- Prueba con el pasado ----------
let last,cache;
async function bt(){const days=+$('days').value,cfg={...st.cfg},ms=TF[cfg.tf],from=Date.now()-days*864e5,src=cfg.src,need=SY.length*Math.ceil((days*864e5/ms+WARM)/SRC[src].size);let n=0;$('run').disabled=true;$('prog').hidden=false;$('prog').value=0;
 try{const id=src+cfg.tf;let hit=cache&&cache.id===id&&cache.from<=from&&Date.now()-cache.at<6e5;if(!hit){const t0=Date.now(),x=await loadAll(src,cfg.tf,from-WARM*ms,()=>{n++;$('prog').value=n/need;const q=Math.ceil((Date.now()-t0)/n*(need-n)/1000);$('btmsg').textContent=`Descargando velas de ${SRC[src].n}: ${Math.min(100,Math.round(n/need*100))} %${n>20&&q>4?`, quedan unos ${q>90?Math.round(q/60)+' min':q+' s'}`:''}`});if(!x.d.BTC)throw 0;cache={id,from,at:Date.now(),...x}}const{d,bad}=cache;$('btmsg').textContent='Calculando…';await wait(30);last=backtest(d,from,ms,cfg);last.lv=[];for(const lev of[1,3,10]){await wait(20);last.lv.push([lev,lev===cfg.lev?last.r:backtest(d,from,ms,{...cfg,lev}).r])}
  $('btmsg').textContent=`${days} días, velas de ${cfg.tf}, ${Object.keys(d).length} monedas, precios de ${SRC[src].n}, x${cfg.lev}.${bad.length?' Faltan: '+bad.join(', ')+'.':''}`;results()}
 catch{$('btmsg').textContent='No he podido descargar el historial. Prueba otra vez en un minuto.'}
 $('run').disabled=false;$('prog').hidden=true}
function results(){const L=last;$('btc').hidden=false;
 $('res').innerHTML=L.r.map((r,k)=>{const T=[['Al menos 100 operaciones',r.n>=100,r.n],['Gana 1,30 € o más por cada € perdido',r.pf>=1.3,isFinite(r.pf)?nf(r.pf):'–'],['Peor caída, 15 % o menos',r.mdd<=.15,p0(r.mdd)],['Gana en ambas mitades',r.h1>0&&r.h2>0,`${pc(r.h1)} / ${pc(r.h2)}`],['Mejor que comprar BTC y esperar',r.ret>L.holdRet,pc(L.holdRet)]],ok=T.filter(t=>t[1]).length;
  return`<section><h3 style="color:${STR[k].c}">${STR[k].n}</h3><div class="big ${cl(r.ret)}">${pc(r.ret)}</div><p>${ok===5?'Supera el filtro. Toca confirmarlo en directo.':`No supera el filtro: cumple ${ok} de 5.`}</p><ul>${T.map(t=>`<li><span>${t[1]?'✓':'✗'} ${t[0]}</span><span class="${t[1]?'win':'loss'}">${t[2]}</span></li>`).join('')}</ul><p style="margin-bottom:8px">Según el apalancamiento: ${L.lv.map(([v,q])=>`x${v} <b class="${cl(q[k].ret)}">${pc(q[k].ret)}</b>`).join(', ')}</p><p class="soft">Acierta ${p0(r.win)}. Costes: ${usd(r.costs)}.</p></section>`}).join('');curves()}
function curves(){if(!last)return;const[x,w,h]=ctx($('btc')),A=[{c:'#a5c6bf',n:'BTC',d:last.hold},...last.r.map((r,k)=>({c:STR[k].c,n:STR[k].n,d:r.curve}))];const all=A.flatMap(s=>s.d.filter((_,i)=>i%Math.ceil(s.d.length/600)===0||i===s.d.length-1).map(p=>p[1])),lo=Math.min(...all),hi=Math.max(...all),R=80,Y=v=>h-14-(v-lo)/(hi-lo||1)*(h-28);
 x.strokeStyle='#1d4f4c';x.beginPath();x.moveTo(0,Y(st.cfg.start));x.lineTo(w-R,Y(st.cfg.start));x.stroke();x.lineWidth=2.5;x.lineJoin='round';
 const tags=A.map(s=>{const k=Math.ceil(s.d.length/600),D=s.d.filter((_,i)=>i%k===0||i===s.d.length-1);x.strokeStyle=s.c;x.beginPath();D.forEach((p,i)=>x.lineTo(i/(D.length-1||1)*(w-R),Y(p[1])));x.stroke();return{...s,y:Y(D.at(-1)[1])}}).sort((a,b)=>a.y-b.y);
 for(let i=1;i<tags.length;i++)tags[i].y=Math.max(tags[i].y,tags[i-1].y+17);const over=tags.at(-1).y-(h-8);if(over>0)tags.forEach((t,i)=>t.y=Math.min(t.y,h-8-17*(tags.length-1-i)));x.textBaseline='middle';for(const t of tags){x.fillStyle=t.c;x.fillText(t.n,w-R+8,t.y)}}
$('run').onclick=bt;

// ---------- Ajustes ----------
function fill(){const c=st.cfg,r=v=>+(v*100).toFixed(4);$('c-src').value=c.src;$('c-start').value=c.start;$('c-lev').value=c.lev;$('c-fund').value=r(c.fund);$('c-tf').value=c.tf;$('c-risk').value=r(c.risk);$('c-max').value=c.max;$('c-fee').value=r(c.fee);$('c-slip').value=r(c.slip)}
$('apply').onclick=async()=>{if(busy){$('cfgmsg').textContent='Espera a que termine de conectar.';return}const v=i=>parseFloat($('c-'+i).value),c={src:$('c-src').value,lev:+$('c-lev').value,fund:v('fund')/100,start:v('start'),tf:$('c-tf').value,risk:v('risk')/100,max:Math.round(v('max')),fee:v('fee')/100,slip:v('slip')/100};
 if(!(c.start>=20&&c.fund>=0&&c.fund<=.01&&c.risk>=.001&&c.risk<=.1&&c.max>=1&&c.max<=8&&c.fee>=0&&c.fee<=.02&&c.slip>=0&&c.slip<=.02)){$('cfgmsg').textContent='Revisa los números: alguno está fuera de rango.';return}
 if(st.acc.some(a=>a.trades.length||a.pos.length)&&!confirm('Se borrarán las tres cuentas en directo. ¿Seguir?'))return;
 Object.assign(st,{cfg:c,acc:STR.map(()=>newAcc(c)),last:0,began:Date.now()});live={};bars={};px={};save();$('cfgmsg').textContent='Hecho. Empieza de cero.';await restart();draw()};

fill();layout();draw();requestAnimationFrame(frame);
const ro=new ResizeObserver(()=>{layout();draw();curves()});ro.observe($('sea'));
setInterval(()=>{scan=(scan+1)%SY.length;draw()},1000);
(async()=>{await restart();say(st.acc[st.sel].pos.length?'Sigo con las operaciones abiertas.':'Estoy vigilando 12 monedas. Compro solo cuando se cumplen las reglas.');if(W>=760)bt();else $('btmsg').textContent='Descarga varios megas: mejor con wifi.'})();
}
