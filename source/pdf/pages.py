"""Met en page les chapitres (A4) avec Chrome, écrit les PDF dans pdf/ et leur liste dans source/pdf/meta.json. Relancer build.py ensuite.
Usage : python3 source/pdf/pages.py [ch1 ch3…]"""
import asyncio,json,re,sys,os,html,threading,http.server,functools
from playwright.async_api import async_playwright
import pikepdf
ICI=os.path.dirname(os.path.abspath(__file__))+'/'; R=os.path.dirname(os.path.dirname(ICI.rstrip('/')))+'/'; sys.path.insert(0,R+'source')
import build_data
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
SV=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=R)); threading.Thread(target=SV.serve_forever,daemon=True).start(); U=f'http://127.0.0.1:{SV.server_port}/'
TMP=R+'source/pdf/_tmp/'; os.makedirs(TMP,exist_ok=True)
d=build_data.data(); T_=d['test']
CSSF=[l for l in open(R+'source/style.css',encoding='utf8') if l.startswith('svg.fa')]
ACC=dict(enumerate(re.findall(r'^\[data-ch="\d"\] \{ --acc: (#\w+); --acc-bg: (#\w+)',open(R+'source/style.css',encoding='utf8').read(),re.M)))
F=lambda fam,f,w=400,st='normal': f'@font-face{{font-family:"{fam}";font-weight:{w};font-style:{st};src:url("../polices/{f}")}}'
FONTS=''.join([F('Commissioner P','p-com-Regular.ttf'),F('Commissioner P','p-com-SemiBold.ttf',600),F('Commissioner P','p-com-SemiBold.ttf',700),F('Commissioner P','p-com-Italic.ttf',400,'italic'),F('Commissioner P','p-com-SemiBoldItalic.ttf',600,'italic'),F('Gabarito P','../../../polices/gabarito-latin-wght-normal.woff2','400 900'),F('Sym P','p-sym.ttf')])
SRC={0:'Fiches de rappel ajoutées aux diapos : lycée et DUT.',5:'Projet d\'analyse numérique 2025-2026 et photo « Analyse numérique (1) » du dossier ; cours et démonstrations rédigés ici.'}
def nb(s):
    out=[]
    for t in re.split(r'(<span class="tex[^"]*">.*?</span>|<svg.*?</svg>|<[^>]+>)',s,flags=re.S):
        out.append(t if t.startswith('<') else re.sub(r' (?=[:;?!»%])','\u00a0',t).replace('« ','«\u00a0'))
    return ''.join(out)
def page(ch,title,body):
    a,b=ACC[ch]; css=open(ICI+'print.css',encoding='utf8').read().replace('TEX',f'../../../textures/t{ch}.webp').replace('FOOT',title.replace('"','\\"'))
    return f'<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>{html.escape(title)}</title><link rel="stylesheet" href="../../../katex.css"><style>{FONTS}:root{{--acc:{a};--acc-bg:{b}}}{css}{"".join(CSSF)}</style></head><body><div class="cov"></div>{nb(body)}<script src="../../../katex.js"></script></body></html>'
FIT='''async()=>{ const W=innerWidth*0+794-17*96/25.4, over=[], H=(297-36)*96/25.4;
 for(const e of document.querySelectorAll('.tex')){ katex.render(e.textContent,e,{displayMode:e.classList.contains('d'),throwOnError:false,strict:'ignore'}); }
 document.body.offsetHeight; await new Promise(r=>setTimeout(r,150)); await document.fonts.ready;
 for(const e of document.querySelectorAll('.tex.d')){ const k=e.querySelector('.katex-html'); if(!k) continue; const av=e.clientWidth, kw=[...k.querySelectorAll(':scope > .base')].reduce((a,b)=>a+b.getBoundingClientRect().width,0); if(kw>av+.5){ const f=Math.max(.6,av/kw*.985); e.querySelector('.katex').style.fontSize=(1.06*f)+'em'; over.push([f.toFixed(2),e.textContent.slice(0,30)]); } }
 for(const b of document.querySelectorAll('.box,.ans')) if(b.offsetHeight>H*.34) b.classList.add('big');
 const bad=[]; for(const e of document.querySelectorAll('body *')){ if(e.closest('svg')||e.classList.contains('cov')||e.closest('.katex-mathml')||e.closest('.vlist')) continue; const r=e.getBoundingClientRect(); if(r.right>W+3&&r.width>0) bad.push(e.tagName+'.'+e.className+' '+Math.round(r.right-W)+' '+e.textContent.slice(0,40)); }
 return {over,bad:bad.slice(0,6),err:document.querySelectorAll('.katex-error').length}; }'''
