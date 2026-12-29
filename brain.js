// Cerebro de los agentes. Se usa igual en directo, en acelerado y en las tandas.
const P={zm:1.5,zr:2.4,vol:1.3,flow:.55,tp:2,sl:1.1,tr:.8},LEV=[1,2,3,5,10];
const HS=[20,45,90,180,360,720],N=4096,M=N-1;
const TAC=['Impulso','Rebote','Ruptura'];
const PACE=[{n:'Selectivo',g:4,min:0},{n:'Normal',g:3,min:-9},{n:'A tope',g:2,min:-9}];
// Decide si una operación abierta se cierra. g = recorrido a favor, u = movimiento normal de esa moneda
function exitWhy(p,c,t){const g=p.d*Math.log(c/p.m);p.pk=Math.max(p.pk,g);
 if(g>=P.tp*p.u)return'Objetivo';if(g<=-P.sl*p.u)return'Corta pérdida';
 if(p.pk>=Math.max(1.1*p.u,p.rt+P.tr*p.u)&&g<=p.pk-P.tr*p.u)return'Asegura ganancia';if(t-p.t>=2*p.H)return'Tiempo'}
class Agent{
 constructor(s,spread,cfg){Object.assign(this,{s,cfg,rt:2*cfg.fee+spread,sp:spread,i:-1,var:0,H:0,sig:0,heat:0,best:0,cool:0,txt:'Calentando'});
  this.c=new Float64Array(N);this.V=new Float64Array(N);this.B=new Float64Array(N);this.sh=TAC.map(()=>({p:null,score:0,n:0}))}
 lev(){if(this.cfg.lev)return this.cfg.lev;const x=this.sh[this.best],f=x.n<3?.8:x.score>.2?1.6:x.score>0?1.2:.6,r=.01*f*this.cfg.max/(P.sl*this.u+this.rt);return LEV.findLast(l=>l<=r)||1} at(a,k){return a[(this.i-k)&M]}
 bar(b){const i=++this.i;this.c[i&M]=b.c;this.V[i&M]=(i?this.V[(i-1)&M]:0)+b.v;this.B[i&M]=(i?this.B[(i-1)&M]:0)+b.b;
  if(i>=10){const r=Math.log(b.c/this.at(this.c,10)),q=r*r/10;this.var+=(q-this.var)/Math.min(600,i-9)}
  this.sig=0;if(i<300)return;
  const sd=Math.sqrt(this.var),pace=PACE[this.cfg.pace],need=pace.g*this.rt;
  let H=HS.find(h=>P.tp*sd*Math.sqrt(h)>=need&&h*2<i);if(!sd)H=0;this.H=H||0;
  for(const k in this.sh){const x=this.sh[k];if(!x.p)continue;if(exitWhy(x.p,b.c,b.t)){const net=x.p.d*Math.log(b.c/x.p.m)-this.rt;x.score=x.score*.85+.15*net/x.p.u;x.n++;x.p=null}}
  if(!H){this.heat=0;this.txt='Mercado parado';return}
  const u=sd*Math.sqrt(H),c=b.c,z=Math.log(c/this.at(this.c,H))/u,vh=this.at(this.V,0)-this.at(this.V,H),L=Math.min(1800,i),vr=vh/H/((this.at(this.V,0)-this.at(this.V,L))/L||1),fl=vh?(this.at(this.B,0)-this.at(this.B,H))/vh:.5;
  const S=[0,0,0],q=H>>2,rq=Math.log(c/this.at(this.c,q))/(sd*Math.sqrt(q));
  if(vr>P.vol){if(z>P.zm&&fl>P.flow)S[0]=1;else if(z<-P.zm&&fl<1-P.flow)S[0]=-1}
  if(z<-P.zr&&rq>.3)S[1]=1;else if(z>P.zr&&rq<-.3)S[1]=-1;
  if(vr>P.vol*1.2&&Math.abs(z)>.8){const W=Math.min(2*H,i-2,N-8);let hi=0,lo=1/0;for(let k=3;k<=W;k++){const x=this.at(this.c,k);if(x>hi)hi=x;if(x<lo)lo=x}if(c>hi&&fl>.5)S[2]=1;else if(c<lo&&fl<.5)S[2]=-1}
  for(const k in S)if(S[k]&&!this.sh[k].p)this.sh[k].p={d:S[k],m:c,u,H,t:b.t,pk:0,rt:this.rt};
  // usa la táctica que mejor le está funcionando en su moneda
  const f=this.cfg.force,fire=pace.min<0&&S.some(Boolean);this.best=f??this.sh.reduce((m,x,k)=>(!fire||S[k])&&(m<0||x.score>this.sh[m].score)?+k:m,-1);
  this.z=z;this.u=u;this.heat=Math.min(1,Math.abs(z)/(this.best==1?P.zr:P.zm)*(this.best==1?1:Math.min(1,.5+vr/P.vol/2)));
  const x=this.sh[this.best];this.txt=x.score<=pace.min&&pace.min>=0?'No lo ve claro':'Buscando';
  if(b.t>=this.cool&&(pace.min<0||(x.score>0&&x.n>=3)))this.sig=S[this.best]}}
