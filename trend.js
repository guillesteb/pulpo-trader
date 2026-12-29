// Director de tendencia. Datos diarios: M[s]={o,c,v} con 0 donde no hay vela. Decide con el cierre de ayer y opera en la apertura siguiente
const KS=[10,20,30,60,90],mean=a=>a.reduce((x,y)=>x+y,0)/(a.length||1);
function split(M,N){const q=Object.keys(M);while(q.length){const s=q.shift(),m=M[s];let on=0,g=0;for(let i=0;i<N;i++){if(m.c[i]){if(on&&g>2){const x=M[s+'~']={o:new Float64Array(N),c:new Float64Array(N),v:new Float64Array(N)};for(let j=i;j<N;j++)for(const k of'ocv'){x[k][j]=m[k][j];m[k][j]=0}q.push(s+'~');break}on=1;g=0}else g++}}} function prep(M,N){split(M,N);const F={};for(const s in M){const m=M[s];let a=0;while(a<N&&!m.c[a])a++;let z=N-1;while(z>a&&!m.c[z])z--;if(z-a<100)continue;for(let i=a+1;i<=z;i++)if(!m.c[i])m.o[i]=m.c[i]=m.c[i-1];
  const vol=new Float64Array(N),liq=new Float64Array(N),sig=KS.map(()=>new Uint8Array(N)),stop=KS.map(()=>0);let vv=0,lq=0;
  for(let i=a;i<=z;i++){if(i>a){const r=Math.log(m.c[i]/m.c[i-1]);vv+=(r*r-vv)/Math.min(i-a,45)}lq+=m.v[i]-(i-30>=a?m.v[i-30]:0);vol[i]=Math.sqrt(vv*365);liq[i]=i-a>=30?lq:0;
   KS.forEach((K,k)=>{if(i-a<K)return;let hi=0,lo=1/0;for(let j=i-K+1;j<=i;j++){if(m.c[j]>hi)hi=m.c[j];if(m.c[j]<lo)lo=m.c[j]}const mid=(hi+lo)/2;if(sig[k][i-1]){stop[k]=Math.max(stop[k],mid);sig[k][i]=m.c[i]>=stop[k]?1:0}else if(m.c[i]>=hi){sig[k][i]=1;stop[k]=mid}})}
  F[s]={...m,a,z,vol,liq,sig}}return F}
const uni=(F,t,n)=>Object.keys(F).filter(s=>F[s].z>=t&&t-F[s].a>=90&&F[s].liq[t]>0).sort((x,y)=>F[y].liq[t]-F[x].liq[t]).slice(0,n);
const ret=(f,t,L)=>t-L>=f.a?f.c[t]/f.c[t-L]-1:-9;
// objetivos: pesos por moneda según la estrategia
const STR={
 'BTC aguantar':(F,t)=>({BTCUSDT:1}),
 'Top20 a partes iguales':(F,t)=>{const U=uni(F,t,20);return Object.fromEntries(U.map(s=>[s,1/U.length]))},
 'Donchian top20':(F,t)=>don(F,t,20,.25,1),
 'Donchian top20 +riesgo':(F,t)=>don(F,t,20,.5,1),
 'Donchian top10':(F,t)=>don(F,t,10,.25,1),
 'Donchian BTC ETH':(F,t)=>{const w={};for(const s of['BTCUSDT','ETHUSDT']){const f=F[s];if(f&&t-f.a>=90)w[s]=.5*mean(f.sig.map(x=>x[t]))*Math.min(1,.5/f.vol[t])}return w},
 'Media 50 top20':(F,t)=>{const U=uni(F,t,20),w={};for(const s of U){const f=F[s];let m=0;for(let j=0;j<50;j++)m+=f.c[t-j];if(f.c[t]>m/50)w[s]=1/20*Math.min(1,.5/f.vol[t]*1)}return w},
 'Fuerza 7d top5':(F,t)=>xs(F,t,7),'Fuerza 28d top5':(F,t)=>xs(F,t,28),
 'Fuerza 28d + filtro BTC':(F,t)=>{const b=F.BTCUSDT;let m=0;for(let j=0;j<50;j++)m+=b.c[t-j];return b.c[t]>m/50?xs(F,t,28):{}},
 'Rebote 1d top5':(F,t)=>xs(F,t,1,-1)
};
function don(F,t,n,target,cap){const w={};let S=0;for(const s of uni(F,t,n)){const f=F[s],x=mean(f.sig.map(q=>q[t]))*Math.min(1,target/f.vol[t]*2)/n*(target>.3?2:1);if(x){w[s]=x;S+=x}}if(S>cap)for(const s in w)w[s]*=cap/S;return w}
function xs(F,t,L,d=1){const U=uni(F,t,20).map(s=>[s,d*ret(F[s],t,L)]).sort((a,b)=>b[1]-a[1]).slice(0,5),w={};for(const[s,r]of U)if(d<0||r>0)w[s]=.2;return w}
const WEEK=/Fuerza|partes/;
function run(F,name,t0,t1,cost=.0015,lev=1){let eq=1,W={};const E=[1],T=[];let turn=0,n=0;for(let t=t0;t<t1;t++){ // t = cierre de decisión; opera en o[t+1], vale hasta o[t+2]
  let w=!WEEK.test(name)||t%7===0||t===t0?STR[name](F,t):null;
  if(w){const N={};for(const s of new Set([...Object.keys(W),...Object.keys(w)])){const a=W[s]||0,b=(w[s]||0)*lev,f=F[s];if(b&&f.z<t+1)continue;N[s]=b&&Math.abs(a-b)<.2*b?a:b;const d=Math.abs(N[s]-a);if(d>1e-9){turn+=d;eq*=1-d*cost;n++}if(!N[s])delete N[s]}W=N}
  let r=0;for(const s in W){const f=F[s],p=f.o[t+1]||f.c[Math.min(t+1,f.z)],q=t+2<=f.z?f.o[t+2]:f.c[f.z],x=q/p-1;r+=W[s]*x;W[s]*=1+x}if(r<=-1)return{eq:0,E,n};for(const s in W)W[s]/=1+r;eq*=1+r;E.push(eq)}
 const R=E.slice(1).map((e,i)=>e/E[i]-1),m=mean(R),sd=Math.sqrt(mean(R.map(x=>(x-m)**2)));let pk=0,dd=0;for(const e of E){pk=Math.max(pk,e);dd=Math.max(dd,1-e/pk)}
 return{eq,E,n,dd,cagr:eq**(365/R.length)-1,sh:m/sd*Math.sqrt(365),turn:turn/(R.length/365),W}}
