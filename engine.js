// ---------- Motor: lo usan igual el directo y la prueba con el pasado ----------
const STR=[
 {n:'Ruptura',stop:2,tgt:3,c:'#ffd257',d:'Compra cuando el precio supera su máximo de las últimas 20 velas y la tendencia es alcista.'},
 {n:'Rebote',stop:1.5,tgt:2,c:'#8fd0ff',d:'Compra cuando una moneda en tendencia alcista ha caído demasiado rápido y empieza a girarse.'},
 {n:'Cruce',stop:1.5,tgt:2.5,c:'#f3a6d8',d:'Compra cuando la media rápida (9 velas) cruza por encima de la lenta (21) en tendencia alcista.'}];
const WARM=600,dayStop=c=>Math.min(.5,.03*c.lev); // el freno diario crece con el apalancamiento
const TF={'1m':6e4,'5m':3e5,'15m':9e5,'1h':36e5};
function ema(a,n){const k=2/(n+1),r=[];let e=a[0];for(const x of a){e+=k*(x-e);r.push(e)}return r}
function signals(b){ // b: velas cerradas [{t,o,h,l,c}]
 const c=b.map(x=>x.c),e9=ema(c,9),e21=ema(c,21),e50=ema(c,50),e200=ema(c,200),atr=[],rsi=[],s=[[],[],[]];let A=0,g=0,l=0;
 for(let i=0;i<b.length;i++){const p=i?c[i-1]:b[i].o,tr=Math.max(b[i].h-b[i].l,Math.abs(b[i].h-p),Math.abs(b[i].l-p)),d=c[i]-p;
  A=i?A+(tr-A)/14:tr;g+=(Math.max(d,0)-g)/14;l+=(Math.max(-d,0)-l)/14;atr.push(A);rsi.push(l?100-100/(1+g/l):g?100:50);
  if(i<200){s.forEach(x=>x.push(false));continue}
  let hi=-Infinity;for(let j=i-20;j<i;j++)hi=Math.max(hi,b[j].h);
  s[0].push(c[i]>hi&&e50[i]>e200[i]);
  s[1].push(rsi[i-1]<30&&rsi[i]>=30&&e50[i]>e200[i]);
  s[2].push(e9[i-1]<=e21[i-1]&&e9[i]>e21[i]&&c[i]>e200[i])}
 return{s,atr}}
const newAcc=(cfg)=>({cash:cfg.start,pos:[],trades:[],curve:[],peak:cfg.start,mdd:0,costs:0,day:0,dayEq:cfg.start,lt:0,fund:0});
const owed=(a,px)=>a.pos.reduce((s,p)=>s+p.q*(px[p.s]??p.e),0);
// Liquidación: si lo que queda no cubre el 1 % de lo abierto, se cierra todo
function liquidate(a,px,t,cfg){if(!a.pos.length||equity(a,px)>.01*owed(a,px))return[];return[...a.pos].map(p=>close(a,p,px[p.s]??p.e,t,'Liquidación',cfg))}
const equity=(a,px)=>a.cash+a.pos.reduce((s,p)=>s+p.q*(px[p.s]??p.e),0);
function close(a,p,raw,t,why,cfg){const px=raw*(1-cfg.slip),fee=px*p.q*cfg.fee,pnl=p.q*(px-p.e)-fee-p.fee;
 a.cash+=px*p.q-fee;a.costs+=fee+(raw-px)*p.q;a.pos.splice(a.pos.indexOf(p),1);const tr={s:p.s,t0:p.t,t,e:p.e,x:px,q:p.q,pnl,why};a.trades.push(tr);return tr}
