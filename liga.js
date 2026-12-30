// Liga de agentes. K[s]={o,h,l,c,v} por horas. Decide con la hora cerrada y opera en la apertura siguiente
const HR=36e5,CF=.0015,OLAS=[1.5,3,6,10];
function ready(k,H){let a=0;while(a<H&&!k.c[a])a++;let z=H-1;while(z>a&&!k.c[z])z--;for(let i=a+1;i<H;i++)if(!k.c[i])k.o[i]=k.h[i]=k.l[i]=k.c[i]=k.c[i-1];const P=new Float64Array(H+1);P.set(k.o);P[H]=k.c[H-1];const atr=new Float64Array(H),vr=new Float64Array(H);let t=0,s=0;for(let i=a;i<H;i++){t+=((k.h[i]-k.l[i])/k.c[i]-t)/Math.min(i-a+1,48);atr[i]=t;if(i-a>=168){vr[i]=k.v[i]/(s/168||1);s-=k.v[i-168]}s+=k.v[i]}return Object.assign(k,{a,z,P,atr,vr})}
const inn=(k,j)=>j>k.a+168&&j<=k.z;
// ola: +1 mientras sube, -1 desde que se gira n rangos
function ola(k,n,H){const d=new Int8Array(H);let s=1,e=k.c[k.a];for(let i=k.a;i<H;i++){const c=k.c[i],w=Math.max(.002,n*k.atr[i]);if(s>0){if(c>e)e=c;else if(c<e*(1-w)){s=-1;e=c}}else{if(c<e)e=c;else if(c>e*(1+w)){s=1;e=c}}d[i]=s}return d}
// surfista: reparte entre las monedas de el(j). n fijo, o aprende cada dia la ola que mejor fue en 30 dias
function surf(K,el,t0,H,n,fee=CF,cash=300,lev=1){const S=Object.keys(K),D={},G={};for(const s of S){const k=K[s];D[s]=OLAS.map(x=>ola(k,x,H));if(!n)G[s]=D[s].map(d=>{const g=new Float64Array(H+1);for(let j=k.a+2;j<H;j++)g[j+1]=g[j]+d[j-1]*(k.P[j+1]/k.P[j]-1)-Math.abs(d[j-1]-d[j-2])*(k.fee??fee);return g})}
 const E=[cash],ev=[],cur={};let e=cash,f=0,pick={};const at={};
 for(let j=t0;j<H;j++){const L=el(j),q=L.length||1;let r=0;if(!n&&((j-t0)%24===0))for(const s of L){let b=-1,m=0;OLAS.forEach((_,i)=>{const g=G[s][i][j]-G[s][i][Math.max(0,j-720)];if(g>m){m=g;b=i}});pick[s]=b}
  for(const s of new Set([...Object.keys(cur),...L])){const k=K[s],fe=k.fee??fee,i=n?OLAS.indexOf(n):pick[s]??-1,w=L.includes(s)&&inn(k,j)&&i>=0?D[s][i][j-1]:0,p=cur[s]||0;if(w!==p){const x=Math.abs(w-p)/q*lev;r-=x*fe;f+=x*fe*e;if(p){const o=at[s];ev.push({j,s,d:p,x:1,pnl:(p*(k.P[j]/o.p-1)-2*fe)*o.e,h:j-o.j})}if(w){at[s]={p:k.P[j],j,e:e/q*lev};ev.push({j,s,d:w,v:e/q*lev})}if(w)cur[s]=w;else delete cur[s]}if(w)r+=w*(k.P[j+1]/k.P[j]-1)/q*lev}
  e*=1+r;if(e<cash*.2){E.push(0);return{E,ev,f,dead:j,open:[]}}E.push(e)}
 return{E,ev,f,open:Object.keys(cur).map(s=>({s,d:cur[s],v:e/(el(H-1).length||1)*lev,p:at[s].p}))}}
