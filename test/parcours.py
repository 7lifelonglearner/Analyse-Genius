# Parcours réel au doigt, en 390 px : test, rappels, STOP, retenir, cartes, défis, gammes, épreuve, exercice.  python3 test/parcours.py [light|dark] [adresse]
import asyncio,sys,os
from playwright.async_api import async_playwright
th=sys.argv[1] if len(sys.argv)>1 else 'light'; U=(sys.argv[2] if len(sys.argv)>2 else 'http://localhost:8000/')+'index.html#'; os.makedirs('/tmp/f',exist_ok=True)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(channel='chrome',args=['--no-sandbox']); c=await b.new_context(viewport={'width':390,'height':844},color_scheme=th,has_touch=True,is_mobile=True)
        g=await c.new_page(); errs=[]; g.on('pageerror',lambda e:errs.append(str(e))); g.on('console',lambda m:errs.append(m.text) if m.type=='error' else None)
        k=[0]
        async def shot(n):
            await g.wait_for_timeout(450); ov=await g.evaluate("document.documentElement.scrollWidth-innerWidth"); k[0]+=1
            if ov>0: print('DEBORD',n,ov)
            await g.screenshot(path=f'/tmp/f/{k[0]:02d}_{n}.png')
        async def go(h): await g.goto('about:blank'); await g.goto(U+h); await g.wait_for_timeout(700)
        async def act(a,i=0,must=True):
            l=g.locator(f'[data-act="{a}"]:visible'); n=await l.count()
            if n<=i:
                if must: print('ABSENT',a,n)
                return False
            await l.nth(i).click(); await g.wait_for_timeout(250); return True
        await go('test'); await act('test-go'); await shot('test_q1')
        await act('test-a',1); await shot('test_rep')
        for _ in range(3):
            await act('test-n',0,False); await act('test-a',0,False)
        await shot('test_q4'); await act('test-stop',0,False); await shot('test_fin')
        await go('cours-ch2'); await act('rap'); await shot('rappel'); await act('rap-x')
        l=g.locator('.stop button:visible').first; await l.scroll_into_view_if_needed(); await l.click(); await shot('stop'); await act('mark-ok'); 
        l=g.locator('.mem:visible').first; await l.scroll_into_view_if_needed(); await shot('mem')
        l=g.locator('.mem button:visible').first; await l.click(); await shot('mem2')
        await go('cartes'); await shot('cartes'); await act('card-flip',0,False); await shot('carte_dos')
        await go('defis'); await shot('defis'); 
        l=g.locator('main a.btn:visible, main button:visible'); print('defis btns',await l.all_inner_texts())
        await go('defis?ch=1'); await shot('defi1'); await act('defi-ans',0,False); await shot('defi1b')
        await go('labo-gammes'); await shot('gammes'); await act('gm-c',0,False); await act('gm-see',0,False); await shot('gammes2')
        await go('examen'); await shot('examen'); await act('exam-ep',1); await shot('exam_ep'); await act('exam-start',0,False); await shot('exam_run'); await act('exam-end',0,False); await shot('exam_fin')
        await go('exercices'); await shot('exos'); h=await g.evaluate("[...document.querySelectorAll('main a[href^=\"#ex\"]')].map(a=>a.getAttribute('href')).filter(x=>!x.includes('?')&&x!='#exercices').slice(0,3)"); print(h)
        await go(h[1][1:]); await shot('ex'); await act('all-open',0,False); await act('q-all',0,False); await shot('ex_ouvert')
        await go('formulaire'); await shot('formulaire'); await go('carnet'); await shot('carnet'); await go('accueil'); await g.evaluate('scrollTo(0,900)'); await shot('accueil2')
        print('ERREURS',errs[:6]); await b.close()
asyncio.run(main())
