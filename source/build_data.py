import sys, os, json, datetime
S=os.path.dirname(os.path.abspath(__file__))+'/'; sys.path.insert(0,S)
import contenu as C, exercices as X
META={0:('Les bases à réactiver','Prérequis','Fiches de rappel ajoutées : lycée et DUT, choisies d’après ce que les cinq chapitres et les épreuves utilisent'),
1:('Développements limités et formules de Taylor','Développements limités','cours du Dr H. Fall, chapitre 1'),
2:('Fonctions de plusieurs variables','Plusieurs variables','cours du Dr H. Fall, chapitre 2'),
3:('Intégrales simples et multiples','Intégrales multiples','cours du Dr H. Fall, chapitre 3'),
4:('Équations différentielles','Équations différentielles','cours du Dr H. Fall, chapitre 4'),
5:('Méthodes numériques','Méthodes numériques','projet d’analyse numérique 2025-2026 et photo « Analyse numérique (1) » de ton dossier ; cours et démonstrations rédigés ici')}
def data():
    ch=[]
    for n in range(6):
        c=C.chapter(f'ch{n}'); t,s,r=META[n]; ch.append({'n':n,'title':t,'short':s,'cref':r,'html':c['html'],'toc':c['toc'],'stops':c['stops']})
    ex=X.build(); d={'v':1,'built':datetime.date.today().isoformat(),'chapters':ch,'refs':X.refs(),'ex':ex,'test':X.test(),'epreuves':[{'t':a,'d':b,'m':c,'ids':i} for a,b,c,i in X.EPREUVES]}
    bad=sorted(set(C.RAPUSE)-set(C.RAPS)); assert not bad,bad
    return d
if __name__=='__main__':
    d=data(); print(len(json.dumps(d,ensure_ascii=False)),'caractères',len(d['ex']),'corrigés')
