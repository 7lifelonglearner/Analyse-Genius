"""Figures vectorielles du cours, calculées. Couleurs : --cf (fonction), --cp (approximation), --cg (quadrillage)."""
from math import *
def n(v): s=f'{v:.1f}'; return s[:-2] if s.endswith('.0') else s
class P:
    def __init__(s,x0,x1,y0,y1,w,h,ox=0,oy=0,m=14): s.a=(x0,x1,y0,y1); s.w,s.h,s.ox,s.oy,s.m=w,h,ox,oy,m; s.o=[]; s.id=f'c{abs(hash((x0,x1,y0,y1,w,h,ox,oy)))%99991}'
    def X(s,x): return s.ox+s.m+(x-s.a[0])/(s.a[1]-s.a[0])*(s.w-2*s.m)
    def Y(s,y): return s.oy+s.h-s.m-(y-s.a[2])/(s.a[3]-s.a[2])*(s.h-2*s.m)
    def grid(s,dx=1,dy=1):
        x=ceil(s.a[0]/dx)*dx; d=''
        while x<=s.a[1]+1e-9: d+=f'M{n(s.X(x))} {n(s.Y(s.a[2]))}V{n(s.Y(s.a[3]))}'; x+=dx
        y=ceil(s.a[2]/dy)*dy
        while y<=s.a[3]+1e-9: d+=f'M{n(s.X(s.a[0]))} {n(s.Y(y))}H{n(s.X(s.a[1]))}'; y+=dy
        s.o.append(f'<path class="gr" d="{d}"/>'); return s
    def axes(s,lx='x',ly='y'):
        y0=min(max(0,s.a[2]),s.a[3]); x0=min(max(0,s.a[0]),s.a[1])
        s.o.append(f'<path class="ax" d="M{n(s.X(s.a[0]))} {n(s.Y(y0))}H{n(s.X(s.a[1]))}M{n(s.X(x0))} {n(s.Y(s.a[2]))}V{n(s.Y(s.a[3]))}"/>')
        X,Y=s.X(s.a[1]),s.Y(y0); s.o.append(f'<path class="ah" d="M{n(X+6)} {n(Y)}l-8 -3.5v7z"/>'); s.t(s.a[1],y0,lx,2,-8,'i','end')
        X,Y=s.X(x0),s.Y(s.a[3]); s.o.append(f'<path class="ah" d="M{n(X)} {n(Y-6)}l-3.5 8h7z"/>'); s.t(x0,s.a[3],ly,8,4,'i'); return s
    def pts(s,f,a,b,k=120):
        L=[];cur=[]
        for i in range(k+1):
            x=a+(b-a)*i/k
            try: y=f(x)
            except Exception: y=None
            if y is None or y<s.a[2]-1e-6 or y>s.a[3]+1e-6:
                if y is not None and cur: cur.append((x,min(max(y,s.a[2]),s.a[3])))
                if cur: L.append(cur)
                cur=[]
            else: cur.append((x,y))
        if cur: L.append(cur)
        return L
    def f(s,f,a=None,b=None,cls='cf',k=120):
        a=s.a[0] if a is None else a; b=s.a[1] if b is None else b
        d=''.join('M'+'L'.join(f'{n(s.X(x))} {n(s.Y(y))}' for x,y in c) for c in s.pts(f,a,b,k)); s.o.append(f'<path class="{cls}" d="{d}"/>'); return s
    def poly(s,p,cls): s.o.append(f'<path class="{cls}" d="M'+'L'.join(f'{n(s.X(x))} {n(s.Y(y))}' for x,y in p)+'Z"/>'); return s
    def line(s,p,cls): s.o.append(f'<path class="{cls}" d="M'+'L'.join(f'{n(s.X(x))} {n(s.Y(y))}' for x,y in p)+'"/>'); return s
    def dot(s,x,y,cls='pt',r=4): s.o.append(f'<circle class="{cls}" cx="{n(s.X(x))}" cy="{n(s.Y(y))}" r="{r}"/>'); return s
    def t(s,x,y,txt,dx=0,dy=0,cls='',a='start'): s.o.append(f'<text class="{cls}" x="{n(s.X(x)+dx)}" y="{n(s.Y(y)+dy)}" text-anchor="{a}">{txt}</text>'); return s
