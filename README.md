# Analyse-Genius
Web app pour apprendre l'Analyse, licence 3 de génie civil, UFR SI, d'après le cours du Dr H. Fall.

## Ce qu'il y a dedans
- Les prérequis : 12 fiches, un test de 36 questions, et des rappels qui s'ouvrent dans le cours sans quitter la page
- 5 chapitres : développements limités, fonctions de plusieurs variables, intégrales multiples, équations différentielles, méthodes numériques, avec des points STOP et « Retenir cette partie »
- 54 corrigés pas à pas : TD, devoirs et examens
- 10 vraies épreuves chronométrées, des cartes, des défis, un carnet d'erreurs, un formulaire
- 8 labos : Taylor, relief et courbes de niveau, domaines, champ de directions, ordre 2, interpolation, intégration, gammes
- 6 fiches de révision, une par chapitre : définitions, formules, méthode, pièges, exemple, questions. Deux pages en PDF

L'app s'ouvre aussi sans réseau après une première visite. Un PDF reste disponible sans réseau une fois qu'il a été téléchargé. La progression est enregistrée dans le navigateur de chaque appareil.

## Mettre en ligne
Dans GitHub : Settings, puis Pages, puis « Deploy from a branch », branche `main`, dossier `/ (root)`, et Save. L'adresse est https://7lifelonglearner.github.io/Analyse-Genius/

## Organisation du dépôt
| Emplacement | Contenu |
|---|---|
| `index.html`, `app.js`, `donnees.js`, `style.css`, `sw.js` | le site, produit par `source/build.py` : ne pas modifier à la main |
| `pdf/`, `icones/`, `polices/`, `textures/` | PDF, icônes, polices, dessins des chapitres |
| `source/app.js`, `source/style.css`, `source/page.html` | le programme, l'apparence, la page |
| `source/ana.js` | les calculs : dérivées, développements limités, équations différentielles, interpolation… |
| `source/contenu/` | le contenu : cours (`ch0.txt` à `ch5.txt`, `lecons/`), corrigés (`ex1.txt` à `ex5.txt`), test, formulaire |
| `source/figs.py`, `source/textures/` | figures du cours, dessins des chapitres |
| `source/fiches/` | les fiches de révision : un texte `chN.txt` par chapitre, les dessins dans `figures.py` |
| `test/` | contrôles |

## Modifier le site
Il faut Python 3, sans rien installer d'autre.

```
python3 source/build.py
```

Pour regarder le résultat avant de l'envoyer : `python3 -m http.server`, puis ouvrir http://localhost:8000.

### Écrire dans les fichiers `.txt`
`$…$` pour une formule, `$$…$$` pour une formule seule sur sa ligne, `**…**` pour le gras. Un encadré commence par `:def`, `:thm`, `:ex`, `:att`, `:intu`, `:demo` ou `:stop` et finit par `:end`. `{nom}` après le titre d'un encadré lui donne un nom, et `[[nom|texte]]` ouvre cet encadré depuis n'importe quel chapitre.

## Changer une fiche de révision
Modifie `source/fiches/chN.txt` (une ligne par définition, formule, étape…), puis :

```
python3 source/fiches/fiches.py
python3 source/fiches/pdf.py        # il faut Chrome, Playwright et pikepdf
python3 source/build.py
```

## Contrôler
```
node test/calcul.mjs               # calculs des labos
node test/tex.mjs                  # toutes les formules
python3 test/balayage.py           # toutes les pages, téléphone et ordinateur (site servi sur le port 8000)
```
