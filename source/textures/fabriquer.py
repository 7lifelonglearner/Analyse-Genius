"""Six matières calculées (512 px, raccord parfait), une par chapitre : chacune est un vrai dessin d'Analyse."""
import numpy as np
from PIL import Image, ImageDraw
N=512; Q=3; M=N*Q
COL={0:('#efeafc','#5b4bb5','#2b1f6b'),1:('#fdeee4','#c2410c','#6b1f04'),2:('#dff3f0','#0f766e','#063f3a'),3:('#fbf0d3','#a16207','#5a3503'),4:('#e2eafd','#1d4ed8','#0f2a80'),5:('#fbe3ee','#be185d','#6a0a33')}
rgb=lambda h: np.array([int(h[i:i+2],16) for i in(1,3,5)],float)
def grad(t,c):
    a,b,d=map(rgb,COL[c]); t=np.clip(t,0,1)[...,None]; return np.where(t<.5,a+(b-a)*t*2,b+(d-b)*(t*2-1))
def out(a,c):
    im=Image.fromarray(np.clip(a,0,255).astype('uint8')).resize((N,N),Image.LANCZOS); im.save(f't{c}.png'); im.save(f'../../textures/t{c}.webp',quality=80,method=6)
def millim(c,a=.16): # papier millimétré teinté
    p,b,_=map(rgb,COL[c]); g=np.zeros((M,M)); s=16*Q
    for k in range(0,M,s): w=Q if (k//s)%4 else 2*Q; v=a*(.55 if (k//s)%4 else 1); g[:,k:k+w]=np.maximum(g[:,k:k+w],v); g[k:k+w,:]=np.maximum(g[k:k+w,:],v)
    return p+(b-p)*g[...,None]
def lines(base,c,polys):
    im=Image.fromarray(base.astype('uint8')); d=ImageDraw.Draw(im,'RGBA')
    for pts,w,col,al in polys:
        for ox in(-M,0,M):
            for oy in(-M,0,M):
                q=[(x+ox,y+oy) for x,y in pts]
                if max(p[1] for p in q)<0 or min(p[1] for p in q)>M or max(p[0] for p in q)<0 or min(p[0] for p in q)>M: continue
                d.line(q,fill=tuple(int(v) for v in rgb(col))+(int(255*al),),width=int(w*Q),joint='curve')
    return np.asarray(im,float)
X=np.linspace(0,M,400)
# 0 : sinusoïdes, périodes 1, 1/2, 1/3, 1/4
P=[]
for row in range(2):
    y0=M*(row+.5)/2
    for k,(a,w,col,al) in enumerate([(92,5,COL[0][2],1),(62,3.4,COL[0][1],1),(40,2.6,COL[0][1],.75),(24,2,COL[0][1],.6)],1):
        P.append(([(x,y0-a*Q*np.sin(2*np.pi*k*x/M+row*np.pi)) for x in X],w,col,al))
out(lines(millim(0),0,P),0)
# 1 : une courbe dessinée par ses tangentes
P=[]
for row in range(2):
    y0=M*(row+.5)/2; A=74*Q; f=lambda x:y0-A*np.sin(2*np.pi*x/M+row*np.pi); g=lambda x:-A*2*np.pi/M*np.cos(2*np.pi*x/M+row*np.pi)
    for x0 in np.linspace(0,M,49)[:-1]:
        L=120*Q/np.hypot(1,g(x0)); P.append(([(x0-L,f(x0)-g(x0)*L),(x0+L,f(x0)+g(x0)*L)],1.5,COL[1][1],.72))
    P.append(([(x,f(x)) for x in X],5,COL[1][2],1))
out(lines(millim(1),1,P),1)
# 2 : courbes de niveau
y,x=np.mgrid[0:M,0:M]/M*2*np.pi
z=np.sin(x)+np.cos(y)+.55*np.sin(2*x+y)+.4*np.cos(x-2*y); z=(z-z.min())/(z.max()-z.min()); k=z*11
band=np.floor(k)/11; e=np.minimum(k%1,1-k%1); gy,gx=np.gradient(k); e=e/(np.hypot(gx,gy)+1e-9)
im=grad(.06+.62*band,2); ln=np.clip(1.6*Q-e,0,1)[...,None]; im=im*(1-ln)+rgb(COL[2][2])*ln; out(im,2)
# 3 : bandes de Riemann
b=millim(3); im=Image.fromarray(b.astype('uint8')); d=ImageDraw.Draw(im,'RGBA'); n=16
F=lambda t:.5+.3*np.sin(2*np.pi*t)+.13*np.sin(6*np.pi*t+1)
for row in range(2):
    y1=M*(row+1)/2; H=M/2*.94; sh=row*.5
    for i in range(n):
        t=(i+.5)/n; h=H*F(t+sh); a=M*i/n; q=.35+.55*F(t+sh)
        d.rectangle([a+Q*1.5,y1-h,a+M/n-Q*1.5,y1-1],fill=tuple(int(v) for v in grad(np.array(q*.62),3))+(255,))
    d.line([(x,y1-H*F(x/M+sh)) for x in X],fill=tuple(int(v) for v in rgb(COL[3][2]))+(255,),width=5*Q)
    d.line([(0,y1-Q),(M,y1-Q)],fill=tuple(int(v) for v in rgb(COL[3][2]))+(255,),width=2*Q)
out(np.asarray(im,float),3)
# 4 : champ de directions (convolution le long des lignes de champ)
R=768; rng=np.random.default_rng(4); y,x=np.mgrid[0:R,0:R]/R*2*np.pi
no=rng.random((R,R)); K=np.exp(-(np.fft.fftfreq(R)[:,None]**2+np.fft.fftfreq(R)[None]**2)*(2*np.pi*1.5)**2/2); no=np.fft.ifft2(np.fft.fft2(no)*K).real
u=np.ones_like(x); v=1.35*np.sin(x)*np.cos(y)+.9*np.sin(y+.7)-.35*np.cos(2*x); m=np.hypot(u,v); u/=m; v/=m
acc=no.copy()
for s in(1,-1):
    px,py=np.meshgrid(np.arange(R,dtype=float),np.arange(R,dtype=float))
    for _ in range(26):
        i,j=np.round(py).astype(int)%R,np.round(px).astype(int)%R; px+=s*u[i,j]; py+=s*v[i,j]; acc+=no[np.round(py).astype(int)%R,np.round(px).astype(int)%R]
acc=(acc-acc.mean())/acc.std(); im=grad(.36+.2*acc,4); im=np.asarray(Image.fromarray(np.clip(im,0,255).astype('uint8')).resize((M,M),Image.BICUBIC),float); out(im,4)
# 5 : interpolation, des courbes différentes par les mêmes nœuds
P=[]; nk=6; kn=(np.arange(nk)+.5)*M/nk
for row in range(2):
    y0=M*(row+.5)/2; yk=np.array([.55,-.7,.35,.8,-.45,-.6])*62*Q*(1 if row==0 else -1)
    def spl(x,am,ph): # base trigonométrique périodique passant par les nœuds, plus une ondulation nulle aux nœuds
        t=2*np.pi*x/M; r=0
        for k in range(nk):
            d=t-2*np.pi*kn[k]/M; r+=yk[k]*(1+2*np.cos(d)+2*np.cos(2*d)+np.cos(3*d))/nk
        return y0+r+am*np.cos(nk*np.pi*x/M)*np.sin(t+ph)
    for am in np.linspace(-46,46,11): P.append(([(x,spl(x,am*Q,row)) for x in X],1.5,COL[5][1],.62))
    P.append(([(x,spl(x,0,0)) for x in X],4.6,COL[5][2],1))
    for k in range(nk):
        a=np.linspace(0,2*np.pi,40); 
        for r_ in (2,4,6): P.append(([(kn[k]+r_*Q*np.cos(t),spl(kn[k],0,0)+r_*Q*np.sin(t)) for t in a],4,COL[5][2],1))
out(lines(millim(5),5,P),5)
S=Image.new('RGB',(6*400,820),'white')
for i in range(6): t=Image.open(f't{i}.png'); T=Image.new('RGB',(1024,1024)); [T.paste(t,(a,b)) for a in(0,512) for b in(0,512)]; S.paste(T.resize((390,390)),(i*400,0)); S.paste(t.resize((390,390)),(i*400,410))
S.save('apercu.png')