def svg(w,h,ps,title,mw=None): return f'<svg class="f fa" viewBox="0 0 {w} {h}" style="width:100%;max-width:{mw or w}px" role="img"><title>{title}</title>'+''.join(''.join(p.o) if isinstance(p,P) else p for p in ps)+'</svg>'
def usuelles():
    a=P(-3,3.4,-3,4,330,300).grid().axes(); a.f(lambda x:x,cls='tr'); a.f(exp); a.f(lambda x:log(x) if x>0 else None,0.03,3.4,'cp'); a.t(1.25,3.6,'eˣ',-28,4,'cf-t b'); a.t(2.6,log(2.6),'ln x',0,-10,'cp-t b'); a.t(3,3,'y = x',-8,18,'m','end')
    b=P(-5,5,-2.4,2.4,330,300,345).grid().axes(); b.line([(-5,pi/2),(5,pi/2)],'tr'); b.line([(-5,-pi/2),(5,-pi/2)],'tr'); b.f(atan); b.t(4.8,pi/2,'π/2',0,-6,'m','end'); b.t(-4.8,-pi/2,'−π/2',0,18,'m'); b.t(1.6,0.6,'arctan x',0,12,'cf-t b'); return svg(675,300,[a,b],'Exponentielle, logarithme, arctangente')
def cercle():
    a=P(-1.45,1.45,-1.25,1.25,420,362).axes('cos','sin'); o=a.o
    a.f(lambda x:sqrt(max(0,1-x*x)),-1,1,'cf',200); a.f(lambda x:-sqrt(max(0,1-x*x)),-1,1,'cf',200)
    for ang,l in ((pi/6,'π/6'),(pi/4,'π/4'),(pi/3,'π/3'),(5*pi/6,'5π/6'),(3*pi/4,'3π/4'),(2*pi/3,'2π/3')):
        a.line([(0,0),(cos(ang),sin(ang))],'tr'); a.dot(cos(ang),sin(ang),'pt',3.4); a.t(1.1*cos(ang),1.1*sin(ang),l,0,5,'','start' if cos(ang)>0 else 'end')
    A=pi/3; a.line([(cos(A),0),(cos(A),sin(A)),(0,sin(A))],'cp'); a.t(cos(A),0,'½',-2,18,'cp-t b','middle'); a.t(0,sin(A),'√3/2',-6,5,'cp-t b','end'); a.t(1,0,'0',6,18); a.t(0,1,'π/2',8,-8); a.t(-1,0,'π',-6,18,'','end'); return svg(420,362,[a],'Cercle trigonométrique')
def regions():
    a=P(-.25,1.35,-.25,1.35,225,225); a.poly([(0,0),(1,0),(0,1)],'zo'); a.axes().f(lambda x:1-x,-.2,1.2,'cf'); a.t(.5,.5,'x + y = 1',8,-6,'cf-t b'); a.t(1,0,'1',-3,16); a.t(0,1,'1',-14,4)
    b=P(-1.4,1.4,-.25,1.5,225,225,232); q=[(-1+i/20,(-1+i/20)**2) for i in range(41)]; b.poly(q,'zo'); b.axes().f(lambda x:x*x,-1.22,1.22,'cf').line([(-1.4,1),(1.4,1)],'cp'); b.t(1.1,1.3,'y = x²',-4,0,'cf-t b','end'); b.t(-1.35,1,'y = 1',0,-7,'cp-t b')
    c=P(-.4,3.5,-.4,3.5,225,225,464); A=[(2*cos(i*pi/40),2*sin(i*pi/40)) for i in range(21)]; B=[(3*cos(i*pi/40),3*sin(i*pi/40)) for i in range(20,-1,-1)]; c.poly(A+B,'zo'); c.axes().line(A,'cf').line(B,'cf'); c.t(2,0,'2',-2,16); c.t(3,0,'3',-2,16); t=pi/5; c.line([(0,0),(3*cos(t),3*sin(t))],'cp'); c.t(1.1,.45,'θ',0,0,'cp-t b'); return svg(690,225,[a,b,c],'Trois régions du plan')