def chapter(c,pn):
    n=c['n']; h=c['html']; nom=html.unescape(re.sub('<[^>]+>','',c['title']))
    h=re.sub(r'<div class="mem"[^>]*></div>','',h); h=re.sub(r'<p class="lab-l">.*?</p>','',h,flags=re.S); h=re.sub(r'<div class="row">.*?</div>','',h,flags=re.S)
    h=re.sub(r'<a class="rap"[^>]*>(.*?)</a>',r'\1',h,flags=re.S); h=re.sub(r'<a href="#(?:cours|labo|ex|test)[^"]*"[^>]*>(.*?)</a>',r'\1',h,flags=re.S)
    def pre(m): l=[int(x[1:]) for x in m.group(1).split()]; return '<p class="pre"><b>Ce chapitre s\'appuie sur les fiches :</b> '+', '.join(f'{T_[i-1]["t"]} (fiche {i})' for i in l)+'.</p>'
    h=re.sub(r'<div class="pre-bar" data-pre="([^"]*)"></div>',pre,h)
    h=re.sub(r'<details class="box box-demo"[^>]*><summary>(.*?)</summary>',lambda m:f'<div class="box box-demo"><div class="box-h">{m.group(1)}</div>',h,flags=re.S).replace('</details>','</div>'); assert '<details' not in h
    ans=[]
    def st(m):
        s=m.group(0); i=len(ans)+1; q=re.sub(r'<span class="stop-tag">STOP</span>\s*','',re.search(r'<div class="stop-h">(.*?)</div><div class="stop-act">',s,re.S).group(1))
        a=re.search(r'<div class="stop-a" hidden>(.*?)<div class="stop-eval">',s,re.S).group(1); ans.append((q,a))
        return f'<div class="stop" id="q{i}"><div class="stop-h"><span class="stop-tag">STOP {i}</span> {q}</div><p class="stop-r">Réponds par écrit, puis vérifie : <a href="#a{i}">réponse page {pn.get(f"a{i}","00")}</a></p></div>'
    h=re.sub(r'<div class="stop" data-stop=.*?<div class="stop-eval">.*?</div>\s*</div>\s*</div>',st,h,flags=re.S); assert len(ans)==len(c['stops']),(n,len(ans),len(c['stops']))
    assert 'stop-eval' not in h and '<button' not in h and 'data-lab' not in h,n
    toc=[(t['id'],t['h']) for t in c['toc']]+[('reponses','Réponses aux points STOP')]
    T=''.join(f'<a href="#{i}"><span>{t}</span><b>{pn.get(i,"00")}</b></a>' for i,t in toc)
    b=f'<p class="k">Analyse, L3 Génie civil, UFR SI / <b>{f"chapitre {n}" if n else "prérequis"}</b></p><h1>{c["title"]}</h1><p class="lead">{SRC.get(n,f"D&#39;après les diapos du Dr Hamed Fall, chapitre {n}. Les démonstrations et ce qui est ajouté sont signalés.")} {len(ans)} points STOP pour te tester en cours de lecture, avec les réponses à la fin.</p><nav class="toc">{T}</nav>{h}'
    b+='<section class="pg"><h2 id="reponses">Réponses aux points STOP</h2>'+''.join(f'<div class="ans" id="a{i}"><p>STOP {i}. {q}</p>{a}</div>' for i,(q,a) in enumerate(ans,1))+'</section>'
    return page(n,f'Analyse, chapitre {n} : {nom}' if n else f'Analyse, prérequis : {nom}',b),toc+[(f'a{i}','') for i in range(1,len(ans)+1)]
def dests(path,ids):
    pdf=pikepdf.open(path); pages={p.objgen:i+1 for i,p in enumerate(pdf.pages)}; D={}
    def add(k,v): v=v.get('/D') if isinstance(v,pikepdf.Dictionary) else v; D[str(k).lstrip('/')]=pages.get(v[0].objgen)
    r=pdf.Root
    if '/Dests' in r: [add(k,v) for k,v in r.Dests.items()]
    if '/Names' in r and '/Dests' in r.Names: [add(k,v) for k,v in pikepdf.NameTree(r.Names.Dests).items()]
    return {i:D.get(i) for i in ids},len(pdf.pages)
NOM={0:'Analyse-0-Prerequis',1:'Analyse-1-Developpements-limites',2:'Analyse-2-Plusieurs-variables',3:'Analyse-3-Integrales',4:'Analyse-4-Equations-differentielles',5:'Analyse-5-Methodes-numeriques'}
async def main(only):
    M=ICI+'meta.json'; meta=json.load(open(M)) if os.path.exists(M) else {}
    async with async_playwright() as p:
        b=await p.chromium.launch(channel='chrome',args=['--no-sandbox'])
        for c in d['chapters']:
            k=f'ch{c["n"]}'
            if only and k not in only: continue
            pn={}; out=R+'pdf/'+NOM[c['n']]+'.pdf'
            for it in range(4):
                h,ids=chapter(c,pn); open(TMP+'_.html','w',encoding='utf8').write(h); pg=await b.new_page(viewport={'width':794,'height':1123}); await pg.emulate_media(media='print'); await pg.goto(U+'source/pdf/_tmp/_.html'); r=await pg.evaluate(FIT); await pg.evaluate('document.fonts.ready'); await pg.wait_for_timeout(300)
                await pg.pdf(path=out,prefer_css_page_size=True,print_background=True,tagged=False,outline=False); await pg.close()
                D,N=dests(out,[i for i,_ in ids])
                if D==pn: break
                pn=D
            print(k,N,'p.',os.path.getsize(out)//1024,'Ko passes',it+1,r,[i for i,v in D.items() if not v]); meta[k]={'f':os.path.basename(out),'p':N,'b':os.path.getsize(out)}
        await b.close()
    import shutil; shutil.rmtree(TMP); json.dump(meta,open(M,'w'),ensure_ascii=False,indent=1)
asyncio.run(main(sys.argv[1:]))
