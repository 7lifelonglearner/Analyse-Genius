"""Convertit source/contenu/*.txt en HTML du cours et des corrigés. Syntaxe : voir README."""
import re, html, os, json, glob, urllib.parse
S=os.path.dirname(os.path.abspath(__file__))+'/'
import sys; sys.path.insert(0,S)
import figs
esc=lambda s: html.escape(s,quote=False)
OLD={} # leçons des chapitres 3 et 4 (diapos du Dr H. Fall), reprises de l'appli de révision
for f in glob.glob(S+'contenu/lecons/L_ana*.html'):
    h=open(f,encoding='utf8').read(); k=re.search(r'L_(ana\d)',f).group(1); OLD[k]=re.split(r'<h3>.*?</h3>',h)  # [0] = introduction, [i] = partie i
IMGS=set(); RAPS={}; RAPUSE=[]
def tok_math(s):
    M=[]
    def a(m): M.append(f'<span class="tex d">{esc(m.group(1).strip())}</span>'); return f'\x01{len(M)-1}\x02'
    def b(m): M.append(f'<span class="tex">{esc(m.group(1).strip())}</span>'); return f'\x01{len(M)-1}\x02'
    s=re.sub(r'\$\$(.+?)\$\$',a,s,flags=re.S); s=re.sub(r'\$(.+?)\$',b,s,flags=re.S); return s,M
def back(s,M): # une formule courte et la ponctuation qui la suit restent sur la même ligne
    def f(m):
        x,p=M[int(m.group(1))],m.group(2)
        return f'<span class="nw">{x}{p}</span>' if p and ' d"' not in x[:20] and len(x)<56 else x+p
    return re.sub('\x01(\\d+)\x02((?:\u00a0?[;:!?»]|[.,)])*)',f,s)
def links(s):
    def f(m):
        i,t=m.group(1),m.group(2)
        if re.match(r'ch\d$',i): return f'<a href="#cours-{i}">{t}</a>'
        if re.match(r'(ex|labo|cours)-',i): return f'<a href="#{i}">{t}</a>'
        RAPUSE.append(i); return f'<a class="rap" role="button" href="#cours-ch0" data-act="rap" data-r="{i}">{t}</a>'
    return re.sub(r'\[\[([a-z0-9-]+)\|(.+?)\]\]',f,s)
def inl(s,raw=False):
    s,M=tok_math(s)
    if not raw: s=esc(s)
    s=re.sub(r'\*\*(.+?)\*\*',r'<strong>\1</strong>',s); s=links(s); s=s.replace("'",'&#39;') if not raw else s
    return back(s,M)
def table(rows):
    R=[]
    for r in rows:
        t,M=tok_math(r.strip().strip('|')); t=re.sub(r'\[\[.*?\]\]',lambda m:m.group(0).replace('|','\x03'),t); R.append([inl(back_raw(c.strip().replace('\x03','|'),M)) for c in t.split('|')])
    return '<div class="tbl"><table><thead><tr>'+''.join(f'<th>{c}</th>' for c in R[0])+'</tr></thead><tbody>'+''.join('<tr>'+''.join(f'<td>{c}</td>' for c in r)+'</tr>' for r in R[1:])+'</tbody></table></div>'
def back_raw(s,M): # remet la formule source pour une seconde passe
    def f(m):
        x=html.unescape(re.sub(r'^<span class="tex( d)?">|</span>$','',M[int(m.group(1))])); return f'${x}$'
    return re.sub('\x01(\\d+)\x02',f,s)
def blocks(lines,ps='p'):
    out=[];i=0;L=[l.rstrip() for l in lines]
    while i<len(L):
        l=L[i]
        if not l.strip(): i+=1; continue
        if l.startswith('|'):
            j=i
            while j<len(L) and L[j].startswith('|'): j+=1
            out.append(table(L[i:j])); i=j; continue
        if l.startswith('- '):
            j=i;it=[]
            while j<len(L) and L[j].startswith('- '): it.append(inl(L[j][2:])); j+=1
            out.append('<ul>'+''.join(f'<li>{x}</li>' for x in it)+'</ul>'); i=j; continue
        if re.match(r'\d+\. ',l):
            j=i;it=[]
            while j<len(L) and re.match(r'\d+\. ',L[j]): it.append(inl(re.sub(r'^\d+\. ','',L[j]))); j+=1
            out.append('<ol>'+''.join(f'<li>{x}</li>' for x in it)+'</ol>'); i=j; continue
        if l.startswith('<'): out.append(l); i+=1; continue
        t=inl(l)
        if l.startswith('$$') and out and out[-1].startswith('<p>') and out[-1].endswith('</p>'): out[-1]=out[-1][:-4]+t+'</p>'
        else: out.append(f'<p>{t}</p>')
        i+=1
    return '\n'.join(out)