def zoom():
    f=lambda x:1+.9*sin(x)+.12*x; o=[]
    for k,(r,l) in enumerate(((3,'de loin'),(1,'de plus près'),(.25,'tout près'))):
        c=1.0; y=f(c); s=.9*cos(c)+.12; a=P(c-r,c+r,y-r*.95,y+r*.95,220,210,k*230); a.o.append(f'<rect class="fr" x="{k*230+14}" y="14" width="192" height="182"/>'); a.f(lambda x:y+s*(x-c)-.45*sin(c)*(x-c)**2,cls='cp dash'); a.f(lambda x:y+s*(x-c),cls='cp'); a.f(f); a.dot(c,y); a.t(c-r,y+r*.95,l,8,18,'m'); o.append(a)
    return svg(680,210,o,'Zoom sur une courbe et sa tangente')
def colonnes():
    a=P(-.2,4.4,-.3,2.7,330,240); f=lambda x:1.3+.8*sin(1.4*x-.4); h=.5
    for i in range(8): x=i*h; y=f(x+h/2); a.poly([(x,0),(x+h,0),(x+h,y),(x,y)],'ba'); 
    a.axes().f(f,0,4); a.t(2,0,'f(x)·dx',0,18,'m','middle')
    b=P(0,1,0,1,330,240,340); b.a=(0,1,0,1); ox,oy=470,150; g=lambda x,y:58+34*cos(1.1*(x-1.5))*cos(1.1*(y-1.5))
    pr=lambda x,y,z:(ox+(x-y)*34,oy+(x+y)*13-z); s=''
    for i in range(4):
        for j in range(4):
            z=g(i+.5,j+.5); p=lambda x,y,z:'%s %s'%tuple(map(n,pr(x,y,z)))
            s+=f'<path class="co1" d="M{p(i+1,j,0)}L{p(i+1,j+1,0)}L{p(i+1,j+1,z)}L{p(i+1,j,z)}Z"/><path class="co2" d="M{p(i,j+1,0)}L{p(i+1,j+1,0)}L{p(i+1,j+1,z)}L{p(i,j+1,z)}Z"/><path class="co0" d="M{p(i,j,z)}L{p(i+1,j,z)}L{p(i+1,j+1,z)}L{p(i,j+1,z)}Z"/>'
    s+=f'<text class="m" x="{ox}" y="{oy+13*8-2}" text-anchor="middle" dy="0" style="display:none"></text><text class="m" x="{ox+118}" y="{oy+74}">f(x, y)·dx·dy</text>'
    return svg(690,262,[a,s],'Bandes et colonnes')
def champ():
    F=lambda x,y:x-y; a=P(-3,3,-2.6,2.8,560,360).axes(); d=''
    for i in range(-11,12):
        for j in range(-9,11):
            x,y=i*.27,j*.28; m=F(x,y)
            if x>1.75 and y<-2.1: continue # place du titre
            L=.1/ sqrt(1+(m*.75)**2); d+=f'M{n(a.X(x-L))} {n(a.Y(y-L*m))}L{n(a.X(x+L))} {n(a.Y(y+L*m))}'
    a.o.append(f'<path class="sl" d="{d}"/>')
    for k,c in ((-1.2,'tr2'),(.35,'tr2'),(3,'tr2'),(1.7,'cf')): a.f(lambda x:x-1+k*exp(-x),cls=c,k=200)
    a.dot(0,.7); a.t(0,.7,'condition initiale',10,-8,'cf-t b'); a.t(2.9,-2.4,'y′ = x − y',0,0,'m','end'); return svg(560,360,[a],'Champ de directions')