// cazador: rompe el maximo o minimo de L horas, sale cuando se gira k rangos. rand: entra al azar
function caza(K,el,t0,H,{d,L,k:kk,slots=3,size=0,rand=0,ok=()=>1},fee=CF,cash=300){const fe=s=>K[s].fee??fee,E=[cash],ev=[];let c=cash,f=0,pos=[],sd=t0+7;const rn=()=>{sd=(Math.imul(sd,1664525)+1013904223)>>>0;return sd/4294967296},val=j=>c+pos.reduce((m,p)=>m+p.d*p.v*(K[p.s].P[j]/p.p-1),0);
 for(let j=t0;j<H;j++){for(const p of[...pos]){const k=K[p.s],x=k.c[j-1];if(j-1>=p.j){p.b=p.d>0?Math.max(p.b,x):Math.min(p.b,x)}if(p.d*(x/p.b-1)<-p.w||j-p.j>=720||j>k.z){const g=p.d*p.v*(k.P[j]/p.p-1)-p.v*fe(p.s);c+=g;f+=p.v*fe(p.s);ev.push({j,s:p.s,d:p.d,x:1,pnl:g-p.v*fe(p.s),h:j-p.j});pos.splice(pos.indexOf(p),1)}}
  if(pos.length<slots&&ok(j)){const T=[];for(const s of el(j)){const k=K[s];if(!inn(k,j)||pos.some(p=>p.s===s))continue;if(rand){if(rn()<.004)T.push([s,rn()<.5?1:-1,rn()]);continue}let hi=0,lo=1/0;for(let m=j-1-L;m<j-1;m++){const x=k.c[m];if(x>hi)hi=x;if(x<lo)lo=x}if(d>0?k.c[j-1]>hi:k.c[j-1]<lo)T.push([s,d,k.vr[j-1]])}
   T.sort((a,b)=>b[2]-a[2]);for(const[s,dd]of T.slice(0,slots-pos.length)){const k=K[s],v=size||val(j)/slots;if(v<=0||val(j)<cash*.2)break;c-=v*fe(s);f+=v*fe(s);pos.push({s,d:dd,v,p:k.P[j],b:k.P[j],j,w:kk*k.atr[j-1]});ev.push({j,s,d:dd,v})}}
  const low=c+pos.reduce((m,p)=>m+p.d*p.v*((p.d>0?K[p.s].l[j]:K[p.s].h[j])/p.p-1),0);if(low<=0){while(E.length<=H-t0)E.push(0);return{E,ev,f,dead:j,open:[]}}E.push(val(j+1))}
 return{E,ev,f,open:pos}}
const tally=r=>{const x=r.ev.filter(e=>e.x),w=x.filter(e=>e.pnl>0);return{n:x.length,win:w.length/(x.length||1),fee:r.f}};
// MACD 12 26 9. a: linea azul, b: linea naranja, d: +1 si la azul va por encima
function macd(c){const n=c.length,A=new Float64Array(n),B=new Float64Array(n),d=new Int8Array(n);let x=c[0],y=c[0],s=0;for(let i=1;i<n;i++){x+=(c[i]-x)*2/13;y+=(c[i]-y)*2/27;A[i]=x-y;s+=(A[i]-s)*.2;B[i]=s;d[i]=i<40?0:A[i]>s?1:-1}return{a:A,b:B,d}}
// cruce: velas de 5 minutos {t,o,c}. Compra cuando la azul cruza hacia arriba y vende cuando cruza hacia abajo
function cruce(K5,T0,cash=300){const S=Object.keys(K5),m=cash/S.length,E=[],ev=[],open=[];let f=0,last=0;for(const s of S){const{t,o,c,fee}=K5[s],d=macd(c).d;let e=m,q=0,p=0,at=0,h=0;for(let i=1;i<t.length;i++){if(t[i]<T0)continue;if(t[i]%HR===0)E[h]=(E[h++]||0)+e+(q?e*(o[i]/p-1):0);const w=d[i-1]>0;if(w&&!q&&(i>0&&d[i-2]<0)){f+=e*fee;e*=1-fee;q=1;p=o[i];at=t[i];ev.push({t:t[i],s,d:1,v:e})}else if(!w&&q){const g=e*(o[i]/p-1),k=(e+g)*fee;f+=k;e+=g-k;q=0;ev.push({t:t[i],s,d:1,x:1,pnl:g-2*k,h:(t[i]-at)/HR})}}const z=c.at(-1),v=q?e*z/p:e;last+=v;if(q)open.push({s,d:1,v,p,c:z})}E.push(last);return{E,ev,f,open}}
