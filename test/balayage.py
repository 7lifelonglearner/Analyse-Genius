# Toutes les pages, en 390 px clair puis 1360 px sombre : débordements, erreurs, formules cassées, liens internes morts.
#   python3 -m http.server à la racine du dépôt, puis python3 test/balayage.py [adresse]
import asyncio,json,re,sys
from playwright.async_api import async_playwright
U=(sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8000/')+'index.html'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(channel='chrome',args=['--no-sandbox'])
        for w,h,th in ((390,844,'light'),(1360,900,'dark')):
            c=await b.new_context(viewport={'width':w,'height':h},color_scheme=th,is_mobile=w<600,has_touch=w<600); g=await c.new_page(); E=[]; g.on('pageerror',lambda e:E.append(str(e))); g.on('console',lambda m:E.append(m.text) if m.type=='error' else None)
            await g.goto(U); await g.wait_for_timeout(500)
            ex=await g.evaluate("window.__MS_DATA.ex.map(e=>e.id)"); nc=await g.evaluate("window.__MS_DATA.chapters.length"); labs=await g.evaluate("(location.hash='#labo',new Promise(r=>setTimeout(()=>r([...document.querySelectorAll('.lab-card')].map(a=>a.getAttribute('href').slice(1))),500)))")
            R=['accueil','test','cours','exercices','labo','cartes','defis','carnet','examen','formulaire','fiches']+[f'{v}-ch{i}' for v in ('cours','fiche') for i in range(nc)]+labs+['ex-'+x for x in ex]; L=set(); n=0
            for r in R:
                await g.evaluate(f"location.hash='#{r}'"); await g.wait_for_timeout(160 if r.startswith('ex-') else 500)
                o=await g.evaluate("""()=>{document.querySelectorAll('[data-act="all-open"]').forEach(b=>b.click());document.querySelectorAll('main details').forEach(d=>d.open=true);document.querySelectorAll('.stop-a').forEach(e=>e.hidden=false);document.querySelectorAll('main .tex').forEach(e=>{if(!e.querySelector('.katex')){const t=e.textContent;katex.render(t,e,{displayMode:e.classList.contains("d"),throwOnError:false});const w=e.closest('p, li, td, div')||e,x=w.getBoundingClientRect().right-parseFloat(getComputedStyle(w).paddingRight||0)+1;if(!e.classList.contains('d')&&[...e.querySelectorAll('.katex-html > .base')].some(b=>b.getBoundingClientRect().right>x))e.classList.add('wide')}});const W=innerWidth;const bad=[...document.querySelectorAll('main *')].filter(e=>{if(e.closest('.katex,svg,.tbl,.chips,.tex.d,.wide,.dlx,.dtx,.svgf,.mat-g,.gm-q,.lab-step-b,.fexp-p'))return 0;const r=e.getBoundingClientRect();return r.width>0&&r.right>W+1.5}).slice(0,2).map(e=>e.tagName+'.'+e.className+':'+e.textContent.slice(0,30));return{ov:document.documentElement.scrollWidth-W,err:document.querySelectorAll('.err-box,.katex-error').length,bad,h:document.querySelector('main h1')?.textContent,im:[...document.querySelectorAll('main img[data-img]')].filter(i=>!i.getAttribute('src')).length,l:[...document.querySelectorAll('main a[href^="#"]')].map(a=>a.getAttribute('href'))}}"""); n+=1; L|=set(o['l'])
                if o['ov']>0 or o['err'] or o['bad'] or not o['h'] or o['im']: print(w,r,{k:v for k,v in o.items() if k!='l'})
            if w==390:
                morts=[]
                for l in sorted(L):
                    if l in('#',): continue
                    await g.evaluate(f"location.hash={json.dumps(l)}"); await g.wait_for_timeout(40)
                    t=await g.evaluate("document.querySelector('main').textContent.slice(0,60)")
                    if re.search('introuvable|n.existe pas',t): morts.append(l)
                print(len(L),'liens, morts :',morts)
            print(w,n,'pages, erreurs',E[:4])
        await b.close()
asyncio.run(main())