def flambement():
    a=P(-.6,1.6,-.15,1.2,300,300); a.line([(0,0),(0,1)],'tr'); a.o.append('<path class="cf" d="M'+'L'.join(f'{n(a.X(.38*sin(pi*i/40)))} {n(a.Y(1-i/40))}' for i in range(41))+'"/>')
    a.dot(0,0,'pt0',5); a.dot(0,1,'pt0',5); X,Y=a.X(0),a.Y(1); a.o.append(f'<path class="cp" d="M{n(X)} {n(Y-34)}V{n(Y-14)}"/><path class="ahp" d="M{n(X)} {n(Y-7)}l-4 -9h8z"/>'); a.t(0,1.09,'P',10,-2,'cp-t b'); a.line([(0,.5),(.38,.5)],'cp'); a.t(.19,.5,'f',0,-7,'cp-t b','middle'); a.t(.4,.32,'v(x) = f sin(πx/L)',8,0,'cf-t b'); a.t(-.08,1,'x = 0',-8,5,'m','end'); a.t(-.08,0,'x = L',-8,5,'m','end'); return svg(300,300,[a],'Barre articulée comprimée')
def int_aire():
    f=lambda x:1.4+.7*sin(1.5*x)+.12*x; a=P(-1.2,4.6,-.4,3,460,250); q=[(-.6+i*4.2/60,f(-.6+i*4.2/60)) for i in range(61)]; a.poly([(-.6,0)]+q+[(3.6,0)],'zo'); a.axes().f(f,-1.1,4.4); a.line([(-.6,0),(-.6,f(-.6))],'cp').line([(3.6,0),(3.6,f(3.6))],'cp'); a.t(-.6,0,'a',0,17,'b','middle'); a.t(3.6,0,'b',0,17,'b','middle'); a.t(1.6,.9,'∫ f(t) dt',0,0,'b','middle'); return svg(460,250,[a],'Aire sous la courbe')
def _tache(v):
    c=lambda x:1.6-1.1*sqrt(max(0,1-((x-2)/1.6)**2)); d=lambda x:1.6+.9*sqrt(max(0,1-((x-2)/1.6)**2))**.8
    a=P(-.4,4.4,-.4,3.1,330,240,0 if v else 345); q=[(.4+i*3.2/60,d(.4+i*3.2/60)) for i in range(61)]+[(.4+i*3.2/60,c(.4+i*3.2/60)) for i in range(60,-1,-1)]; a.poly(q,'zo cfl'); a.axes()
    if v:
        x=1.3; a.line([(x,c(x)),(x,d(x))],'cp'); a.line([(x,0),(x,c(x))],'tr'); a.t(x,0,'x',0,17,'b','middle'); a.t(x,d(x),'d(x)',4,-7,'cp-t b'); a.t(x,c(x),'c(x)',4,16,'cp-t b')
        for u,l in ((.4,'a'),(3.6,'b')): a.line([(u,0),(u,1.6)],'tr'); a.t(u,0,l,0,17,'b','middle')
    else:
        y=1.1; L=[x for x in [.4+i*3.2/400 for i in range(401)] if c(x)<=y<=d(x)]; x1,x2=L[0],L[-1]; a.line([(x1,y),(x2,y)],'cp'); a.line([(0,y),(x1,y)],'tr'); a.t(0,y,'y',-8,5,'b','end'); a.t(x1,y,'a(y)',-2,-8,'cp-t b','end'); a.t(x2,y,'b(y)',4,-8,'cp-t b')
        for u,l in ((.5,'c'),(2.5,'d')): a.line([(0,u),(2,u)],'tr'); a.t(0,u,l,-8,5,'b','end')
    return a
