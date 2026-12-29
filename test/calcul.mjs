import fs from 'fs'; import vm from 'vm';
const c={Math,console}; vm.createContext(c); vm.runInContext(fs.readFileSync(new URL('../source/ana.js',import.meta.url),'utf8'),c); const A=c.ANA; let ko=0,n=0;
const eq=(t,a,b,e=1e-9)=>{ n++; const ok=Array.isArray(b)?b.every((x,i)=>Math.abs(a[i]-x)<=e*Math.max(1,Math.abs(x))):Math.abs(a-b)<=e*Math.max(1,Math.abs(b)); if(!ok){ko++;console.log('KO',t,a,b);} };
const D=(f,a,n)=>{const r=A.dl(f,a,n); if(!r.ok) console.log('??',f,r.msg); return r.c||[];}, e=Math.E, r2=Math.sqrt(2),r3=Math.sqrt(3),r6=Math.sqrt(6);
eq('expsq',D('(exp(x)*sqrt(1+x)-1)/sin(x)',0,4),[3/2,7/8,29/48,89/384,1337/11520]);
eq('sinx-x',D('(sin(x)-x)/x^3',0,4),[-1/6,0,1/120,0,-1/5040]);
eq('expsqrt',D('exp(sqrt(x))',1,3),[e,e/2,0,e/48]);
eq('sincos pi/6',D('sin(x)*cos(x)',Math.PI/6,4),[r3/4,.5,-r3/2,-1/3,r3/6]);
eq('pow',D('(1+x)^(1/sin(x))',0,3),[e,-e/2,5*e/8,-29*e/48]);
eq('ln',D('ln(sin(x)/x)',0,4),[0,0,-1/6,0,-1/180]);
eq('ata',D('atan(sqrt((x+1)/(x+2)))',1,3),[Math.atan(r6/3),r6/60,-49*r6/7200,403*r6/144000]);
eq('tan',D('tan(x)',0,5),[0,1,0,1/3,0,2/15]); eq('th',D('th(x)',0,5),[0,1,0,-1/3,0,2/15]); eq('asin',D('arcsin(x)',0,5),[0,1,0,1/6,0,3/40]);
eq('lim',D('(exp(x)-cos(x)-x)/(ln(1+sin(x))-x)',0,0),[-2]); eq('lim2',D('(exp(x^2)-cos(x))/x^2',0,2),[1.5,0,11/24]);
eq('8x',D('(8^x-4^x)/(3^x-2^x)',0,0),[Math.log(2)/Math.log(1.5)]); eq('sqrt',D('sqrt(1+x)',0,5),[1,.5,-1/8,1/16,-5/128,7/256]);
eq('exp3',D('exp(3x)*sin(2x)',0,4),[0,2,6,23/3,5]); eq('ln2',D('ln(1+x)^2',0,4),[0,0,1,-1,11/12]); eq('ex e',D('e^x',0,3),[1,1,.5,1/6]);
for(const [f,a] of [['sin(3x)/(x*tan(2x))',0],['sqrt(x)',0],['ln(x)',0],['abs(x)',0],['1/x',0],['ln(x)',-1]]) { const r=A.dl(f,a,3); n++; if(r.ok){ko++;console.log('KO devrait échouer',f);} else console.log(f,'->',r.msg); }
console.log(A.polyTex(D('(exp(x)*sqrt(1+x)-1)/sin(x)',0,4),0)); console.log(A.polyTex(D('sin(x)*cos(x)',Math.PI/6,4),Math.PI/6)); console.log(A.polyTex(D('exp(sqrt(x))',1,3),1));
const F=[['(x^2+y^2)*exp(-x)','x'],['ln((x*y-1)/x)','x'],['sin(x^3*y^2)','x'],['x*y/(y^2-2*x)','y'],['y*exp(2*x*y)','y'],['x^3+3*x*y^2-15*x-12*y','x'],['sqrt(1+x)','x'],['x^x','x'],['tan(xy)+y','x'],['arctan(x/y)','y'],['(x+y)/(sqrt(x)+sqrt(y))','x'],['2^x','x'],['e^(x^2)','x']];
for(const [f,v] of F){ const a=A.parse(f), d=A.diff(a,v), g=A.compile(f), p={x:1.31,y:1.47}; const h=1e-6, q={...p}, s={...p}; q[v]+=h; s[v]-=h; eq('d '+f,A.ev(d,p),(g(q)-g(s))/(2*h),1e-6); console.log(`∂/∂${v} ${A.toTex(a)}  =>  ${A.toTex(d)}`); }
const fc=(s)=>{const g=A.compile(s);return (x,y)=>g({x,y});}, mk=(s)=>{const a=A.parse(s),E=(t)=>(x,y)=>A.ev(t,{x,y}),fx=A.diff(a,'x'),fy=A.diff(a,'y');return A.crit(E(a),E(fx),E(fy),E(A.diff(fx,'x')),E(A.diff(fx,'y')),E(A.diff(fy,'y')),-3,3,-3,3);};
console.log(mk('x^3+3*x*y^2-15*x-12*y').map(o=>[o.x,o.y,o.z,o.k].join(' ')).join(' | ')); console.log(mk('(x^2+y^2)*exp(-x)').map(o=>[o.x,o.y,o.z.toFixed(4),o.k].join(' ')).join(' | ')); console.log(mk('x^4+y^4-4*x*y').map(o=>[o.x,o.y,o.z,o.k].join(' ')).join(' | '));
const q=(x)=>21-24*x+15*x*x-2*x**3; eq('g',A.QUAD.g[2](q,1,4,10),66.45); eq('t',A.QUAD.t[2](q,1,4,10),70.5); eq('s',A.QUAD.s[2](q,1,4,1),70.5); eq('gauss',A.gauss(Math.exp,0,1),e-1,1e-12);
eq('rk',A.rk4((x,y)=>6*x-y/(x+1),1,0,3).at(-1)[1],(2*27+27-5)/4,1e-7); eq('ode',A.ode2(1,2,5,1,0).f(1),Math.exp(-1)*(Math.cos(2)+Math.sin(2)/2)); eq('ode d',A.ode2(1,2,1,1,0).f(2),3*Math.exp(-2)); eq('ode r',A.ode2(1,-5,4,5,8).f(1),4*e+e**4);
{const X=[0,1,2,3,4].map(k=>k*Math.PI/2),T=A.divdiff(X,X.map(Math.cos)); eq('interp',A.newtonP(X,T)(Math.PI/4),.78125); eq('mono',A.monomial(X,T),[1,4/(3*Math.PI),-34/(3*Math.PI**2),32/(3*Math.PI**3),-8/(3*Math.PI**4)]);}
console.log([1.5,-29/48,r3/6,e/48,Math.PI/3,.123456789,0].map(x=>{const E=A.exact(x);return (E.s<0?'-':'')+E.t;}).join('  '));
console.log(n,'contrôles,',ko,'échecs');