KIND={'def':('def','Définition'),'thm':('thm','À retenir'),'att':('attention','Attention'),'ex':('exemple','Exemple'),'intu':('intuition','Pour comprendre'),'hc':('horscours','Complément')}
at=lambda s: html.escape(s.replace('&#39;',"'"),quote=True)
def box(k,title,body,rap=None,mem=None):
    c,lab=KIND[k]; m=mem if mem is not None else (k in('def','thm')); t=title
    d=t # titre affiché : l'étiquette dit déjà « Exemple », « Définition »
    if k=='ex': d=re.sub(r"^(?:L(?:'|’|&#39;)|Les (?:deux )?)?[Ee]xemples?\s*",'',d)
    if d in('Formule','Définition'): d=''
    if rap: RAPS[rap]=1
    return f'<div class="box box-{c}"'+(f' id="r-{rap}"' if rap else '')+(f' data-m="{at(t)}"' if m and t else '')+f'><div class="box-h"><span class="box-k">{lab}</span> {d}</div>{body}</div>'
def demo(title,body): return f'<details class="box box-demo"><summary><span class="box-k">Démonstration</span> <span class="dm-t">{title}</span></summary><div class="demo-b">{body}</div></details>'
def figure(name,cap): return f'<figure class="cfig svgf">{figs.ALL[name]()}<figcaption>{cap}</figcaption></figure>'
def img(k,cap): IMGS.add(k); a=at(re.sub(r'<[^>]+>','',cap)); return f'<figure class="cfig"><img data-img="{k}" class="zoomable" loading="lazy" alt="{a}"><figcaption>{cap}</figcaption></figure>'
HF={'hfana_int_aire':'int_aire','hfana_int_fubini_x':'fubini'}
def cap1(s): 
    s=re.sub(r'^\s*(?:[:.]|—|–)\s*','',s).strip(); return s[:1].upper()+s[1:] if s and s[0].islower() else s
def old(h):
    h,M=tok_math(h); h=h.replace('&gt;','&gt;')
    def fg(m):
        ks,cap=m.group(1).split(','),m.group(2).replace('Figure du cours : ','').replace('Figures du cours : ','')
        cap=re.sub(r'^Figure (\d+) du poly : ',r'Figure \1 : ',cap); cap=cap[:1].upper()+cap[1:]
        if ks[0] in HF: return '\n'+figure(HF[ks[0]],cap)+'\n'
        if ks[0].startswith('hfana'): return ''
        return '\n'+img(ks[0],cap)+'\n'
    h=re.sub(r'\[\[F:([^|\]]+)\|(.*?)\]\]',fg,h,flags=re.S)
    def dv(m):
        c,b=m.group(1),m.group(2).strip(); k={'def':'def','key':'thm','warn':'att','ex':'ex'}[c]; t=''
        q=re.match(r'<b>(.*?)</b>',b,re.S)
        if q: t=q.group(1).strip().rstrip('.:').strip(); rest=b[q.end():]; b=rest
        t=re.sub(r'\s*\(cours\)','',t)
        if t in('Piège','Pièges'): t=''
        b=re.sub(r'^\s*(<br>)+','',b); b=cap1(b)
        if k in('def','thm') and not t: t='Formule'
        b='</p><p>'.join(x.strip() for x in re.split(r'<br>\s*',b) if x.strip())
        return '\n'+box(k,t,f'<p>{b}</p>')+'\n'
    h=re.sub(r'<div class="(def|key|warn|ex)">(.*?)</div>',dv,h,flags=re.S)
    h=re.sub(r'<h4>(.*?)</h4>',r'<h3>\1</h3>',h)
    h=re.sub(r'<table class="t">(.*?)</table>',lambda m:'<div class="tbl"><table>'+re.sub(r'^\s*(<tr>.*?</tr>)(.*)$',r'<thead>\1</thead><tbody>\2</tbody>',m.group(1),flags=re.S)+'</table></div>',h,flags=re.S)
    def dm(m):
        t,b=m.group(1),m.group(2); t=re.sub(r'^Démonstration\s*','',t).strip(' .:').strip(); t=re.sub(r'^(de|du|des)\s',lambda q:q.group(0),t); return demo((t[:1].upper()+t[1:]) if t else 'pas à pas',f'<p>{cap1(b)}</p>')
    h=re.sub(r'<p><b>((?:Démonstration|Unicité \(preuve|Parité \(preuve|De l’intégrale à Lagrange|Pourquoi l’erreur est)[^<]*)</b>(.*?)</p>',dm,h,flags=re.S)
    h=h.replace('<p class="small">','<p class="mut">').replace('<b>','<strong>').replace('</b>','</strong>').replace("'",'&#39;') if False else h.replace('<p class="small">','<p class="mut">').replace('<b>','<strong>').replace('</b>','</strong>')
    h=h.replace('□','').replace('✔','').replace(' ✓','')
    h=re.sub(r'<strong>Application directe (\d+)( —[^<]*| \([^<]*\))?\.?</strong>',lambda m:f'<strong>Application {m.group(1)}{m.group(2) or ""}.</strong>',h).replace('Application directe','Application')
    h=re.sub(r'(?:<p>•\s*(?:(?!</p>).)*</p>\s*){2,}',lambda m:'<ul>'+''.join(f'<li>{x.strip()}</li>' for x in re.findall(r'<p>•\s*(.*?)</p>',m.group(0),re.S))+'</ul>',h,flags=re.S)
    h=re.sub(r'data-m="([^"]*)"',lambda m:'data-m="'+at(back(m.group(1),M))+'"',h)
    return back(h,M).replace('\\ \\square','').strip()