def fubini(): return svg(675,240,[_tache(1),_tache(0)],'Tranches verticales et horizontales')
def taylor_sin():
    a=P(-7,7,-2.6,2.6,620,300).grid(pi/2,1).axes(); T=lambda m:(lambda x:sum((-1)**k*x**(2*k+1)/factorial(2*k+1) for k in range(m+1)))
    for m,o in ((0,.45),(1,.6),(2,.8),(3,1)): a.o.append(f'<g opacity="{o}">'); a.f(T(m),cls='cp',k=300); a.o.append('</g>')
    a.f(sin); a.dot(0,0); a.t(2.35,2.35,'ordre 1',4,0,'cp-t'); a.t(3.1,-2.45,'ordre 3',-8,0,'cp-t','end'); a.t(4.55,2.35,'ordre 5',6,0,'cp-t'); a.t(5.6,-2.45,'ordre 7',4,0,'cp-t b'); a.t(-1.6,-1,'sin x',-6,20,'cf-t b','middle'); return svg(620,300,[a],'Polynômes de Taylor de sinus')
def _iso(F,ox,oy,sx,sy,sz,R=1,N=12,cls='wf',zc=0):
    pr=lambda x,y:(ox+(x-y)*sx,oy+(x+y)*sy-(F(x,y)-zc)*sz); Q=[]
    for i in range(N):
        for j in range(N):
            u=[-R+2*R*k/N for k in (i,i+1)]; v=[-R+2*R*k/N for k in (j,j+1)]; Q.append((i+j,'M'+'L'.join('%s %s'%(n(p),n(q)) for p,q in (pr(u[0],v[0]),pr(u[1],v[0]),pr(u[1],v[1]),pr(u[0],v[1])))+'Z'))
    Q.sort(key=lambda t:t[0]); return ''.join(f'<path class="{cls}" d="{d}"/>' for _,d in Q),pr
def niveaux():
    ox,oy=165,236; pr=lambda x,y,z:(ox+(x-y)*36,oy+(x+y)*13-z*46); o=''
    B=[(2*cos(i*pi/30),2*sin(i*pi/30)) for i in range(61)]
    P1=[pr(x,y,4) for x,y in B]; bx=[(ox+s*2*36*sqrt(2),) for s in (-1,1)]
    prof=[]
    for i in range(41): r=-2+4*i/40; prof.append((ox+r*36*sqrt(2),oy-r*r*46+ (0)))
    o+='<path class="zo" d="M'+'L'.join(f'{n(x)} {n(y)}' for x,y in prof)+'Z"/><path class="cf" d="M'+'L'.join(f'{n(x)} {n(y)}' for x,y in prof)+'"/>'
    for k in (1,2,3,4):
        r=sqrt(k); C=[pr(r*cos(i*pi/30),r*sin(i*pi/30),k) for i in range(61)]; o+=f'<path class="{"cp" if k<4 else "cf"}" d="M'+'L'.join(f'{n(x)} {n(y)}' for x,y in C)+f'Z"/><text class="cp-t" x="{n(ox+r*36*sqrt(2)+8)}" y="{n(oy-k*46+5)}">z = {k}</text>'
    o+=f'<text class="cf-t b" x="{ox-118}" y="{oy-10}">z = x² + y²</text>'
    b=P(-2.4,2.4,-2.4,2.4,300,300,330,-4).grid().axes()
    for k in (1,2,3,4): r=sqrt(k); b.line([(r*cos(i*pi/40),r*sin(i*pi/40)) for i in range(81)],'cp'); c=cos(.8); b.t(r*c,r*sin(.8),str(k),3,-3,'cp-t b')
    return svg(630,296,[o,b],'Surface et courbes de niveau')
