"""Corrigés (ex*.txt), test des prérequis (test.txt) et formulaire (ref.txt) -> objets de data.json."""
import re, json, sys, os
S=os.path.dirname(os.path.abspath(__file__))+'/'; sys.path.insert(0,S)
import contenu as C
rd=lambda f: open(S+'contenu/'+f,encoding='utf8').read()
KEY=re.compile(r'^(src|lab|en|me|hyp|q|s|co|cp|at|r|er|ar|ca|df):(?: (.*))?$')
def split2(s): return [x.strip() for x in s.split('||')]
def lab(s):
    a,_,c=s.partition(' | '); k,_,q=a.strip().partition('?'); p={}
    for x in q.split('&'):
        if x: i,_,v=x.partition('='); p[i]=v
    return {'k':k,'p':p,'l':C.inl(c.strip())}
def parse_ex(txt):
    out=[]
    for blk in re.split(r'^=== ',txt,flags=re.M)[1:]:
        L=blk.rstrip().split('\n'); h=[x.strip() for x in re.split(r' \| ',L[0])]; assert len(h)==6,L[0]
        fid,t,n,g,pc,d=h; pc=int(pc); F=[]
        for l in L[1:]:
            m=KEY.match(l)
            if m: F.append([m.group(1),[m.group(2)] if m.group(2) else []])
            elif F: F[-1][1].append(l)
            elif l.strip(): raise SystemExit('hors champ : '+l)
        e={'id':fid,'t':C.inl(t),'n':n,'g':g,'ch':[pc],'pc':pc,'src':'','d':int(d),'en':'','hyp':'','me':'','ou':[],'q':[],'er':'','ar':[],'ca':[],'lab':[]}
        q=None
        for k,b in F:
            B=lambda: C.blocks(b)
            if k=='src': e['src']=C.inl(' '.join(b))
            elif k=='lab': e['lab'].append(lab(b[0]))
            elif k in('en','me','hyp','er'): e[k]=B()
            elif k=='q': q={'q':C.inl(b[0]),'b':[],'co':'','at':'','cp':'','r':[]}; e['q'].append(q)
            elif k=='s': q['b'].append({'s':1,'h':f'<p class="st"><strong>{C.inl(b[0])}</strong></p>'+C.blocks(b[1:])})
            elif k in('co','at','cp'): 
                tgt=q if q is not None else e
                q[k]=(q[k]+B())
            elif k=='r': a,v=b[0].rsplit(' | ',1); q['r'].append([C.inl(a.strip()),C.inl(v.strip())])
            elif k=='ar': e['ar']=[C.inl(x[2:]) for x in b if x.startswith('- ')]
            elif k=='ca': a,v=split2(' '.join(b)); e['ca'].append([C.inl(a),f'<p>{C.inl(v)}</p>'])
            elif k=='df':
                p=split2(' '.join(b)); assert len(p)==7,(fid,len(p),p); i=int(p[5]); assert 0<=i<4
                e['df']={'q':f'<p>{C.inl(p[0])}</p>','c':[C.inl(x) for x in p[1:5]],'b':i,'x':f'<p>{C.inl(p[6])}</p>'}
        assert e['q'] and e['en'],fid
        use=set(re.findall(r'data-r="([^"]+)"',json.dumps(e).replace('\\"','"')))
        out.append(e)
    return out
EXTRA_CH={'ctrl-dl':[1,0],'ex1516-1':[0],'devm-2':[1,0],'devm-3':[3,0],'ex2223-2':[4,1],'dm2526-3':[5,3],'dm2324-3':[3],'ex2324-2':[4],'ananum-chol':[5]}
def test():
    out=[];cur=None
    for l in rd('test.txt').split('\n'):
        if l.startswith('# '): n,t=l[2:].split(' | '); cur={'n':int(n),'t':t,'q':[]}; out.append(cur)
        elif l.strip():
            p=split2(l); assert len(p)==8,(len(p),l); assert p[6] in C.RAPS,p[6]
            cur['q'].append({'q':C.inl(p[0]),'c':[C.inl(x) for x in p[1:5]],'b':int(p[5]),'r':p[6],'x':C.inl(p[7])})
    return out