class Sim{
 constructor(cfg,t0){Object.assign(this,{cfg,t0,t1:t0+cfg.dur,cash:cfg.start,pos:{},trades:[],curve:[[t0,cfg.start]],fees:0,peak:cfg.start,mdd:0,done:''})}
 eq(px){let e=this.cash;for(const s in this.pos){const p=this.pos[s];e+=p.d*p.q*((px[s]??p.e)-p.e)}return e}
 shut(s,x,t,why){const p=this.pos[s],fee=p.q*x*this.cfg.fee,g=Math.max(-p.mg,p.d*p.q*(x-p.e));this.cash+=g-fee;this.fees+=fee;delete this.pos[s];const tr={s,d:p.d,e:p.e,x,t0:p.t,t,v:p.q*p.e,pnl:g-fee-p.fee,why,k:p.k,lev:p.lev};if(tr.pnl<0&&(why=='Objetivo'||why=='Asegura ganancia'))tr.why='Se giró al vender';this.trades.push(tr);return tr}
 // quote(s) da los precios reales de compra y venta
 step(t,ag,px,quote){const ev=[],c=this.cfg;if(this.done)return ev;
  for(const s in this.pos){const p=this.pos[s],a=ag[s];if(!a)continue;const lost=p.d*(px[s]/p.e-1)*p.lev<=-.9,why=lost?'Liquidada':exitWhy(p,px[s],t);
   if(why){const q=quote(s);ev.push(this.shut(s,p.d>0?q[0]:q[1],t,why));a.cool=t+Math.max(5,p.H>>2)}}
  let e=this.eq(px);const end=t>=this.t1?'Fin del tiempo':e<=c.start*(1-c.brake)?'Freno':'';
  if(end){for(const s in this.pos){const q=quote(s);ev.push(this.shut(s,this.pos[s].d>0?q[0]:q[1],t,end))}this.done=end}
  else for(const s in ag){const a=ag[s];if(!a.sig||this.pos[s])continue;if(Object.keys(this.pos).length>=c.max)break;
   const q=quote(s),x=a.sig>0?q[1]:q[0],lev=a.lev(),mg=e/c.max*.98,v=mg*lev,n=v/x,fee=v*c.fee;this.cash-=fee;this.fees+=fee;
   const p=this.pos[s]={s,d:a.sig,q:n,e:x,m:px[s],u:a.u,H:a.H,t,pk:0,rt:a.rt,lev,mg,fee,k:a.best};ev.push({...p,open:1})}
  e=this.eq(px);this.peak=Math.max(this.peak,e);this.mdd=Math.max(this.mdd,1-e/this.peak);
  if(t-this.curve.at(-1)[0]>=Math.max(1,c.dur/900)||this.done)this.curve.push([t,e]);return ev}
 sum(px){const e=this.eq(px),n=this.trades.length,w=this.trades.filter(x=>x.pnl>0).length;const flat=this.trades.reduce((m,x)=>m+x.pnl/x.lev,0)/this.cfg.start,lv=n?this.trades.reduce((m,x)=>m+x.lev,0)/n:0;return{flat,lv,e,ret:e/this.cfg.start-1,n,win:n?w/n:0,fees:this.fees,raw:(e+this.fees)/this.cfg.start-1,mdd:this.mdd}}}
// Simulación entera de golpe sobre datos ya descargados: data[s] = velas de 1 s desde el segundo from
function runAll(data,spread,cfg,from,warm){const ag={},px={},S=Object.keys(data),n=Math.min(...S.map(s=>data[s].length));for(const s of S)ag[s]=new Agent(s,spread[s],cfg);
 const sim=new Sim(cfg,from+warm),q=s=>[px[s]*(1-spread[s]/2),px[s]*(1+spread[s]/2)];
 for(let i=0;i<n&&!sim.done;i++){for(const s of S){const b=data[s][i];px[s]=b.c;ag[s].bar(b)}if(i>=warm)sim.step(from+i,ag,px,q)}
 return sim.sum(px)}