def hyperbole():
    a=P(-4,5,-3,4,560,360); g=lambda x:1/x
    q=[(x/20,1/(x/20)) for x in range(5,101)]; a.poly([(.25,4)]+q+[(5,4)],'zo'); q=[(-x/20,-1/(x/20)) for x in range(80,6,-1)]; a.poly([(-4,4)]+q+[(-1/3,-3),(0,-3),(0,4)],'zo'); a.grid().axes()
    a.f(lambda x:g(x) if x>0 else None,.01,5,'cf dash',260); a.f(lambda x:g(x) if x<0 else None,-4,-.01,'cf dash',260); a.f(lambda x:1+g(x) if x>0 else None,.01,5,'cp',260); a.f(lambda x:1+g(x) if x<0 else None,-4,-.01,'cp',260)
    for x in (2,3,4,5): a.dot(x,1+1/x,'pt',3.6)
    a.t(1.1,3.3,'domaine : y > 1/x',0,0,'b'); a.t(4.9,.2,'y = 1/x',0,24,'cf-t b','end'); a.t(4.9,1.2,'y = 1 + 1/x  (z = 0)',0,-24,'cp-t b','end'); a.t(-3.9,1.6,'domaine aussi',0,0,'b'); return svg(560,360,[a],'Domaine et courbe de niveau')
def coupe():
    F=lambda x,y:1.05*exp(-(x*x+y*y)*.9)+.18*x; s,pr=_iso(F,172,176,60,21,112,1.4,14); y0=.35
    c=[pr(-1.4+2.8*i/50,y0) for i in range(51)]; b=[(172+(x-y0)*60,176+(x+y0)*21+34) for x in (-1.4,1.4)]
    wall='M'+'L'.join(f'{n(x)} {n(y)}' for x,y in c+[b[1],b[0]])+'Z'
    o=s+f'<path class="mur" d="{wall}"/><path class="cp" d="M'+'L'.join(f'{n(x)} {n(y)}' for x,y in c)+f'"/><text class="cp-t b" x="{n(b[1][0]-6)}" y="{n(b[1][1]+16)}" text-anchor="middle">y = b</text>'
    a=P(-1.6,1.6,-.4,1.35,300,260,335,10).axes('x','z'); f=lambda x:F(x,y0); x0=-.7; d=(f(x0+1e-5)-f(x0-1e-5))/2e-5; a.f(f,-1.4,1.4,'cp'); a.f(lambda x:f(x0)+d*(x-x0),-1.4,.15,'cf'); a.dot(x0,f(x0)); a.line([(x0,0),(x0,f(x0))],'tr'); a.t(x0,0,'a',0,17,'b','middle'); a.t(-.02,1.17,'pente = ∂f/∂x (a, b)',14,2,'cf-t b'); a.t(1.5,.5,'z = f(x, b)',0,-14,'cp-t b','end')
    return svg(640,280,[o,a],'Dérivée partielle comme pente d\'une coupe')
def trois_pts():
    o=[]
    for k,(F,l,z) in enumerate(((lambda x,y:x*x+y*y,'minimum : rt − s² > 0, r > 0',1),(lambda x,y:-x*x-y*y,'maximum : rt − s² > 0, r < 0',-1),(lambda x,y:-x*y,'col : rt − s² < 0',0))):
        ox=112+k*224; s,pr=_iso(F,ox,112,52,19,34,1.15,12,zc=z); p=pr(0,0); o.append(s+f'<circle class="pt" cx="{n(p[0])}" cy="{n(p[1])}" r="4.5"/><text class="b" x="{ox}" y="222" text-anchor="middle">{l}</text>')
    return svg(672,232,o,'Minimum, maximum et col')
ALL={f.__name__:f for f in (usuelles,cercle,regions,zoom,colonnes,champ,flambement,int_aire,fubini,taylor_sin,niveaux,hyperbole,coupe,trois_pts)}
