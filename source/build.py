"""Fabrique le site : index.html, app.js, donnees.js, style.css et sw.js.
   python3 source/build.py                        à la racine du dépôt (GitHub Pages)
   python3 source/build.py --artifact DOSSIER     copie autonome pour Claude (PDF rangés dans des scripts)"""
import base64, hashlib, json, os, shutil, sys
S=os.path.dirname(os.path.abspath(__file__))+'/'; R=os.path.dirname(S[:-1])+'/'; sys.path.insert(0,S)
import build_data
from site_conf import NOM, PREFIXE, SCRIPTS
ART='--artifact' in sys.argv; O=os.path.abspath(sys.argv[sys.argv.index('--artifact')+1])+'/' if ART else R
rd=lambda f: open(S+f,encoding='utf8').read()
def wr(f,t): os.makedirs(os.path.dirname(O+f) or '.',exist_ok=True); open(O+f,'w',encoding='utf8').write(t)
d=build_data.data(); m=S+'fiches/meta.json'; d['pdf']=json.load(open(m)) if os.path.exists(m) else {}
d['fiches']=json.load(open(S+'fiches/fiches.json',encoding='utf8'))
if not ART: d['site']=1 # les PDF sont de vrais fichiers
wr('donnees.js','window.__MS_DATA='+json.dumps(d,ensure_ascii=False,separators=(',',':')).replace('</script','<\\/script')+';\n')
wr('app.js',''.join(rd(f)+'\n' for f in SCRIPTS)); shutil.copyfile(S+'style.css',O+'style.css')
page=rd('page.html'); STAT=[d_+'/'+f for d_ in('polices','textures','icones') for f in sorted(os.listdir(R+d_))]
if ART:
    for f in ['katex.css','katex.js']+[x for x in STAT if not x.startswith('icones')]+list(d.get('img',{}).values()): os.makedirs(os.path.dirname(O+f),exist_ok=True); shutil.copyfile(R+f,O+f)
    for k,v in d['pdf'].items(): wr(f'pdf/{k}.js',f'(window.__PDF=window.__PDF||{{}}).{k}="'+base64.b64encode(open(R+'pdf/'+v['f'],'rb').read()).decode()+'"')
    wr('index.html',page.replace('<!--SITE-->\n','').replace('<!--SW-->\n',''))
else:
    H=lambda L: hashlib.sha256(b''.join(open(O+f,'rb').read() for f in L)).hexdigest()[:10]
    NOY=['katex.css','style.css','katex.js','donnees.js','app.js']; v=H(NOY)
    for f in NOY: page=page.replace(f'"{f}"',f'"{f}?v={v}"')
    tete=f'''<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="icones/icone-180.png">
<meta name="apple-mobile-web-app-title" content="{NOM}">
'''
    wr('index.html',page.replace('<!--SITE-->\n',tete).replace('<!--SW-->\n','''<script>if("serviceWorker" in navigator&&(location.protocol==="https:"||location.hostname==="localhost"))addEventListener("load",function(){navigator.serviceWorker.register("sw.js").then(function(){return navigator.serviceWorker.ready}).then(function(r){setTimeout(function(){r.active&&r.active.postMessage("images")},6000)}).catch(function(){})})</script>\n'''))
    I=list(d.get('img',{}).values()); base=[f'{f}?v={v}' for f in NOY]+STAT+['manifest.webmanifest']
    wr('sw.js',rd('sw.modele.js').replace('__PREFIXE__',PREFIXE).replace('__VERSION__',H(['index.html']+NOY+STAT)).replace('__IMGV__',H(I)).replace('__BASE__',json.dumps(base)).replace('__IMAGES__',json.dumps(I)))
n=sum(os.path.getsize(os.path.join(a,f)) for a,_,fs in os.walk(O) for f in fs if not any(x in a[len(O)-1:] for x in('/.git','/source','/test'))); print(O,round(n/1e6,2),'Mo,',len(d['ex']),'corrigés,',len(d['pdf']),'PDF')