def chapter(nm):
    n=int(re.search(r'ch(\d)',nm).group(1)); L=open(S+f'contenu/{nm}.txt',encoding='utf8').read().split('\n'); out=[];toc=[];stops=[];i=0;buf=[];ns=nm_=0
    def flush():
        if buf: out.append(blocks(buf)); buf.clear()
    while i<len(L):
        l=L[i]
        if l.startswith('# '): flush(); toc.append({'id':f'ch{n}-sec{len(toc)+1}','h':inl(l[2:])}); out.append(f'<h2 id="{toc[-1]["id"]}">{toc[-1]["h"]}</h2>')
        elif l.startswith('## '): flush(); out.append(f'<h3>{inl(l[3:])}</h3>')
        elif re.match(r':(def|thm|att|ex|intu|hc|demo|stop)\b',l):
            flush(); m=re.match(r':(\w+)\s*(.*)$',l); k,t=m.groups(); j=i+1
            while L[j]!=':end': j+=1
            body=blocks(L[i+1:j]); r=re.search(r'\s*\{([a-z0-9-]+)\}\s*$',t); rap=None
            if r: rap=r.group(1); t=t[:r.start()]
            t=inl(t)
            if k=='demo': out.append(demo(t,body))
            elif k=='stop':
                ns+=1; sid=f'ch{n}-s{ns}'; stops.append(sid)
                out.append(f'<div class="stop" data-stop="{sid}"><div class="stop-h"><span class="stop-tag">STOP</span> {t}</div><div class="stop-act"><button type="button" class="btn" data-act="stop-show">Voir la réponse</button></div><div class="stop-a" hidden>{body}<div class="stop-eval"><span>Ta réponse :</span><button type="button" class="btn ok" data-act="stop-ok">J&#39;avais juste</button><button type="button" class="btn ko" data-act="stop-ko">Je m&#39;étais trompé</button></div></div></div>')
            else: out.append(box(k,t,body,rap))
            i=j
        elif l.startswith(':mem '): flush(); nm_+=1; out.append(f'<div class="mem" id="ch{n}-m{nm_}" data-t="{at(inl(l[5:]))}"></div>')
        elif l.startswith(':pre '): flush(); out.append(f'<div class="pre-bar" data-pre="{l[5:].strip()}"></div>')
        elif l.startswith(':html '): flush(); out.append(l[6:])
        elif l.startswith(':fig '): flush(); a,c=l[5:].split('|',1); out.append(figure(a.strip(),inl(c.strip())))
        elif l.startswith(':lab '):
            flush(); a,c=l[5:].split('|',1); a=a.strip(); k,_,q=a.partition('?'); q='&amp;'.join(f'{x.split("=",1)[0]}={urllib.parse.quote(x.split("=",1)[1],safe="")}' for x in q.split('&') if x)
            out.append(f'<p class="lab-l"><a class="btn" data-lab="{k}" href="#labo-{k}{"?"+q if q else ""}">{inl(c.strip())}</a></p>')
        elif l.startswith(':old '): flush(); _,k,p=l.split(); out.append(old(OLD[k][int(p)]))
        elif l.startswith(':oldsub '):
            flush(); _,k,p,t=l.split(' ',3); h=OLD[k][int(p)]
            if t.startswith('@'): a=h.index('<p><b>Descente de gradient'); h=h[:a] if t=='@0' else h[a:]
            else:
                a=h.index('<h4>'+t); b=h.find('<h4>',a+4); h=h[a:b if b>0 else None]; h=re.sub(r'^<h4>.*?</h4>','',h)
            out.append(old(h))
        else: buf.append(l)
        i+=1
    flush(); return {'n':n,'html':'\n'.join(out),'toc':toc,'stops':stops}
if __name__=='__main__':
    for k in range(6):
        c=chapter(f'ch{k}'); print(k,len(c['html']),len(c['toc']),len(c['stops']))
    print('rappels inconnus :',sorted(set(RAPUSE)-set(RAPS))); print(len(RAPS),len(IMGS))
