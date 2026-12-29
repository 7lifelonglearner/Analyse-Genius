// Toutes les formules passent-elles dans KaTeX ? Reste-t-il du code LaTeX hors formule ?
import fs from 'fs'; import vm from 'vm'; import path from 'path'; import { fileURLToPath } from 'url';
const R = path.join(path.dirname(fileURLToPath(import.meta.url)), '..') + '/', D = process.argv[2] || R;
const ctx = {}; ctx.window = ctx; ctx.self = ctx; ctx.document = { compatMode: 'CSS1Compat', createElement: () => ({ setAttribute() {}, appendChild() {}, style: {} }), createTextNode: () => ({}), createElementNS: () => ({ setAttribute() {}, appendChild() {} }) }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(R + 'katex.js', 'utf8'), ctx); vm.runInContext(fs.readFileSync(path.join(D, 'donnees.js'), 'utf8'), ctx); const K = ctx.katex; let n = 0, bad = 0, reste = 0;
const un = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const walk = (o, p) => {
  if (typeof o === 'string') {
    for (const m of o.matchAll(/<span class="tex( d)?">([\s\S]*?)<\/span>/g)) { n++; try { K.renderToString(un(m[2]), { displayMode: !!m[1], throwOnError: true, strict: 'ignore' }); } catch (e) { bad++; if (bad < 30) console.log(p, '::', un(m[2]).slice(0, 120), '=>', e.message.slice(0, 140)); } }
    const rest = o.replace(/<span class="tex( d)?">[\s\S]*?<\/span>/g, '').replace(/<[^>]*>/g, ''), m = /.{0,50}(\$|\\[a-zA-Z]+|\*\*|\[\[|\]\]).{0,50}/.exec(rest); if (m && !/\.p\.expr$|\.lab\./.test(p)) { reste++; if (reste < 40) console.log('RESTE', p, m[0]); }
  } else if (o && typeof o === 'object') for (const k in o) walk(o[k], p + '.' + ((o[k] && o[k].id) || k));
};
walk(ctx.__MS_DATA, ''); console.log(n, 'formules,', bad, 'erreur(s),', reste, 'reste(s)'); process.exit(bad || reste ? 1 : 0);