function mark(a,px,t){const e=equity(a,px);a.peak=Math.max(a.peak,e);a.mdd=Math.max(a.mdd,1-e/a.peak);const d=Math.floor(t/864e5);if(d!==a.day){a.day=d;a.dayEq=e}return e}
// t = cierre de la vela. bars: {sym:vela}. sig: [{s,atr}]. px: último precio conocido
function step(a,k,t,bars,sig,px,cfg,canEnter=true){const ev=[];
 if(a.lt&&a.cash<0){const f=-a.cash*cfg.fund*(t-a.lt)/864e5;a.cash-=f;a.costs+=f;a.fund+=f}a.lt=t; // interés de lo prestado
 for(const p of[...a.pos]){const b=bars[p.s];if(!b||b.t<p.t)continue;
  if(b.l<=p.sl)ev.push(close(a,p,Math.min(b.o,p.sl),t,'Stop',cfg)); // si toca ambos, cuenta el peor caso
  else if(b.h>=p.tp)ev.push(close(a,p,p.tp,t,'Objetivo',cfg))}
 ev.push(...liquidate(a,px,t,cfg));
 let eq=mark(a,px,t);
 if(canEnter&&eq>cfg.start*.02&&eq>a.dayEq*(1-dayStop(cfg)))for(const g of sig){
  if(a.pos.length>=cfg.max)break;if(a.pos.some(p=>p.s===g.s))continue;
  const e=px[g.s]*(1+cfg.slip),sd=STR[k].stop*g.atr,td=STR[k].tgt*g.atr,rt=2*(cfg.fee+cfg.slip);
  if(!(sd>0)||sd>=e||td/e<2*rt)continue; // el objetivo debe valer al menos el doble que los costes
  const q=Math.min(eq*cfg.risk*cfg.lev/(sd+e*rt),eq*cfg.lev/cfg.max/(e*(1+cfg.fee)),(eq*cfg.lev-owed(a,px))/(e*(1+cfg.fee)));if(q*e<1)continue;
  const fee=q*e*cfg.fee;a.cash-=q*e+fee;a.costs+=fee+q*(e-px[g.s]);const p={s:g.s,t,e,q,sl:e-sd,tp:e+td,fee};a.pos.push(p);ev.push({...p,buy:1})}
 a.curve.push([t,mark(a,px,t)]);return ev}
function stats(a,start,now){const w=a.trades.filter(x=>x.pnl>0),gw=w.reduce((s,x)=>s+x.pnl,0),gl=a.trades.reduce((s,x)=>s-Math.min(0,x.pnl),0);
 return{n:a.trades.length,win:a.trades.length?w.length/a.trades.length:NaN,pf:gl?gw/gl:gw?Infinity:NaN,ret:now/start-1,mdd:a.mdd,costs:a.costs}}
function backtest(data,from,tf,cfg){ // data: {sym:[velas cerradas]}
 const syms=Object.keys(data),S={},ix={},times=new Set();
 for(const s of syms){S[s]=signals(data[s]);ix[s]=0;for(const b of data[s])if(b.t>=from)times.add(b.t)}
 const ts=[...times].sort((a,b)=>a-b),acc=STR.map(()=>newAcc(cfg)),px={},hold=[];let c0;
 for(const t of ts){const bars={},sg=[[],[],[]];
  for(const s of syms){const d=data[s];while(ix[s]<d.length&&d[ix[s]].t<t)ix[s]++;const i=ix[s],b=d[i];if(!b||b.t!==t)continue;bars[s]=b;px[s]=b.c;for(let k=0;k<3;k++)if(S[s].s[k][i])sg[k].push({s,atr:S[s].atr[i]})}
  if(px.BTC){c0??=px.BTC;hold.push([t+tf,cfg.start*px.BTC/c0])}
  acc.forEach((a,k)=>step(a,k,t+tf,bars,sg[k],px,cfg))}
 return{hold,holdRet:hold.length?hold.at(-1)[1]/cfg.start-1:NaN,r:acc.map(a=>{const c=a.curve,m=c[c.length>>1]?.[1]??cfg.start,e=c.at(-1)?.[1]??cfg.start;return{...stats(a,cfg.start,e),h1:m/cfg.start-1,h2:e/m-1,curve:c}})}}