def refs():
    out=[]
    for blk in re.split(r'^@',rd('ref.txt'),flags=re.M)[1:]:
        L=blk.rstrip().split('\n'); n,t=L[0].split(' ',1); h='';sec=None;buf=[]
        def fl():
            nonlocal h
            if sec: h+=(f'<section class="ref-sec"><h3>{C.inl(sec[1])}</h3>{C.blocks(buf)}</section>' if sec[0]=='#' else f'<details class="ref-sec"><summary>{C.inl(sec[1])}</summary>{C.blocks(buf)}</details>')
        for l in L[1:]:
            if l[:2] in('# ','> '): fl(); sec=(l[0],l[2:]); buf=[]
            else: buf.append(l)
        fl(); out.append({'n':int(n),'title':t.split(' : ',1)[1][:1].upper()+t.split(' : ',1)[1][1:],'html':h})
    return out
EPREUVES=[
 ['Examen 2024-2025','L3 GC et Géotechnique, 2 h 45, documents autorisés',165,['ex2425-1','ex2425-2','ex2425-3','ex2425-4']],
 ['Rattrapage 2023-2024, sujets de 2 h','les sujets 1 et 2 du fichier « Contrôle 2024-2025 », réunis',120,['ctrl-fpv','ctrl-dl']],
 ['Examen 2023-2024','L3 GC et Géotechnique, 1 h, documents autorisés',60,['ex2324-1','ex2324-2','ex2324-3']],
 ['Examen 2022-2023','L3 GC et Géotechnique, 2 h 30, documents autorisés',150,['ex2223-1','ex2223-2','ex2223-3']],
 ['Examen 2021-2022','L3 GC et Géotechnique, 2 h 30, documents autorisés',150,['ex2122-1','ex2122-2','ex2122-3']],
 ['Examen 2015-2016','L3 GC et Géotechnique, 2 h, documents autorisés',120,['ex1516-1','ex1516-2','ex1516-3','ex1516-4']],
 ['Devoir du 5 décembre 2013','M. Tall, 2 h, quatre exercices de 5 points',120,['dev13-1','dev13-2','dev13-3','dev13-4']],
 ['Devoir manuscrit L3 GC et Géotechnique','durée non indiquée ; 2 h conseillées',120,['devm-1','devm-2','devm-3']],
 ['DM 2023-2024','durée non indiquée ; 1 h 30 conseillée',90,['dm2324-1','dm2324-2','dm2324-3','dm2324-4']],
 ["Projet d'analyse numérique 2025-2026",'à la maison ; 2 h 15 conseillées',135,['dm2526-1','dm2526-2','dm2526-3']],
]
def build():
    ex=[]
    for f in('ex1.txt','ex2.txt','ex3.txt','ex4.txt','ex5.txt'): ex+=parse_ex(rd(f))
    for e in ex:
        for c in EXTRA_CH.get(e['id'],[]):
            if c not in e['ch']: e['ch'].append(c)
    ORD={'examen':0,'devoir':1,'td':2,'cours':3}
    ids=[e['id'] for e in ex]; assert len(ids)==len(set(ids))
    for _,_,_,l in EPREUVES:
        for i in l: assert i in ids,i
    ex.sort(key=lambda e:(e['pc'],{'td':0,'devoir':1,'examen':2,'cours':3}[e['n']]))
    return ex
if __name__=='__main__':
    for k in range(6): C.chapter(f'ch{k}')
    ex=build(); t=test(); r=refs()
    print(len(ex),'corrigés',sum(len(e['ca']) for e in ex),'cartes',sum('df' in e for e in ex),'défis',len(t),sum(len(m['q']) for m in t),'questions de test',[len(x['html']) for x in r])
    print('rappels inconnus :',sorted(set(C.RAPUSE)-set(C.RAPS)))
    from collections import Counter; print(Counter((e['pc'],e['n']) for e in ex))
