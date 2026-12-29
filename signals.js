// Biblioteca de señales. Trabaja con ln del precio; el corto es la misma señal con la gráfica del revés
const ema=(a,n)=>{const r=new Float64Array(a.length),k=2/(n+1);r[0]=a[0];for(let i=1;i<a.length;i++)r[i]=r[i-1]+k*(a[i]-r[i-1]);return r};
function ind(m){const c=m.c,n=c.length,e12=ema(c,12),e26=ema(c,26),mc=c.map((_,i)=>e12[i]-e26[i]),sg=ema(mc,9),mid=new Float64Array(n),sd=new Float64Array(n),rsi=new Float64Array(n).fill(50),rs2=new Float64Array(n).fill(50),va=new Float64Array(n);let s=0,q=0,v=0,g=0,l=0,g2=0,l2=0;const c0=c[0];
 for(let i=0;i<n;i++){const x=c[i]-c0;s+=x;q+=x*x;v+=m.v[i];if(i>=20){const y=c[i-20]-c0;s-=y;q-=y*y;v-=m.v[i-20]}const w=Math.min(i+1,20);mid[i]=s/w+c0;sd[i]=Math.sqrt(Math.max(1e-16,q/w-(s/w)**2));va[i]=v/w;
  if(i){const d=c[i]-c[i-1],u=Math.max(d,0),o=Math.max(-d,0);g+=(u-g)/14;l+=(o-l)/14;g2+=(u-g2)/2;l2+=(o-l2)/2;rsi[i]=g+l?100*g/(g+l):50;rs2[i]=g2+l2?100*g2/(g2+l2):50}}
 return{c,h:m.h,l:m.l,v:m.v,b:m.b,mc,sg,mid,sd,rsi,rs2,va,e9:ema(c,9),e21:ema(c,21),e200:ema(c,200),sdL:ema(sd,120)}}
// la misma gráfica del revés
function flip(x){const N=a=>a.map(y=>-y),R=a=>a.map(y=>100-y);return{...x,c:N(x.c),h:N(x.l),l:N(x.h),b:x.v.map((v,i)=>v-x.b[i]),mc:N(x.mc),sg:N(x.sg),mid:N(x.mid),rsi:R(x.rsi),rs2:R(x.rs2),e9:N(x.e9),e21:N(x.e21),e200:N(x.e200)}}
const SIG={
 'MACD cruce':(x,i)=>x.mc[i]>x.sg[i]&&x.mc[i-1]<=x.sg[i-1],
 'MACD bajo cero':(x,i)=>x.mc[i]<0&&SIG['MACD cruce'](x,i),
 'Bollinger vuelve':(x,i)=>x.c[i-1]<x.mid[i-1]-2*x.sd[i-1]&&x.c[i]>=x.mid[i]-2*x.sd[i],
 'Bollinger+MACD':(x,i)=>SIG['MACD cruce'](x,i)&&low(x,i,8),
 'RSI vuelve':(x,i)=>x.rsi[i-1]<30&&x.rsi[i]>=30,
 'Diverg RSI':(x,i)=>div(x,i,x.rsi),
 'Diverg MACD':(x,i)=>div(x,i,x.mc),
 'Diverg+Bollinger':(x,i)=>low(x,i,8)&&(div(x,i,x.rsi)||div(x,i,x.mc)),
 'EMA 9/21 tend':(x,i)=>x.c[i]>x.e200[i]&&x.e9[i]>x.e21[i]&&x.e9[i-1]<=x.e21[i-1],
 'Ruptura vol':(x,i)=>{if(x.v[i]<2*x.va[i-1])return false;for(let k=1;k<=20;k++)if(x.h[i-k]>=x.c[i])return false;return true},
 'Compresion':(x,i)=>x.sd[i-1]<.6*x.sdL[i-1]&&x.c[i]>x.mid[i-1]+2*x.sd[i-1]&&x.v[i]>1.5*x.va[i-1],
 'Retroceso tend':(x,i)=>x.c[i]>x.e200[i]&&x.rs2[i]<10&&x.rs2[i-1]>=10,
 'Capitulacion':(x,i)=>x.c[i]<x.mid[i-1]-3.5*x.sd[i-1]&&x.v[i]>3*x.va[i-1],
 'Flujo comprador':(x,i)=>x.v[i]>3*x.va[i-1]&&x.b[i]>.65*x.v[i]&&x.c[i]>x.c[i-1]
};
const low=(x,i,n)=>{for(let k=0;k<n;k++)if(x.c[i-k]<x.mid[i-k]-2*x.sd[i-k])return true;return false};
// dos mínimos: el precio lo hace más abajo y el indicador más arriba. El segundo se confirma 2 velas después
function div(x,i,a){const j=i-2;if(x.l[j]>=x.l[j-1]||x.l[j]>=x.l[j-2]||x.l[j]>x.l[j+1]||x.l[j]>x.l[j+2])return false;for(let k=j-5;k>j-40;k--)if(x.l[k]<x.l[k-1]&&x.l[k]<x.l[k-2]&&x.l[k]<=x.l[k+1]&&x.l[k]<=x.l[k+2]){return x.l[j]<x.l[k]&&a[j]>a[k]&&a[k]<(a===x.rsi?40:0)}return false}
