/* Calculs d'Analyse (sans DOM). Chargé dans la page avant app.js, et testé par test/ana-test.mjs. */
var ANA = (function () {
  'use strict';
  const clean = (x) => (Math.abs(x) < 1e-12 ? 0 : x);
  // ================================================================ expressions : analyseur sûr, sans eval
  const FN = { arctan: Math.atan, arcsin: Math.asin, arccos: Math.acos, sh: Math.sinh, ch: Math.cosh, th: Math.tanh, exp: Math.exp, ln: Math.log, log: Math.log, sin: Math.sin, cos: Math.cos, tan: Math.tan, sqrt: Math.sqrt, abs: Math.abs, sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, atan: Math.atan, asin: Math.asin, acos: Math.acos };
  function parse(src) {
    const s = String(src).replace(/\*\*/g, '^').replace(/,/g, '.').replace(/²/g, '^2').replace(/³/g, '^3').replace(/−/g, '-').replace(/·|×/g, '*').replace(/√/g, 'sqrt').replace(/;/g, ' ');
    const toks = []; let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (/\s/.test(ch)) { i++; continue; }
      if (/[0-9.]/.test(ch)) { let j = i; while (j < s.length && /[0-9.]/.test(s[j])) j++; if (/[eE]/.test(s[j]) && /[-+0-9]/.test(s[j + 1] || '') && /[0-9]/.test(s[j + 1] === '-' || s[j + 1] === '+' ? s[j + 2] || '' : s[j + 1])) { j += 2; while (j < s.length && /[0-9]/.test(s[j])) j++; } toks.push({ t: 'n', v: parseFloat(s.slice(i, j)) }); i = j; continue; }
      if (/[A-Za-zαβγδλμνπθωτσ_]/.test(ch)) { let j = i; while (j < s.length && /[A-Za-z0-9_αβγδλμνπθωτσ]/.test(s[j])) j++; const w = s.slice(i, j); if (/^[xy]{2,}$/.test(w)) for (const c of w) toks.push({ t: 'id', v: c }); else toks.push({ t: 'id', v: w }); i = j; continue; }
      if ('+-*/^()'.includes(ch)) { toks.push({ t: ch }); i++; continue; }
      throw new Error(`caractère inattendu « ${ch} »`);
    }
    let p = 0;
    const peek = () => toks[p], eat = (t) => { if (!toks[p] || toks[p].t !== t) throw new Error(`« ${t} » attendu`); return toks[p++]; };
    function prim() {
      const k = peek();
      if (!k) throw new Error('expression incomplète');
      if (k.t === 'n') { p++; return { n: k.v }; }
      if (k.t === '(') { p++; const e = expr(); eat(')'); return e; }
      if (k.t === '-') { p++; return { u: '-', a: pow() }; }
      if (k.t === '+') { p++; return pow(); }
      if (k.t === 'id') {
        p++;
        if (peek() && peek().t === '(') { if (!FN[k.v]) throw new Error(`fonction inconnue « ${k.v} »`); p++; const a = expr(); eat(')'); return { f: k.v, a }; }
        if (k.v === 'pi' || k.v === 'π') return { n: Math.PI };
        if (k.v === 'e') return { n: Math.E };
        return { v: k.v };
      }
      throw new Error(`« ${k.t} » inattendu`);
    }
    function pow() { const b = prim(); if (peek() && peek().t === '^') { p++; return { b: '^', l: b, r: unary() }; } return b; }
    function unary() { if (peek() && peek().t === '-') { p++; return { u: '-', a: unary() }; } return pow(); }
    function term() {
      let l = unary();
      for (;;) {
        const k = peek();
        if (k && (k.t === '*' || k.t === '/')) { p++; l = { b: k.t, l, r: unary() }; }
        else if (k && (k.t === 'id' || k.t === 'n' || k.t === '(')) l = { b: '*', l, r: unary() }; // produit implicite : 2t, 2(X1+1)
        else return l;
      }
    }
    function expr() { let l = term(); for (;;) { const k = peek(); if (k && (k.t === '+' || k.t === '-')) { p++; l = { b: k.t, l, r: term() }; } else return l; } }
    const ast = expr();
    if (p < toks.length) throw new Error(`« ${toks[p].t === 'id' || toks[p].t === 'n' ? toks[p].v : toks[p].t} » inattendu`);
    return ast;
  }
  function vars(ast, out = new Set()) { if (ast.v) out.add(ast.v); for (const k of ['a', 'l', 'r']) if (ast[k]) vars(ast[k], out); return out; }
  function ev(a, env) {
    if ('n' in a) return a.n;
    if (a.v) { if (!(a.v in env)) throw new Error(`variable inconnue « ${a.v} »`); return env[a.v]; }
    if (a.u) return -ev(a.a, env);
    if (a.f) return FN[a.f](ev(a.a, env));
    const l = ev(a.l, env), r = ev(a.r, env);
    switch (a.b) { case '+': return l + r; case '-': return l - r; case '*': return l * r; case '/': return l / r; default: return Math.pow(l, r); }
  }
  function compile(src, allowed) {
    const ast = parse(src);
    if (allowed) for (const v of vars(ast)) if (!allowed.includes(v)) throw new Error(`variable « ${v} » non permise (permises : ${allowed.join(', ')})`);
    return (env) => ev(ast, env);
  }
  // version rapide : fermetures de deux variables (les labos évaluent des milliers de points)
  function clos(a, names) {
    if ('n' in a) { const n = a.n; return () => n; }
    if (a.v) { const i = names.indexOf(a.v); if (i < 0) throw new Error(`variable « ${a.v} » non permise (permises : ${names.join(', ')})`); return i === 0 ? (x) => x : (x, y) => y; }
    if (a.u) { const f = clos(a.a, names); return (x, y) => -f(x, y); }
    if (a.f) { const g = FN[a.f], f = clos(a.a, names); return (x, y) => g(f(x, y)); }
    const l = clos(a.l, names), r = clos(a.r, names);
    switch (a.b) { case '+': return (x, y) => l(x, y) + r(x, y); case '-': return (x, y) => l(x, y) - r(x, y); case '*': return (x, y) => l(x, y) * r(x, y); case '/': return (x, y) => l(x, y) / r(x, y);
      default: if ('n' in a.r && a.r.n === 2) return (x, y) => { const t = l(x, y); return t * t; }; return (x, y) => Math.pow(l(x, y), r(x, y)); }
  }
  const fn2 = (src, names = ['x', 'y']) => clos(typeof src === 'string' ? parse(src) : src, names);
  // dérivée numérique (différences centrées, pas relatif)
  function d1(f, x) { const h = 1e-5 * Math.max(1, Math.abs(x)); return (f(x + h) - f(x - h)) / (2 * h); }
  function d2(f, x) { const h = 1e-4 * Math.max(1, Math.abs(x)); return (f(x + h) - 2 * f(x) + f(x - h)) / (h * h); }


  // ================================================================ arbre -> LaTeX
  const num = (v) => String(+(+v).toPrecision(10)).replace('.', '{,}');
  const isN = (a, v) => 'n' in a && (v === undefined || a.n === v);
  const TXF = { exp: '\\exp', ln: '\\ln', log: '\\ln', sin: '\\sin', cos: '\\cos', tan: '\\tan', sinh: '\\operatorname{sh}', cosh: '\\operatorname{ch}', tanh: '\\operatorname{th}', sh: '\\operatorname{sh}', ch: '\\operatorname{ch}', th: '\\operatorname{th}', atan: '\\arctan', asin: '\\arcsin', acos: '\\arccos', arctan: '\\arctan', arcsin: '\\arcsin', arccos: '\\arccos' };
  // priorités : 1 somme, 2 produit, 3 opposé, 4 puissance, 5 atome
  function prec(a) { if ('n' in a) return a.n < 0 ? 3 : 5; if (a.v || a.f) return 5; if (a.u) return 3; return a.b === '+' || a.b === '-' ? 1 : a.b === '^' ? 4 : 2; }
  function toTex(a) {
    const P = (x, p) => (prec(x) < p ? `\\left(${toTex(x)}\\right)` : toTex(x));
    if ('n' in a) return a.n === Math.PI ? '\\pi' : a.n === Math.E ? 'e' : num(a.n).replace('e+', '\\cdot10^');
    if (a.v) return a.v;
    if (a.u) return `-${P(a.a, 2)}`;
    if (a.f) {
      if (a.f === 'sqrt') return `\\sqrt{${toTex(a.a)}}`;
      if (a.f === 'abs') return `\\left|${toTex(a.a)}\\right|`;
      if (a.f === 'exp') return `e^{${toTex(a.a)}}`;
      return `${TXF[a.f]}${/^[a-z0-9]$/.test(toTex(a.a)) ? '\\,' + toTex(a.a) : `\\left(${toTex(a.a)}\\right)`}`;
    }
    if (a.b === '+') return `${toTex(a.l)}+${P(a.r, a.r.u || (isN(a.r) && a.r.n < 0) ? 4 : 1)}`;
    if (a.b === '-') return `${toTex(a.l)}-${P(a.r, 2)}`;
    if (a.b === '/') return `\\frac{${toTex(a.l)}}{${toTex(a.r)}}`;
    if (a.b === '^') {
      const f = a.l.f && a.l.f !== 'sqrt' && a.l.f !== 'exp' && a.l.f !== 'abs' && isN(a.r) && a.r.n > 0;
      if (f) return `${TXF[a.l.f]}^{${toTex(a.r)}}${/^[a-z0-9]$/.test(toTex(a.l.a)) ? '\\,' + toTex(a.l.a) : `\\left(${toTex(a.l.a)}\\right)`}`;
      return `${P(a.l, 5)}^{${toTex(a.r)}}`;
    }
    const L = P(a.l, 2), R = P(a.r, 3), dot = /^[-\d]/.test(R) || (/\d$/.test(L) && /^\\frac/.test(R));
    return `${L}${dot ? '\\times ' : /[a-zA-Z}]$/.test(L) && /^[a-zA-Z\\]/.test(R) ? '\\,' : ''}${R}`;
  }

  // ================================================================ dérivation formelle, avec simplifications simples
  const n_ = (n) => ({ n }), op = (b, l, r) => ({ b, l, r }), fn = (f, a) => ({ f, a }), neg = (a) => ({ u: '-', a });
  const key = (a) => JSON.stringify(a);
  const hasV = (a, v) => vars(a).has(v);
  function simp(a) {
    if ('n' in a || a.v) return a;
    if (a.u) { const x = simp(a.a); if (isN(x)) return n_(-x.n); if (x.u) return x.a; if (x.b === '*' && isN(x.l)) return simp(op('*', n_(-x.l.n), x.r)); return neg(x); }
    if (a.f) { const x = simp(a.a); if (a.f === 'exp' && isN(x, 0)) return n_(1); if ((a.f === 'ln' || a.f === 'log') && isN(x, 1)) return n_(0); if (a.f === 'cos' && isN(x, 0)) return n_(1); if (/^(sin|tan|sh|sinh)$/.test(a.f) && isN(x, 0)) return n_(0); return fn(a.f, x); }
    const l = simp(a.l), r = simp(a.r);
    const N = isN(l) && isN(r) && ![Math.PI, Math.E].includes(l.n) && ![Math.PI, Math.E].includes(r.n);
    if (a.b === '+') { if (isN(l, 0)) return r; if (isN(r, 0)) return l; if (N) return n_(l.n + r.n); if (r.u) return simp(op('-', l, r.a)); if (isN(r) && r.n < 0) return op('-', l, n_(-r.n)); if (r.b === '*' && isN(r.l) && r.l.n < 0) return op('-', l, simp(op('*', n_(-r.l.n), r.r))); if (l.u) return simp(op('-', r, l.a)); if (key(l) === key(r)) return simp(op('*', n_(2), l)); return op('+', l, r); }
    if (a.b === '-') { if (isN(r, 0)) return l; if (isN(l, 0)) return simp(neg(r)); if (N) return n_(l.n - r.n); if (r.u) return simp(op('+', l, r.a)); if (isN(r) && r.n < 0) return op('+', l, n_(-r.n)); if (r.b === '*' && isN(r.l) && r.l.n < 0) return op('+', l, simp(op('*', n_(-r.l.n), r.r))); if (key(l) === key(r)) return n_(0); return op('-', l, r); }
    if (a.b === '*') {
      if (isN(l, 0) || isN(r, 0)) return n_(0); if (isN(l, 1)) return r; if (isN(r, 1)) return l; if (N) return n_(l.n * r.n);
      if (l.u) return simp(neg(op('*', l.a, r))); if (r.u) return simp(neg(op('*', l, r.a)));
      if (isN(r)) return simp(op('*', r, l));
      if (isN(l) && r.b === '*' && isN(r.l)) return simp(op('*', n_(l.n * r.l.n), r.r));
      if (isN(l) && r.b === '/' && isN(r.r) && Number.isInteger(l.n / r.r.n)) return simp(op('*', n_(l.n / r.r.n), r.l));
      if (l.b === '*' && isN(l.l) && !isN(r)) return simp(op('*', l.l, op('*', l.r, r)));
      if (r.b === '*' && isN(r.l)) return simp(op('*', r.l, op('*', l, r.r)));
      if (r.b === '/' && isN(r.l, 1)) return simp(op('/', l, r.r)); if (l.b === '/' && isN(l.l, 1)) return simp(op('/', r, l.r));
      const pw = (z) => (z.b === '^' && isN(z.r) ? [z.l, z.r.n] : [z, 1]), [bl, el] = pw(l), [br, er] = pw(r);
      if (key(bl) === key(br)) return simp(op('^', bl, n_(el + er)));
      if (l.f === 'exp' && r.f !== 'exp' && !(r.b === '*')) return op('*', r, l); // l'exponentielle en dernier
      return op('*', l, r);
    }
    if (a.b === '/') {
      if (isN(l, 0)) return n_(0); if (isN(r, 1)) return l; if (l.u) return simp(neg(op('/', l.a, r))); if (key(l) === key(r)) return n_(1);
      if (N && Number.isInteger(l.n / r.n)) return n_(l.n / r.n);
      if (isN(l) && l.n < 0) return neg(op('/', n_(-l.n), r));
      if (l.b === '*' && isN(l.l) && l.l.n < 0) return neg(simp(op('/', op('*', n_(-l.l.n), l.r), r)));
      return op('/', l, r);
    }
    if (isN(r, 0)) return n_(1); if (isN(r, 1)) return l; if (N && Number.isInteger(r.n) && r.n > 0 && r.n < 9) return n_(Math.pow(l.n, r.n));
    if (l.b === '^' && isN(l.r) && isN(r)) return simp(op('^', l.l, n_(l.r.n * r.n)));
    if (isN(l) && l.n === Math.E) return fn('exp', r);
    return op('^', l, r);
  }
  function der(a, v) {
    if ('n' in a) return n_(0);
    if (a.v) return n_(a.v === v ? 1 : 0);
    if (!hasV(a, v)) return n_(0);
    if (a.u) return neg(der(a.a, v));
    if (a.f) {
      const u = a.a, d = der(u, v), m = (x) => op('*', d, x);
      switch (a.f) {
        case 'exp': return m(a);
        case 'ln': case 'log': return op('/', d, u);
        case 'sin': return m(fn('cos', u));
        case 'cos': return neg(m(fn('sin', u)));
        case 'tan': return op('/', d, op('^', fn('cos', u), n_(2)));
        case 'sqrt': return op('/', d, op('*', n_(2), a));
        case 'sinh': case 'sh': return m(fn('ch', u));
        case 'cosh': case 'ch': return m(fn('sh', u));
        case 'tanh': case 'th': return op('/', d, op('^', fn('ch', u), n_(2)));
        case 'atan': case 'arctan': return op('/', d, op('+', n_(1), op('^', u, n_(2))));
        case 'asin': case 'arcsin': return op('/', d, fn('sqrt', op('-', n_(1), op('^', u, n_(2)))));
        case 'acos': case 'arccos': return neg(op('/', d, fn('sqrt', op('-', n_(1), op('^', u, n_(2))))));
        default: return op('/', op('*', d, u), a); // valeur absolue
      }
    }
    const { l, r } = a, dl = () => der(l, v), dr = () => der(r, v);
    if (a.b === '+' || a.b === '-') return op(a.b, dl(), dr());
    if (a.b === '*') return op('+', op('*', dl(), r), op('*', l, dr()));
    if (a.b === '/') return hasV(r, v) ? op('/', op('-', op('*', dl(), r), op('*', l, dr())), op('^', r, n_(2))) : op('/', dl(), r);
    if (!hasV(r, v)) return op('*', op('*', r, op('^', l, simp(op('-', r, n_(1))))), dl());
    if (isN(l) && l.n === Math.E) return op('*', dr(), a);
    return op('*', a, der(op('*', r, fn('ln', l)), v));
  }
  const simpAll = (a) => { let p = '', q = key(a); for (let i = 0; i < 12 && p !== q; i++) { p = q; a = simp(a); q = key(a); } return a; };
  // range un produit ou un quotient : 3(x² ln x) devient 3x² ln x, x³/x devient x²
  const gcd = (a, b) => (b ? gcd(b, a % b) : a), entier = (x) => Number.isInteger(x) && Math.abs(x) < 1e9;
  function tidy(a) {
    if ('n' in a || a.v) return a;
    if (a.f) return fn(a.f, tidy(a.a));
    if (a.b === '+' || a.b === '-') return op(a.b, tidy(a.l), tidy(a.r));
    if (a.b === '^') return op('^', tidy(a.l), tidy(a.r));
    let p = 1, q = 1, bad = false; const F = new Map();
    const add = (b, e) => { const k = key(b), o = F.get(k); if (o) o.e += e; else F.set(k, { b, e }); };
    const go = (z, s) => {
      if (z.u) { p = -p; return go(z.a, s); }
      if (z.b === '*') { go(z.l, s); return go(z.r, s); }
      if (z.b === '/') { go(z.l, s); return go(z.r, -s); }
      if (isN(z)) { if (!entier(z.n)) { bad = true; return; } if (s > 0) p *= z.n; else q *= z.n; return; }
      if (z.b === '^' && isN(z.r) && !z.l.b) return add(tidy(z.l), s * z.r.n);
      if (z.b === '^' && isN(z.r)) return add(tidy(z.l), s * z.r.n);
      add(tidy(z), s);
    };
    go(a, 1);
    if (bad || !p || !q || !entier(p) || !entier(q)) return a.u ? neg(tidy(a.a)) : op(a.b, tidy(a.l), tidy(a.r));
    const g = gcd(Math.abs(p), Math.abs(q)) || 1, neg_ = (p < 0) !== (q < 0); p = Math.abs(p) / g; q = Math.abs(q) / g;
    const rang = (b) => (b.v ? 0 : b.b ? 1 : b.f === 'exp' ? 3 : 2), L = [...F.values()].filter((o) => o.e).sort((u, v) => rang(u.b) - rang(v.b));
    const prod = (n, l) => { let r = n === 1 && l.length ? null : n_(n); for (const o of l) { const t = o.e === 1 ? o.b : op('^', o.b, n_(o.e)); r = r ? op('*', r, t) : t; } return r; };
    const D = L.filter((o) => o.e < 0).map((o) => ({ b: o.b, e: -o.e })), N = prod(p, L.filter((o) => o.e > 0)), r = D.length || q !== 1 ? op('/', N, prod(q, D)) : N;
    return neg_ ? neg(r) : r;
  }
  const diff = (a, v) => tidy(simpAll(der(simpAll(a), v)));

  // ================================================================ séries tronquées (développements limités exacts, sans dérivée numérique)
  // s = { v, c } représente Σ c[k] h^(v+k), connu jusqu'à l'ordre v + c.length − 1
  const NT = 26;
  const ser = (v, c) => { let k = 0; const m = Math.max(1e-300, ...c.map(Math.abs)); while (k < c.length && Math.abs(c[k]) <= 1e-13 * m) k++; return k === c.length ? { v: v + c.length, c: [], z: true } : { v: v + k, c: c.slice(k) }; };
  const cst = (x) => (x === 0 ? { v: 1e6, c: [], z: true } : { v: 0, c: [x].concat(Array(NT - 1).fill(0)) });
  const at = (s, k) => (k < s.v || k - s.v >= s.c.length ? 0 : s.c[k - s.v]);
  const end = (s) => s.v + s.c.length; // premier ordre inconnu
  function sAdd(a, b, k = 1) { const v = Math.min(a.v, b.v), e = Math.min(end(a), end(b)); if (e <= v) return { v: e, c: [], z: true }; const A = [], big = Math.max(...a.c.map(Math.abs), ...b.c.map(Math.abs), 1e-300); for (let i = v; i < e; i++) { const x = at(a, i), y = k * at(b, i), t = x + y; A.push(Math.abs(t) < 4e-15 * (Math.abs(x) + Math.abs(y)) * 8 ? 0 : t); } return ser(v, A); }
  function sMul(a, b) { if (a.z || b.z) return { v: a.v + b.v, c: [], z: true }; const n = Math.min(a.c.length, b.c.length), A = Array(n).fill(0); for (let i = 0; i < n; i++) for (let j = 0; i + j < n; j++) A[i + j] += a.c[i] * b.c[j]; return { v: a.v + b.v, c: A }; }
  function sInv(b) { if (b.z) throw new Error('division par zéro'); const n = b.c.length, A = [1 / b.c[0]]; for (let k = 1; k < n; k++) { let t = 0; for (let j = 1; j <= k; j++) t += b.c[j] * A[k - j]; A.push(-t / b.c[0]); } return { v: -b.v, c: A }; }
  const full = (s) => { if (s.v < 0) throw Object.assign(new Error('infini'), { inf: true }); const e = Math.min(NT, end(s)), A = []; for (let i = 0; i < e; i++) A.push(at(s, i)); return A.length ? A : [0]; }; // coefficients depuis l'ordre 0
  const dS = (A) => A.slice(1).map((x, i) => (i + 1) * x);
  const iS = (A, c0) => [c0].concat(A.map((x, i) => x / (i + 1)));
  const cm = (A, B) => { const n = Math.min(A.length, B.length), R = Array(n).fill(0); for (let i = 0; i < n; i++) for (let j = 0; i + j < n; j++) R[i + j] += A[i] * B[j]; return R; };
  function sExp(s) { const A = full(s), n = A.length, E = [Math.exp(A[0])]; for (let k = 1; k < n; k++) { let t = 0; for (let j = 1; j <= k; j++) t += j * A[j] * E[k - j]; E.push(t / k); } return ser(0, E); }
  function sSC(s) { const A = full(s), n = A.length, S = [Math.sin(A[0])], C = [Math.cos(A[0])]; if (Math.abs(S[0]) < 1e-15) S[0] = 0; if (Math.abs(C[0]) < 1e-15) C[0] = 0; for (let k = 1; k < n; k++) { let p = 0, q = 0; for (let j = 1; j <= k; j++) { p += j * A[j] * C[k - j]; q -= j * A[j] * S[k - j]; } S.push(p / k); C.push(q / k); } return [ser(0, S), ser(0, C)]; }
  function sLn(s) { if (s.z || s.v !== 0) throw Object.assign(new Error('ln'), { msg: 'le logarithme tend vers l\'infini en ce point' }); if (s.c[0] <= 0) throw Object.assign(new Error('ln'), { msg: 'le contenu du logarithme est négatif en ce point' }); const A = s.c, q = cm(dS(A), sInv({ v: 0, c: A }).c); return ser(0, iS(q, Math.log(A[0]))); }
  function sPow(s, p) {
    if (Number.isInteger(p)) { if (p === 0) return cst(1); let b = p < 0 ? sInv(s) : s, e = Math.abs(p), r = null; while (e) { if (e & 1) r = r ? sMul(r, b) : b; e >>= 1; if (e) b = sMul(b, b); } return r; }
    if (s.z) throw Object.assign(new Error('p'), { msg: 'une puissance non entière s\'annule en ce point : pas de développement limité' });
    if (s.v * p !== Math.round(s.v * p) || (s.v !== 0 && s.v % 2)) throw Object.assign(new Error('p'), { msg: 'une racine s\'annule en ce point : elle n\'y est pas dérivable, donc pas de développement limité' });
    if (s.c[0] < 0) throw Object.assign(new Error('p'), { msg: 'une racine d\'un nombre négatif apparaît en ce point' });
    const c = s.c, n = c.length, A = [Math.pow(c[0], p)]; for (let k = 1; k < n; k++) { let t = 0; for (let j = 1; j <= k; j++) t += (p * j - (k - j)) * c[j] * A[k - j]; A.push(t / (k * c[0])); } return { v: s.v * p, c: A };
  }
  function sEval(a, x0) {
    if ('n' in a) return cst(a.n);
    if (a.v) return x0 === 0 ? { v: 1, c: [1].concat(Array(NT - 1).fill(0)) } : { v: 0, c: [x0, 1].concat(Array(NT - 2).fill(0)) };
    if (a.u) return sMul(cst(-1), sEval(a.a, x0));
    if (a.f) {
      const s = sEval(a.a, x0);
      switch (a.f) {
        case 'exp': return sExp(s);
        case 'ln': case 'log': return sLn(s);
        case 'sin': return sSC(s)[0];
        case 'cos': return sSC(s)[1];
        case 'tan': { const [p, q] = sSC(s); return sMul(p, sInv(q)); }
        case 'sqrt': return sPow(s, 0.5);
        case 'sinh': case 'sh': { const e = sExp(s); return sMul(cst(0.5), sAdd(e, sInv(e), -1)); }
        case 'cosh': case 'ch': { const e = sExp(s); return sMul(cst(0.5), sAdd(e, sInv(e))); }
        case 'tanh': case 'th': { const e = sExp(sMul(cst(2), s)); return sMul(sAdd(e, cst(1), -1), sInv(sAdd(e, cst(1)))); }
        case 'atan': case 'arctan': { const A = full(s), D = cm(dS(A), full(sInv(sAdd(cst(1), sMul({ v: 0, c: A }, { v: 0, c: A }))))); return ser(0, iS(D, Math.atan(A[0]))); }
        case 'asin': case 'arcsin': case 'acos': case 'arccos': { const A = full(s), D = cm(dS(A), full(sPow(sAdd(cst(1), sMul({ v: 0, c: A }, { v: 0, c: A }), -1), -0.5))), g = /asin|arcsin/.test(a.f); return ser(0, iS(D.map((x) => (g ? x : -x)), g ? Math.asin(A[0]) : Math.acos(A[0]))); }
        default: { if (s.z || s.v !== 0) throw Object.assign(new Error('abs'), { msg: 'la valeur absolue s\'annule en ce point' }); return s.c[0] < 0 ? sMul(cst(-1), s) : s; }
      }
    }
    if (a.b === '^') { const e = simpAll(a.r); if (isN(e)) return isN(a.l) && a.l.n === Math.E ? cst(Math.exp(e.n)) : sPow(sEval(a.l, x0), e.n); if (!vars(e).size) return sPow(sEval(a.l, x0), ev(e, {})); if (isN(a.l) && a.l.n === Math.E) return sExp(sEval(a.r, x0)); return sExp(sMul(sEval(a.r, x0), sLn(sEval(a.l, x0)))); }
    const l = sEval(a.l, x0), r = sEval(a.r, x0);
    return a.b === '+' ? sAdd(l, r) : a.b === '-' ? sAdd(l, r, -1) : a.b === '*' ? sMul(l, r) : sMul(l, sInv(r));
  }
  // développement limité de src en x0 : { ok, c: [c0..cn] } ou { ok: false, msg, inf }
  function dl(src, x0, n) {
    try {
      const a = typeof src === 'string' ? parse(src) : src, v = [...vars(a)];
      if (v.some((k) => k !== 'x')) return { ok: false, msg: `utilise seulement la variable x (trouvé : ${v.filter((k) => k !== 'x').join(', ')})` };
      const s = sEval(a, x0);
      if (s.v < 0) return { ok: false, inf: true, v: s.v, k: s.c[0], msg: 'la fonction tend vers l\'infini en ce point' };
      const c = []; for (let i = 0; i <= n; i++) c.push(i < end(s) || s.z ? clean(at(s, i)) : NaN);
      if (c.some((x) => !isFinite(x))) return { ok: false, msg: 'ordre trop élevé pour ce calcul' };
      return { ok: true, c };
    } catch (e) { return { ok: false, inf: !!e.inf, msg: e.msg || (e.inf ? 'un morceau de la fonction tend vers l\'infini en ce point' : e.message) }; }
  }
  // écriture exacte d'un nombre : p/q, éventuellement multiplié par √k, π, e, ln 2…
  const CONS = [[1, ''], [Math.sqrt(2), '\\sqrt2'], [Math.sqrt(3), '\\sqrt3'], [Math.E, 'e'], [Math.PI, '\\pi'], [Math.sqrt(6), '\\sqrt6'], [Math.sqrt(5), '\\sqrt5'], [Math.LN2, '\\ln2'], [1 / Math.E, 'e^{-1}'], [Math.exp(0.5), '\\sqrt e'], [Math.PI * Math.PI, '\\pi^2'], [Math.exp(2), 'e^2'], [Math.LN10 - Math.LN2, '\\ln5'], [Math.log(3), '\\ln3']];
  function ratio(x, Q = 400000) { let a = Math.abs(x), h0 = 0, h1 = 1, k0 = 1, k1 = 0, y = a; for (let i = 0; i < 24; i++) { const q = Math.floor(y + 1e-12), h = q * h1 + h0, k = q * k1 + k0; if (k > Q) return null; if (Math.abs(a - h / k) < 1e-12 * Math.max(1, a) + 1e-14) return [Math.sign(x) * h, k]; [h0, h1, k0, k1] = [h1, h, k1, k]; const f = y - q; if (f < 1e-13) return null; y = 1 / f; } return null; }
  function exact(x) {
    if (Math.abs(x) < 1e-13) return { t: '0', s: 0, ok: true };
    let B = null; // la forme la plus simple parmi p/q, p√2/q, pπ/q, pe/q… ; un grand p/q serait une coïncidence, pas une valeur exacte
    for (const [c, l] of CONS) { const r = ratio(x / c, l ? 20000 : 60000); if (r && (!B || Math.abs(r[0]) * r[1] < B.k)) B = { k: Math.abs(r[0]) * r[1], p: Math.abs(r[0]), q: r[1], l }; }
    if (B) { const { p, q, l } = B, pt = l ? (p === 1 ? l : `${p}${l}`) : String(p); return { t: q === 1 ? pt : `\\frac{${pt}}{${q}}`, s: Math.sign(x), ok: true, one: !l && p === 1 && q === 1 }; }
    const C = ratio(x * x, 4000); // racine d'un rationnel : √39/2
    if (C && Math.abs(C[0]) * C[1] < 40000) { let k = 1, m = Math.abs(C[0]) * C[1]; for (let d = 2; d * d <= m; d++) while (m % (d * d) === 0) { m /= d * d; k *= d; } const g = gcd(k, C[1]), p = k / g, q = C[1] / g, pt = `${p === 1 ? '' : p}\\sqrt{${m}}`; return { t: q === 1 ? pt : `\\frac{${pt}}{${q}}`, s: Math.sign(x), ok: true }; }
    const a = Math.abs(x), e = Math.floor(Math.log10(a)); return { t: e < -3 || e > 5 ? `${num((a / 10 ** e).toPrecision(4))}\\cdot10^{${e}}` : num(a.toPrecision(5)), s: Math.sign(x), ok: false };
  }
  // polynôme de Taylor en LaTeX
  function polyTex(c, x0, o = {}) {
    const E = x0 === 0 ? null : exact(x0), h = x0 === 0 ? (o.x || 'x') : `\\left(${o.x || 'x'}${E.s < 0 ? '+' : '-'}${E.t}\\right)`; let t = '';
    c.forEach((k, i) => { const e = exact(k); if (!e.s) return; const pw = i === 0 ? '' : i === 1 ? h : `${h}^{${i}}`; t += `${e.s < 0 ? '-' : t ? '+' : ''}${e.one && i ? '' : e.t}${pw}`; });
    return t || '0';
  }

  // ================================================================ intégration, équations différentielles
  const G5 = [[0, 0.5688888888888889], [0.5384693101056831, 0.47862867049936647], [0.906179845938664, 0.23692688505618908]];
  function gauss(f, a, b, n = 40) { const h = (b - a) / n; let s = 0; for (let i = 0; i < n; i++) { const m = a + (i + 0.5) * h; for (const [x, w] of G5) s += w * (x ? f(m + x * h / 2) + f(m - x * h / 2) : f(m)); } return s * h / 2; }
  const QUAD = {
    g: ['Rectangles à gauche', 1, (f, a, b, n) => { const h = (b - a) / n; let s = 0; for (let i = 0; i < n; i++) s += f(a + i * h); return s * h; }],
    d: ['Rectangles à droite', 1, (f, a, b, n) => { const h = (b - a) / n; let s = 0; for (let i = 1; i <= n; i++) s += f(a + i * h); return s * h; }],
    m: ['Point milieu', 2, (f, a, b, n) => { const h = (b - a) / n; let s = 0; for (let i = 0; i < n; i++) s += f(a + (i + 0.5) * h); return s * h; }],
    t: ['Trapèzes', 2, (f, a, b, n) => { const h = (b - a) / n; let s = (f(a) + f(b)) / 2; for (let i = 1; i < n; i++) s += f(a + i * h); return s * h; }],
    s: ['Simpson', 4, (f, a, b, n) => { const h = (b - a) / n; let s = 0; for (let i = 0; i < n; i++) s += f(a + i * h) + 4 * f(a + (i + 0.5) * h) + f(a + (i + 1) * h); return s * h / 6; }],
  };
  function rk4(f, x0, y0, x1, n = 400) { const h = (x1 - x0) / n, P = [[x0, y0]]; let x = x0, y = y0; for (let i = 0; i < n; i++) { const a = f(x, y), b = f(x + h / 2, y + h * a / 2), c = f(x + h / 2, y + h * b / 2), d = f(x + h, y + h * c); const z = y + h * (a + 2 * b + 2 * c + d) / 6; if (!isFinite(z) || Math.abs(z) > 1e7) break; y = z; x = x0 + (i + 1) * h; P.push([x, y]); } return P; }
  function euler(f, x0, y0, h, n) { const P = [[x0, y0]]; let y = y0; for (let i = 0; i < n; i++) { const x = x0 + i * h; y += h * f(x, y); if (!isFinite(y)) break; P.push([x0 + (i + 1) * h, y]); } return P; }

  // ================================================================ a y'' + b y' + c y = 0
  function ode2(a, b, c, y0, v0) {
    const D = b * b - 4 * a * c;
    if (Math.abs(D) < 1e-9 * Math.max(1, b * b)) { const r = -b / (2 * a), m = y0, l = v0 - r * y0; return { D: 0, kind: 'double', r, l, m, f: (x) => (l * x + m) * Math.exp(r * x) }; }
    if (D > 0) { const q = Math.sqrt(D), r1 = (-b + q) / (2 * a), r2 = (-b - q) / (2 * a), l = (v0 - r2 * y0) / (r1 - r2), m = y0 - l; return { D, kind: 'reel', r1, r2, l, m, f: (x) => l * Math.exp(r1 * x) + m * Math.exp(r2 * x) }; }
    const al = -b / (2 * a), w = Math.sqrt(-D) / (2 * Math.abs(a)), l = y0, m = (v0 - al * y0) / w; return { D, kind: 'complexe', al, w, l, m, f: (x) => Math.exp(al * x) * (l * Math.cos(w * x) + m * Math.sin(w * x)) };
  }

  // ================================================================ interpolation : différences divisées
  function divdiff(X, Y) { const T = [Y.slice()]; for (let k = 1; k < X.length; k++) T.push(X.slice(k).map((x, i) => (T[k - 1][i + 1] - T[k - 1][i]) / (x - X[i]))); return T; }
  function newtonP(X, T) { const c = T.map((r) => r[0]); return (x) => { let s = c[c.length - 1]; for (let k = c.length - 2; k >= 0; k--) s = s * (x - X[k]) + c[k]; return s; }; }
  function monomial(X, T) { let P = [0]; const c = T.map((r) => r[0]); for (let k = c.length - 1; k >= 0; k--) { const Q = Array(P.length + 1).fill(0); P.forEach((p, i) => { Q[i + 1] += p; Q[i] -= p * X[k]; }); Q[0] += c[k]; P = Q; } while (P.length > 1 && Math.abs(P[P.length - 1]) < 1e-13) P.pop(); return P; }

  // ================================================================ fonctions de deux variables
  function crit(f, fx, fy, fxx, fxy, fyy, X0, X1, Y0, Y1) {
    const out = [], N = 13, sc = Math.max(X1 - X0, Y1 - Y0);
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
      let x = X0 + (X1 - X0) * i / N, y = Y0 + (Y1 - Y0) * j / N, ok = false;
      for (let k = 0; k < 40; k++) {
        const p = fx(x, y), q = fy(x, y), r = fxx(x, y), s = fxy(x, y), t = fyy(x, y), D = r * t - s * s;
        if (![p, q, r, s, t].every(isFinite)) break;
        if (Math.hypot(p, q) < 1e-11 * (1 + Math.abs(r) + Math.abs(t) + Math.abs(s))) { ok = true; break; }
        if (Math.abs(D) < 1e-14) break;
        let dx = (t * p - s * q) / D, dy = (r * q - s * p) / D; const L = Math.hypot(dx, dy); if (L > sc / 3) { dx *= sc / 3 / L; dy *= sc / 3 / L; }
        x -= dx; y -= dy; if (L < 1e-13 * sc) { ok = Math.hypot(fx(x, y), fy(x, y)) < 1e-7; break; }
      }
      if (!ok || x < X0 - 1e-9 || x > X1 + 1e-9 || y < Y0 - 1e-9 || y > Y1 + 1e-9 || !isFinite(f(x, y))) continue;
      if (out.some((o) => Math.hypot(o.x - x, o.y - y) < 1e-4 * sc)) continue;
      const r = fxx(x, y), s = fxy(x, y), t = fyy(x, y), D = r * t - s * s, e = 1e-7 * (1 + r * r + s * s + t * t);
      out.push({ x: clean(+x.toFixed(9)), y: clean(+y.toFixed(9)), z: clean(f(x, y)), r: clean(r), s: clean(s), t: clean(t), D: clean(D), k: Math.abs(D) < e ? '?' : D < 0 ? 'col' : r > 0 ? 'min' : 'max' });
      if (out.length > 24) return out;
    }
    return out.sort((a, b) => a.x - b.x || a.y - b.y);
  }
  // deux expressions en x (ou x, y) sont-elles égales ? essais numériques dans l'intervalle donné
  function same(a, b, lo = 0.2, hi = 1.4, cste = false) { let n = 0, k0 = null; for (let i = 0; i < 14; i++) { const x = lo + (hi - lo) * ((i * 0.618034) % 1), y = lo + (hi - lo) * ((i * 0.414214 + 0.3) % 1); let u, w; try { u = a({ x, y, t: x }); w = b({ x, y, t: x }); } catch (e) { return false; } if (!isFinite(u) && !isFinite(w)) continue; if (!isFinite(u) || !isFinite(w)) return false; if (cste) { const d = u - w; if (k0 === null) k0 = d; else if (Math.abs(d - k0) > 1e-6 * (1 + Math.abs(u) + Math.abs(k0))) return false; } else if (Math.abs(u - w) > 1e-7 * (1 + Math.abs(w))) return false; n++; } return n > 5; }

  return { clean, parse, vars, ev, compile, fn2, d1, d2, toTex, simp: simpAll, diff, dl, exact, ratio, polyTex, num, gauss, QUAD, rk4, euler, ode2, divdiff, newtonP, monomial, crit, same };
})();

/* Analyse Genius. Même moteur que l'Atelier de Mécanique des sols ; prérequis, labos et accueil propres à l'Analyse. */
{
  'use strict';

  // ================================================================ données
  let DATA;
  try {
    DATA = window.__MS_DATA || JSON.parse(document.getElementById('ms-data').textContent);
  } catch (e) {
    DATA = { chapters: [], refs: [], ex: [], img: {} };
  }
  const EX = DATA.ex || [];
  const EXI = new Map(EX.map((e) => [e.id, e]));
  const CHAPS = DATA.chapters || [];
  const CHI = new Map(CHAPS.map((c) => [c.n, c]));
  const STOP_CHAP = new Map();
  for (const c of CHAPS) for (const s of c.stops) STOP_CHAP.set(s, c.n);
  const CARDS = [];
  for (const e of EX) (e.ca || []).forEach((c, i) => CARDS.push({ id: `${e.id}#${i}`, ex: e, r: c[0], v: c[1] }));
  const CARDI = new Map(CARDS.map((c) => [c.id, c]));
  const PROV = { td: 'TD', devoir: 'Devoir', examen: 'Examen' };
  const NIV_PL = [['', 'Toutes les origines'], ['td', 'TD'], ['devoir', 'Devoirs et DM'], ['examen', 'Examens']];
  const CH_SHORT = ['Prérequis', 'Développements limités', 'Plusieurs variables', 'Intégrales multiples', 'Équations différentielles', 'Méthodes numériques'];
  const DAY = 86400000;

  // ================================================================ état (localStorage, facultatif)
  const KEY = 'analyse-revision-v1';
  const DEF = () => ({ seen: {}, ex: {}, stop: {}, defi: {}, cards: {}, carnet: {}, open: {}, last: null, theme: '', pre: {}, gam: {}, f: { ch: -1, niv: '', st: '', q: '' }, exam: null, exams: [] });
  let S = DEF();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) S = Object.assign(DEF(), JSON.parse(raw));
  } catch (e) { /* page utilisable sans stockage */ }
  for (const k of Object.keys(DEF())) if (S[k] === undefined || (S[k] === null && k !== 'last' && k !== 'exam')) S[k] = DEF()[k];
  S.f = Object.assign(DEF().f, S.f || {});
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* quota ou mode privé */ }
  }

  // ================================================================ utilitaires
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const strip = (h) => String(h || '').replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  const cssq = (s) => String(s).replace(/["\\]/g, '\\$&');
  const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0);
  const now = () => Date.now();
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const mmss = (ms) => { const neg = ms < 0; const t = Math.round(Math.abs(ms) / 1000); const m = Math.floor(t / 60), s = t % 60; return `${neg ? '−' : ''}${m}:${String(s).padStart(2, '0')}`; };
  const plural = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`;
  const chName = (n) => { const c = CHI.get(n); return c ? c.title : CH_SHORT[n] || `Chapitre ${n}`; };
  const chLab = (n) => (n === 0 ? 'Prérequis' : `Chapitre ${n}`);
  const chShort = (n) => CH_SHORT[n] || chName(n);

  // ================================================================ maths (KaTeX à l'affichage)
  const KX = typeof window.katex !== 'undefined';
  if (KX) document.documentElement.classList.add('kx');
  function tex1(el) {
    if (el.dataset.k) return;
    el.dataset.k = '1';
    try {
      window.katex.render(el.textContent, el, { displayMode: el.classList.contains('d'), throwOnError: false, strict: 'ignore' });
      if (!el.classList.contains('d') && el.textContent.length > 60) { const w = el.closest('p, li, td, div') || el, x = w.getBoundingClientRect().right - parseFloat(getComputedStyle(w).paddingRight || 0) + 1; if (Array.from(el.querySelectorAll('.katex-html > .base')).some((b) => b.getBoundingClientRect().right > x)) el.classList.add('wide'); }
    } catch (e) { el.classList.add('tex-err'); }
  }
  const IO = KX && 'IntersectionObserver' in window
    ? new IntersectionObserver((ens) => { for (const en of ens) if (en.isIntersecting) { IO.unobserve(en.target); tex1(en.target); } }, { rootMargin: '900px 0px' })
    : null;
  function typeset(root) {
    if (!KX || !root) return;
    for (const el of $$('.tex:not([data-k])', root)) { if (IO) IO.observe(el); else tex1(el); }
  }
  function typesetNow(root) { if (KX && root) $$('.tex:not([data-k])', root).forEach(tex1); }
  // KaTeX direct (labos)
  function kx(tex, display = false) {
    if (!KX) return esc(tex);
    try { return window.katex.renderToString(tex, { displayMode: display, throwOnError: false, strict: 'ignore' }); } catch (e) { return esc(tex); }
  }
  function images(root) {
    for (const im of $$('img[data-img]:not([src])', root)) {
      const u = DATA.img && DATA.img[im.dataset.img];
      if (u) { im.src = u; im.decoding = 'async'; }
    }
  }
  function nbsp(root) {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) { const t = n.nodeValue; if (/ [:;?!»%]|« /.test(t) && !n.parentElement.closest('.tex, .katex, textarea, code, svg')) n.nodeValue = t.replace(/ (?=[:;?!»%])/g, '\u00a0').replace(/« /g, '«\u00a0'); }
  }
  function post(root) { nbsp(root); images(root); typeset(root); }

  // ================================================================ maîtrise et paliers
  const byPC = (n) => EX.filter((e) => e.pc === n);
  function mastery(n) {
    const c = CHI.get(n);
    const stops = c ? c.stops : [];
    const exs = byPC(n);
    const defis = exs.filter((e) => e.df);
    const sOk = stops.filter((s) => S.stop[s] === 'ok').length;
    const eOk = exs.filter((e) => S.ex[e.id] === 'ok').length;
    const dOk = defis.filter((e) => S.defi[e.id] && S.defi[e.id].ok).length;
    const tot = stops.length + exs.length + defis.length;
    return { sOk, sN: stops.length, eOk, eN: exs.length, dOk, dN: defis.length, p: tot ? (sOk + eOk + dOk) / tot : 0 };
  }
  function unlocked(n) {
    return true; // tous les chapitres sont ouverts
  }

  // ================================================================ carnet d'erreurs
  function addCarnet(type, ref) {
    S.carnet[`${type}:${ref}`] = { type, ref, t: now(), done: false };
    save();
  }
  function doneCarnet(type, ref) {
    const k = `${type}:${ref}`;
    if (S.carnet[k]) { S.carnet[k].done = true; save(); }
  }
  const carnetOpen = () => Object.values(S.carnet).filter((c) => !c.done);

  // ================================================================ icônes
  const I = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ICO = {
    home: I('<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>'),
    fiche: I('<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4"/><path d="M9 11h7M9 14.5h7M9 18h4"/>'),
    book: I('<path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2z"/><path d="M4 21V5"/><path d="M8 7h7"/>'),
    list: I('<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>'),
    cards: I('<rect x="3" y="6" width="14" height="14" rx="2"/><path d="M7 3h12a2 2 0 012 2v12"/>'),
    bolt: I('<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>'),
    note: I('<path d="M6 3h11l3 3v15H6z"/><path d="M9 9h7M9 13h7M9 17h4"/>'),
    clock: I('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2"/><path d="M9 2h6"/>'),
    sigma: I('<path d="M18 4H6l7 8-7 8h12"/>'),
    lab: I('<path d="M9 3h6M10 3v6l-5 9a2 2 0 002 3h10a2 2 0 002-3l-5-9V3"/><path d="M7.5 15h9"/>'),
    base: I('<path d="M4 20h16"/><path d="M6 20v-5h12v5M8 15v-5h8v5M10 10V5h4v5"/>'),
    flask: I('<path d="M4 20h16"/><path d="M6 20V9h4v11M14 20V5h4v15"/><path d="M6 13h4M14 9h4M14 13h4"/>'),
  };
  const SIDE = [['accueil', 'Accueil', 'home'], ['test', 'Prérequis', 'base'], ['fiches', 'Fiches', 'fiche'], ['cours', 'Cours', 'book'], ['exercices', 'Exercices', 'list'], ['labo', 'Labos', 'lab'], ['cartes', 'Cartes', 'cards'], ['defis', 'Défis', 'bolt'], ['carnet', "Carnet d'erreurs", 'note'], ['examen', 'Vraies épreuves', 'clock'], ['formulaire', 'Formulaire', 'sigma']];
  const BOTTOM = [['accueil', 'Accueil', 'home'], ['test', 'Prérequis', 'base'], ['fiches', 'Fiches', 'fiche'], ['cours', 'Cours', 'book'], ['exercices', 'Exercices', 'list'], ['labo', 'Labos', 'lab'], ['cartes', 'Cartes', 'cards']];
  function drawNav() {
    $('.side').innerHTML = `<div class="side-n">${SIDE.map(([k, l, i]) => `<a href="#${k}" data-nav="${k}">${ICO[i]}<span>${l}</span></a>`).join('')}</div><div class="side-log" id="side-log" aria-label="Chapitres"></div>`;
    $('.bottom').innerHTML = BOTTOM.map(([k, l, i]) => `<a href="#${k}" data-nav="${k}">${ICO[i]}<span>${l}</span></a>`).join('');
  }
  function markNav(view) {
    const map = { ex: 'exercices', chap: 'cours', fiche: 'fiches' };
    const k = map[view] || (String(view).startsWith('labo') ? 'labo' : view);
    for (const a of $$('.side-n a')) a.classList.toggle('on', a.dataset.nav === k);
    for (const a of $$('.bottom a')) a.classList.toggle('on', a.dataset.nav === k);
  }

  // ================================================================ thème
  function applyTheme() {
    const t = S.theme || '';
    if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme;
    const b = $('.theme-btn');
    if (b) { b.textContent = t === 'light' ? 'Jour' : t === 'dark' ? 'Nuit' : 'Auto'; b.setAttribute('aria-label', `Thème : ${t === 'light' ? 'clair' : t === 'dark' ? 'sombre' : 'automatique'}. Changer`); }
  }

  // ================================================================ visionneuse d'images (documents originaux)
  const LB = document.getElementById('lightbox');
  function openLightbox(src, alt) {
    if (!LB || !src) return;
    const im = $('img', LB);
    im.src = src; im.alt = alt || '';
    LB.classList.remove('zoom');
    LB.hidden = false;
    document.documentElement.classList.add('lb-open');
    $('.lb-close', LB).focus();
  }
  function closeLightbox() {
    if (!LB || LB.hidden) return;
    LB.hidden = true;
    document.documentElement.classList.remove('lb-open');
  }
  if (LB) {
    LB.addEventListener('click', (ev) => {
      if (ev.target.closest('.lb-close')) { closeLightbox(); return; }
      if (ev.target.tagName === 'IMG') LB.classList.toggle('zoom');
      else if (ev.target === LB || ev.target.classList.contains('lb-body')) closeLightbox();
    });
    document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') closeLightbox(); });
  }

  // ================================================================ routage
  const main = $('#main');
  let TICK = null;
  const clearTick = () => { if (TICK) { clearInterval(TICK); TICK = null; } };
  function parseHash() {
    // on coupe avant de décoder : les réglages d'un labo contiennent des formules avec + et &
    const h = location.hash.replace(/^#/, '') || 'accueil', k = h.indexOf('?');
    let p = k < 0 ? h : h.slice(0, k); const qs = k < 0 ? '' : h.slice(k + 1);
    try { p = decodeURIComponent(p); } catch (e) { /* adresse mal formée */ }
    const params = new URLSearchParams(qs || '');
    if (p.startsWith('ex-')) return { view: 'ex', id: p.slice(3), params };
    if (p.startsWith('cours-')) return { view: 'chap', id: p.slice(6), params };
    if (p.startsWith('fiche-')) return { view: 'fiche', id: p.slice(6), params };
    if (p === 'corriges') return { view: 'exercices', params };
    return { view: p || 'accueil', params };
  }
  const VIEWS = {};
  let REDRAW = null; // dessin à refaire si la largeur change
  { let t = 0, w = innerWidth; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { if (REDRAW && innerWidth !== w) { w = innerWidth; try { REDRAW(); } catch (e) { /* rien */ } } }, 120); }); }
  function route() {
    clearTick(); REDRAW = null; rapClose();
    closeLightbox();
    const r = parseHash();
    const fn = VIEWS[r.view] || VIEWS.accueil;
    let html;
    try { html = fn(r); } catch (e) { html = `<div class="err-box">Cette page n'a pas pu s'afficher (${esc(e.message)}).</div><p><a href="#accueil">Retour à l'accueil</a></p>`; }
    const pc = pageCh(r);
    if (pc === null || pc === undefined || Number.isNaN(pc)) delete document.body.dataset.ch; else document.body.dataset.ch = pc;
    main.innerHTML = `<div class="w v-${esc(r.view.split('-')[0])}">${html}</div>`;
    try { sideLog(r.view === 'chap' ? pc : -1); } catch (e) { /* rien */ }
    try { post(main); } catch (e) { /* rien */ }
    try { if (fn.after) fn.after(r); } catch (e) { main.insertAdjacentHTML('beforeend', `<div class="err-box">Erreur d'affichage (${esc(e.message)}).</div>`); }
    markNav(VIEWS[r.view] ? r.view : 'accueil');
    if (!(r.params && (r.params.get('stop') || r.params.get('sec')))) window.scrollTo({ top: 0, behavior: 'instant' });
  }
  window.addEventListener('hashchange', route);
  const rerender = () => route();

  const two = (n) => String(n).padStart(2, '0');
  function globalProgress() {
    let a = 0, t = 0;
    for (const c of CHAPS) { const m = mastery(c.n); a += m.sOk + m.eOk + m.dOk; t += m.sN + m.eN + m.dN; }
    return { a, t, p: t ? a / t : 0 };
  }
  function nextExercise() {
    for (const c of CHAPS.filter((x) => x.n).concat(CHAPS.filter((x) => !x.n))) {
      if (!unlocked(c.n)) continue;
      const e = byPC(c.n).find((x) => S.ex[x.id] !== 'ok');
      if (e) return e;
    }
    return EX.find((x) => S.ex[x.id] !== 'ok') || null;
  }

  // ================================================================ matières : un dessin d'Analyse par chapitre (calculé par textures/fabriquer.py)
  const TERRAIN = ['sinusoïdes de période 1, 1/2, 1/3 et 1/4', 'une courbe dessinée par ses seules tangentes', 'courbes de niveau', 'rectangles sous une courbe', 'champ de directions d\'une équation différentielle', 'des courbes différentes par les mêmes nœuds'];
  // ================================================================ les chapitres, en planches
  const DL = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7.5 11l4.5 4.5 4.5-4.5M5 20h14"/></svg>';
  const pdfBtn = (k, lab, cls = '') => (hasPdf(k) ? `<button type="button" class="btn pdf${cls ? ' ' + cls : ''}" data-act="pdf" data-k="${k}">${DL}<span>${lab}</span><small>${pdfSize(k)}</small></button>` : '');
  function logHtml(full) {
    let h = `<div class="log${full ? ' log-f' : ''}">`;
    for (const c of CHAPS) {
      const m = mastery(c.n), open = unlocked(c.n), p = pct(m.p, 1);
      h += `<section class="lay" data-ch="${c.n}"><a class="lay-x" href="#cours-ch${c.n}" tabindex="-1" aria-hidden="true"><b>${p} %</b></a><div class="lay-b"><h3><a href="#cours-ch${c.n}">${c.n ? `<span>${c.n}</span> ` : ''}${esc(chShort(c.n))}</a></h3>`;
      if (full) h += `<p class="mut">${(c.toc || []).map((t) => t.h.replace(/^\d+(\.\d+)*\.?\s*/, '').replace(/\s*\((?:diapos?|ajout|annoncés|examen)[^)]*\)/g, '')).join(' · ')}</p>`;
      if (open) {
        h += `<div class="lay-s">${ficheA(c.n)}${c.n ? '' : '<a href="#test">Test <small>36 questions</small></a>'}<a href="#cours-ch${c.n}">Leçon <small>${m.sOk}/${m.sN} STOP</small></a>${m.eN ? `<a href="#exercices?ch=${c.n}">Exercices <small>${m.eOk}/${m.eN}</small></a>` : ''}${m.dN ? `<a href="#defis?ch=${c.n}">Défis <small>${m.dOk}/${m.dN}</small></a>` : ''}${pdfBtn(`ch${c.n}`, 'Fiche en PDF', 'sm')}</div>`;
      } else h += `<p class="mut">S'ouvre à 80 % de maîtrise du chapitre ${c.n - 1}.</p><div class="lay-s">${ficheA(c.n)}<button type="button" class="btn sm" data-act="unlock" data-n="${c.n}">Ouvrir quand même</button>${pdfBtn(`ch${c.n}`, 'Fiche en PDF', 'sm')}</div>`;
      h += '</div></section>';
    }
    return h + '</div>';
  }
  function sideLog(cur) {
    const z = $('#side-log'); if (!z) return;
    z.innerHTML = CHAPS.map((c) => `<a href="#cours-ch${c.n}" data-ch="${c.n}"${c.n === cur ? ' class="on" aria-current="page"' : ''}><i></i><span>${c.n ? `${c.n}. ` : ''}${esc(SIDE_CH[c.n])}</span><small>${pct(mastery(c.n).p, 1)} %</small></a>`).join('');
  }
  const SIDE_CH = ['Prérequis', 'Dév. limités', 'Plusieurs variables', 'Intégrales', 'Équations diff.', 'Numérique'];
  // chapitre auquel se rattache la page affichée (couleur et matière)
  function pageCh(r) {
    if (r.view === 'chap' || r.view === 'fiche') return +String(r.id).replace(/^ch/, '');
    if (r.view === 'ex') { const e = EXI.get(r.id); return e ? e.pc : null; }
    const l = String(r.view).startsWith('labo-') && LABI.get(r.view.slice(5));
    return l ? l.ch[0] : r.view === 'test' ? 0 : r.view === 'accueil' ? 1 : null;
  }

  VIEWS.accueil = () => {
    let h = heroHtml();
    const g = globalProgress(), nOk = Object.values(S.ex).filter((v) => v === 'ok').length;
    const due = dueCards(-1).length, fresh = CARDS.filter((c) => !S.cards[c.id]).length, fails = carnetOpen(), nx = nextExercise();
    h += preBand();
    h += '<h2>À réviser aujourd\'hui</h2><div class="today">';
    h += `<a class="today-it" href="#cartes"><b>${due || fresh}</b><span>${due ? `carte${due > 1 ? 's' : ''} à revoir${fresh ? `, ${fresh} nouvelle${fresh > 1 ? 's' : ''}` : ''}` : `carte${fresh > 1 ? 's' : ''} nouvelle${fresh > 1 ? 's' : ''}`}</span></a>`;
    h += `<a class="today-it" href="#carnet"><b>${fails.length}</b><span>erreur${fails.length > 1 ? 's' : ''} au carnet</span></a>`;
    h += '<a class="today-it" href="#defis"><b>2 min</b><span>un défi éclair</span></a></div>';
    if (S.last && S.last.hash) h += `<div class="cont alt"><div><b>${S.last.label}</b><div class="mut">Dernière page ouverte</div></div><a class="btn" href="${esc(S.last.hash)}">Reprendre</a></div>`;
    if (nx) h += `<div class="cont" data-ch="${nx.pc}"><div><b>${nx.t}</b><div class="mut">Exercice suivant : ${PROV[nx.n] || nx.n}, ${chLab(nx.pc).toLowerCase()}, ${nx.d} min</div></div><a class="btn pri" href="#ex-${esc(nx.id)}">Ouvrir</a></div>`;
    h += `<div class="sec-h"><h2>Les chapitres</h2><span>${pct(g.p, 1)} % maîtrisé, ${nOk}/${EX.length} exercices compris</span></div>`;
    h += CHAPS.length ? logHtml(false) : '<p class="empty">Le cours n\'est pas encore chargé.</p>';
    h += '<div class="sec-h"><h2>Labos</h2><a href="#labo">Tous les labos</a></div><div class="jars">';
    for (const l of LABS) h += `<a class="jar" href="#labo-${l.k}" data-ch="${l.ch[0]}"><i>${labIcon(l.k, 60)}</i><span>${l.t}</span></a>`;
    h += '</div>';
    h += `<div class="row home-tools"><a class="btn" href="#carnet">${ICO.note}<span>Carnet d'erreurs</span></a><a class="btn" href="#examen">${ICO.clock}<span>Vraies épreuves</span></a><a class="btn" href="#formulaire">${ICO.sigma}<span>Formulaire</span></a></div>`;
    return h + `<p class="mut">${EX.length} corrigés, ${CARDS.length} cartes, ${EX.filter((e) => e.df).length} défis. Cours d'Analyse du Dr Hamed Fall, UFR SI, L3 Génie civil et Géotechnique${DATA.built ? `. Version du ${esc(DATA.built.split('-').reverse().join('/'))}` : ''}.</p>`;
  };
  VIEWS.accueil.after = () => heroStart();

  VIEWS.cours = () => `<h1>Cours</h1><p class="mut">Le cours d'Analyse du Dr Hamed Fall (UFR SI). Un chapitre de prérequis d'abord, puis les quatre chapitres des diapos et les méthodes numériques demandées par le projet 2025-2026. Pour réviser vite, ouvre la fiche du chapitre. À la fin de chaque partie, « Retenir cette partie » te la fait apprendre.</p>${CHAPS.length ? logHtml(true) : '<p class="empty">Le cours n\'est pas encore chargé.</p>'}`;

  VIEWS.chap = (r) => {
    const n = +String(r.id).replace(/^ch/, '');
    const c = CHI.get(n);
    if (!c) return '<p class="empty">Chapitre introuvable.</p><p><a href="#cours">Cours</a></p>';
    const open = unlocked(n), m = mastery(n);
    let h = `<header class="ch-h bleed"><div class="ch-x" title="${esc(TERRAIN[n])}"></div><div class="ch-t"><p class="kicker"><a href="#cours">Cours</a> / ${n ? `chapitre ${n}` : 'prérequis'}</p><h1>${esc(c.title)}</h1>`;
    if (c.cref) h += `<p class="src">Source : ${esc(c.cref)}</p>`;
    h += `<div class="meta"><span class="badge acc">Maîtrise ${pct(m.p, 1)} %</span><span class="badge">${m.sOk}/${m.sN} STOP</span><span class="badge" id="mem-n" data-n="${n}"></span>${FICHES.has(n) ? `<a class="btn pri" href="#fiche-ch${n}">Fiche de révision</a>` : ''}${pdfBtn(`ch${n}`, 'Fiche en PDF')}</div></div></header>`;
    if (!open) return h + `<div class="card flat"><p>Ce chapitre s'ouvre quand le chapitre ${n - 1} atteint 80 % de maîtrise (actuellement ${pct(mastery(n - 1).p, 1)} %).</p><div class="row"><button type="button" class="btn pri" data-act="unlock" data-n="${n}">Ouvrir quand même</button><a class="btn" href="#cours-ch${n - 1}">Aller au chapitre ${n - 1}</a></div></div>`;
    S.last = { hash: `#cours-ch${n}`, label: `${chLab(n)} : ${esc(c.title)}` }; save();
    if (c.toc && c.toc.length > 2) h += `<details class="toc"><summary>Sommaire du chapitre</summary><ul>${c.toc.map((t) => `<li><a href="#cours-ch${n}?sec=${esc(t.id)}">${t.h}</a></li>`).join('')}</ul></details>`;
    h += `<div class="lesson-w"><div class="core" aria-hidden="true"><i id="core-m"></i></div><div class="lesson">${c.html}</div></div>`;
    const own = byPC(n), others = EX.filter((e) => e.pc !== n && e.ch.includes(n));
    if (own.length) h += `<h2>Exercices corrigés du chapitre</h2><ul class="list">${own.map(exItem).join('')}</ul>`;
    if (others.length) h += `<p><a href="#exercices?ch=${n}">${others.length > 1 ? others.length + ' autres exercices utilisent' : '1 autre exercice utilise'} aussi ce chapitre</a></p>`;
    const ls = LABS.filter((l) => l.ch.includes(n));
    if (ls.length) h += `<h2>Au laboratoire</h2><div class="jars">${ls.map((l) => `<a class="jar" href="#labo-${l.k}" data-ch="${n}"><i>${labIcon(l.k, 60)}</i><span>Labo ${esc(l.t)}</span></a>`).join('')}</div>`;
    if (own.length) h += `<div class="row" style="margin-top:18px"><a class="btn pri" href="#defis?ch=${n}">Défis éclair du chapitre</a><a class="btn" href="#cartes?ch=${n}">Cartes du chapitre</a></div>`;
    return h + `<div class="nextprev">${CHI.get(n - 1) ? `<a class="btn" href="#cours-ch${n - 1}">${chLab(n - 1)}</a>` : '<span></span>'}${CHI.get(n + 1) ? `<a class="btn" href="#cours-ch${n + 1}">${chLab(n + 1)}</a>` : '<span></span>'}</div>`;
  };

  // curseur de lecture sur la règle graduée
  addEventListener('scroll', () => {
    const m = document.getElementById('core-m'); if (!m) return;
    const r = m.parentElement.getBoundingClientRect(), y = Math.min(r.height - 30, Math.max(0, innerHeight * 0.4 - r.top)), p = Math.round((100 * y) / Math.max(1, r.height - 30));
    m.style.transform = `translateY(${y.toFixed(0)}px)`; m.dataset.p = `${p} %`;
  }, { passive: true });

  // ================================================================ fiches de révision : une par chapitre
  const FICHES = new Map(Object.entries(DATA.fiches || {}).map(([k, v]) => [+k, v]));
  const ficheA = (n) => (FICHES.has(n) ? `<a class="fch-go" href="#fiche-ch${n}">Fiche</a>` : '');
  const fiSay = (n, s) => `${n} ${s}${n > 1 ? 's' : ''}`;
  VIEWS.fiches = () => {
    let h = '<h1>Fiches</h1><p class="mut">Une fiche par chapitre : l\'idée, les définitions, les formules, la méthode et les pièges. Lis-la, cache les réponses, récite, puis fais un exercice.</p><div class="log">';
    for (const [n, f] of FICHES) {
      const k = memFi(n).filter((m) => memKept((S.mem || {})[m.id])).length;
      h += `<section class="lay" data-ch="${n}"><a class="lay-x" href="#fiche-ch${n}" tabindex="-1" aria-hidden="true"></a><div class="lay-b"><h3><a href="#fiche-ch${n}">${n ? `<span>${n}</span> ` : ''}${f.t}</a></h3><p class="mut">${[[f.d, 'définition'], [f.f, 'formule'], [f.q, 'question']].filter((x) => x[0]).map((x) => fiSay(...x)).join(', ')}${k === memFi(n).length ? ' <span class="badge ok">retenue</span>' : ''}</p><div class="lay-s">${ficheA(n)}<a href="#cours-ch${n}">Leçon complète</a>${pdfBtn(`ch${n}`, 'PDF', 'sm')}</div></div></section>`;
    }
    return h + '</div>';
  };
  VIEWS.fiche = (r) => {
    const n = +String(r.id).replace(/^ch/, ''), f = FICHES.get(n);
    if (!f) return '<p class="empty">Fiche introuvable.</p><p><a href="#fiches">Fiches</a></p>';
    S.last = { hash: `#fiche-ch${n}`, label: `Fiche : ${f.t}` }; save();
    const near = (k, l) => (FICHES.has(k) ? `<a class="btn" href="#fiche-ch${k}">${l}</a>` : '<span></span>');
    let h = `<header class="ch-h bleed"><div class="ch-x"></div><div class="ch-t"><p class="kicker"><a href="#fiches">Fiches</a> / ${n ? `chapitre ${n}` : 'bases'}</p><h1>${f.t}</h1></div></header>`;
    h += `<div class="fch-bar"><button type="button" class="btn pri" data-act="fch-cache" aria-pressed="false">Cacher pour me tester</button>${pdfBtn(`ch${n}`, 'PDF')}</div>${f.html}`;
    h += `<section class="fch-m"><h2>Apprendre par cœur</h2>${memFi(n).map((m) => `<div class="mem" id="${m.id}"></div>`).join('')}</section>`;
    h += `<div class="row" style="margin-top:22px"><a class="btn" href="#cours-ch${n}">Leçon complète</a>${byPC(n).length ? `<a class="btn" href="#exercices?ch=${n}">Exercices du chapitre</a><a class="btn" href="#cartes?ch=${n}">Cartes du chapitre</a>` : ''}</div>`;
    return h + `<div class="nextprev">${near(n - 1, n - 1 ? `Fiche ${n - 1}` : 'Fiche des bases')}${near(n + 1, `Fiche ${n + 1}`)}</div>`;
  };
  VIEWS.fiche.after = () => { MM = null; for (const el of $$('.mem', main)) memPaint(el); };
  // les points d'une fiche passent dans le même entraînement que ceux de la leçon
  function memFi(n) {
    const k = `f${n}`; if (MEMC.has(k)) return MEMC.get(k);
    const f = FICHES.get(n), out = [];
    if (f) {
      const b = new DOMParser().parseFromString(f.html, 'text/html').body;
      for (const [s, t] of [['d', 'Les définitions'], ['f', 'Les formules']]) {
        const M = { id: `fi${n}-${s}`, ch: n, t, f: [], g: null, src: [], q: [] };
        for (const l of $$(`.fch-${s} .fch-l`, b)) { const e = document.createElement('div'); for (const x of Array.from($('dd', l).children)) { const p = document.createElement('p'); if (x.tagName === 'SMALL' || x.tagName === 'P') p.innerHTML = x.innerHTML; else p.appendChild(x.cloneNode(true)); e.appendChild(p); } M.f.push({ t: $('dt', l).innerHTML, k: l.dataset.k, b: s === 'd' ? 'def' : 'thm', el: e }); }
        if (M.f.length) out.push(M);
      }
    }
    MEMC.set(k, out); return out;
  }
  // ================================================================ téléchargement des PDF (les fiches)
  const PDFS = DATA.pdf || {};
  const hasPdf = (k) => !!PDFS[k];
  const pdfSize = (k) => { const p = PDFS[k]; return p ? `${p.p} p.` : ''; };
  function toast(t, ko) {
    let z = $('#toast'); if (!z) { z = document.createElement('div'); z.id = 'toast'; z.setAttribute('role', 'status'); document.body.appendChild(z); }
    z.textContent = t; z.className = ko ? 'ko on' : 'on'; clearTimeout(toast.t); toast.t = setTimeout(() => { z.className = ''; }, 5200);
  }
  VIEWS.chap.after = (r) => {
    for (const el of $$('.stop', main)) paintStop(el);
    for (const el of $$('.pre-bar', main)) prePaint(el);
    MM = null;
    for (const el of $$('.mem', main)) memPaint(el);
    memBadge();
    const sid = r.params.get('stop');
    if (sid) {
      const el = $(`.stop[data-stop="${cssq(sid)}"]`, main);
      if (el) { showStop(el); el.scrollIntoView({ block: 'start' }); window.scrollBy(0, -70); }
    }
    const sec = r.params.get('sec');
    if (sec) { const el = document.getElementById(sec); if (el) { typesetNow(main); el.scrollIntoView({ block: 'start' }); window.scrollBy(0, -70); } }
  };
  function paintStop(el) {
    const id = el.dataset.stop;
    el.classList.toggle('done-ok', S.stop[id] === 'ok');
    el.classList.toggle('done-ko', S.stop[id] === 'ko');
    let b = $('.stop-res', el);
    if (!b) { b = document.createElement('span'); b.className = 'stop-res'; $('.stop-h', el).appendChild(b); }
    b.innerHTML = S.stop[id] === 'ok' ? ' <span class="badge ok">réussi</span>' : S.stop[id] === 'ko' ? ' <span class="badge ko">à revoir</span>' : '';
  }
  function showStop(el) {
    const a = $('.stop-a', el);
    a.hidden = false;
    $('.stop-act', el).hidden = true;
    images(a); typesetNow(a);
  }

  // ================================================================ retenir une partie : lire, texte à trous, premières lettres, feuille
  // Dans data.json : <div class="mem" id="ch1-m1" data-t="titre"> ferme une partie ; data-m="titre du point" marque ce qui est à retenir ;
  // <span class="nt"> entoure les remarques sur les sources, laissées de côté ici. Le texte est toujours celui du cours.
  const MEM_ST = [['lire', 'Lire'], ['trous', 'Texte à trous'], ['lettres', 'Premières lettres'], ['feuille', 'Sur ma feuille']];
  const MEM_REF = /\s*\((?:[^()]|\([^()]*\))*?(?:diapo|poly\b|polycopié|PDF|(?<!en )\bcours\b|ajouté|reconstitué|texte extrait|§|\bchap|\bfigure[\s)]|partie \d°)(?:[^()]|\([^()]*\))*\)/g;
  const MEM_LEAD = /(^\s*|[.;:]\s+)(?:Le (?:même )?|le |L['’]ancien )(?:poly|polycopié)(?: 2026-27)?,?\s+(?::\s*|(?:précise|ajoute|explique|commente|justifie|note|écrit|rappelle|donne(?! à)|détaille|définit)(?: aussi| juste avant)?\s*(?::\s*)?)(\p{Ll}?)/gu;
  const MEM_STOP = new Set(('a à ai au aux avec afin ainsi alors après assez aucun aucune aussi autre autres avant avoir bien c car ce ceci cela celle celles celui cependant ces cet cette ceux chacun chacune chaque chez ci comme comment contre d dans de déjà depuis des dès deux donc dont du elle elles en encore enfin entre environ est et étant été etc être eu eux faire fait faut fois font haut ici il ils j jusque l la là laquelle le lequel les lesquels lesquelles leur leurs lors lorsque lui m mais même mêmes moins n ne ni non nos notre nous on ont or ou où par parce parfois part pas pendant peu peut peuvent plus plusieurs pour pourquoi pourtant puis puisque qu quand que quel quelle quelles quelque quelques quels qui quoi s sa sans sauf se selon ses seul seule seulement si sinon soit son sont sous souvent suite sur t tel telle telles tels toujours tous tout toute toutes très trois un une unes uns vaut vers voir vu y c\'est-à-dire c-à-d celles-ci celui-ci celle-ci ceux-ci doit doivent sera seront était étaient ayant dit dite dits cours exemple exemples remarque attention insiste unité unités sens note noté notée etc abaque diapo figure').split(' ').map(norm));
  const MEM_UNIT = new Set('µm μm nm mm cm m km kN kPa MPa GPa Pa N kg g mg t s h min j kJ MJ J °C mL cl L'.split(' '));
  const MEM_KIND = { def: 'Définition', attention: 'Attention', thm: 'À retenir' };
  const MEMC = new Map(); // chapitre -> blocs
  let MM = null; // séance ouverte
  let MEM_KEY = null;
  const memPref = () => Object.assign({ scope: 'e', lv: 1, how: 'ecrire' }, S.memo || {});
  const memTxt = (s) => String(s).replace(/['’]$/, '');

  // nettoyage d'un morceau de cours : on garde le texte, on enlève les renvois aux documents
  function memClean(el) {
    const e = el.cloneNode(true);
    e.removeAttribute('id'); delete e.dataset.m;
    for (const x of $$('.box-h', e)) x.remove();
    for (const x of $$('.nt', e)) { // si la remarque ouvrait une phrase, la suite prend la majuscule
      const n = x.nextSibling, b = x.previousSibling, av = b ? b.textContent : '';
      if (n && n.nodeType === 3 && (!av.trim() || /[.!?»]\s*$/.test(av)) && !/^\s*\(/.test(x.textContent)) n.nodeValue = n.nodeValue.replace(/^\s*(\p{Ll})/u, (m) => ` ${m.trim().toUpperCase()}`);
      x.remove();
    }
    e.normalize();
    const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); let n; const T = [];
    while ((n = w.nextNode())) if (!n.parentElement.closest('.tex, code')) T.push(n);
    for (const t of T) t.nodeValue = t.nodeValue.replace(MEM_REF, '').replace(MEM_LEAD, (m, p, l) => p + (/;/.test(p) ? l : l.toUpperCase())).replace(/\s+/g, ' ').replace(/ ([,.)])/g, '$1').replace(/\(\s+/g, '(').replace(/([,;:.]) ?([;.])/g, '$2');
    for (const x of $$('p, li, strong, em', e)) if (!x.textContent.trim() && !$('.tex', x)) x.remove();
    if (e.tagName === 'P' && e.lastChild && e.lastChild.nodeType === 3) e.lastChild.nodeValue = e.lastChild.nodeValue.replace(/\s*:\s*$/, '.');
    return e;
  }
  const memBox = (x) => (x.classList.contains('box') ? x.className.replace(/.*box-(\w+).*/, '$1') : '');
  function memTitle(x) { const h = $('.box-h', x); if (!h) return ''; const c = h.cloneNode(true); for (const k of $$('.box-k', c)) k.remove(); return c.innerHTML.replace(MEM_REF, '').trim(); }
  function memKind(x) {
    const b = memBox(x);
    if (b === 'thm' && $('.tex.d', x)) return 'Formule';
    if (b) return MEM_KIND[b] || 'À retenir';
    return x.matches('ul, ol') ? 'À citer' : x.matches('.tbl') ? 'Tableau' : 'À expliquer';
  }
  function memOf(ch) {
    if (MEMC.has(ch)) return MEMC.get(ch);
    const c = CHI.get(ch), out = [];
    if (c) {
      const body = new DOMParser().parseFromString(c.html, 'text/html').body, stops = new Map($$('.stop', body).map((s) => [s.dataset.stop, s]));
      let cur = [];
      for (const x of Array.from(body.children)) {
        if (!x.classList.contains('mem')) { cur.push(x); continue; }
        const M = { id: x.id, ch, t: x.dataset.t, f: [], g: null, src: cur, q: [] };
        for (const y of cur) if (y.dataset.m) M.f.push({ t: y.dataset.m, k: memKind(y), b: memBox(y), el: memClean(y) });
        const ids = x.dataset.stops ? x.dataset.stops.split(' ') : cur.filter((y) => y.matches('.stop')).map((y) => y.dataset.stop);
        for (const id of ids) {
          const s = stops.get(id); if (!s) continue;
          const q = $('.stop-h', s).cloneNode(true), a = $('.stop-a', s).cloneNode(true);
          for (const k of $$('.stop-tag', q)) k.remove(); for (const k of $$('.stop-eval', a)) k.remove();
          a.hidden = false; M.q.push({ t: q.innerHTML.trim(), k: 'Question', el: memClean(a), stop: id });
        }
        out.push(M); cur = [];
      }
    }
    MEMC.set(ch, out);
    return out;
  }
  // « Toute la partie » : tout le texte courant, regroupé par titre
  function memAll(M) {
    if (M.g) return M.g;
    const G = []; let g = null;
    for (const x of M.src) {
      if (/^H[234]$/.test(x.tagName)) { if (x.tagName !== 'H2' || !g || g.el.children.length) { g = { t: x.innerHTML.replace(MEM_REF, ''), k: 'Texte du cours', el: document.createElement('div') }; G.push(g); } else g.t = x.innerHTML.replace(MEM_REF, ''); continue; }
      if (x.matches('figure, .stop, .srcs, hr, .box-demo, .box-exemple, .box-schema, [data-nt]')) continue;
      if (/Projet fil rouge/.test(memTitle(x)) || /^\s*(Poly 2026-27|Plan du cours|Correspondance)/.test(x.textContent)) continue;
      const e = memClean(x), t = memTitle(x);
      if (!e.textContent.trim()) continue;
      if (!g) { g = { t: esc(M.t), k: 'Texte du cours', el: document.createElement('div') }; G.push(g); }
      if (t) { const p = document.createElement('p'); p.className = 'kp'; p.innerHTML = `<strong>${t}</strong>`; g.el.appendChild(p); while (e.firstChild) g.el.appendChild(e.firstChild); } else g.el.appendChild(e);
    }
    M.g = G.filter((z) => z.el.children.length);
    return M.g;
  }
  const memFind = (id) => (/^fi\d/.test(id) ? memFi : memOf)(+id.slice(2, id.indexOf('-'))).find((m) => m.id === id);

  // ---- mots
  const MEM_TOK = /[\p{L}\d₀-₉⁰¹²³⁴-⁹]+(?:[.,]\d+)*(?:-[\p{L}\d]+)*['’]?/gu;
  function memKeys() { // vocabulaire du cours : tout ce qui y est écrit en gras
    if (MEM_KEY) return MEM_KEY;
    MEM_KEY = new Set();
    for (const c of CHAPS) for (const m of String(c.html).matchAll(/<strong>([\s\S]*?)<\/strong>| data-m="([^"]*)"/g)) for (const t of strip(m[1] || m[2]).matchAll(MEM_TOK)) { const w = norm(t[0]); if (w.length > 3 && !MEM_STOP.has(w)) MEM_KEY.add(w); }
    return MEM_KEY;
  }
  function memWords(root) { // [{n: nœud, i, w, cand, num, bold}]
    const L = [], w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) {
      const p = n.parentElement; if (p.closest('.tex, code, .kp, th')) continue;
      const bold = !!p.closest('strong');
      for (const m of n.nodeValue.matchAll(MEM_TOK)) {
        const t = m[0], el = /['’]$/.test(t), num = /^\d/.test(t) && !/\p{L}/u.test(t), unit = MEM_UNIT.has(t.replace(/[⁰¹²³⁴-⁹]+$/, '')) && (t !== 't' || /\d\s*$/.test(n.nodeValue.slice(0, m.index)));
        L.push({ n, i: m.index, w: t, num, bold, vis: el || unit || (!num && Array.from(t).length < 2), cand: !el && !unit && (num || (t.length > 2 && !MEM_STOP.has(norm(t)))) });
      }
    }
    return L;
  }
  function memPick(L, lv, miss) {
    const K = memKeys(), C = L.map((x, i) => i).filter((i) => L[i].cand);
    if (lv >= 3) return new Set(C);
    const quota = Math.min(C.length, Math.max(2, Math.round(L.length * (lv === 1 ? 0.13 : 0.27)))), gap = lv === 1 ? 2 : 1, seen = {}, out = new Set();
    const sc = C.map((i) => { const x = L[i], w = norm(x.w); return [i, (miss.has(w) ? 9 : 0) + (x.bold ? 3 : 0) + (K.has(w) ? 1.6 : 0) + (x.num ? 1.4 : Math.min(1.2, w.length / 9)) + Math.random() * 2.4, w]; }).sort((a, b) => b[1] - a[1]);
    for (const strict of [true, false]) for (const [i, , w] of sc) {
      if (out.size >= quota) break;
      if (out.has(i) || (strict && seen[w])) continue;
      let near = false; for (let k = 1; k <= gap; k++) if (out.has(i - k) || out.has(i + k)) near = true;
      if (near) continue;
      out.add(i); seen[w] = 1;
    }
    return out;
  }
  // remplace les mots choisis ; la ponctuation qui suit reste collée au mot
  function memSwap(L, make) {
    const by = new Map(); for (const x of L) { if (!by.has(x.n)) by.set(x.n, []); by.get(x.n).push(x); }
    for (const [n, xs] of by) {
      const s = n.nodeValue, f = document.createDocumentFragment(); let p = 0, any = false;
      xs.forEach((x, j) => {
        const el = make(x); if (!el || x.i < p) return;
        any = true;
        let a = x.i, b = x.i + x.w.length;
        const prev = xs[j - 1]; if (prev && prev.i + prev.w.length === a && /['’]$/.test(prev.w) && prev.i >= p) a = prev.i;
        while (a > p && /[(«„\u00a0]/.test(s[a - 1])) a--;
        const m = /^(?:\u00a0?[;:!?»%]|[,.)\]…])+/.exec(s.slice(b)), pu = m ? m[0] : '';
        f.append(s.slice(p, a));
        const nw = document.createElement('span'); nw.className = 'nw'; nw.append(s.slice(a, x.i), el, pu); f.append(nw);
        p = b + pu.length;
      });
      if (any) { f.append(s.slice(p)); n.replaceWith(f); }
    }
  }

  // ---- formules : on montre le premier membre, la suite est à retrouver
  const TX_REL = /^(?:\\(?:approx|simeq|cong|leqslant|geqslant|leq|geq|le|ge|equiv|propto|sim|to|rightarrow|neq|ne|gg|ll)(?![a-zA-Z])|=|<|>)/;
  const TX_SEP = /^(?:\\(?:qquad|quad|Longrightarrow|Rightarrow|Leftrightarrow|Longleftrightarrow|iff)(?![a-zA-Z])|\\\\)/;
  function texSplit(s) {
    const segs = []; let d = 0, i = 0, st = 0, rel = [];
    const end = (e) => { segs.push({ s: s.slice(st, e), rel: rel.map(([a, b]) => [a - st, b - st]) }); rel = []; };
    while (i < s.length) {
      const r = s.slice(i); let m;
      if ((m = /^\\(?:begin|left)(?![a-zA-Z])/.exec(r))) { d++; i += m[0].length; continue; }
      if ((m = /^\\(?:end|right)(?![a-zA-Z])/.exec(r))) { d--; i += m[0].length; continue; }
      if (d === 0 && (m = TX_SEP.exec(r))) { end(i); if (/arrow|iff/.test(m[0])) segs.push({ op: m[0] }); i += m[0].length; st = i; continue; }
      if (d === 0 && (m = TX_REL.exec(r))) { rel.push([i, i + m[0].length]); i += m[0].length; continue; }
      if ((m = /^\\(?:[a-zA-Z]+|.)/.exec(r))) { i += m[0].length; continue; }
      if (s[i] === '{') d++; else if (s[i] === '}') d--;
      i++;
    }
    end(s.length);
    return segs.filter((x) => x.op || (x.s.trim() && !/^\s*(\\[ ,;])*\(\d+[a-z]?\)\s*$/.test(x.s)));
  }
  const texNum = (s) => !/[A-Za-zΑ-ω]/.test(s.replace(/\\text\{[^{}]*\}/g, '').replace(/\\(?:cdot|times|dfrac|frac|pi|circ|approx|left|right|[,;: ])/g, ''));
  function memTex(el) {
    const tex = el.textContent.trim(), D = el.classList.contains('d'), segs = texSplit(tex);
    if (!segs.some((x) => x.rel && x.rel.length) && !(D && /\\begin/.test(tex))) return false;
    const box = document.createElement('span'); box.className = D ? 'fx-d' : 'fx-i';
    const show = (t) => { const e = document.createElement('span'); e.className = 'tex'; e.textContent = (D ? '\\displaystyle ' : '') + t; return e; };
    const hole = (t) => { const f = document.createDocumentFragment(), b = document.createElement('button'), r = show(t); b.type = 'button'; b.className = 'fh'; b.dataset.act = 'mem-fx'; b.textContent = '?'; b.setAttribute('aria-label', 'Montrer la suite de la formule'); r.classList.add('fh-r'); r.hidden = true; f.append(b, r); return f; };
    for (const x of segs) {
      const g = document.createElement('span'); g.className = 'fx-g';
      if (x.op) g.append(show(x.op));
      else if (!x.rel.length) g.append(/\\begin/.test(x.s) ? hole(x.s) : show(x.s));
      else {
        const pr = /^(\s*\()([\s\S]*)(\)\s*)$/.exec(x.s), wrap = pr && !/[()]/.test(pr[2]), o = wrap ? pr[1].length : 0; // (W_a = 0) : les parenthèses restent visibles
        if (wrap) { g.append(show('(')); x.s = pr[2]; x.rel = x.rel.map(([m, n]) => [m - o, n - o]); }
        const [a, b] = x.rel[0], L = x.s.slice(0, a), R = x.s.slice(b);
        if (!L.trim()) g.append(show(`${x.s.slice(a, b)} {}`), hole(R));
        else if (texNum(L) && x.rel.length > 1) { const [c, e] = x.rel[1]; g.append(hole(L), show(`{} ${x.s.slice(a, c)} ${x.s.slice(c, e)} {}`), hole(x.s.slice(e))); }
        else g.append(show(`${L} ${x.s.slice(a, b)} {}`), hole(R));
        if (wrap) g.append(show(')'));
      }
      box.append(g, ' ');
    }
    el.replaceWith(box);
    return true;
  }

  // ---- fabrication des textes masqués
  const memW = (w) => Math.max(1.5, Array.from(w).length * 0.56 + 0.7).toFixed(2);
  function memHoles(root, lv, how, miss) {
    const L = memWords(root), P = memPick(L, lv, miss), idx = new Map(L.map((x, i) => [x, i]));
    memSwap(L, (x) => {
      if (!P.has(idx.get(x))) return null;
      const w = x.w, e = document.createElement(how === 'ecrire' ? 'input' : 'button');
      e.className = 'tr'; e.dataset.w = w; e.style.width = `${memW(w)}em`;
      if (how === 'ecrire') {
        e.type = 'text'; e.autocomplete = 'off'; e.spellcheck = false; e.setAttribute('autocapitalize', 'off'); e.setAttribute('autocorrect', 'off'); e.setAttribute('enterkeyhint', 'next');
        if (x.num) e.inputMode = 'decimal';
        e.setAttribute('aria-label', x.num ? 'Nombre manquant' : `Mot manquant, ${w.length} lettres`);
      } else { e.type = 'button'; e.dataset.act = 'mem-mot'; e.setAttribute('aria-label', 'Montrer le mot manquant'); }
      return e;
    });
    const F = $$('.tex', root).filter((t) => !t.closest('th, .kp'));
    F.forEach((t) => { if (lv >= 3 || Math.random() < (lv === 1 ? 0.34 : 0.67)) memTex(t); });
  }
  function memFirst(root) {
    memSwap(memWords(root), (x) => {
      if (x.vis) return null;
      const box = document.createElement('span'); box.className = 'plw';
      x.w.split('-').forEach((w, i) => {
        if (i) box.append('-');
        if (!w) return;
        const e = document.createElement('span'), ch = Array.from(w); e.className = 'pl'; e.dataset.w = w; e.dataset.act = 'mem-pl';
        const k = x.num ? 0 : 1; e.append(ch.slice(0, k).join(''));
        if (ch.length > k) { const u = document.createElement('i'); u.style.width = `${((ch.length - k) * 0.5).toFixed(2)}em`; e.append(u); }
        box.append(e);
      });
      return box;
    });
    for (const t of $$('.tex', root)) if (!t.closest('th, .kp')) memTex(t);
  }

  // ---- affichage
  function memPct(p, st) {
    if (!p) return 0;
    if (st === 'lire') return Math.min(1, (p.r || 0) / 3);
    const x = p[st]; return x && x.n ? x.ok / x.n : 0;
  }
  function memState(p, st) {
    if (st === 'lire') return p && p.r ? `${Math.min(p.r, 3)} sur 3` : '';
    const x = p && p[st]; if (!x) return '';
    return `${x.ok} sur ${x.n}`;
  }
  const memKept = (p) => memPct(p, 'feuille') >= 0.8;
  function memPaint(box) {
    const M = memFind(box.id); if (!M || !M.f.length) return;
    const p = (S.mem || {})[M.id], cur = MM && MM.id === M.id ? MM.st : '';
    const sub = { lire: 'Trois lectures, du sens au mot à mot', trous: 'Complète les mots qui manquent', lettres: 'Dis la phrase avec la 1re lettre de chaque mot', feuille: 'Écris tout de mémoire, puis compare' };
    let h = $('.mem-top', box);
    if (!h) {
      box.innerHTML = '<div class="mem-top"></div><div class="mem-b" hidden></div>'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', `Retenir : ${M.t}`); h = $('.mem-top', box);
    }
    h.innerHTML = `<div class="mem-h"><b>Retenir cette partie</b><span>${esc(M.t)}</span>${memKept(p) ? '<em class="badge ok">retenue</em>' : ''}</div><ol class="mem-s">${MEM_ST.map(([k, l]) => { const v = memPct(p, k); return `<li><button type="button" data-act="mem-st" data-st="${k}" aria-expanded="${cur === k}" class="${cur === k ? 'on' : ''}"><i aria-hidden="true"><u style="transform:scaleY(${v.toFixed(3)})"></u></i><span><b>${l}</b><small>${sub[k]}</small></span><em>${memState(p, k)}</em></button></li>`; }).join('')}</ol>`;
  }
  const memSave = (id, k, v) => { S.mem = S.mem || {}; const p = S.mem[id] = S.mem[id] || {}; if (k === 'r') p.r = v; else p[k] = Object.assign({ d: now() }, v); save(); memBadge(); };
  function memBadge() {
    const b = $('#mem-n', main); if (!b) return; const L = memOf(+b.dataset.n);
    b.textContent = `${L.filter((m) => memKept((S.mem || {})[m.id])).length}/${L.length} parties retenues`;
  }
  const memList = () => { const M = memFind(MM.id), L = MM.st !== 'feuille' && memPref().scope === 't' && !MM.only && M.src.length ? memAll(M) : M.f; return MM.st === 'feuille' ? L.concat(M.q) : L; };
  const memBar = (h) => `<div class="mem-bar">${h}</div>`;
  const chipRow = (lab, act, cur, opts) => `<div class="mem-o ${act}"><span id="mo-${act}">${lab}</span><div class="mem-seg" role="group" aria-labelledby="mo-${act}">${opts.map(([v, l]) => `<button type="button" class="chip${String(cur) === String(v) ? ' on' : ''}" aria-pressed="${String(cur) === String(v)}" data-act="${act}" data-v="${v}">${l}</button>`).join('')}</div></div>`;
  const memAct = (a, l, c = '') => `<button type="button" class="btn ${c}" data-act="${a}">${l}</button>`;
  const memFiche = (x, i, foot = '') => `<article class="mf" data-i="${i}"><header><small>${x.k}</small><h4>${x.t}</h4></header><div class="mf-b"></div><footer>${foot}</footer></article>`;

  function memOpen(id, st, only) {
    const old = MM && MM.id !== id && document.getElementById(MM.id);
    MM = { id, st, only: only || null, res: new Map(), n: 0, ok: 0, aid: [], miss: (MM && MM.id === id && MM.miss) || new Set(), cmp: false };
    if (old) { $('.mem-b', old).hidden = true; $('.mem-b', old).innerHTML = ''; memPaint(old); }
    memDraw(true);
  }
  function memDraw(go) {
    const box = document.getElementById(MM.id); if (!box) return;
    memPaint(box);
    const b = $('.mem-b', box), P = memPref(), L = memList(), p = (S.mem || {})[MM.id] || {}, st = MM.st;
    b.hidden = false; b.dataset.st = st;
    const keep = L.map((x, i) => i).filter((i) => !MM.only || MM.only.has(i));
    const scope = MM.only || !memFind(MM.id).src.length ? '' : chipRow('Texte', 'mem-sc', P.scope, [['e', 'Essentiel'], ['t', 'Toute la partie']]);
    let h = '';
    if (st === 'lire') {
      const r = Math.min(p.r || 0, 3), n = Math.min(r + 1, 3);
      const how = ['Lis lentement et en entier. Le but est de comprendre chaque phrase, pas de l\'apprendre.', 'Lis à voix haute, en appuyant sur les mots en gras.', 'Avant chaque point, lis seulement son titre, essaie de dire la suite, puis lis pour vérifier.'];
      h = `<div class="mem-i"><p><b>Lecture ${n} sur 3.</b> ${how[n - 1]}</p>${scope}</div>${keep.map((i) => memFiche(L[i], i)).join('')}<div class="mem-e">${r >= 3 ? `<p>Les trois lectures sont faites.</p><div class="row">${memAct('mem-next', 'Passer au texte à trous', 'pri')}${memAct('mem-lu', 'Compter une lecture de plus')}</div>` : `<div class="row">${memAct('mem-lu', `J'ai fini la lecture ${n}`, 'pri')}</div>`}</div>`;
    } else if (st === 'trous') {
      const w = P.how === 'ecrire';
      h = `<div class="mem-i"><p>${w ? 'Écris les mots qui manquent. Un mot juste se valide tout seul ; les accents et les majuscules ne comptent pas.' : 'Dis le mot qui manque, puis touche le trou pour vérifier.'} Pour une formule, écris la suite sur une feuille avant de toucher le « ? ».</p><div class="mem-os">${chipRow('Trous', 'mem-lv', P.lv, [[1, 'Peu'], [2, 'Moitié'], [3, 'Presque tous']])}${chipRow('Réponse', 'mem-how', P.how, [['ecrire', "J'écris"], ['tete', 'De tête']])}${scope}</div></div>${memBar(w ? `<b id="mem-c"></b><span></span>${memAct('mem-ind', 'Indice', 'sm')}${memAct('mem-mot1', 'Voir le mot', 'sm')}` : '<b id="mem-c"></b>')}${keep.map((i) => memFiche(L[i], i, w ? '' : memAct('mem-ver', 'Vérifier', 'sm'))).join('')}<div class="mem-e">${w ? `<div class="row">${memAct('mem-tout', 'Tout montrer')}${memAct('mem-re', "D'autres trous")}</div>` : ''}</div>`;
    } else if (st === 'lettres') {
      h = `<div class="mem-i"><p>Il ne reste que la première lettre de chaque mot. Dis la phrase entière, puis vérifie. Touche un mot si tu bloques.</p>${scope}</div>${memBar('<b id="mem-c"></b>')}${keep.map((i) => memFiche(L[i], i, memAct('mem-ver', 'Vérifier', 'sm'))).join('')}<div class="mem-e"></div>`;
    } else if (!MM.cmp) {
      h = `<div class="mem-i"><p>Ferme le cours et prends une feuille. Pour chaque point, écris tout ce que tu sais : la définition, la formule avec le sens de chaque lettre, et l'idée avec tes propres mots.</p></div><ol class="mem-l">${keep.map((i) => `<li><small>${L[i].k}</small><span>${L[i].t}</span></li>`).join('')}</ol><div class="mem-e"><div class="row">${memAct('mem-cmp', "J'ai fini, je compare", 'pri')}</div></div>`;
    } else {
      h = `<div class="mem-i"><p>Compare ta feuille au cours, point par point. Sois sévère : une condition ou une unité oubliée, c'est « il en manque ».</p></div>${memBar('<b id="mem-c"></b>')}${keep.map((i) => memFiche(L[i], i, `<span>Sur ta feuille :</span><button type="button" class="btn sm ok" data-act="mem-j" data-v="1">Tout y est</button><button type="button" class="btn sm ko" data-act="mem-j" data-v="0">Il en manque</button>`)).join('')}<div class="mem-e"></div>`;
    }
    b.innerHTML = h;
    for (const f of $$('.mf', b)) memFill(f, L[+f.dataset.i], st);
    typeset(b); MM.total = keep.length;
    if (st === 'trous' && P.how === 'ecrire') MM.total = $$('input.tr', b).length;
    memCount();
    if (go) { const y = $('.mem-b', box).getBoundingClientRect().top + scrollY - 150; scrollTo({ top: Math.max(0, y), behavior: 'instant' }); }
  }
  function memFill(f, x, st, full) {
    const P = memPref(), z = $('.mf-b', f), e = x.el.cloneNode(true), box = document.createElement('div');
    if (e.classList.contains('box') || e.classList.contains('stop-a') || (e.tagName === 'DIV' && !e.className)) while (e.firstChild) box.appendChild(e.firstChild); else box.appendChild(e);
    nbsp(box);
    if (!full && st === 'trous') memHoles(box, P.lv, P.how, MM.miss);
    if (!full && st === 'lettres') memFirst(box);
    z.replaceChildren(...Array.from(box.childNodes));
    if (full) typesetNow(f);
  }
  function memCount() {
    const c = $('#mem-c'); if (!c || !MM) return;
    const w = MM.st === 'trous' && memPref().how === 'ecrire';
    if (w) c.textContent = `${MM.n} mot${MM.n > 1 ? 's' : ''} sur ${MM.total}`; else c.textContent = `${MM.res.size} point${MM.res.size > 1 ? 's' : ''} sur ${MM.total}`;
  }
  function memEnd(h) { const z = $('.mem-e', document.getElementById(MM.id)); z.innerHTML = `<div class="mem-r" role="status">${h}</div>`; memPaint(document.getElementById(MM.id)); z.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
  const memNextBtn = (c = 'pri') => { const i = MEM_ST.findIndex((s) => s[0] === MM.st), nx = MEM_ST[i + 1]; return nx ? memAct('mem-next', { trous: 'Passer au texte à trous', lettres: 'Passer aux premières lettres', feuille: 'Passer à la feuille' }[nx[0]], c) : ''; };

  // texte à trous, au clavier
  const memSame = (a, b) => { const f = (s) => norm(String(s).trim().replace(/['’]/g, '').replace(/œ/g, 'oe').replace(/μ/g, 'µ')).replace(/(\d)\.(?=\d)/g, '$1,'); return f(a) === f(b); };
  function memNear(a, b) { // une faute de frappe tolérée dans un mot long
    a = norm(a.trim()); b = norm(b); if (b.length < 6 || /\d/.test(b) || Math.abs(a.length - b.length) > 1) return false;
    let i = 0; while (i < a.length && a[i] === b[i]) i++;
    let j = 0; while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
    const x = a.length - i - j, y = b.length - i - j; return (x <= 1 && y <= 1) || (x === 2 && y === 2 && a[i] === b[i + 1] && a[i + 1] === b[i]);
  }
  const memLeft = () => $$('input.tr', document.getElementById(MM.id));
  function memSolve(inp, aid, move = true) {
    const all = memLeft(), k = all.indexOf(inp), nx = all[k + 1] || all.find((x) => x !== inp);
    aid = aid || inp.dataset.a === '1';
    const s = document.createElement('span'); s.className = `tr-ok${aid ? ' aid' : ''}`; s.textContent = inp.dataset.w;
    MM.n++; if (aid) { MM.aid.push(inp.dataset.w); MM.miss.add(norm(inp.dataset.w)); } else { MM.ok++; MM.miss.delete(norm(inp.dataset.w)); }
    if (move && nx) { MM.cur = nx; nx.focus({ preventScroll: false }); }
    inp.replaceWith(s); memCount();
    if (!memLeft().length) memTrousEnd();
  }
  function memTrousEnd() {
    for (const x of $$('.mem-bar .btn', document.getElementById(MM.id))) x.remove();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    memSave(MM.id, 'trous', { ok: MM.ok, n: MM.total, lv: memPref().lv });
    const u = [...new Set(MM.aid)];
    memEnd(`<p><b>${MM.ok} mot${MM.ok > 1 ? 's' : ''} sur ${MM.total} trouvé${MM.ok > 1 ? 's' : ''} sans aide.</b>${u.length ? ` Mots à revoir : ${u.slice(0, 24).map(esc).join(', ')}${u.length > 24 ? '…' : ''}. Ils reviendront dans les prochains trous.` : memPref().lv < 3 ? ' Rien à revoir : essaie avec plus de trous.' : ' Rien à revoir.'}</p><div class="row">${memNextBtn(MM.ok / MM.total >= 0.7 ? 'pri' : '')}${memAct('mem-re', 'Recommencer avec d\'autres trous', MM.ok / MM.total >= 0.7 ? '' : 'pri')}</div>`);
  }
  function memTry(inp, move) {
    const v = inp.value; if (!v.trim()) return false;
    if (memSame(v, inp.dataset.w) || memNear(v, inp.dataset.w)) { memSolve(inp, false, move); return true; }
    inp.classList.add('ko'); inp.setAttribute('aria-invalid', 'true'); return false;
  }
  document.addEventListener('input', (ev) => {
    const t = ev.target; if (!t.matches || !t.matches('input.tr')) return;
    t.classList.remove('ko'); t.removeAttribute('aria-invalid');
    if (!ev.isComposing && memSame(t.value, t.dataset.w)) memSolve(t);
  });
  document.addEventListener('keydown', (ev) => {
    const t = ev.target; if (!t.matches || !t.matches('input.tr') || ev.isComposing) return;
    if (ev.key === 'Enter' || (ev.key === ' ' && t.value.trim())) { ev.preventDefault(); if (!memTry(t, true) && ev.key === 'Enter' && !t.value.trim()) { const a = memLeft(), n = a[a.indexOf(t) + 1]; if (n) n.focus(); } }
  });
  document.addEventListener('focusin', (ev) => { if (MM && ev.target.matches && ev.target.matches('input.tr')) MM.cur = ev.target; });
  document.addEventListener('focusout', (ev) => { const t = ev.target; if (MM && t.matches && t.matches('input.tr') && t.isConnected && t.value.trim()) setTimeout(() => { if (t.isConnected) memTry(t, false); }, 0); });
  // les boutons d'aide ne font pas perdre la case en cours (ni fermer le clavier du téléphone)
  document.addEventListener('pointerdown', (ev) => { if (ev.target.closest && ev.target.closest('.mem-bar .btn')) ev.preventDefault(); });
  const memCur = () => (MM.cur && MM.cur.isConnected ? MM.cur : memLeft()[0]);

  // vérification point par point (de tête, premières lettres, feuille)
  function memJudge(f, ok) {
    const i = +f.dataset.i; MM.res.set(i, ok); f.classList.toggle('ok', ok); f.classList.toggle('ko', !ok);
    const L = memList(), x = L[i];
    if (MM.st === 'feuille' && x.stop) { S.stop[x.stop] = ok ? 'ok' : 'ko'; if (ok) doneCarnet('stop', x.stop); else addCarnet('stop', x.stop); save(); const el = $(`.stop[data-stop="${cssq(x.stop)}"]`, main); if (el) paintStop(el); }
    for (const b of $$('footer .btn', f)) { const on = (b.dataset.v === '1') === ok; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
    memCount();
    if (MM.res.size < MM.total) { const n = $$('.mf', document.getElementById(MM.id)).find((g) => !MM.res.has(+g.dataset.i)); if (n && MM.st !== 'feuille') n.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return; }
    const good = [...MM.res.values()].filter(Boolean).length, n = MM.total, bad = new Set([...MM.res].filter(([k, v]) => !v && k < memFind(MM.id).f.length).map(([k]) => k));
    if (!MM.only) memSave(MM.id, MM.st, { ok: good, n });
    const all = good === n, scopeT = memPref().scope === 't' && MM.st !== 'feuille' && !MM.only;
    MM.bad = scopeT ? null : bad;
    const again = MM.bad && bad.size ? memAct('mem-bad', `Reprendre ${bad.size > 1 ? `les ${bad.size} points manqués` : 'le point manqué'}`, 'pri') : '';
    if (MM.st === 'feuille') memEnd(`<p><b>${good} point${good > 1 ? 's' : ''} sur ${n} restitué${good > 1 ? 's' : ''}.</b> ${all ? 'Cette partie est retenue. Refais une feuille dans quelques jours pour la garder.' : 'Reprends les points manqués avec les premières lettres, puis refais une feuille.'}</p><div class="row">${again}${memAct('mem-re', 'Refaire une feuille', all ? 'pri' : '')}</div>`);
    else memEnd(`<p><b>${good} point${good > 1 ? 's' : ''} sur ${n} su${good > 1 ? 's' : ''}.</b>${all ? '' : ' Reprends ceux qui manquent avant de continuer.'}</p><div class="row">${again}${memNextBtn(all || !again ? 'pri' : '')}${memAct('mem-re', 'Recommencer')}</div>`);
  }

  // ================================================================ vue : liste des exercices
  function statusBadge(id) {
    if (S.ex[id] === 'ok') return '<span class="badge ok">compris</span>';
    if (S.ex[id] === 'rev') return '<span class="badge ko">à revoir</span>';
    if (S.seen[id]) return '<span class="badge">vu</span>';
    return '';
  }
  function exItem(e) {
    const qc = e.q.length && e.q.every((q) => q.qc) ? '<span class="badge">question de cours</span>' : '';
    return `<li data-ch="${e.pc}"><a class="it" href="#ex-${esc(e.id)}"><div class="it-t">${e.t}</div><div class="it-m"><span class="badge acc">${PROV[e.n] || e.n}</span>${qc}<span>${e.ch.map(chLab).join(', ')}</span><span>${e.d} min</span>${statusBadge(e.id)}</div></a></li>`;
  }
  function searchText(e) {
    if (!e._s) e._s = norm(strip([e.t, e.src, e.en, e.g, ...(e.q || []).map((q) => q.q), ...(e.ar || [])].join(' ')));
    return e._s;
  }
  let LIMIT = 40;
  function filtered() {
    const f = S.f;
    const words = norm(f.q).split(/\s+/).filter(Boolean);
    return EX.filter((e) => {
      if (+f.ch >= 0 && !e.ch.includes(+f.ch)) return false;
      if (f.niv && e.n !== f.niv) return false;
      if (f.st === 'new' && S.seen[e.id]) return false;
      if (f.st === 'rev' && S.ex[e.id] !== 'rev') return false;
      if (f.st === 'ok' && S.ex[e.id] !== 'ok') return false;
      if (f.st === 'todo' && S.ex[e.id] === 'ok') return false;
      if (words.length) { const s = searchText(e); if (!words.every((w) => s.includes(w))) return false; }
      return true;
    });
  }
  VIEWS.exercices = (r) => {
    if (r.params.get('ch') !== null) { S.f.ch = +r.params.get('ch'); S.f.niv = ''; S.f.st = ''; S.f.q = ''; save(); }
    LIMIT = 40;
    const f = S.f;
    let h = '<h1>Exercices corrigés</h1>';
    h += `<div class="filters"><label class="field">Recherche<input type="search" id="f-q" value="${esc(f.q)}" placeholder="Mot-clé : Bernoulli, polaires, pendule, 2024…" autocomplete="off"></label>`
      + `<label class="field">Chapitre<select id="f-ch"><option value="-1">Tous</option>${CHAPS.map((c) => c.n).map((n) => `<option value="${n}"${+f.ch === n ? ' selected' : ''}>${n ? `${n}. ` : ''}${esc(chShort(n))}</option>`).join('')}</select></label>`
      + `<label class="field">Statut<select id="f-st">${[['', 'Tous'], ['new', 'Non vus'], ['todo', 'Pas encore compris'], ['rev', 'À revoir'], ['ok', 'Compris']].map(([v, l]) => `<option value="${v}"${f.st === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div>`;
    h += `<div class="chips" role="group" aria-label="Niveau">${NIV_PL.map(([v, l]) => `<button type="button" class="chip${f.niv === v ? ' on' : ''}" data-act="niv" data-v="${esc(v)}">${l}</button>`).join('')}</div>`;
    h += '<div id="ex-list"></div>';
    return h;
  };
  VIEWS.exercices.after = () => {
    drawList();
    const q = $('#f-q');
    let tmr;
    q.addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(() => { S.f.q = q.value; save(); LIMIT = 40; drawList(); }, 180); });
    $('#f-ch').addEventListener('change', (ev) => { S.f.ch = +ev.target.value; save(); LIMIT = 40; drawList(); });
    $('#f-st').addEventListener('change', (ev) => { S.f.st = ev.target.value; save(); LIMIT = 40; drawList(); });
  };
  function drawList() {
    const box = $('#ex-list');
    if (!box) return;
    const list = filtered();
    let h = `<p class="mut">${plural(list.length, 'exercice')}</p>`;
    if (!list.length) h += `<p class="empty">${EX.length ? 'Aucun exercice ne correspond.' : 'Les corrigés ne sont pas encore chargés.'}</p>`;
    h += `<ul class="list">${list.slice(0, LIMIT).map(exItem).join('')}</ul>`;
    if (list.length > LIMIT) h += `<button type="button" class="btn" data-act="more">Afficher ${Math.min(40, list.length - LIMIT)} de plus</button>`;
    box.innerHTML = h;
    post(box);
  }

  // ================================================================ fiche corrigé
  const panel = (cls, title, body) => (body && strip(body).trim() ? `<div class="panel ${cls}"><div class="ph">${title}</div>${body}</div>` : '');
  function figsHtml(e) {
    return (e.fig || []).map((f) => (f.img
      ? `<figure class="fig fig-img"><img data-img="${esc(f.img)}" class="zoomable" alt="${esc(f.lg || 'Figure')}" loading="lazy">${f.lg ? `<figcaption class="lg">${esc(f.lg)}</figcaption>` : ''}</figure>`
      : `<div class="fig">${f.svg}${f.lg ? `<p class="lg">${esc(f.lg)}</p>` : ''}</div>`)).join('');
  }
  function origHtml(e, open) {
    if (!e.si || !e.si.length) return '';
    return `<details class="orig"${open ? ' open' : ''}><summary>${e.si.length > 1 ? `Documents originaux (${e.si.length})` : 'Document original'}</summary><div class="orig-g">${e.si.map((k, i) => `<button type="button" class="orig-b" data-act="zoom" aria-label="Agrandir le document ${i + 1}"><img data-img="${esc(k)}" alt="Document original ${i + 1}" loading="lazy"></button>`).join('')}</div><p class="mut">Touche une page pour l'agrandir.</p></details>`;
  }
  function enonceHtml(e) {
    return `<h2>Énoncé</h2>${e.en}${origHtml(e, false)}${figsHtml(e)}`;
  }
  function questionHtml(e, q, i, open) {
    const blocks = (q.b || []).map((b) => `<div class="blk" data-s="${b.s}"${open ? '' : ' hidden'}>${b.h}</div>`).join('');
    let tail = '';
    tail += panel('p-co', 'Contrôles', q.co);
    tail += panel('p-at', 'Attention', q.at);
    tail += panel('p-cp', 'Sur ta copie', q.cp);
    if (q.r && q.r.length) {
      tail += `<div class="tbl"><table class="res-t"><thead><tr><th>Question</th><th>Résultat</th></tr></thead><tbody>${q.r.map((r) => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('')}</tbody></table></div>`;
    }
    const head = q.qc ? 'Réponse rédigée' : 'Calcul détaillé';
    return `<section class="q${q.qc ? ' qc' : ''}" data-q="${i}"><div class="q-t">${q.qc ? '<span class="badge">question de cours</span> ' : ''}${q.q}</div><div class="reveal"></div><div class="qbody"><div class="calc-h" data-h="${head}">${head}</div>${blocks || '<p class="mut">Pas de développement pour cette question.</p>'}<div class="tail"${open ? '' : ' hidden'}>${tail}</div></div></section>`;
  }
  function renderFiche(e, { exam = false, open = false } = {}) {
    let h = '';
    h += `<p class="kicker">${exam ? '' : '<a href="#exercices">Exercices</a> / '}${PROV[e.n] || e.n}</p>`;
    const num = EX.indexOf(e) + 1;
    const st = exam ? '' : statusBadge(e.id);
    h += `<div class="cartouche"><div class="ct-title"><div class="ct-l">Titre</div><h1>${e.t}</h1></div><div class="ct-no"><div class="ct-l">Fiche</div><div class="ct-v">${String(num).padStart(3, '0')}<span class="ct-of">/${EX.length}</span></div></div>`
      + `<div class="ct-c"><div class="ct-l">Origine</div><div class="ct-v">${PROV[e.n] || e.n}</div></div><div class="ct-c"><div class="ct-l">Chapitre</div><div class="ct-v">${esc(chShort(e.pc))}</div></div><div class="ct-c"><div class="ct-l">Durée visée</div><div class="ct-v">${e.d} min</div></div><div class="ct-c"><div class="ct-l">Statut</div><div class="ct-v">${st || '<span class="mut">à faire</span>'}</div></div></div>`;
    if (e.src) h += `<p class="src">${e.src}</p>`;
    h += enonceHtml(e);
    if (!exam && typeof expButtons === 'function') h += expButtons(e);
    h += panel('p-hyp', 'Hypothèses', e.hyp);
    h += panel('p-me', 'Méthode', e.me);
    if (e.ou && e.ou.length) h += `<div class="panel p-co"><div class="ph">Outils du cours</div>${e.ou.map((o) => `<div class="outil"><div class="on">${o.n} <span class="or">${o.r}</span></div>${o.e}${o.dm && strip(o.dm).trim() ? `<details class="demo"><summary>Démonstration</summary>${o.dm}</details>` : ''}</div>`).join('')}</div>`;
    h += `<div class="row" style="margin-top:18px"><button type="button" class="btn" data-act="all-open">Tout afficher</button><button type="button" class="btn" data-act="all-close">Tout masquer</button></div>`;
    h += (e.q || []).map((q, i) => questionHtml(e, q, i, open)).join('');
    h += panel('p-er', 'Erreurs relevées dans les sources', e.er);
    if (e.ar && e.ar.length) h += `<div class="panel p-ret"><div class="ph">À retenir</div><ul>${e.ar.map((a) => `<li>${a}</li>`).join('')}</ul></div>`;
    return h;
  }
  function paintReveal(sec) {
    const blks = $$('.blk', sec);
    const tail = $('.tail', sec);
    const hiddenN = blks.filter((b) => b.hidden).length;
    const allShown = hiddenN === 0 && !tail.hidden;
    const box = $('.reveal', sec);
    const ch = $('.calc-h', sec);
    if (ch) ch.textContent = hiddenN === blks.length && blks.length ? `${ch.dataset.h} (masqué)` : ch.dataset.h;
    if (allShown) box.innerHTML = '<button type="button" class="btn" data-act="q-hide">Je cherche d\'abord</button>';
    else {
      const started = hiddenN < blks.length || !tail.hidden;
      const qc = sec.classList.contains('qc');
      box.innerHTML = `${started ? '' : `<p class="hint">${qc ? 'Rédige d\'abord ta réponse, puis compare.' : 'Cherche d\'abord sur ton brouillon, puis révèle le calcul.'}</p>`}`
        + (blks.length && hiddenN ? '<button type="button" class="btn pri" data-act="q-step">Étape suivante</button><button type="button" class="btn" data-act="q-para">Paragraphe suivant</button>' : '<button type="button" class="btn pri" data-act="q-para">Voir contrôles et copie</button>')
        + '<button type="button" class="btn" data-act="q-all">Tout afficher</button>'
        + (started ? '<button type="button" class="btn" data-act="q-hide">Je cherche d\'abord</button>' : '');
    }
  }
  function reveal(sec, mode) {
    const blks = $$('.blk', sec);
    const tail = $('.tail', sec);
    let i = blks.findIndex((b) => b.hidden);
    const show = (el) => { el.hidden = false; images(el); typesetNow(el); };
    if (mode === 'all') { blks.forEach(show); show(tail); }
    else if (mode === 'hide') { blks.forEach((b) => { b.hidden = true; }); tail.hidden = true; }
    else if (i < 0) show(tail);
    else if (mode === 'para') show(blks[i]);
    else {
      show(blks[i]); i++;
      while (i < blks.length && blks[i].dataset.s !== '1') { show(blks[i]); i++; }
      if (i >= blks.length) show(tail);
    }
    paintReveal(sec);
  }

  VIEWS.ex = (r) => {
    const e = EXI.get(r.id);
    if (!e) return '<p class="empty">Corrigé introuvable.</p><p><a href="#exercices">Liste des exercices</a></p>';
    S.seen[e.id] = S.seen[e.id] || now();
    S.last = { hash: `#ex-${e.id}`, label: e.t };
    save();
    let h = '';
    try { h = renderFiche(e); } catch (err) { h = `<div class="err-box">Ce corrigé n'a pas pu s'afficher (${esc(err.message)}).</div>`; }
    h += `<div class="mark-row"><button type="button" class="btn ${S.ex[e.id] === 'ok' ? 'on' : 'ok'}" data-act="mark-ok" data-id="${esc(e.id)}">J'ai compris</button><button type="button" class="btn ${S.ex[e.id] === 'rev' ? 'on' : 'ko'}" data-act="mark-rev" data-id="${esc(e.id)}">À revoir</button>${e.df ? `<a class="btn" href="#defis?id=${encodeURIComponent(e.id)}">Défi éclair</a>` : ''}</div>`;
    const same = byPC(e.pc);
    const k = same.indexOf(e);
    h += `<div class="nextprev">${k > 0 ? `<a class="btn" href="#ex-${esc(same[k - 1].id)}">Précédent</a>` : '<span></span>'}${k >= 0 && k < same.length - 1 ? `<a class="btn" href="#ex-${esc(same[k + 1].id)}">Exercice suivant</a>` : '<a class="btn" href="#exercices">Liste</a>'}</div>`;
    return `<article class="fiche">${h}</article>`;
  };
  VIEWS.ex.after = () => { for (const sec of $$('.q', main)) paintReveal(sec); };

  // ================================================================ cartes (Leitner)
  const INTERVAL = [0, 1, 2, 4, 8, 16]; // jours, par boîte 1..5
  const NEW_PER_SESSION = 15;
  function cardsOf(ch) { return CARDS.filter((c) => ch < 0 || c.ex.pc === ch); }
  function dueCards(ch) {
    const t = now();
    return cardsOf(ch).filter((c) => S.cards[c.id] && S.cards[c.id].due <= t).sort((a, b) => S.cards[a.id].due - S.cards[b.id].due);
  }
  let CS = null;
  function newSession(ch) {
    const due = dueCards(ch).map((c) => c.id);
    const fresh = cardsOf(ch).filter((c) => !S.cards[c.id]).slice(0, NEW_PER_SESSION).map((c) => c.id);
    CS = { ch, queue: due.concat(fresh), i: 0, flip: false, done: 0 };
  }
  const chChips = (act, cur) => `<div class="chips">${[[-1, 'Tous']].concat(CHAPS.filter((c) => c.n || EX.some((e) => e.pc === 0)).map((c) => [c.n, c.n ? `Ch. ${c.n}` : 'Prérequis'])).map(([v, l]) => `<button type="button" class="chip${cur === v ? ' on' : ''}" data-act="${act}" data-v="${v}">${l}</button>`).join('')}</div>`;
  VIEWS.cartes = (r) => {
    const ch = r.params.get('ch') !== null ? +r.params.get('ch') : CS ? CS.ch : -1;
    if (!CS || CS.ch !== ch || r.params.get('ch') !== null) newSession(ch);
    let h = '<h1>Cartes</h1><p class="mut">Répétition espacée : une carte sue passe dans la boîte suivante (1, 2, 4, 8 puis 16 jours) ; une carte ratée revient dans 10 minutes.</p>';
    h += chChips('cards-ch', ch);
    const all = cardsOf(ch);
    const boxes = [0, 0, 0, 0, 0, 0];
    for (const c of all) boxes[S.cards[c.id] ? S.cards[c.id].b : 0]++;
    h += `<div class="boxes"><span>Nouvelles : ${boxes[0]}</span>${[1, 2, 3, 4, 5].map((b) => `<span>Boîte ${b} : ${boxes[b]}</span>`).join('')}</div>`;
    h += '<div id="card-zone"></div>';
    return h;
  };
  VIEWS.cartes.after = () => drawCard();
  function drawCard() {
    const z = $('#card-zone');
    if (!z || !CS) return;
    if (CS.i >= CS.queue.length) {
      z.innerHTML = `<div class="flash"><p><b>${CS.done ? `Séance terminée : ${plural(CS.done, 'carte')} revue${CS.done > 1 ? 's' : ''}.` : 'Aucune carte à revoir pour le moment.'}</b></p><p class="mut">Les cartes reviennent selon leur boîte : 1, 2, 4, 8 puis 16 jours.</p><button type="button" class="btn" data-act="cards-more">Nouvelle séance</button></div>`;
      return;
    }
    const c = CARDI.get(CS.queue[CS.i]);
    if (!c) { CS.i++; drawCard(); return; }
    const st = S.cards[c.id];
    z.innerHTML = `<p class="mut">Carte ${CS.i + 1} / ${CS.queue.length}${st ? ` · boîte ${st.b}` : ' · nouvelle'}</p><div class="flash" data-ch="${c.ex.pc}"><div class="side-l">Recto</div><div class="front">${c.r}</div>${CS.flip ? `<div class="back">${c.v}</div>` : ''}</div>`
      + (CS.flip
        ? `<div class="row"><button type="button" class="btn ok" data-act="card-ok">Je savais</button><button type="button" class="btn ko" data-act="card-ko">Je ne savais pas</button><a class="btn" href="#ex-${esc(c.ex.id)}">Voir le corrigé</a></div>`
        : '<div class="row"><button type="button" class="btn pri" data-act="card-flip">Retourner</button></div>');
    post(z); typesetNow(z);
  }
  function gradeCard(ok) {
    const id = CS.queue[CS.i];
    const st = S.cards[id] || { b: 0 };
    const b = ok ? Math.min(5, (st.b || 0) + 1) : 1;
    S.cards[id] = { b, due: ok ? now() + INTERVAL[b] * DAY : now() + 10 * 60000 };
    save();
    CS.i++; CS.done++; CS.flip = false;
    drawCard();
  }

  // ================================================================ défis éclair
  let DS = null;
  const DEFI_MS = 120000;
  function pickDefi(ch, forced) {
    if (forced && EXI.get(forced) && EXI.get(forced).df) return forced;
    let pool = EX.filter((e) => e.df && (ch < 0 || e.pc === ch));
    if (!pool.length) return null;
    const notOk = pool.filter((e) => !(S.defi[e.id] && S.defi[e.id].ok) && (!DS || DS.id !== e.id));
    if (notOk.length) pool = notOk;
    else if (pool.length > 1 && DS) pool = pool.filter((e) => e.id !== DS.id);
    return pool[Math.floor(Math.random() * pool.length)].id;
  }
  VIEWS.defis = (r) => {
    const ch = r.params.get('ch') !== null ? +r.params.get('ch') : DS ? DS.ch : -1;
    const id = pickDefi(ch, r.params.get('id'));
    DS = { ch, id, start: now(), ans: null, ord: shuffle([0, 1, 2, 3]) };
    const pool = EX.filter((e) => e.df && (ch < 0 || e.pc === ch));
    const ok = pool.filter((e) => S.defi[e.id] && S.defi[e.id].ok).length;
    let h = '<h1>Défis éclair</h1>';
    h += chChips('defi-ch', ch);
    h += `<p class="mut">${ok}/${pool.length} défis réussis${ch > 0 ? ` au chapitre ${ch}` : ''}. Deux minutes par défi ; une erreur va au carnet.</p>`;
    h += '<div id="defi-zone"></div>';
    return h;
  };
  VIEWS.defis.after = () => drawDefi();
  function drawDefi() {
    const z = $('#defi-zone');
    if (!z) return;
    if (!DS || !DS.id) { z.innerHTML = '<p class="empty">Aucun défi pour ce choix.</p>'; return; }
    const e = EXI.get(DS.id);
    const d = e.df;
    const answered = DS.ans !== null;
    let h = `<div class="card tx" data-ch="${e.pc}"><div class="row" style="justify-content:space-between"><span class="mut">${e.t}</span><span class="timer" id="timer">${mmss(Math.max(0, DEFI_MS - (now() - DS.start)))}</span></div>${d.q}<div class="choices">`;
    DS.ord.forEach((i, pos) => {
      const c = d.c[i];
      let cls = 'choice';
      if (answered) { if (i === d.b) cls += ' good'; else if (i === DS.ans) cls += ' bad'; }
      h += `<button type="button" class="${cls}" data-act="defi-ans" data-i="${i}"${answered ? ' disabled' : ''}>${String.fromCharCode(65 + pos)}. ${c}</button>`;
    });
    h += '</div>';
    if (answered) {
      const good = DS.ans === d.b;
      h += `<p><b>${good ? 'Bonne réponse.' : DS.ans === -1 ? 'Temps écoulé.' : 'Ce n\'est pas la bonne réponse.'}</b>${good ? '' : ' Ce défi est ajouté au carnet d\'erreurs.'}</p>${d.x}`;
      h += `<div class="row"><button type="button" class="btn pri" data-act="defi-next">Défi suivant</button><a class="btn" href="#ex-${esc(e.id)}">Voir le corrigé</a></div>`;
    }
    h += '</div>';
    z.innerHTML = h;
    post(z); typesetNow(z);
    clearTick();
    if (!answered) {
      TICK = setInterval(() => {
        const left = DEFI_MS - (now() - DS.start);
        const t = $('#timer');
        if (!t) { clearTick(); return; }
        t.textContent = mmss(Math.max(0, left));
        t.classList.toggle('low', left < 20000);
        if (left <= 0) answerDefi(-1);
      }, 250);
    }
  }
  function answerDefi(i) {
    if (!DS || DS.ans !== null) return;
    clearTick();
    DS.ans = i;
    const e = EXI.get(DS.id);
    const ok = i === e.df.b;
    const prev = S.defi[e.id] || { n: 0 };
    S.defi[e.id] = { ok, t: now(), n: (prev.n || 0) + 1 };
    if (ok) doneCarnet('defi', e.id); else addCarnet('defi', e.id);
    save();
    drawDefi();
  }

  // ================================================================ carnet
  VIEWS.carnet = () => {
    const items = carnetOpen().sort((a, b) => b.t - a.t);
    let h = '<h1>Carnet d\'erreurs</h1><p class="mut">Défis ratés, points STOP ratés et corrigés marqués « À revoir ». Retravaille-les puis marque-les.</p>';
    if (!items.length) return h + '<p class="empty">Rien à retravailler pour l\'instant.</p>';
    h += '<ul class="list">';
    for (const c of items) {
      let title = '', link = '#', kind = '';
      if (c.type === 'defi') { const e = EXI.get(c.ref); if (!e) continue; kind = 'Défi raté'; title = e.t; link = `#defis?id=${encodeURIComponent(e.id)}`; }
      else if (c.type === 'ex') { const e = EXI.get(c.ref); if (!e) continue; kind = 'Corrigé à revoir'; title = e.t; link = `#ex-${e.id}`; }
      else if (c.type === 'stop') { const n = STOP_CHAP.get(c.ref); if (n === undefined) continue; kind = `STOP raté, ${chLab(n).toLowerCase()}`; title = esc(chName(n)); link = `#cours-ch${n}?stop=${encodeURIComponent(c.ref)}`; }
      h += `<li><div class="it"><a href="${esc(link)}" class="it-t" style="text-decoration:none;color:inherit">${title}</a><div class="it-m"><span class="badge ko">${kind}</span><span>${new Date(c.t).toLocaleDateString('fr-FR')}</span></div><div class="row" style="margin-top:8px"><a class="btn" href="${esc(link)}">Retravailler</a><button type="button" class="btn ok" data-act="carnet-done" data-k="${esc(c.type + ':' + c.ref)}">Retravaillé</button></div></div></li>`;
    }
    return h + '</ul>';
  };

  // ================================================================ examen blanc
  VIEWS.examen = () => {
    const X = S.exam;
    if (X && !X.finished) return examRun(X);
    if (X && X.finished) return examResults(X);
    let h = '<h1>Vraies épreuves</h1><p class="mut">Les sujets de ton dossier, dans leur durée d\'origine : les énoncés seuls d\'abord, puis les corrigés complets et l\'auto-notation. Rédige sur papier, comme le jour de l\'examen.</p><ul class="list">';
    (DATA.epreuves || []).forEach((p, i) => { const done = (S.exams || []).filter((x) => x.ep === p.t); h += `<li><div class="it ep"><div><div class="it-t">${esc(p.t)}</div><div class="it-m"><span>${esc(p.d)}</span><span>${plural(p.ids.length, 'exercice')}</span>${done.length ? `<span class="badge ok">${done[done.length - 1].note.toFixed(1).replace('.', ',')} / 20</span>` : ''}</div></div><button type="button" class="btn" data-act="exam-ep" data-i="${i}">Commencer</button></div></li>`; });
    h += '</ul><h2>Composer un sujet au hasard</h2>';
    h += '<div class="card"><h3>Origine</h3><div>'
      + ['examen', 'devoir', 'td'].map((v) => `<label class="check"><input type="checkbox" name="ex-prov" value="${v}"${v === 'devoir' || v === 'examen' ? ' checked' : ''}> ${PROV[v]}</label>`).join('')
      + '</div><h3>Chapitres</h3><div>'
      + [1, 2, 3, 4, 5].map((n) => `<label class="check"><input type="checkbox" name="ex-ch" value="${n}" checked> ${esc(SIDE_CH[n])}</label>`).join('')
      + '</div><label class="field">Durée visée<select id="ex-dur"><option value="60">1 h</option><option value="90">1 h 30</option><option value="120" selected>2 h</option><option value="180">3 h</option></select></label>'
      + '<div class="row"><button type="button" class="btn pri" data-act="exam-compose">Composer un sujet</button></div><div id="exam-prop"></div></div>';
    if (S.exams && S.exams.length) {
      h += '<h2>Notes précédentes</h2><ul class="list">' + S.exams.slice(-10).reverse().map((x) => `<li><div class="it"><div class="it-t">${x.note.toFixed(1).replace('.', ',')} / 20</div><div class="it-m">${x.ep ? `<span>${esc(x.ep)}</span>` : ''}<span>${new Date(x.t).toLocaleDateString('fr-FR')}</span><span>${plural(x.ids.length, 'exercice')}</span></div></div></li>`).join('') + '</ul>';
    }
    return h;
  };
  let PROPOSAL = null;
  function composeExam() {
    const provs = $$('input[name=ex-prov]:checked').map((i) => i.value);
    const chs = $$('input[name=ex-ch]:checked').map((i) => +i.value);
    const target = +$('#ex-dur').value;
    const pool = shuffle(EX.filter((e) => provs.includes(e.n) && chs.includes(e.pc)));
    const pick = [];
    let tot = 0;
    for (const e of pool) {
      if (tot >= target - 5) break;
      if (tot + e.d <= target + 10) { pick.push(e.id); tot += e.d; }
    }
    if (!pick.length && pool.length) { pick.push(pool[0].id); tot = pool[0].d; }
    PROPOSAL = pick;
    const z = $('#exam-prop');
    if (!pick.length) { z.innerHTML = '<p class="empty">Aucun exercice ne correspond à ces choix.</p>'; return; }
    z.innerHTML = `<h3>Sujet proposé · ${tot} min</h3><ul class="list">${pick.map((id) => { const e = EXI.get(id); return `<li><div class="it"><div class="it-t">${e.t}</div><div class="it-m"><span class="badge acc">${PROV[e.n]}</span><span>${e.d} min</span></div></div></li>`; }).join('')}</ul><div class="row"><button type="button" class="btn pri" data-act="exam-start">Commencer</button><button type="button" class="btn" data-act="exam-compose">Tirer un autre sujet</button></div>`;
    post(z);
  }
  function examRun(X) {
    let h = `<div class="exam-bar"><div><div class="mut">Temps restant</div><div class="timer" id="exam-timer">${mmss(X.start + X.dur * 60000 - now())}</div></div><button type="button" class="btn pri" data-act="exam-end">Terminer et corriger</button></div>`;
    h += `<h1>${esc(X.t || 'Sujet composé')}</h1><p class="mut">${plural(X.ids.length, 'exercice')} · ${X.dur} min. Rédige sur papier comme le jour de l'examen.</p>`;
    X.ids.forEach((id, k) => {
      const e = EXI.get(id);
      if (!e) return;
      try { h += `<section class="exam-ex"><p class="kicker">Exercice ${k + 1} · ${e.d} min</p><h2>${e.t}</h2>${e.en}${origHtml(e, false)}${figsHtml(e)}</section>`; }
      catch (err) { h += '<div class="err-box">Exercice illisible.</div>'; }
    });
    return h;
  }
  VIEWS.examen.after = () => {
    const X = S.exam;
    if (X && !X.finished) {
      TICK = setInterval(() => {
        const t = $('#exam-timer');
        if (!t) { clearTick(); return; }
        const left = X.start + X.dur * 60000 - now();
        t.textContent = left >= 0 ? mmss(left) : `${mmss(-left)} de dépassement`;
        t.classList.toggle('low', left < 5 * 60000);
      }, 1000);
    }
    paintScore();
  };
  function examResults(X) {
    X.grades = X.grades || {};
    let h = `<h1>Correction : ${esc(X.t || 'sujet composé')}</h1>`;
    const spent = Math.round(((X.end || now()) - X.start) / 60000);
    h += `<p class="mut">Durée prévue ${X.dur} min · temps passé ${spent} min. Note chaque question : juste, partiel ou faux.</p><div class="card flat"><div class="score" id="exam-score"></div><div class="row"><button type="button" class="btn pri" data-act="exam-save">Enregistrer la note et terminer</button><button type="button" class="btn" data-act="exam-drop">Abandonner sans enregistrer</button></div></div>`;
    X.ids.forEach((id, k) => {
      const e = EXI.get(id);
      if (!e) return;
      h += `<section class="exam-ex"><p class="kicker">Exercice ${k + 1}</p>`;
      try {
        h += renderFiche(e, { exam: true, open: true });
        h += '<h3>Auto-notation</h3>' + (e.q || []).map((q, i) => {
          const g = (X.grades[id] || [])[i];
          return `<div><div class="mut">${q.q}</div><div class="grade">${[[1, 'Juste'], [0.5, 'Partiel'], [0, 'Faux']].map(([v, l]) => `<button type="button" class="btn${g === v ? ' on' : ''}" data-act="exam-grade" data-id="${esc(id)}" data-i="${i}" data-v="${v}">${l}</button>`).join('')}</div></div>`;
        }).join('');
      } catch (err) { h += '<div class="err-box">Corrigé illisible.</div>'; }
      h += '</section>';
    });
    return h;
  }
  function examScore(X) {
    let n = 0, s = 0, graded = 0;
    for (const id of X.ids) {
      const e = EXI.get(id);
      if (!e) continue;
      (e.q || []).forEach((q, i) => { n++; const g = (X.grades[id] || [])[i]; if (g !== undefined && g !== null) { s += g; graded++; } });
    }
    return { n, s, graded, note: n ? (20 * s) / n : 0 };
  }
  function paintScore() {
    const z = $('#exam-score');
    if (!z || !S.exam) return;
    const r = examScore(S.exam);
    z.textContent = `${r.note.toFixed(1).replace('.', ',')} / 20`;
    z.insertAdjacentHTML('beforeend', `<div class="mut">${r.graded}/${r.n} questions notées</div>`);
  }

  // ================================================================ formulaire
  let REF_CH = -1;
  VIEWS.formulaire = () => {
    let h = '<h1>Formulaire</h1><p class="mut">Toutes les formules, par chapitre. Celles des prérequis renvoient à leur fiche.</p>';
    h += `<label class="field">Rechercher<input type="search" id="ref-q" placeholder="jacobien, arctan, Bernoulli, Simpson…" autocomplete="off"></label>`;
    h += `<div class="chips">${[[-1, 'Tous']].concat((DATA.refs || []).map((r) => [r.n, r.n ? `Ch. ${r.n}` : 'Prérequis'])).map(([v, l]) => `<button type="button" class="chip${REF_CH === v ? ' on' : ''}" data-act="ref-ch" data-v="${v}">${l}</button>`).join('')}</div>`;
    h += '<div id="ref-zone" class="ref"></div>';
    return h;
  };
  VIEWS.formulaire.after = () => {
    drawRef('');
    const q = $('#ref-q');
    let tmr;
    q.addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(() => drawRef(q.value), 200); });
  };
  function drawRef(query) {
    const z = $('#ref-zone');
    if (!z) return;
    const words = norm(query).split(/\s+/).filter(Boolean);
    const refs = (DATA.refs || []).filter((r) => words.length || REF_CH < 0 || r.n === REF_CH);
    z.innerHTML = refs.length ? refs.map((r) => `<section data-ref="${r.n}" data-ch="${r.n}"><h2>${r.n ? `${r.n}. ` : ''}${esc(r.title)}</h2>${r.html}</section>`).join('') : '<p class="empty">Le formulaire n\'est pas encore chargé.</p>';
    if (words.length) {
      for (const sec of $$('.ref-sec', z)) {
        const ok = words.every((w) => norm(sec.textContent).includes(w));
        sec.hidden = !ok;
        if (ok && sec.tagName === 'DETAILS') sec.open = true;
      }
      for (const s of $$('section[data-ref]', z)) s.hidden = !$$('.ref-sec', s).some((x) => !x.hidden);
      if (!$$('section[data-ref]', z).some((s) => !s.hidden)) z.insertAdjacentHTML('beforeend', '<p class="empty">Aucune formule ne correspond.</p>');
    }
    post(z);
  }

  // Sur le site, un PDF est un vrai fichier ; dans Claude, il est rangé dans pdf/chN.js. Rien n'est chargé avant la demande.
  function pdfBlob(k) {
    if (DATA.site) return fetch(`pdf/${PDFS[k].f}`).catch(() => { throw Object.assign(new Error('reseau'), { code: 'reseau' }); }).then((r) => { if (!r.ok) throw new Error('fichier introuvable'); return r.blob(); }).then((b) => new Blob([b], { type: 'application/pdf' }));
    const box = (window.__PDF = window.__PDF || {});
    const go = () => { const b = atob(box[k]), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Blob([u], { type: 'application/pdf' }); };
    if (box[k]) return Promise.resolve(go());
    return new Promise((ok, ko) => { const s = document.createElement('script'); s.src = `pdf/${k}.js`; s.onload = () => (box[k] ? ok(go()) : ko(new Error('fichier vide'))); s.onerror = () => { s.remove(); ko(Object.assign(new Error('reseau'), { code: 'reseau' })); }; document.head.appendChild(s); });
  }
  window.MSPdf = { keys: () => Object.keys(PDFS), blob: pdfBlob, name: (k) => PDFS[k].f };
  const DLS = window.claude && typeof window.claude.use === 'function' ? window.claude.use('downloads').catch(() => null) : null;
  async function pdfSave(el) {
    const k = el.dataset.k, p = PDFS[k]; if (!p || el.getAttribute('aria-busy') === 'true') return;
    el.setAttribute('aria-busy', 'true'); toast('Préparation du PDF…');
    await new Promise((r) => setTimeout(r, 30));
    try {
      const blob = await pdfBlob(k);
      if (DLS) { // page ouverte dans Claude : l'enregistrement passe par sa demande de confirmation
        const d = await Promise.race([DLS, new Promise((r) => setTimeout(() => r(null), 8000))]);
        if (d) { await d.save({ filename: p.f, data: blob }); toast(`${p.f} enregistré.`); return; }
        toast('Le téléchargement est coupé dans cette vue. Ouvre la page depuis ton compte Claude.', true); return;
      }
      const a = document.createElement('a'), u = URL.createObjectURL(blob);
      a.href = u; a.download = p.f; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
      toast(`${p.f} téléchargé (${nf(blob.size / 1048576, 1)} Mo).`);
    } catch (e) {
      if (e && e.code === 'declined') toast('Téléchargement annulé.');
      else if (e && e.code === 'reseau') toast('Pas de connexion. Ce PDF doit être téléchargé une première fois avec Internet ; ensuite il reste disponible.', true);
      else toast(`Le PDF n'a pas pu être préparé (${(e && (e.message || e.code)) || 'erreur'}). Réessaie.`, true);
    } finally { el.removeAttribute('aria-busy'); }
  }

  // ================================================================ actions (délégation)
  const ACT = {
    pdf(el) { pdfSave(el); },
    'fch-cache'(el) {
      const f = $('.fch', main), on = f.classList.toggle('cache'); el.setAttribute('aria-pressed', on); el.textContent = on ? 'Tout montrer' : 'Cacher pour me tester';
      for (const v of $$('.fch-v', f)) v.remove();
      if (on) { for (const d of $$('.fch-l dd', f)) d.insertAdjacentHTML('beforeend', '<button type="button" class="fch-v" data-act="fch-vu">Voir</button>'); const y = $('.fch-d', f).getBoundingClientRect().top + scrollY - 130; if (scrollY < y) scrollTo({ top: y, behavior: 'instant' }); }
    },
    'fch-vu'(el) { const d = el.parentElement; el.remove(); d.tabIndex = -1; d.focus({ preventScroll: true }); },
    'mem-st'(el) { const id = el.closest('.mem').id, st = el.dataset.st; if (MM && MM.id === id && MM.st === st) { MM = null; const b = document.getElementById(id); $('.mem-b', b).hidden = true; $('.mem-b', b).innerHTML = ''; memPaint(b); $(`[data-st=${st}]`, b).focus(); } else memOpen(id, st); },
    'mem-sc'(el) { S.memo = Object.assign(memPref(), { scope: el.dataset.v }); save(); memOpen(MM.id, MM.st); },
    'mem-lv'(el) { S.memo = Object.assign(memPref(), { lv: +el.dataset.v }); save(); memOpen(MM.id, MM.st); },
    'mem-how'(el) { S.memo = Object.assign(memPref(), { how: el.dataset.v }); save(); memOpen(MM.id, MM.st); },
    'mem-lu'() { const p = (S.mem || {})[MM.id] || {}, r = Math.min(9, (p.r || 0) + 1); memSave(MM.id, 'r', r); toast(r >= 3 ? 'Trois lectures faites. Passe au texte à trous.' : `Lecture ${r} enregistrée.`); memDraw(true); },
    'mem-next'() { memOpen(MM.id, MEM_ST[MEM_ST.findIndex((x) => x[0] === MM.st) + 1][0]); },
    'mem-re'() { memOpen(MM.id, MM.st); },
    'mem-bad'() { memOpen(MM.id, 'lettres', MM.bad); },
    'mem-cmp'() { MM.cmp = true; memDraw(true); },
    'mem-fx'(el) { const r = el.nextElementSibling; r.hidden = false; el.remove(); tex1(r); },
    'mem-mot'(el) { const s = document.createElement('span'); s.className = 'tr-ok'; s.textContent = el.dataset.w; el.replaceWith(s); },
    'mem-pl'(el) { el.textContent = el.dataset.w; el.classList.add('on'); el.removeAttribute('data-act'); },
    'mem-ind'() { const c = memCur(); if (!c) return; const w = Array.from(c.dataset.w), v = Array.from(c.value); let k = 0; while (k < v.length && k < w.length && norm(v[k]) === norm(w[k])) k++; c.dataset.a = '1'; c.value = w.slice(0, k + 1).join(''); c.classList.remove('ko'); if (k + 1 >= w.length) memSolve(c, true); else c.focus(); },
    'mem-mot1'() { const c = memCur(); if (c) memSolve(c, true); },
    'mem-tout'() { for (const c of memLeft()) { if (MM.n < MM.total) memSolve(c, true, false); } },
    'mem-ver'(el) { const f = el.closest('.mf'), i = +f.dataset.i; memFill(f, memList()[i], MM.st, true); $('footer', f).innerHTML = `<span>Avant de vérifier :</span><button type="button" class="btn sm ok" data-act="mem-j" data-v="1">Je savais</button><button type="button" class="btn sm ko" data-act="mem-j" data-v="0">À revoir</button>`; f.classList.add('vu'); },
    'mem-j'(el) { memJudge(el.closest('.mf'), el.dataset.v === '1'); },
    theme() { S.theme = S.theme === '' ? 'light' : S.theme === 'light' ? 'dark' : ''; save(); applyTheme(); },
    unlock(el) { S.open[+el.dataset.n] = true; save(); rerender(); },
    'stop-show'(el) { showStop(el.closest('.stop')); },
    'stop-ok'(el) { const s = el.closest('.stop'); S.stop[s.dataset.stop] = 'ok'; doneCarnet('stop', s.dataset.stop); save(); paintStop(s); },
    'stop-ko'(el) { const s = el.closest('.stop'); S.stop[s.dataset.stop] = 'ko'; addCarnet('stop', s.dataset.stop); save(); paintStop(s); },
    niv(el) { S.f.niv = el.dataset.v; save(); LIMIT = 40; for (const c of $$('[data-act=niv]', main)) c.classList.toggle('on', c === el); drawList(); },
    more() { LIMIT += 40; drawList(); },
    zoom(el) { const im = $('img', el) || el; if (!im.src) images(el.parentElement || el); openLightbox(im.src, im.alt); },
    'lb-close'() { closeLightbox(); },
    'q-step'(el) { reveal(el.closest('.q'), 'step'); },
    'q-para'(el) { reveal(el.closest('.q'), 'para'); },
    'q-all'(el) { reveal(el.closest('.q'), 'all'); },
    'q-hide'(el) { reveal(el.closest('.q'), 'hide'); },
    'all-open'(el) { const root = el.closest('article, section.exam-ex') || main; for (const q of $$('.q', root)) reveal(q, 'all'); },
    'all-close'(el) { const root = el.closest('article, section.exam-ex') || main; for (const q of $$('.q', root)) reveal(q, 'hide'); },
    'mark-ok'(el) { const id = el.dataset.id; S.ex[id] = 'ok'; doneCarnet('ex', id); save(); rerender(); },
    'mark-rev'(el) { const id = el.dataset.id; S.ex[id] = 'rev'; addCarnet('ex', id); save(); rerender(); },
    'cards-ch'(el) { location.hash = `#cartes?ch=${el.dataset.v}`; },
    'cards-more'() { newSession(CS ? CS.ch : -1); drawCard(); },
    'card-flip'() { CS.flip = true; drawCard(); },
    'card-ok'() { gradeCard(true); },
    'card-ko'() { gradeCard(false); },
    'defi-ch'(el) { location.hash = `#defis?ch=${el.dataset.v}`; },
    'defi-ans'(el) { answerDefi(+el.dataset.i); },
    'defi-next'() {
      const id = pickDefi(DS ? DS.ch : -1, null);
      DS = { ch: DS ? DS.ch : -1, id, start: now(), ans: null, ord: shuffle([0, 1, 2, 3]) };
      if (/[?&]id=/.test(location.hash)) { history.replaceState(null, '', `#defis?ch=${DS.ch}`); }
      drawDefi();
      const z = $('#defi-zone'); if (z) z.scrollIntoView({ block: 'nearest' });
    },
    'carnet-done'(el) { const c = S.carnet[el.dataset.k]; if (c) { c.done = true; save(); } rerender(); },
    'exam-compose'() { composeExam(); },
    'exam-ep'(el) { const p = DATA.epreuves[+el.dataset.i]; S.exam = { t: p.t, ids: p.ids.slice(), start: now(), dur: p.m, finished: false, grades: {} }; save(); rerender(); },
    'exam-start'() {
      if (!PROPOSAL || !PROPOSAL.length) return;
      const dur = PROPOSAL.reduce((a, id) => a + (EXI.get(id) ? EXI.get(id).d : 0), 0);
      S.exam = { ids: PROPOSAL, start: now(), dur, finished: false, grades: {} };
      save(); rerender();
    },
    'exam-end'() { if (!S.exam) return; S.exam.finished = true; S.exam.end = now(); save(); rerender(); },
    'exam-grade'(el) {
      const X = S.exam; if (!X) return;
      const id = el.dataset.id, i = +el.dataset.i, v = +el.dataset.v;
      (X.grades[id] = X.grades[id] || [])[i] = v;
      save();
      for (const b of $$(`[data-act=exam-grade][data-id="${cssq(id)}"][data-i="${i}"]`, main)) b.classList.toggle('on', b === el);
      paintScore();
    },
    'exam-save'() {
      const X = S.exam; if (!X) return;
      const r = examScore(X);
      S.exams = (S.exams || []).concat([{ t: now(), ids: X.ids, note: r.note, ep: X.t || '' }]).slice(-50);
      S.exam = null; save(); rerender();
    },
    'exam-drop'() { S.exam = null; save(); rerender(); },
    'ref-ch'(el) { REF_CH = +el.dataset.v; for (const c of $$('[data-act=ref-ch]', main)) c.classList.toggle('on', c === el); const q = $('#ref-q'); drawRef(q ? q.value : ''); },
  };
  document.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-act]');
    if (el && !el.disabled) {
      const fn = ACT[el.dataset.act];
      if (fn) {
        ev.preventDefault();
        try { fn(el, ev); } catch (e) { /* une action ratée ne doit pas casser la page */ }
        return;
      }
    }
    // figures-images des corrigés : agrandissables aussi
    const z = ev.target.closest('img.zoomable');
    if (z && z.src) openLightbox(z.src, z.alt);
  });
  // blocs repliés ouverts : charger les maths et images qu'ils contiennent
  document.addEventListener('toggle', (ev) => { if (ev.target.open) { images(ev.target); typesetNow(ev.target); } }, true);

  // ================================================================ PRÉREQUIS : test, état des fiches, rappels en plein cours
  const TEST = DATA.test || [];
  const preSt = (m) => { const p = S.pre[m]; return !p ? '' : p.ok === p.n ? 'ok' : p.n >= 3 && p.ok === p.n - 1 ? 'mid' : 'ko'; };
  const PRE_LAB = { '': 'pas testée', ok: 'solide', mid: 'fragile', ko: 'à relire' };
  const preLink = (m) => `#cours-ch0?sec=ch0-sec${m}`;
  function prePaint(el) {
    const ms = el.dataset.pre.split(' ').map((p) => +p.slice(1)), bad = ms.filter((m) => /ko|mid/.test(preSt(m)));
    el.innerHTML = `<b>Ce chapitre s'appuie sur</b><div class="pre-l">${ms.map((m) => { const t = TEST[m - 1], s = preSt(m); return `<a class="pre-c${s ? ' ' + s : ''}" href="${preLink(m)}">${esc(t ? t.t : `Fiche ${m}`)}<small>${PRE_LAB[s]}</small></a>`; }).join('')}</div><p>${bad.length ? `${bad.length > 1 ? `${bad.length} fiches sont` : 'Une fiche est'} à relire avant de commencer.` : ms.some((m) => !preSt(m)) ? '<a href="#test">Fais le test</a> pour savoir lesquelles relire.' : 'Tout est solide : tu peux y aller.'} Dans le texte, les mots soulignés en pointillés ouvrent le rappel sans quitter la page.</p>`;
  }
  function preBand() {
    const ks = TEST.map((t) => t.n), done = ks.filter((m) => preSt(m)), weak = ks.filter((m) => /ko|mid/.test(preSt(m)));
    let h = `<section class="prb" data-ch="0"><div class="prb-t"><h2>Retour sur les bases</h2>`;
    if (!done.length) h += `<p>Douze rappels reprennent ce que le cours suppose connu : calcul, dérivées, primitives, trigonométrie, polaires, Gauss. Le test te dit lesquelles relire ; tu laisses les autres.</p><div class="row"><a class="btn pri" href="#test">Faire le test</a><a class="btn" href="#cours-ch0">Voir les rappels</a></div>`;
    else h += `<p>${weak.length ? `${weak.length > 1 ? `${weak.length} fiches à relire` : 'Une fiche à relire'} : commence par « ${esc(TEST[weak[0] - 1].t)} ».` : done.length < 12 ? 'Rien à relire pour le moment.' : 'Les douze bases sont solides.'}${done.length < 12 ? ` ${12 - done.length} pas encore testée${12 - done.length > 1 ? 's' : ''}.` : ''}</p><div class="row">${weak.length ? `<a class="btn pri" href="${preLink(weak[0])}">Ouvrir la fiche</a>` : ''}<a class="btn${weak.length ? '' : ' pri'}" href="#test">${done.length < 12 ? 'Continuer le test' : 'Refaire le test'}</a><a class="btn" href="#labo-gammes">S'entraîner</a></div>`;
    return `${h}</div><div class="prb-g">${TEST.map((t) => `<a class="prb-c ${preSt(t.n)}" href="${preLink(t.n)}"><b>${t.n}</b><span>${esc(t.t)}</span></a>`).join('')}</div></section>`;
  }
  function startTest(mode) {
    let q = [];
    for (const t of TEST) { if (mode === 'all') t.q.forEach((x, i) => q.push([t.n, i])); else if (mode === 'quick') q.push([t.n, Math.floor(Math.random() * t.q.length)]); else if (t.n === +mode) shuffle(t.q.map((x, i) => i)).forEach((i) => q.push([t.n, i])); }
    S.run = { mode, q, ans: [], ord: q.map(() => shuffle([0, 1, 2, 3])), t: now() }; save();
  }
  function endTest() {
    const R = S.run, by = {};
    R.q.forEach(([m, i], k) => { const b = by[m] = by[m] || { ok: 0, n: 0 }; b.n++; if (R.ans[k] === TEST[m - 1].q[i].b) b.ok++; });
    for (const m of Object.keys(by)) S.pre[m] = Object.assign(by[m], { t: now() });
    S.last = { hash: '#test', label: 'Test des prérequis' }; R.end = true; save();
  }
  VIEWS.test = () => {
    const R = S.run;
    if (R && !R.end) return testRun(R);
    const ks = TEST.map((t) => t.n), done = ks.filter((m) => preSt(m)), weak = ks.filter((m) => /ko|mid/.test(preSt(m)));
    let h = '<h1>Les prérequis</h1>';
    if (R && R.end) {
      const ok = R.q.filter(([m, i], k) => R.ans[k] === TEST[m - 1].q[i].b).length;
      h += `<div class="card tr-res"><p class="score">${ok} sur ${R.q.length}</p><p>${weak.length ? `À relire d'abord : ${weak.map((m) => `<a href="${preLink(m)}">${esc(TEST[m - 1].t.toLowerCase())}</a>`).join(', ')}. Relis la fiche, puis refais seulement son test.` : 'Rien à relire. Passe au chapitre 1.'}</p>${weak.length ? `<a class="btn pri" href="${preLink(weak[0])}">Ouvrir la première fiche</a>` : '<a class="btn pri" href="#cours-ch1">Aller au chapitre 1</a>'}</div>`;
    } else h += '<p>Douze bases, trois questions chacune. À chaque réponse, tu vois pourquoi, avec la règle à portée de main. Réponds « je ne sais plus » plutôt que de deviner : le but est de trouver ce que tu as oublié.</p>';
    h += `<div class="row"><button type="button" class="btn${done.length === 12 || (R && R.end) ? '' : ' pri'}" data-act="test-go" data-m="all">Test complet, 36 questions</button><button type="button" class="btn" data-act="test-go" data-m="quick">Test rapide, 12 questions</button><a class="btn" href="#labo-gammes">Les gammes</a></div>`;
    h += `<ul class="list prl">${TEST.map((t) => { const s = preSt(t.n), p = S.pre[t.n]; return `<li><div class="it"><div class="prl-t"><a class="it-t" href="${preLink(t.n)}">${t.n}. ${esc(t.t)}</a><span class="badge ${s === 'mid' ? 'ora' : s}">${PRE_LAB[s]}${p ? `, ${p.ok}/${p.n}` : ''}</span></div><div class="row"><a class="btn sm" href="${preLink(t.n)}">Fiche</a><button type="button" class="btn sm" data-act="test-go" data-m="${t.n}">Tester</button></div></div></li>`; }).join('')}</ul>`;
    return h;
  };
  function testRun(R) {
    const k = Math.min(R.k ?? R.ans.length, R.q.length - 1), [m, i] = R.q[k], q = TEST[m - 1].q[i], a = R.ans[k], done = a !== undefined;
    let h = `<div class="tr-top"><p class="kicker">Prérequis / ${esc(TEST[m - 1].t)}</p><span>${k + 1} sur ${R.q.length}</span></div><div class="tr-bar">${R.q.map((x, j) => `<i class="${R.ans[j] === undefined ? (j === k ? 'on' : '') : R.ans[j] === TEST[x[0] - 1].q[x[1]].b ? 'ok' : 'ko'}"></i>`).join('')}</div>`;
    h += `<div class="tr-q"><h2>${q.q}</h2><div class="choices">${R.ord[k].map((c) => `<button type="button" class="choice${done ? (c === q.b ? ' good' : c === a ? ' bad' : '') : ''}" data-act="test-a" data-i="${c}"${done ? ' disabled' : ''}>${q.c[c]}</button>`).join('')}</div>`;
    if (!done) h += '<button type="button" class="btn" data-act="test-a" data-i="-1">Je ne sais plus</button>';
    else h += `<div class="tr-x ${a === q.b ? 'ok' : 'ko'}" role="status"><b>${a === q.b ? 'Juste.' : a === -1 ? 'La réponse :' : 'Ce n\'est pas ça.'}</b> <span>${q.x}</span></div><div class="row"><button type="button" class="btn pri" data-act="test-n">${k + 1 < R.q.length ? 'Question suivante' : 'Voir le bilan'}</button><button type="button" class="btn" data-act="rap" data-r="${q.r}">Revoir la règle</button></div>`;
    return `${h}</div><p><button type="button" class="lnk" data-act="test-stop">Arrêter le test</button></p>`;
  }
  Object.assign(ACT, {
    'test-go'(el) { startTest(el.dataset.m); rerender(); },
    'test-a'(el) { const R = S.run, k = R.ans.length; if (R.k !== undefined && R.k < k) return; R.ans[k] = +el.dataset.i; R.k = k; save(); const y = scrollY; rerender(); scrollTo({ top: y, behavior: 'instant' }); const b = $('[data-act=test-n]', main); if (b) b.focus({ preventScroll: true }); },
    'test-n'() { const R = S.run; if (R.ans.length >= R.q.length) endTest(); else { R.k = R.ans.length; save(); } rerender(); },
    'test-stop'() { const R = S.run, d = {}; R.q.forEach(([m], j) => { d[m] = d[m] || [0, 0]; d[m][0]++; if (R.ans[j] !== undefined) d[m][1]++; }); const keep = R.q.map((x, j) => j).filter((j) => d[R.q[j][0]][0] === d[R.q[j][0]][1]); R.q = keep.map((j) => R.q[j]); R.ans = keep.map((j) => R.ans[j]); if (R.q.length) endTest(); else S.run = null; save(); rerender(); },
  });

  // rappel ouvert par-dessus la page
  let RAPD = null;
  function rapMap() {
    if (RAPD) return RAPD;
    RAPD = new Map();
    for (const c of CHAPS) {
      const body = new DOMParser().parseFromString(c.html, 'text/html').body; let sec = null;
      for (const x of Array.from(body.children)) {
        if (x.tagName === 'H2') { sec = x; continue; }
        const m = /^r-(.+)$/.exec(x.id || ''); if (!m || RAPD.has(m[1])) continue;
        const L = [x], n = x.nextElementSibling; if (n && n.tagName === 'P' && $('strong', n) && /^(Pourquoi|Astuce|Méthode)/.test(n.textContent.trim())) L.push(n);
        RAPD.set(m[1], { ch: c.n, sec: sec ? sec.id : '', t: sec ? sec.innerHTML.replace(/^\d+\.\s*/, '') : '', L });
      }
    }
    return RAPD;
  }
  const RD = document.getElementById('rap');
  function rapClose() { if (RD && RD.open) RD.close(); }
  ACT.rap = (el) => {
    const r = rapMap().get(el.dataset.r); if (!r || !RD) return;
    RD.dataset.ch = r.ch;
    RD.innerHTML = `<div class="rap-h"><span>Rappel : ${r.t}</span><button type="button" class="btn sm" data-act="rap-x">Fermer</button></div><div class="rap-b"></div><div class="rap-f"><a class="btn sm" href="#cours-ch${r.ch}?sec=${esc(r.sec)}">Ouvrir ${r.ch ? 'la partie' : 'la fiche'}</a></div>`;
    const b = $('.rap-b', RD); for (const x of r.L) { const e = document.importNode(x, true); e.removeAttribute('id'); b.append(e); }
    nbsp(b);
    if (!RD.open) { if (RD.showModal) RD.showModal(); else RD.setAttribute('open', ''); }
    typesetNow(RD); RD.scrollTop = 0;
  };
  ACT['rap-x'] = () => rapClose();
  if (RD) RD.addEventListener('click', (ev) => { if (ev.target === RD || ev.target.closest('a[href^="#"]:not(.rap)')) rapClose(); });

  // ================================================================ LABOS D'ANALYSE
  // Calculs : source/ana.js (testé par test/ana-test.mjs). Dessins : papier millimétré, à la largeur réelle de l'écran.
  const LAB_KEY = 'analyse-labo-v1';
  let LABST = {};
  try { LABST = JSON.parse(localStorage.getItem(LAB_KEY) || '{}') || {}; } catch (e) { LABST = {}; }
  function labSave() { try { localStorage.setItem(LAB_KEY, JSON.stringify(LABST)); } catch (e) { /* facultatif */ } }
  const deep = (o) => JSON.parse(JSON.stringify(o));
  // ---------------------------------------------------------------- nombres
  function nf(v, d = 2) {
    if (typeof v !== 'number' || !isFinite(v)) return '—';
    const p = Math.pow(10, d);
    let r = Math.round(v * p) / p;
    if (Math.abs(r) < 0.5 / p) r = 0;
    let s = Math.abs(r).toFixed(d);
    if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
    let [ip, dp] = s.split('.');
    if (ip.length > 3) ip = ip.replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
    return (r < 0 ? '\u2212' : '') + ip + (dp ? ',' + dp : '');
  }
  const ns = (v) => { const a = Math.abs(v); return a >= 1000 ? nf(v, 1) : a >= 100 ? nf(v, 2) : a >= 1 || a === 0 ? nf(v, 3) : a >= 1e-3 ? nf(v, 5) : sciH(v); };
  function sciH(v, d = 3) { if (!isFinite(v)) return '—'; if (v === 0) return '0'; const e = Math.floor(Math.log10(Math.abs(v))); return `${nf(v / Math.pow(10, e), d)} × 10<sup>${e}</sup>`; }
  // nombre pour KaTeX
  const tn = (v, d = 3) => {
    if (typeof v !== 'number' || !isFinite(v)) return '\\text{—}';
    const a = Math.abs(v);
    if (a !== 0 && (a < 1e-3 || a >= 1e6)) { const e = Math.floor(Math.log10(a)); return `${nf(v / Math.pow(10, e), d).replace(',', '{,}').replace('\u2212', '-')}\\cdot10^{${e}}`; }
    const dd = a >= 100 ? Math.min(d, 2) : d;
    return nf(v, dd).replace(',', '{,}').replace('\u2212', '-').replace(/\u202f/g, '\\,');
  };
  // saisie souple : « 1,5 », « 3/2 », « -2e-3 », « sqrt(2)/2 »
  function readNum(s) {
    const t = String(s ?? '').trim();
    if (!t) return NaN;
    try { return ANA.compile(t, [])({}); } catch (e) { return NaN; }
  }
  // ---------------------------------------------------------------- contrôles
  function ctl(key, label, val, o = {}) {
    const min = o.min ?? 0, max = o.max ?? 100, step = o.step ?? 1, unit = o.u || '';
    const range = o.noRange ? '' : `<input type="range" data-k="${key}" min="${min}" max="${max}" step="${step}" value="${val}" aria-label="${esc(strip(label))}">`;
    return `<div class="ctl${o.noRange ? ' ctl-n' : ''}"><label><span class="ctl-l">${label}</span><span class="ctl-in"><input type="number" class="num" data-k="${key}" value="${+(+val).toPrecision(6)}" step="any" inputmode="decimal">${unit ? `<span class="u">${unit}</span>` : ''}</span></label>${range}</div>`;
  }
  function sel(key, label, val, opts) {
    return `<label class="ctl ctl-s"><span class="ctl-l">${label}</span><select data-k="${key}">${opts.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(val) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
  }
  const cell = (key, val, o = {}) => `<input type="${o.text ? 'text' : 'number'}" class="num cell${o.w ? ' w' + o.w : ''}" data-k="${key}" value="${o.text ? esc(val) : +(+val).toPrecision(8)}"${o.text ? '' : ' step="any" inputmode="decimal"'} aria-label="${esc(o.lab || key)}">`;
  function getPath(o, p) { return p.split('.').reduce((a, k) => (a == null ? a : a[k]), o); }
  function setPath(o, p, v) { const ks = p.split('.'); let a = o; for (let i = 0; i < ks.length - 1; i++) a = a[ks[i]]; a[ks[ks.length - 1]] = v; }
  const bigVal = (lab, val, unit, cls = '') => `<div class="kv${cls ? ' ' + cls : ''}"><div class="kv-l">${lab}</div><div class="kv-v">${val}${unit ? `<span class="kv-u"> ${unit}</span>` : ''}</div></div>`;
  // liaison générique : data-k -> état ; upd() rafraîchit ; hook(k, v) pour un traitement particulier (symétrie…)
  function bindCtl(root, st, upd, onStruct, hook) {
    let raf = 0;
    const sched = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; upd(); }); };
    root.addEventListener('input', (ev) => {
      const el = ev.target, k = el.dataset && el.dataset.k;
      if (!k || el.tagName === 'SELECT' || el.closest('.atoi')) return;
      let v;
      if (el.type === 'checkbox') v = el.checked;
      else if (el.type === 'text') v = el.value;
      else { v = parseFloat(String(el.value).replace(',', '.')); if (!isFinite(v)) return; }
      setPath(st, k, v);
      if (hook) hook(k, v);
      if (el.type !== 'checkbox' && el.type !== 'text') for (const o of $$(`[data-k="${cssq(k)}"]`, root)) if (o !== el) o.value = +(+v).toPrecision(8);
      labSave();
      if (el.dataset.struct) { if (onStruct) onStruct(k); } else sched();
    });
    root.addEventListener('change', (ev) => {
      const el = ev.target;
      if (el.tagName === 'SELECT' && el.dataset.k && !el.closest('.atoi')) {
        const raw = el.value;
        setPath(st, el.dataset.k, raw !== '' && isFinite(+raw) ? +raw : raw);
        labSave();
        if (onStruct) onStruct(el.dataset.k); else upd();
      }
    });
  }
  const warnBox = (list) => (list && list.length ? `<div class="lab-warn">${list.map((w) => `<p>${w}</p>`).join('')}</div>` : '');
  const stage = (inner) => `<div class="lab-stage">${inner}</div>`;
  const obs = '<div class="lab-obs"><div class="lab-obs-h">Ce que tu observes</div><div id="lab-obs"></div></div>';
  // étapes expliquées (repliables)
  const steps = (list) => `<ol class="lab-steps">${list.map(([t, body]) => `<li><details><summary>${t}</summary><div class="lab-step-b">${body}</div></details></li>`).join('')}</ol>`;
  // ---------------------------------------------------------------- « À toi » : l'étudiant saisit ses résultats, l'appli les marque
  // items : [{ k, lab (HTML), get: () => nombre, tol (relative, déf. 1 %), u }]
  function aToi(id, intro, items) {
    return `<details class="atoi" data-atoi="${id}"><summary>À toi : calcule, puis vérifie</summary><p class="mut">${intro} Tu peux écrire « 1,5 », « 3/2 » ou « sqrt(2)/2 ». Tolérance : 1 %.</p><div class="atoi-g">${items.map((it) => `<label class="atoi-f" data-k="${it.k}"><span>${it.lab}</span><span class="atoi-in"><input type="text" inputmode="decimal" autocomplete="off" data-ak="${it.k}">${it.u ? `<small>${it.u}</small>` : ''}</span><em class="atoi-r" aria-live="polite"></em></label>`).join('')}</div><div class="row"><button type="button" class="btn pri" data-act="atoi-check">Vérifier</button><button type="button" class="btn" data-act="atoi-show">Voir les réponses</button></div></details>`;
  }
  const ATOI = {};
  function atoiCheck(root, show) {
    const id = root.dataset.atoi, items = ATOI[id] ? ATOI[id]() : [];
    let ok = 0, n = 0;
    for (const it of items) {
      const f = $(`.atoi-f[data-k="${it.k}"]`, root); if (!f) continue;
      const inp = $('input', f), r = $('.atoi-r', f), exp = it.get();
      f.classList.remove('ok', 'ko');
      if (show) { r.innerHTML = `réponse : ${ns(exp)}${it.u ? ' ' + it.u : ''}`; continue; }
      const v = readNum(inp.value);
      if (!inp.value.trim()) { r.textContent = ''; continue; }
      n++;
      const tol = it.tol ?? 0.01, good = isFinite(v) && Math.abs(v - exp) <= Math.max(tol * Math.abs(exp), 1e-9 + tol * (it.scale || 0));
      f.classList.add(good ? 'ok' : 'ko'); if (good) ok++;
      r.textContent = !isFinite(v) ? 'nombre illisible' : good ? 'juste' : 'à revoir';
    }
    if (!show) toast(n ? `${ok}/${n} juste${ok > 1 ? 's' : ''}` : 'Saisis au moins une valeur.', n && ok < n);
  }
  ACT['atoi-check'] = (el) => atoiCheck(el.closest('.atoi'), false);
  ACT['atoi-show'] = (el) => atoiCheck(el.closest('.atoi'), true);

  // ================================================================ dessins SVG
  const r1 = (v) => (Math.round(v * 10) / 10).toString();
  const svgT = (x, y, t, o = {}) => `<text x="${r1(x)}" y="${r1(y)}"${o.a ? ` text-anchor="${o.a}"` : ''}${o.cls ? ` class="${o.cls}"` : ''}${o.fs ? ` font-size="${o.fs}"` : ''}>${t}</text>`;
  function arrowPath(x1, y1, x2, y2, hs = 8) {
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
    const bx = x2 - ux * hs, by = y2 - uy * hs, px = -uy * hs * 0.42, py = ux * hs * 0.42;
    return `<path d="M${r1(x1)} ${r1(y1)}L${r1(bx)} ${r1(by)}"/><path d="M${r1(x2)} ${r1(y2)}L${r1(bx + px)} ${r1(by + py)}L${r1(bx - px)} ${r1(by - py)}Z" class="ah"/>`;
  }
  // faire tourner un cube au doigt : el = conteneur, view = { yaw, pitch }, redraw()
  function dragRotate(el, view, redraw) {
    let sx = 0, sy = 0, on = false;
    el.addEventListener('pointerdown', (ev) => { on = true; sx = ev.clientX; sy = ev.clientY; try { el.setPointerCapture(ev.pointerId); } catch (e) { /* rien */ } });
    el.addEventListener('pointermove', (ev) => { if (!on) return; view.yaw += (ev.clientX - sx) * 0.6; view.pitch = Math.max(-80, Math.min(80, view.pitch + (ev.clientY - sy) * 0.5)); sx = ev.clientX; sy = ev.clientY; redraw(); });
    const end = () => { on = false; labSave(); };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  }

  // ---------------------------------------------------------------- feuille de papier millimétré
  const nice = (d) => { const p = 10 ** Math.floor(Math.log10(d)), m = d / p; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p; };
  // o : { h, x: [x0, x1], y: [y0, y1], eq (repère orthonormé), lx, ly, maxW, pi (graduations en π) }
  function sheet(el, o) {
    const W = Math.max(270, Math.min(o.maxW || 1200, Math.round(el.clientWidth || 640))), H = o.h || 320;
    let [x0, x1] = o.x, [y0, y1] = o.y;
    if (!(x1 > x0)) x1 = x0 + 1; if (!(y1 - y0 > 1e-12)) { y0 -= 1; y1 += 1; }
    if (o.eq) { const k = Math.max((x1 - x0) / W, (y1 - y0) / H), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; x0 = cx - k * W / 2; x1 = cx + k * W / 2; y0 = cy - k * H / 2; y1 = cy + k * H / 2; }
    const X = (v) => ((v - x0) / (x1 - x0)) * W, Y = (v) => H - ((v - y0) / (y1 - y0)) * H, L = [];
    const s = { W, H, x0, x1, y0, y1, X, Y, ix: (p) => x0 + (p / W) * (x1 - x0), iy: (p) => y0 + ((H - p) / H) * (y1 - y0), add: (t) => { L.push(t); return s; } };
    const P = (v) => (Math.round(v * 10) / 10);
    // quadrillage : gros carreaux, puis petits
    const sx = o.pi ? Math.PI / 2 * Math.max(1, Math.round((x1 - x0) / (Math.PI / 2) / (W / 70))) : nice((x1 - x0) / (W / 78)), sy = o.eq && !o.pi ? sx : nice((y1 - y0) / (H / 58)), dv = o.pi ? 5 : Math.round(sx / 10 ** Math.floor(Math.log10(sx) + 1e-9)) === 2 ? 4 : 5;
    let mm = '', mM = '';
    for (let k = Math.ceil(x0 / sx * dv); k * sx / dv <= x1; k++) { const p = `M${P(X(k * sx / dv))} 0V${H}`; if (k % dv) mm += p; else mM += p; }
    for (let k = Math.ceil(y0 / sy * 5); k * sy / 5 <= y1; k++) { const p = `M0 ${P(Y(k * sy / 5))}H${W}`; if (k % 5) mm += p; else mM += p; }
    s.grid = `<path class="mm" d="${mm}"/><path class="mM" d="${mM}"/>`;
    const ax = Math.min(H - 1, Math.max(1, Y(0))), ay = Math.min(W - 1, Math.max(1, X(0)));
    let t = '';
    const piL = (k) => { const n = Math.round(k * sx / (Math.PI / 2)); const g = n % 2 ? [n, 2] : [n / 2, 1]; const a = Math.abs(g[0]); return `${g[0] < 0 ? '−' : ''}${a === 1 ? '' : a}π${g[1] > 1 ? '/2' : ''}`; };
    for (let k = Math.ceil(x0 / sx); k * sx <= x1; k++) { if (!k) continue; const x = X(k * sx); if (x < 14 || x > W - 22) continue; t += svgT(x, ax + 16 > H - 3 ? ax - 6 : ax + 16, o.pi ? piL(k) : nf(k * sx, 6), { a: 'middle', cls: 'tk' }); }
    for (let k = Math.ceil(y0 / sy); k * sy <= y1; k++) { if (!k) continue; const y = Y(k * sy); if (y < 16 || y > H - 8) continue; t += ay < 38 ? svgT(ay + 6, y + 4, nf(k * sy, 6), { cls: 'tk' }) : svgT(ay - 6, y + 4, nf(k * sy, 6), { a: 'end', cls: 'tk' }); }
    s.axes = `<g class="ax"><path d="M0 ${P(ax)}H${W}M${P(ay)} 0V${H}"/><path class="ah" d="M${W} ${P(ax)}l-9 -4v8z"/><path class="ah" d="M${P(ay)} 0l-4 9h8z"/></g>${t}${svgT(W - 8, ax - 8, o.lx ?? 'x', { a: 'end', cls: 'axn' })}${svgT(ay + 9, 14, o.ly ?? 'y', { cls: 'axn' })}`;
    s.path = (f, a = x0, b = x1, st = 1.5) => {
      const n = Math.max(2, Math.ceil((X(b) - X(a)) / st)); let d = '', pen = false, py = 0;
      for (let i = 0; i <= n; i++) {
        const x = a + ((b - a) * i) / n; let v; try { v = f(x); } catch (e) { v = NaN; }
        if (!isFinite(v)) { pen = false; continue; }
        const y = Math.max(-H, Math.min(2 * H, Y(v)));
        if (pen && Math.abs(y - py) > H * 1.4) pen = false;
        d += `${pen ? 'L' : 'M'}${P(X(x))} ${P(y)}`; pen = true; py = y;
      }
      return d;
    };
    s.curve = (f, cls, a, b) => s.add(`<path class="${cls}" d="${s.path(f, a, b)}"/>`);
    s.line = (p, cls) => s.add(`<path class="${cls}" d="M${p.filter((q) => q.every(isFinite)).map((q) => `${P(X(q[0]))} ${P(Math.max(-H, Math.min(2 * H, Y(q[1]))))}`).join('L')}"/>`);
    s.poly = (p, cls) => s.add(`<path class="${cls}" d="M${p.filter((q) => q.every(isFinite)).map((q) => `${P(X(q[0]))} ${P(Math.max(-H, Math.min(2 * H, Y(q[1]))))}`).join('L')}Z"/>`);
    s.dot = (x, y, cls = 'pt', r = 5) => (isFinite(y) ? s.add(`<circle class="${cls}" cx="${P(X(x))}" cy="${P(Y(y))}" r="${r}"/>`) : s);
    s.text = (x, y, t, op = {}, dx = 0, dy = 0) => s.add(svgT(X(x) + dx, Y(y) + dy, t, op));
    s.draw = (lab) => { el.innerHTML = `<svg class="lab-svg sh" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(lab || 'Graphique')}">${s.grid}${L.join('')}${s.axes}${(s.top || []).join('')}</svg>`; el._s = s; return s; };
    s.over = (t) => { (s.top = s.top || []).push(t); return s; };
    return s;
  }
  // fenêtre verticale raisonnable pour une fonction (les asymptotes ne l'écrasent pas)
  function yWin(f, a, b, o = {}) {
    const v = []; for (let i = 0; i <= 160; i++) { let y; try { y = f(a + ((b - a) * i) / 160); } catch (e) { y = NaN; } if (isFinite(y)) v.push(y); }
    if (!v.length) return [-1, 1]; v.sort((p, q) => p - q);
    let lo = v[Math.floor(v.length * 0.04)], hi = v[Math.ceil(v.length * 0.96) - 1]; const md = v[Math.floor(v.length / 2)], sp = Math.max(hi - lo, o.min || 0.5);
    if (v[0] > lo - sp * 0.8) lo = v[0]; if (v[v.length - 1] < hi + sp * 0.8) hi = v[v.length - 1];
    if (o.zero !== false) { if (lo > 0 && lo < sp * 1.2) lo = 0; if (hi < 0 && hi > -sp * 1.2) hi = 0; }
    const s = Math.max(hi - lo, o.min || 0.5), c = (hi + lo) / 2 || md; return [c - s * 0.62, c + s * 0.62];
  }
  // glisser sur une feuille : cb(x, y, phase) en coordonnées du graphique
  function dragOn(el, cb) {
    let on = false; const go = (ev, ph) => { const s = el._s, v = $('svg', el); if (!s || !v) return; const r = v.getBoundingClientRect(); cb(s.ix(((ev.clientX - r.left) / r.width) * s.W), s.iy(((ev.clientY - r.top) / r.height) * s.H), ph); };
    el.addEventListener('pointerdown', (ev) => { if (ev.button) return; on = true; try { el.setPointerCapture(ev.pointerId); } catch (e) { /* rien */ } go(ev, 0); });
    el.addEventListener('pointermove', (ev) => { if (on) go(ev, 1); });
    const end = () => { if (on) { on = false; labSave(); } }; el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  }
  // champ de saisie d'une formule, avec lecture en écriture mathématique
  const exprIn = (key, label, val, pre = '', cls = '') => `<div class="fexp ${cls}"><label><span>${label}</span><input type="text" data-k="${key}" value="${esc(val)}" autocomplete="off" autocapitalize="off" spellcheck="false"></label><div class="fexp-p" data-p="${key}" data-pre="${esc(pre)}"></div></div>`;
  function readExpr(root, key, src, names = ['x']) {
    const z = $(`.fexp-p[data-p="${key}"]`, root);
    try { const a = ANA.parse(src); ANA.fn2(a, names); if (z) { z.className = 'fexp-p'; z.innerHTML = kx(`${z.dataset.pre}${ANA.toTex(a)}`); } return a; } catch (e) { if (z) { z.className = 'fexp-p ko'; z.textContent = `Formule illisible : ${e.message}.`; } return null; }
  }
  const HELP = '<p class="mut">Écris <code>x^2</code>, <code>sqrt(x)</code>, <code>exp(x)</code>, <code>ln(x)</code>, <code>sin(x)</code>, <code>pi</code>. Le signe × est facultatif : <code>2x</code>, <code>x sin(x)</code>.</p>';
  const chipsF = (act, list, cur) => `<div class="chips">${list.map((f) => { const [v, l] = Array.isArray(f) ? f : [f, null]; let t; try { t = l || kx(ANA.toTex(ANA.parse(v))); } catch (e) { t = esc(v); } return `<button type="button" class="chip${v === cur ? ' on' : ''}" data-act="${act}" data-v="${esc(v)}">${t}</button>`; }).join('')}</div>`;
  // état d'un labo : valeurs par défaut, puis réglages lus dans l'adresse
  function labState(r, k, def) {
    const P = r.params, ks = [...P.keys()].filter((x) => x !== 'ex');
    if (!LABST[k] || ks.length) { LABST[k] = Object.assign(def(), {}); for (const q of ks) { const v = P.get(q), d = LABST[k][q]; LABST[k][q] = typeof d === 'number' ? (isFinite(readNum(v)) ? readNum(v) : d) : v; } labSave(); }
    LABST[k] = Object.assign(def(), LABST[k]); return LABST[k];
  }
  const kvs = (l) => `<div class="kvs">${l.map((x) => bigVal(...x)).join('')}</div>`;
  const say = (h) => { const z = $('#lab-obs'); if (z) z.innerHTML = h; };
  const G = (v) => ns(v);

  // ---------------------------------------------------------------- registre
  const LABS = [
    { k: 'taylor', t: 'Loupe de Taylor', d: 'Une fonction, un point, un ordre : le polynôme de Taylor exact se colle à la courbe. Marche aussi sur les quotients des épreuves.', ch: [1] },
    { k: 'relief', t: 'Relief et courbes de niveau', d: 'La surface z = f(x, y), sa carte de niveaux, ses dérivées partielles et tous ses points critiques avec leur nature.', ch: [2] },
    { k: 'domaine', t: 'Balayer un domaine', d: 'Tranches verticales, horizontales ou polaires : les bornes de l\'intégrale double s\'écrivent pendant que la tranche avance.', ch: [3] },
    { k: 'champ', t: 'Champ de directions', d: 'y′ = f(x, y) : toutes les solutions d\'un coup, celle qui passe par ton point, et la vérification de la formule que tu as trouvée.', ch: [4] },
    { k: 'oscillateur', t: 'Équation d\'ordre 2', d: 'ay″ + by′ + cy = 0 : le discriminant, les racines dans le plan complexe et la courbe, du régime amorti à l\'oscillation.', ch: [4] },
    { k: 'interpolation', t: 'Interpolation', d: 'Déplace les points : le polynôme passe dessus, et l\'erreur entre les points se voit. Les cas du projet : cos, sin et Nq.', ch: [5] },
    { k: 'quadrature', t: 'Intégration approchée', d: 'Rectangles, trapèzes, Simpson : la figure, la valeur, l\'erreur et l\'ordre de chaque méthode.', ch: [5, 3] },
    { k: 'gammes', t: 'Les gammes', d: 'Des dérivées, primitives, limites, développements et racines tirés au hasard. Tu écris ta réponse, l\'appli la vérifie.', ch: [0, 1] },
  ];
  const LABI = new Map(LABS.map((l) => [l.k, l]));
  const LAB_ICON = {
    taylor: '<path d="M4 34h72M40 60V4" stroke-width="1.1"/><path d="M4 40c8 14 20 16 36-6S68 14 76 26" stroke-width="2.4"/><path class="ld" d="M20 60L60 8" stroke-width="2"/><circle class="ld" cx="40" cy="34" r="3.6" fill="currentColor"/>',
    relief: '<ellipse cx="40" cy="34" rx="34" ry="24" stroke-width="1.5"/><ellipse cx="38" cy="33" rx="24" ry="16" stroke-width="1.5"/><ellipse cx="36" cy="32" rx="14" ry="9" stroke-width="1.5"/><circle class="ld" cx="35" cy="31" r="3" fill="currentColor"/><path class="ld" d="M62 33l12-5M69 24l5 4-3 6" stroke-width="1.8"/>',
    domaine: '<path d="M8 10h64" stroke-width="1.8"/><path d="M8 10c10 60 54 60 64 0" stroke-width="2.2"/><path class="ld" d="M34 11v41M28 11v38M22 11v31" stroke-width="2"/>',
    champ: '<path d="M8 12l9 5M8 30l10 1M8 48l9-5M28 12l8 7M28 30l10 2M28 49l9-6M50 12l6 9M50 31l9 4M50 49l9-5M68 12l4 10M66 32l9 5M66 49l9-4" stroke-width="1.5"/><path class="ld" d="M4 58C24 52 34 40 44 32s18-8 32-2" stroke-width="2.4"/>',
    oscillateur: '<path d="M4 32h72M8 60V4" stroke-width="1.1"/><path d="M8 10c8 0 9 40 18 40s8-30 16-30 7 20 14 20 7-11 14-11" stroke-width="2.4"/><path class="ld" d="M8 10c18 14 40 18 64 19" stroke-width="1.3" stroke-dasharray="3 3"/>',
    interpolation: '<path d="M4 58h72" stroke-width="1.1"/><path d="M6 46C16 8 24 10 32 28s14 26 22 10 12-24 20-18" stroke-width="2.2"/><g class="ld" fill="currentColor"><circle cx="11" cy="31" r="3.4"/><circle cx="32" cy="28" r="3.4"/><circle cx="54" cy="38" r="3.4"/><circle cx="73" cy="20" r="3.4"/></g>',
    quadrature: '<path d="M4 56h72" stroke-width="1.4"/><path d="M10 56V34h12v22M22 56V24h12v32M34 56V20h12v36M46 56V24h12v32M58 56V34h12v22" stroke-width="1.5"/><path class="ld" d="M8 42C22 18 34 12 44 16s18 14 30 26" stroke-width="2.4"/>',
    gammes: '<path d="M8 14h34M8 28h26M8 42h30" stroke-width="1.8"/><path class="ld" d="M46 40l9 10 19-32" stroke-width="3"/>',
  };
  const labIcon = (k, w = 80) => `<svg class="lab-ico" viewBox="0 0 80 64" width="${w}" height="${Math.round(w * 0.8)}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${LAB_ICON[k] || ''}</svg>`;
  function relatedEx(k) {
    if (k === 'gammes') return [];
    const l = LABI.get(k), out = EX.filter((e) => (e.lab || []).some((p) => p.k === k)).map((e) => e.id);
    for (const e of EX) { if (out.length >= 5) break; if (!out.includes(e.id) && e.pc === l.ch[0]) out.push(e.id); }
    return out.slice(0, 5);
  }
  VIEWS.labo = () => `<h1>Labos</h1><p class="mut">Tu changes un réglage, le dessin et les calculs suivent. « À toi » vérifie tes propres résultats.</p><div class="lab-grid">${LABS.map((l) => `<a class="lab-card" href="#labo-${l.k}" data-ch="${l.ch[0]}"><i class="plate">${labIcon(l.k)}</i><div><div class="lab-card-t">${l.t}</div><div class="mut">${l.d}</div></div></a>`).join('')}</div>`;
  function labFrame(k, body) {
    const l = LABI.get(k), rel = relatedEx(k), chs = l.ch.filter((n) => CHI.get(n));
    S.last = { hash: `#labo-${k}`, label: `Labo : ${l.t}` }; save();
    let h = `<div class="lab" data-lab="${k}"><p class="kicker"><a href="#labo">Labos</a> / ${chShort(l.ch[0]).toLowerCase()}</p><h1>${l.t}</h1><p class="mut lab-d">${l.d}</p>${body}`;
    h += `<div class="lab-links"><h2>Pour aller plus loin</h2><div class="row">${chs.map((n) => `<a class="btn" href="#cours-ch${n}">${chLab(n)}</a>`).join('')}</div>`;
    if (rel.length) h += `<ul class="list">${rel.map((id) => { const e = EXI.get(id); return `<li data-ch="${e.pc}"><a class="it" href="#ex-${esc(id)}"><div class="it-t">${e.t}</div><div class="it-m"><span class="badge acc">${PROV[e.n] || e.n}</span></div></a></li>`; }).join('')}</ul>`;
    return h + '</div></div>';
  }
  const labUrl = (p) => { const q = Object.entries(p.p).map(([a, b]) => `${a}=${encodeURIComponent(b)}`).join('&'); return `#labo-${p.k}${q ? '?' + q : ''}`; };
  function expButtons(e) {
    if (!e.lab || !e.lab.length) return '';
    return `<div class="exp">${e.lab.filter((p) => LABI.has(p.k)).map((p) => `<a class="btn exp-btn" href="${esc(labUrl(p))}">${labIcon(p.k, 30)}<span>${p.l}</span></a>`).join('')}</div>`;
  }

  // ================================================================ (a) LOUPE DE TAYLOR
  const TY_PRE = ['sin(x)', 'cos(x)', 'exp(x)', 'ln(1+x)', 'sqrt(1+x)', '1/(1-x)', 'arctan(x)', 'tan(x)', '(sin(x)-x)/x^3', 'ln(1+x)/sin(x)', '(1+x)^(1/x)'];
  const TY_DEF = () => ({ f: 'sin(x)', a: 0, n: 3, z: 5, tol: 0.05, t: 1 });
  // zone autour de a où |f − P| ≤ tol
  function okZone(f, P, a, tol, R) { const go = (sg) => { const n = 900; let last = a; for (let i = 1; i <= n; i++) { const x = a + sg * R * i / n, d = Math.abs(f(x) - P(x)); if (!(d <= tol)) return [last, true]; last = x; } return [last, false]; }; const [l, bl] = go(-1), [r, br] = go(1); return { l, r, bl, br }; }
  const horner = (c, a) => (x) => { let s = 0; for (let k = c.length - 1; k >= 0; k--) s = s * (x - a) + c[k]; return s; };
  VIEWS['labo-taylor'] = (r) => {
    const st = labState(r, 'taylor', TY_DEF);
    return labFrame('taylor', `<div class="lab-stage"><div id="ty-fig" class="shw drag-x"></div><p class="lg"><span class="k-cf">f</span> et <span class="k-cp">son polynôme de Taylor</span>. Fais glisser le point pour changer <i>a</i>.</p>${obs}</div>`
      + `<div class="lab-ctls"><fieldset><legend>La fonction</legend>${exprIn('f', 'f(x) =', st.f, 'f(x)=')}${chipsF('ty-f', TY_PRE, st.f)}${HELP}</fieldset><fieldset><legend>Le développement</legend>${ctl('n', 'Ordre n', st.n, { min: 0, max: 9 })}${ctl('a', 'Point a', st.a, { min: -4, max: 4, step: 0.1 })}${ctl('z', 'Fenêtre : a ±', st.z, { min: 0.2, max: 10, step: 0.1 })}${ctl('tol', 'Écart toléré', st.tol, { min: 0.01, max: 0.5, step: 0.01 })}</fieldset></div>`
      + '<h2>Le développement limité</h2><div id="ty-dl"></div><h2>Un ordre de plus, combien de chiffres ?</h2>' + `<div class="ty-t">${ctl('t', 'Calculer en x =', st.t, { min: -4, max: 4, step: 0.05 })}</div><div id="ty-tab"></div>`
      + aToi('ty', 'Donne les coefficients du développement limité en a, sans regarder.', [{ k: 'c1', lab: `coefficient de ${kx('(x-a)')}` }, { k: 'c2', lab: `coefficient de ${kx('(x-a)^2')}` }, { k: 'c3', lab: `coefficient de ${kx('(x-a)^3')}` }]));
  };
  VIEWS['labo-taylor'].after = () => {
    const root = $('.lab', main), st = LABST.taylor, fig = $('#ty-fig'); let D = null;
    ATOI.ty = () => (D && D.ok ? [1, 2, 3].map((k) => ({ k: `c${k}`, get: () => D.c[k], scale: 1 })) : []);
    const upd = () => {
      const A = readExpr(root, 'f', st.f); if (!A) return;
      const n = Math.max(0, Math.min(9, Math.round(st.n))), a = st.a, F = ANA.fn2(A, ['x']); D = ANA.dl(A, a, 12);
      const f = (x) => (Math.abs(x - a) < 1e-7 && D.ok ? D.c[0] : F(x)), x0 = a - st.z, x1 = a + st.z, W = yWin(f, x0, x1), s = sheet(fig, { h: innerWidth < 700 ? 300 : 400, x: [x0, x1], y: W });
      if (D.ok) {
        const c = D.c.slice(0, n + 1), P = horner(c, a), z = okZone(f, P, a, st.tol, st.z);
        s.add(`<rect class="okz" x="${r1(s.X(z.l))}" y="0" width="${r1(s.X(z.r) - s.X(z.l))}" height="${s.H}"/>`);
        s.curve(f, 'cf').curve(P, 'cp').dot(a, D.c[0], 'pt hd', 7).text(a, D.c[0], 'a', { cls: 'cp-t b' }, 10, -10);
        const next = D.c.findIndex((x, k) => k > n && x !== 0);
        say(`<p>À l'ordre ${n}, l'écart reste sous ${nf(st.tol, 2)} ${z.bl || z.br ? `pour x entre ${nf(z.l, 2)} et ${nf(z.r, 2)}` : 'dans toute la fenêtre'}.${next > 0 ? ` Le premier terme négligé est ${kx(ANA.polyTex(D.c.map((x, k) => (k === next ? x : 0)), a))}.` : ' Il ne manque rien : la fonction est ce polynôme.'}</p>${!isFinite(F(a)) ? `<p>f n'est pas définie en a, mais elle a une limite : ${kx(`\\lim_{x\\to${ANA.exact(a).s < 0 ? '-' : ''}${ANA.exact(a).t}}f(x)=${ANA.polyTex([D.c[0]], 0)}`)}.</p>` : ''}`);
        const hh = a === 0 ? 'x' : ANA.polyTex([0, 1], a);
        $('#ty-dl').innerHTML = `<div class="dlx">${kx(`f(x)=${ANA.polyTex(c, a)}+o\\left(${n === 0 ? '1' : n === 1 ? hh.replace(/^\\left\(|\\right\)$/g, '') : `${hh}^{${n}}`}\\right)`, true)}</div><div class="tbl"><table><thead><tr><th>k</th><th>${kx('f^{(k)}(a)')}</th><th>${kx('k!')}</th><th>coefficient ${kx('\\frac{f^{(k)}(a)}{k!}')}</th></tr></thead><tbody>${c.map((x, k) => { const fc = [1, 1, 2, 6, 24, 120, 720, 5040, 40320, 362880][k], t = (v) => { const e = ANA.exact(v); return kx(`${e.s < 0 ? '-' : ''}${e.t}`); }; return `<tr><td>${k}</td><td>${t(x * fc)}</td><td>${fc}</td><td>${t(x)}</td></tr>`; }).join('')}</tbody></table></div>`;
        const t = st.t, ft = f(t);
        $('#ty-tab').innerHTML = isFinite(ft) ? `<div class="tbl"><table><thead><tr><th>Ordre</th><th>${kx(`P(${tn(t)})`)}</th><th>Écart avec f = ${nf(ft, 7)}</th></tr></thead><tbody>${D.c.slice(0, 10).map((q, k) => { const v = horner(D.c.slice(0, k + 1), a)(t); return `<tr${k === n ? ' class="on"' : ''}><td>${k}</td><td>${nf(v, 7)}</td><td>${sciH(Math.abs(v - ft), 1)}</td></tr>`; }).join('')}</tbody></table></div>` : '<p class="mut">f n\'est pas définie en ce x.</p>';
      } else {
        s.curve(f, 'cf'); say(`<p>Pas de développement limité en a = ${nf(a, 3)} : ${esc(D.msg)}.</p>`); $('#ty-dl').innerHTML = `<p>Aucun : ${esc(D.msg)}. Déplace le point a.</p>`; $('#ty-tab').innerHTML = '';
      }
      s.draw('Courbe de f et de son polynôme de Taylor');
    };
    dragOn(fig, (x) => { st.a = Math.max(-4, Math.min(4, Math.round(x * 10) / 10)); for (const i of $$('[data-k=a]', root)) i.value = st.a; upd(); });
    bindCtl(root, st, upd); REDRAW = upd; upd();
  };
  ACT['ty-f'] = (el) => { const st = LABST.taylor; st.f = el.dataset.v; st.a = 0; st.z = /ln|sqrt|1-x|1\/x/.test(st.f) ? 1.5 : 5; labSave(); rerenderHere(); };
  const rerenderHere = () => { const y = scrollY; if (location.hash.includes('?')) history.replaceState(null, '', location.hash.split('?')[0]); route(); scrollTo({ top: y, behavior: 'instant' }); };

  // ================================================================ (b) RELIEF
  const RL_PRE = ['x^2+y^2', 'x^4+y^4-4x*y', 'x^3+3x*y^2-15x-12y', '(x^2+y^2)*exp(-x)', 'y*exp(2x*y)', 'ln((x*y-1)/x)', 'y-x^2', 'x*exp(-(x-y)^2)', 'sin(x)*cos(y)'];
  const RL_R = { 'x^4+y^4-4x*y': 1.8, 'x^3+3x*y^2-15x-12y': 3, '(x^2+y^2)*exp(-x)': 3, 'y*exp(2x*y)': 1.5, 'ln((x*y-1)/x)': 5, 'x*exp(-(x-y)^2)': 4 };
  const RL_DEF = () => ({ f: 'x^2+y^2', r: 2.5, p: '1,1', yaw: -35, pitch: 32 });
  const rgbOf = (n) => { const c = document.createElement('canvas').getContext('2d'); c.fillStyle = getComputedStyle(main.firstElementChild).getPropertyValue(n).trim() || '#888'; c.fillRect(0, 0, 1, 1); return Array.from(c.getImageData(0, 0, 1, 1).data.slice(0, 3)); };
  const KIND = { min: 'minimum local', max: 'maximum local', col: 'col (point selle)', '?': 'indéterminé (rt − s² = 0)' };
  VIEWS['labo-relief'] = (r) => {
    const st = labState(r, 'relief', RL_DEF);
    return labFrame('relief', `<div class="lab-stage"><div class="lab-two"><figure class="lab-fig"><figcaption class="lab-fig-t">La carte : courbes de niveau</figcaption><div id="rl-map" class="shw drag"></div></figure><figure class="lab-fig"><figcaption class="lab-fig-t">La surface, à tourner</figcaption><canvas id="rl-3d" class="drag" role="img" aria-label="Surface z = f(x, y)"></canvas></figure></div>${obs}</div>`
      + `<div class="lab-ctls"><fieldset><legend>La fonction</legend>${exprIn('f', 'f(x, y) =', st.f, 'z=')}${chipsF('rl-f', RL_PRE, st.f)}</fieldset><fieldset><legend>Le point et la fenêtre</legend>${ctl('px', 'x', +st.p.split(',')[0], { min: -5, max: 5, step: 0.1 })}${ctl('py', 'y', +st.p.split(',')[1], { min: -5, max: 5, step: 0.1 })}${ctl('r', 'Fenêtre : ±', st.r, { min: 0.5, max: 10, step: 0.1 })}</fieldset></div>`
      + '<h2>Dérivées partielles</h2><div id="rl-d"></div><h2>Points critiques dans la fenêtre</h2><div id="rl-c"></div>'
      + aToi('rl', 'Au point choisi, avec les dérivées que tu as trouvées à la main :', [{ k: 'fx', lab: kx('\\frac{\\partial f}{\\partial x}') }, { k: 'fy', lab: kx('\\frac{\\partial f}{\\partial y}') }, { k: 'fxy', lab: kx('\\frac{\\partial^2f}{\\partial x\\partial y}') }]));
  };
  VIEWS['labo-relief'].after = () => {
    const root = $('.lab', main), st = LABST.relief, map = $('#rl-map'), cv = $('#rl-3d'); [st.px, st.py] = st.p.split(',').map(Number);
    let M = null, V = null, raf = 0;
    ATOI.rl = () => (V ? [{ k: 'fx', get: () => V.fx, scale: 1 }, { k: 'fy', get: () => V.fy, scale: 1 }, { k: 'fxy', get: () => V.s, scale: 1 }] : []);
    const lev = (z, L) => { let i = 0; while (i < L.length && z > L[i]) i++; return i; };
    function model() { // tout ce qui dépend de f et de la fenêtre
      const A = readExpr(root, 'f', st.f, ['x', 'y']); if (!A) return false;
      const dx = ANA.diff(A, 'x'), dy = ANA.diff(A, 'y'), dxx = ANA.diff(dx, 'x'), dxy = ANA.diff(dy, 'x'), dyy = ANA.diff(dy, 'y'), g = (t) => ANA.fn2(t), R = st.r;
      M = { A, dx, dy, dxx, dxy, dyy, f: g(A), fx: g(dx), fy: g(dy), r: g(dxx), s: g(dxy), t: g(dyy) };
      const N = 120, Z = new Float64Array((N + 1) * (N + 1)), v = [];
      for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const z = M.f(-R + (2 * R * i) / N, -R + (2 * R * j) / N); Z[j * (N + 1) + i] = z; if (isFinite(z)) v.push(z); }
      v.sort((a, b) => a - b); const p2 = v[Math.floor(v.length * 0.02)] ?? 0, p9 = v[Math.ceil(v.length * 0.93) - 1] ?? 1, sp = Math.max(1e-12, p9 - p2), lo = p2 - v[0] < 0.8 * sp ? v[0] ?? 0 : p2, hi = v[v.length - 1] - p9 < 0.8 * sp ? v[v.length - 1] ?? 1 : p9, h = nice(Math.max(1e-9, hi - lo) / 9), L = []; for (let k = Math.ceil(lo / h); k * h <= hi + 1e-12; k++) L.push(+(k * h).toPrecision(12));
      M.N = N; M.Z = Z; M.L = L; M.lo = lo; M.hi = Math.max(hi, lo + 1e-9); M.cr = ANA.crit(M.f, M.fx, M.fy, M.r, M.s, M.t, -R, R, -R, R);
      // isolignes (carrés marchants)
      M.iso = L.map((c) => { let d = ''; const W = N + 1; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = Z[j * W + i], b = Z[j * W + i + 1], e = Z[(j + 1) * W + i + 1], q = Z[(j + 1) * W + i]; if (!(isFinite(a) && isFinite(b) && isFinite(e) && isFinite(q))) continue; const P = []; const cut = (u, w, x0, y0, x1, y1) => { if ((u > c) !== (w > c)) { const t = (c - u) / (w - u); P.push([x0 + t * (x1 - x0), y0 + t * (y1 - y0)]); } }; cut(a, b, i, j, i + 1, j); cut(b, e, i + 1, j, i + 1, j + 1); cut(q, e, i, j + 1, i + 1, j + 1); cut(a, q, i, j, i, j + 1); for (let k = 0; k + 1 < P.length; k += 2) d += `M${P[k].join(' ')}L${P[k + 1].join(' ')}`; } return d; });
      return true;
    }
    function colors() { const a = rgbOf('--paper'), b = rgbOf('--acc'), n = M.L.length + 1, dark = a[0] < 90; return Array.from({ length: n }, (_, i) => { const t = (dark ? 0.08 : 0.05) + (dark ? 0.62 : 0.72) * (n > 1 ? i / (n - 1) : 0); return a.map((x, k) => Math.round(x + (b[k] - x) * t)); }); }
    function drawMap() {
      const R = st.r, W = Math.min(520, map.clientWidth || 340), s = sheet(map, { h: W, maxW: W, x: [-R, R], y: [-R, R] }), C = colors(), N = M.N, K = 240;
      const c = document.createElement('canvas'); c.width = c.height = K; const g = c.getContext('2d'), im = g.createImageData(K, K);
      for (let q = 0; q < K; q++) for (let p = 0; p < K; p++) { const u = (p + 0.5) / K * N, w = (K - q - 0.5) / K * N, i = Math.min(N - 1, u | 0), j = Math.min(N - 1, w | 0), a = u - i, b = w - j, k = j * (N + 1) + i; const z = (M.Z[k] * (1 - a) + M.Z[k + 1] * a) * (1 - b) + (M.Z[k + N + 1] * (1 - a) + M.Z[k + N + 2] * a) * b; const o = (q * K + p) * 4; if (isFinite(z)) { const e = C[lev(z, M.L)]; im.data[o] = e[0]; im.data[o + 1] = e[1]; im.data[o + 2] = e[2]; im.data[o + 3] = 255; } }
      g.putImageData(im, 0, 0);
      s.grid += `<image href="${c.toDataURL()}" width="${s.W}" height="${s.H}" preserveAspectRatio="none"/><g transform="translate(0 ${s.H}) scale(${s.W / N} ${-s.H / N})">${M.iso.map((d, i) => `<path class="iso${i % 2 ? '' : ' b'}" d="${d}"/>`).join('')}</g>`;
      if (isFinite(V.z)) { const n = V.n; if (n > 1e-9) { const L = 46; s.over(`<g class="gradv">${arrowPath(s.X(st.px), s.Y(st.py), s.X(st.px) + (V.fx / n) * L, s.Y(st.py) - (V.fy / n) * L, 11)}</g>`); } }
      for (const p of M.cr) s.over(`<g class="crt ${p.k === '?' ? 'q' : p.k}"><circle cx="${r1(s.X(p.x))}" cy="${r1(s.Y(p.y))}" r="6"/></g>${svgT(s.X(p.x) + 9, s.Y(p.y) - 7, p.k === '?' ? '?' : p.k, { cls: 'halo b' })}`);
      s.over(`<circle class="pt hd" cx="${r1(s.X(st.px))}" cy="${r1(s.Y(st.py))}" r="7"/>`); s.draw('Courbes de niveau de f');
    }
    function draw3d() {
      const W = Math.min(520, cv.parentElement.clientWidth || 340), H = Math.round(W * 0.92), D = Math.min(2, devicePixelRatio || 1); cv.width = W * D; cv.height = H * D; cv.style.width = `${W}px`; cv.style.height = `${H}px`;
      const g = cv.getContext('2d'); g.scale(D, D); const C = colors(), R = st.r, n = 34, ya = (st.yaw * Math.PI) / 180, pa = (st.pitch * Math.PI) / 180, sc = W * 0.3, zc = (M.lo + M.hi) / 2, zk = 1.15 / (M.hi - M.lo), ink = `rgb(${rgbOf('--ink')})`, cp = getComputedStyle(root).getPropertyValue('--cp').trim();
      const pr = (x, y, z) => { const u = x / R, v = y / R, w = (Math.max(M.lo - 0.25 * (M.hi - M.lo), Math.min(M.hi + 0.25 * (M.hi - M.lo), z)) - zc) * zk, X = u * Math.cos(ya) - v * Math.sin(ya), Y = u * Math.sin(ya) + v * Math.cos(ya); return [W / 2 + X * sc, H * 0.47 - (w * Math.cos(pa) + Y * Math.sin(pa)) * sc, Y]; };
      const Q = [], P = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = -R + (2 * R * i) / n, y = -R + (2 * R * j) / n, z = M.f(x, y); P.push(isFinite(z) && Math.abs(z - zc) < 40 * (M.hi - M.lo) ? pr(x, y, z).concat(z) : null); }
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * (n + 1) + i, a = [P[k], P[k + 1], P[k + n + 2], P[k + n + 1]]; if (a.some((q) => !q)) continue; Q.push([a.reduce((s, q) => s + q[2], 0), a]); }
      Q.sort((a, b) => b[0] - a[0]); const dk = rgbOf('--paper')[0] < 90; g.lineWidth = 0.6; g.lineJoin = 'round';
      // socle
      const zb = M.lo - 0.25 * (M.hi - M.lo), B = [[-R, -R], [R, -R], [R, R], [-R, R]].map(([x, y]) => pr(x, y, zb)); g.strokeStyle = ink; g.globalAlpha = 0.35; g.beginPath(); B.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath(); g.stroke(); g.globalAlpha = 1;
      for (const [, a] of Q) { const z = a.reduce((s, q) => s + q[3], 0) / 4, c = C[lev(z, M.L)], nx = (a[1][0] - a[0][0]) * (a[3][1] - a[0][1]) - (a[1][1] - a[0][1]) * (a[3][0] - a[0][0]), l = 0.9 + 0.1 * Math.max(-1, Math.min(1, -nx / 90)); g.beginPath(); a.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath(); g.fillStyle = `rgb(${c.map((v) => Math.min(255, v * l))})`; g.fill(); g.strokeStyle = dk ? 'rgba(255,255,255,.22)' : 'rgba(26,33,64,.28)'; g.stroke(); }
      if (isFinite(V.z)) { const q = pr(st.px, st.py, V.z), b = pr(st.px, st.py, zb); g.setLineDash([3, 3]); g.strokeStyle = cp; g.lineWidth = 1.3; g.beginPath(); g.moveTo(b[0], b[1]); g.lineTo(q[0], q[1]); g.stroke(); g.setLineDash([]); g.fillStyle = cp; g.beginPath(); g.arc(q[0], q[1], 6, 0, 7); g.fill(); g.strokeStyle = `rgb(${rgbOf('--paper')})`; g.lineWidth = 2; g.stroke(); }
      g.fillStyle = ink; g.font = 'italic 15px system-ui'; const pres = (u, v) => (u[2] < v[2] ? u : v), lx = pres(pr(0, -R * 1.16, zb), pr(0, R * 1.16, zb)), ly = pres(pr(-R * 1.16, 0, zb), pr(R * 1.16, 0, zb)); g.fillText('x', lx[0] - 4, lx[1] + 5); g.fillText('y', ly[0] - 4, ly[1] + 5); // sur les deux bords du socle les plus proches de l'œil
    }
    const at = () => { const x = st.px, y = st.py, fx = M.fx(x, y), fy = M.fy(x, y); V = { z: M.f(x, y), fx, fy, n: Math.hypot(fx, fy), r: M.r(x, y), s: M.s(x, y), t: M.t(x, y) }; };
    const text = () => {
      const X = nf(st.px, 2), Y = nf(st.py, 2);
      say(isFinite(V.z) ? `<p>Au point (${X} ; ${Y}), z = ${G(V.z)}. ${V.n < 1e-6 ? 'Les deux dérivées sont nulles : c\'est un point critique.' : `Vers l'est, la pente est ${G(V.fx)} ; vers le nord, ${G(V.fy)}. La flèche (le gradient) montre la plus forte montée, perpendiculaire à la courbe de niveau.`}</p>` : `<p>Le point (${X} ; ${Y}) n'est pas dans le domaine de f.</p>`);
      const T = (a) => ANA.toTex(a), row = (l, a, v) => `<tr><td>${kx(l)}</td><td><div class="dtx">${kx(T(a))}</div></td><td>${isFinite(v) ? G(v) : '—'}</td></tr>`;
      $('#rl-d').innerHTML = `<div class="tbl"><table><thead><tr><th></th><th>Expression</th><th>Au point</th></tr></thead><tbody>${row('\\frac{\\partial f}{\\partial x}', M.dx, V.fx)}${row('\\frac{\\partial f}{\\partial y}', M.dy, V.fy)}${row('r=\\frac{\\partial^2f}{\\partial x^2}', M.dxx, V.r)}${row('s=\\frac{\\partial^2f}{\\partial x\\partial y}', M.dxy, V.s)}${row('t=\\frac{\\partial^2f}{\\partial y^2}', M.dyy, V.t)}</tbody></table></div><p class="mut">Expressions non simplifiées : la tienne peut s'écrire autrement et être juste. Compare la valeur au point.</p>`;
    };
    const crit = () => { $('#rl-c').innerHTML = M.cr.length ? `<div class="tbl"><table><thead><tr><th>Point</th><th>z</th><th>r</th><th>s</th><th>t</th><th>rt − s²</th><th>Nature</th></tr></thead><tbody>${M.cr.map((p, i) => `<tr><td><button type="button" class="lnk" data-act="rl-go" data-i="${i}">(${nf(p.x, 3)} ; ${nf(p.y, 3)})</button></td><td>${G(p.z)}</td><td>${G(p.r)}</td><td>${G(p.s)}</td><td>${G(p.t)}</td><td>${G(p.D)}</td><td>${KIND[p.k]}</td></tr>`).join('')}</tbody></table></div>` : '<p>Aucun dans cette fenêtre.</p>'; };
    const full = () => { if (!model()) return; at(); drawMap(); draw3d(); text(); crit(); }, light = () => { if (!M) return; at(); drawMap(); draw3d(); text(); };
    ACT['rl-go'] = (el) => { const p = M.cr[+el.dataset.i]; st.px = p.x; st.py = p.y; st.p = `${p.x},${p.y}`; sync(); light(); map.scrollIntoView({ block: 'center', behavior: 'smooth' }); };
    const sync = () => { for (const k of ['px', 'py']) for (const i of $$(`[data-k=${k}]`, root)) i.value = +(+st[k]).toPrecision(6); };
    dragOn(map, (x, y) => { const c = (v) => Math.max(-st.r, Math.min(st.r, Math.round(v * 20) / 20)); st.px = c(x); st.py = c(y); st.p = `${st.px},${st.py}`; sync(); light(); });
    dragRotate(cv, { get yaw() { return st.yaw; }, set yaw(v) { st.yaw = v; }, get pitch() { return st.pitch; }, set pitch(v) { st.pitch = Math.max(5, Math.min(85, v)); } }, () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (M) draw3d(); }); });
    let last = `${st.f}|${st.r}`;
    bindCtl(root, st, () => { st.p = `${st.px},${st.py}`; const k = `${st.f}|${st.r}`; if (k !== last) { last = k; full(); } else light(); });
    REDRAW = full; full();
  };
  ACT['rl-f'] = (el) => { const st = LABST.relief; st.f = el.dataset.v; st.r = RL_R[st.f] || 2.5; st.p = /ln/.test(st.f) ? '2,2' : '1,1'; labSave(); rerenderHere(); };

  // ================================================================ (c) BALAYER UN DOMAINE
  const q2 = Math.sqrt;
  const DM = {
    parabole: { t: 'Entre y = x² et y = 1', f: 'x^2*y', w: [-1.4, 1.4, -0.25, 1.35], v: [-1, 1, (x) => x * x, () => 1, '-1', '1', 'x^2', '1'], h: [0, 1, (y) => -q2(y), (y) => q2(y), '0', '1', '-\\sqrt y', '\\sqrt y'], n: 'Exemple du cours, diapo 14. La diapo trouve 2/15 ; le bon résultat est 4/21.' },
    triangle: { t: 'Triangle O, A(1, 0), B(0, 1)', f: 'ln(x+y+1)', w: [-0.3, 1.35, -0.25, 1.25], v: [0, 1, () => 0, (x) => 1 - x, '0', '1', '0', '1-x'], h: [0, 1, () => 0, (y) => 1 - y, '0', '1', '0', '1-y'], n: 'Devoir 2013, exercice 4.a : 1/4.' },
    diagonale: { t: 'Sous la diagonale y = x', f: 'exp(x^2)', w: [-0.3, 1.35, -0.25, 1.25], v: [0, 1, () => 0, (x) => x, '0', '1', '0', 'x'], h: [0, 1, (y) => y, () => 1, '0', '1', 'y', '1'], n: 'Exemple du cours. À la main, seul l\'ordre « y d\'abord » marche : e^{x²} n\'a pas de primitive usuelle.' },
    anneau: { t: 'Quart d\'anneau', f: '1/(1+x^2+y^2)', w: [-0.5, 3.6, -0.4, 3.3], v: [0, 3, (x) => (x < 2 ? q2(4 - x * x) : 0), (x) => q2(Math.max(0, 9 - x * x)), '0', '3', null, '\\sqrt{9-x^2}'], h: [0, 3, (y) => (y < 2 ? q2(4 - y * y) : 0), (y) => q2(Math.max(0, 9 - y * y)), '0', '3', null, '\\sqrt{9-y^2}'], p: [0, Math.PI / 2, 2, 3, '0', '\\frac\\pi2', '2', '3'], n: 'Exemple du cours, diapo 18 : (π/4) ln 2. En cartésien il faut couper en deux ; en polaires, les bornes sont constantes.' },
    disque: { t: 'Disque de rayon 1', f: '(x+y)^2', w: [-1.6, 1.6, -1.25, 1.25], v: [-1, 1, (x) => -q2(Math.max(0, 1 - x * x)), (x) => q2(Math.max(0, 1 - x * x)), '-1', '1', '-\\sqrt{1-x^2}', '\\sqrt{1-x^2}'], h: [-1, 1, (y) => -q2(Math.max(0, 1 - y * y)), (y) => q2(Math.max(0, 1 - y * y)), '-1', '1', '-\\sqrt{1-y^2}', '\\sqrt{1-y^2}'], p: [0, 2 * Math.PI, 0, 1, '0', '2\\pi', '0', '1'], n: 'Ancien TD, exercice 4.b, avec a = 1 : π/2.' },
    rectangle: { t: 'Rectangle 20 × 10', f: 'y^2', ax: ['y', 'z'], w: [-13, 13, -8, 8], v: [-10, 10, () => -5, () => 5, '-10', '10', '-5', '5'], h: [-5, 5, () => -10, () => 10, '-5', '5', '-10', '10'], n: 'Examen 2024-2025, exercice 4 : l\'inertie I_z, avec y² ; pour I_y, écris z^2.' },
  };
  const DM_DEF = () => ({ d: 'parabole', m: 'v', s: 0.62, f: '' });
  VIEWS['labo-domaine'] = (r) => {
    const st = labState(r, 'domaine', DM_DEF); if (!DM[st.d]) st.d = 'parabole'; const D = DM[st.d]; if (r.params.get('d') && D.p && !r.params.get('m')) st.m = 'p'; if (!D[st.m]) st.m = 'v'; if (!st.f) st.f = D.f;
    const ax = D.ax || ['x', 'y'];
    return labFrame('domaine', `${chipsF('dm-d', Object.entries(DM).map(([k, x]) => [k, esc(x.t)]), st.d)}<div class="lab-stage"><div id="dm-fig" class="shw drag"></div>${obs}</div>`
      + `<div class="lab-ctls"><fieldset><legend>Les tranches</legend><div class="chips">${[['v', `Verticales, ${ax[1]} d'abord`], ['h', `Horizontales, ${ax[0]} d'abord`], ['p', 'Polaires, r d\'abord']].filter(([k]) => D[k]).map(([k, l]) => `<button type="button" class="chip${st.m === k ? ' on' : ''}" data-act="dm-m" data-v="${k}">${l}</button>`).join('')}</div>${ctl('s', 'Position de la tranche', st.s, { min: 0, max: 1, step: 0.01 })}<button type="button" class="btn" data-act="dm-go">Balayer tout le domaine</button></fieldset><fieldset><legend>La fonction à intégrer</legend>${exprIn('f', `f(${ax.join(', ')}) =`, st.f, '')}${chipsF('dm-f', [...new Set([D.f, '1', ax[0], ax[1], `${ax[0]}^2+${ax[1]}^2`])], st.f)}<p class="mut">${D.n}</p></fieldset></div>`
      + '<h2>L\'intégrale écrite dans cet ordre</h2><div id="dm-tex"></div>'
      + aToi('dm', 'Calcule à la main, puis compare.', [{ k: 'a', lab: 'Aire du domaine (f = 1)' }, { k: 'i', lab: 'Intégrale de f' }]));
  };
  VIEWS['labo-domaine'].after = () => {
    const root = $('.lab', main), st = LABST.domaine, D = DM[st.d], fig = $('#dm-fig'), ax = D.ax || ['x', 'y'], B = D[st.m]; let V = null, an = 0;
    ATOI.dm = () => (V ? [{ k: 'a', get: () => V.a }, { k: 'i', get: () => V.i, scale: V.i ? 0 : 1 }] : []);
    const inner = (f, u) => (st.m === 'p' ? ANA.gauss((r) => f(r * Math.cos(u), r * Math.sin(u)) * r, B[2], B[3], 8) : st.m === 'v' ? ANA.gauss((y) => f(u, y), B[2](u), B[3](u), 8) : ANA.gauss((x) => f(x, u), B[2](u), B[3](u), 8));
    // changement u = milieu + demi-largeur·sin : précis même quand la tranche s'écrase au bord
    const outer = (f, a, b) => { const c = (a + b) / 2, h = (b - a) / 2, g = (p, q) => { const m = (p + q) / 2, k = (q - p) / 2; return ANA.gauss((t) => inner(f, m + k * Math.sin(t)) * k * Math.cos(t), -Math.PI / 2, Math.PI / 2, 24); }; return st.d === 'anneau' && st.m !== 'p' && a < 2 && b > 2 ? g(a, 2) + g(2, b) : h ? g(a, b) : c * 0; };
    const upd = () => {
      const A = readExpr(root, 'f', st.f, ax); if (!A) return; const f = ANA.fn2(A, ax), u = B[0] + (B[1] - B[0]) * st.s, w = D.w, s = sheet(fig, { h: innerWidth < 700 ? 300 : 420, x: [w[0], w[1]], y: [w[2], w[3]], eq: true, lx: ax[0], ly: ax[1] });
      const edge = (M, a, b, n = 90) => { const P = [], Q = []; for (let i = 0; i <= n; i++) { const t = a + ((b - a) * i) / n; if (st.m === 'p') { P.push([M[2] * Math.cos(t), M[2] * Math.sin(t)]); Q.push([M[3] * Math.cos(t), M[3] * Math.sin(t)]); } else if (st.m === 'v') { P.push([t, M[2](t)]); Q.push([t, M[3](t)]); } else { P.push([M[2](t), t]); Q.push([M[3](t), t]); } } return P.concat(Q.reverse()); };
      s.poly(edge(B, B[0], B[1]), 'dom'); if (st.s > 0) s.poly(edge(B, B[0], u), 'dom2');
      const seg = st.m === 'p' ? [[B[2] * Math.cos(u), B[2] * Math.sin(u)], [B[3] * Math.cos(u), B[3] * Math.sin(u)]] : st.m === 'v' ? [[u, B[2](u)], [u, B[3](u)]] : [[B[2](u), u], [B[3](u), u]];
      if (st.m === 'p') s.line([[0, 0], seg[0]], 'tr'); s.line(seg, 'slice').dot(...seg[0], 'pt', 5).dot(...seg[1], 'pt', 5);
      const nm = st.m === 'p' ? 'θ' : st.m === 'v' ? ax[0] : ax[1], Iu = inner(f, u), acc = outer(f, B[0], u), I = outer(f, B[0], B[1]), one = () => 1, ar = outer(one, B[0], B[1]); V = { a: ar, i: I };
      s.draw('Domaine et tranche');
      const lo = st.m === 'p' ? B[2] : B[2](u), hi = st.m === 'p' ? B[3] : B[3](u), vr = st.m === 'p' ? 'r' : st.m === 'v' ? ax[1] : ax[0];
      say(`<p>Pour ${nm} = ${nf(u, 2)}, ${vr} va de ${nf(lo, 3)} à ${nf(hi, 3)} : la tranche apporte ${G(Iu)}. La partie déjà balayée vaut ${G(acc)}, sur un total de ${G(I)}.</p>`);
      const ft = ANA.toTex(A), pr = /[+-]/.test(ft.replace(/\^\{[^}]*\}|\\left\(.*?\\right\)|\\frac.*/g, '')) ? `\\left(${ft}\\right)` : ft, dT = B[4], dU = B[5]; let T;
      if (st.m === 'p') { let pol; try { pol = `f\\left(r\\cos\\theta,\\,r\\sin\\theta\\right)`; } catch (e) { pol = 'f'; } T = `\\iint_D${pr}\\,d${ax[0]}\\,d${ax[1]}=\\int_{${dT}}^{${dU}}\\left(\\int_{${B[6]}}^{${B[7]}}${pol}\\;r\\,dr\\right)d\\theta`; } else {
        const [o, i] = st.m === 'v' ? [ax[0], ax[1]] : [ax[1], ax[0]];
        T = B[6] === null ? `\\iint_Df=\\int_0^2\\left(\\int_{\\sqrt{4-${o}^2}}^{\\sqrt{9-${o}^2}}f\\,d${i}\\right)d${o}+\\int_2^3\\left(\\int_0^{\\sqrt{9-${o}^2}}f\\,d${i}\\right)d${o}` : `\\iint_D${pr}\\,d${ax[0]}\\,d${ax[1]}=\\int_{${dT}}^{${dU}}\\left(\\int_{${B[6]}}^{${B[7]}}${pr}\\,d${i}\\right)d${o}`; }
      $('#dm-tex').innerHTML = `<div class="dlx">${kx(T, true)}</div>${kvs([['Valeur de l\'intégrale', nf(I, 6), '', 'kv-b'], ['Aire du domaine', nf(ar, 6), '']])}`;
    };
    dragOn(fig, (x, y) => { const v = st.m === 'p' ? (Math.atan2(y, x) + (st.d === 'disque' ? 2 * Math.PI : 0)) % (2 * Math.PI) : st.m === 'v' ? x : y; st.s = Math.max(0, Math.min(1, (v - B[0]) / (B[1] - B[0]))); for (const i of $$('[data-k=s]', root)) i.value = +st.s.toFixed(3); upd(); });
    ACT['dm-go'] = () => { cancelAnimationFrame(an); if (matchMedia('(prefers-reduced-motion: reduce)').matches) { st.s = 1; upd(); return; } const t0 = performance.now(), go = (t) => { if (!fig.isConnected) return; st.s = Math.min(1, (t - t0) / 3200); for (const i of $$('[data-k=s]', root)) i.value = +st.s.toFixed(3); upd(); if (st.s < 1) an = requestAnimationFrame(go); else labSave(); }; an = requestAnimationFrame(go); };
    bindCtl(root, st, upd); REDRAW = upd; upd();
  };
  ACT['dm-d'] = (el) => { const st = LABST.domaine; st.d = el.dataset.v; st.f = DM[st.d].f; st.m = DM[st.d].p ? 'p' : 'v'; labSave(); rerenderHere(); };
  ACT['dm-m'] = (el) => { LABST.domaine.m = el.dataset.v; labSave(); rerenderHere(); };
  ACT['dm-f'] = (el) => { LABST.domaine.f = el.dataset.v; labSave(); rerenderHere(); };

  // ================================================================ (d) CHAMP DE DIRECTIONS
  const CP_PRE = [['1-y/2', 0, 3, -2, 8, -1, 5], ['2exp(x)-y', 0, 2, -2, 2, -1, 8], ['4y+3', 0, 0, -1.5, 1, -3, 4], ['y*tan(x)+sin(x)', 0, 1, -1.5, 1.5, -3, 4], ['y/x+x', 1, 0, 0.05, 3, -3, 6], ['-x*y/(x^2+1)', 0, 2, -4, 4, -3, 3], ['6x-y/(x+1)', 1, 0, -0.9, 3, -6, 12], ['x*y', 0, 1, -2, 2, -4, 4]];
  const CP_DEF = () => ({ f: '1-y/2', x: 0, y: 3, xmin: -2, xmax: 8, ymin: -1, ymax: 5, sol: '', fam: true });
  VIEWS['labo-champ'] = (r) => {
    const st = labState(r, 'champ', CP_DEF);
    if (r.params.get('f') && !r.params.get('ymin')) { const p = CP_PRE.find((q) => q[0].replace(/\s|\*/g, '') === st.f.replace(/\s|\*/g, '')); if (p) [st.xmin, st.xmax, st.ymin, st.ymax] = p.slice(3); else { st.xmin = r.params.get('xmin') ? st.xmin : -3; st.xmax = r.params.get('xmax') ? st.xmax : 3; st.ymin = st.y - 4; st.ymax = st.y + 4; } }
    return labFrame('champ', `<div class="lab-stage"><div id="cp-fig" class="shw drag"></div><p class="lg">Touche le graphique : la solution qui passe par ce point se trace.</p>${obs}</div>`
      + `<div class="lab-ctls"><fieldset><legend>L'équation y′ = f(x, y)</legend>${exprIn('f', 'f(x, y) =', st.f, "y'=")}${chipsF('cp-f', CP_PRE.map((p) => p[0]), st.f)}<label class="check sm"><input type="checkbox" data-k="fam"${st.fam ? ' checked' : ''}> <span>Montrer d'autres solutions</span></label></fieldset><fieldset><legend>Condition initiale</legend>${ctl('x', 'x₀', st.x, { min: st.xmin, max: st.xmax, step: 0.05 })}${ctl('y', 'y(x₀)', st.y, { min: st.ymin, max: st.ymax, step: 0.05 })}</fieldset><fieldset class="wide"><legend>Vérifie ta solution</legend>${exprIn('sol', 'Tu as trouvé y(x) =', st.sol, 'y=')}<div id="cp-ver"></div></fieldset></div>`
      + aToi('cp', 'Avec ta formule :', [{ k: 'm', lab: 'pente en x₀' }, { k: 'y1', lab: 'y(x₀ + 1)' }]));
  };
  VIEWS['labo-champ'].after = () => {
    const root = $('.lab', main), st = LABST.champ, fig = $('#cp-fig'); let V = null;
    ATOI.cp = () => (V ? [{ k: 'm', get: () => V.m, scale: 1 }, { k: 'y1', get: () => V.y1, scale: 1 }] : []);
    const upd = () => {
      const A = readExpr(root, 'f', st.f, ['x', 'y']); if (!A) return; const f = ANA.fn2(A), s = sheet(fig, { h: innerWidth < 700 ? 330 : 440, x: [st.xmin, st.xmax], y: [st.ymin, st.ymax] });
      const step = 26, L = 8.5; let d = ''; const kx_ = s.W / (s.x1 - s.x0), ky = s.H / (s.y1 - s.y0);
      for (let q = step / 2; q < s.H; q += step) for (let p = step / 2; p < s.W; p += step) { const m = f(s.ix(p), s.iy(q)); if (!isFinite(m)) continue; const u = kx_, v = -m * ky, n = Math.hypot(u, v); d += `M${r1(p - (u / n) * L)} ${r1(q - (v / n) * L)}L${r1(p + (u / n) * L)} ${r1(q + (v / n) * L)}`; }
      s.add(`<path class="slope" d="${d}"/>`);
      const sol = (x0, y0) => { const cut = (P) => { const o = []; for (const q of P) { if (q[1] < s.y0 - (s.y1 - s.y0) * 3 || q[1] > s.y1 + (s.y1 - s.y0) * 3) break; o.push(q); } return o; }; return cut(ANA.rk4(f, x0, y0, s.x0, 500)).reverse().concat(cut(ANA.rk4(f, x0, y0, s.x1, 500)).slice(1)); };
      if (st.fam) for (let k = 1; k < 8; k++) s.line(sol(st.x, s.y0 + ((s.y1 - s.y0) * k) / 8), 'cf2');
      const P = sol(st.x, st.y); s.line(P, 'cf');
      const B = st.sol.trim() ? readExpr(root, 'sol', st.sol, ['x']) : null, z = $('.fexp-p[data-p=sol]', root); if (!st.sol.trim()) { z.className = 'fexp-p'; z.textContent = ''; }
      const O = $('#cp-ver'); O.className = '';
      if (B) {
        const y = ANA.fn2(B, ['x']), dy = ANA.fn2(ANA.diff(B, 'x'), ['x']); s.curve(y, 'cp dash'); let n = 0, bad = 0;
        for (let i = 1; i < 24; i++) { const x = s.x0 + ((s.x1 - s.x0) * i) / 24, a = dy(x), b = f(x, y(x)); if (!isFinite(a) || !isFinite(b)) continue; n++; if (Math.abs(a - b) > 1e-6 * (1 + Math.abs(a) + Math.abs(b))) bad++; }
        const y0 = y(st.x), ci = Math.abs(y0 - st.y) < 1e-6 * (1 + Math.abs(st.y));
        O.className = `tr-x ${!bad && ci && n ? 'ok' : 'ko'}`; O.innerHTML = !n ? 'Ta formule n\'est pas définie dans cette fenêtre.' : bad ? `Ce n'est pas une solution : en remplaçant y et y′ dans l'équation, les deux membres diffèrent${bad < n ? ' à certains endroits' : ''}.` : ci ? 'Juste : ta fonction vérifie l\'équation et la condition initiale.' : `C'est bien une solution, mais y(${nf(st.x, 2)}) = ${G(y0)} au lieu de ${G(st.y)} : reprends la constante.`;
      } else O.innerHTML = '<p class="mut">Écris ta réponse : l\'appli la remplace dans l\'équation et contrôle la condition initiale. Exemple : <code>2+exp(-x/2)</code>.</p>';
      s.dot(st.x, st.y, 'pt hd', 7); s.draw('Champ de directions et solutions');
      const m = f(st.x, st.y), e1 = ANA.rk4(f, st.x, st.y, st.x + 1, 800), l = e1[e1.length - 1]; V = { m, y1: Math.abs(l[0] - st.x - 1) < 1e-6 ? l[1] : NaN };
      say(`<p>Au point (${nf(st.x, 2)} ; ${nf(st.y, 2)}), l'équation impose la pente ${G(m)}. La courbe bleue suit les petits traits partout : c'est ce que veut dire « être solution ».</p>`);
    };
    dragOn(fig, (x, y) => { st.x = Math.max(st.xmin, Math.min(st.xmax, Math.round(x * 20) / 20)); st.y = Math.max(st.ymin, Math.min(st.ymax, Math.round(y * 20) / 20)); for (const k of ['x', 'y']) for (const i of $$(`[data-k=${k}]`, root)) i.value = st[k]; upd(); });
    bindCtl(root, st, upd); REDRAW = upd; upd();
  };
  ACT['cp-f'] = (el) => { const st = LABST.champ, p = CP_PRE.find((q) => q[0] === el.dataset.v); [st.f, st.x, st.y, st.xmin, st.xmax, st.ymin, st.ymax] = p; st.sol = ''; labSave(); rerenderHere(); };

  // ================================================================ (e) ÉQUATION D'ORDRE 2
  const OS_PRE = [['TD : y″ + 4y = 0', 1, 0, 4, 0, 2], ['TD : racine double', 1, 2, 1, 1, 0], ['Examen 2025', 3, 12, 9, 1, 0], ['Oscillation amortie', 1, 1, 10, 1, 0], ['TD : y″ + 4y′ + 13y = 0', 1, 4, 13, 1, 0], ['Instable', 1, -5, 4, 5, 8]];
  const OS_DEF = () => ({ a: 1, b: 1, c: 10, y0: 1, v0: 0 });
  VIEWS['labo-oscillateur'] = (r) => {
    const st = labState(r, 'oscillateur', OS_DEF);
    return labFrame('oscillateur', `<div class="lab-stage"><div class="os-g"><div id="os-fig" class="shw"></div><figure class="lab-fig"><div id="os-pl" class="shw"></div><figcaption class="lab-fig-t">Racines dans le plan complexe</figcaption></figure></div>${obs}</div>`
      + `<div class="chips">${OS_PRE.map((p, i) => `<button type="button" class="chip" data-act="os-pre" data-i="${i}">${p[0]}</button>`).join('')}</div>`
      + `<div class="lab-ctls"><fieldset><legend>L'équation</legend>${ctl('a', 'a', st.a, { min: 0.1, max: 5, step: 0.1 })}${ctl('b', 'b', st.b, { min: -6, max: 14, step: 0.1 })}${ctl('c', 'c', st.c, { min: -6, max: 30, step: 0.1 })}</fieldset><fieldset><legend>Conditions initiales</legend>${ctl('y0', 'y(0)', st.y0, { min: -5, max: 5, step: 0.1 })}${ctl('v0', 'y′(0)', st.v0, { min: -10, max: 10, step: 0.1 })}</fieldset></div><h2>La résolution</h2><div id="os-tex"></div>`
      + aToi('os', 'Résous l\'équation sur ta feuille, puis vérifie.', [{ k: 'D', lab: 'Δ' }, { k: 'r', lab: 'plus grande racine (ou partie réelle)' }, { k: 'w', lab: 'partie imaginaire positive (0 si réelle)' }, { k: 'y1', lab: 'y(1)' }]));
  };
  VIEWS['labo-oscillateur'].after = () => {
    const root = $('.lab', main), st = LABST.oscillateur; let R = null;
    ATOI.os = () => (R ? [{ k: 'D', get: () => st.b * st.b - 4 * st.a * st.c, scale: 1 }, { k: 'r', get: () => (R.kind === 'reel' ? Math.max(R.r1, R.r2) : R.kind === 'double' ? R.r : R.al), scale: 1 }, { k: 'w', get: () => (R.kind === 'complexe' ? R.w : 0), scale: 1 }, { k: 'y1', get: () => R.f(1), scale: 1 }] : []);
    const E = (v) => { const e = ANA.exact(v); return `${e.s < 0 ? '-' : ''}${e.ok || Math.abs(v) < 1e-13 ? e.t : tn(Math.abs(v))}`; }, par = (v) => (/^-/.test(E(v)) ? `\\left(${E(v)}\\right)` : E(v));
    const sg = (v, t) => (Math.abs(v) < 1e-13 ? '' : `${v < 0 ? '-' : '+'}${Math.abs(Math.abs(v) - 1) < 1e-13 && t ? '' : E(Math.abs(v))}${t}`), ex = (v) => (Math.abs(v) < 1e-13 ? '' : `e^{${Math.abs(v - 1) < 1e-13 ? '' : Math.abs(v + 1) < 1e-13 ? '-' : E(v)}x}`), sum = (l) => l.filter(Boolean).join('').replace(/^\+/, '') || '0';
    const upd = () => {
      if (Math.abs(st.a) < 1e-9) { say('<p>Avec a = 0, l\'équation n\'est plus d\'ordre 2.</p>'); return; }
      R = ANA.ode2(st.a, st.b, st.c, st.y0, st.v0); const rl = R.kind === 'reel' ? [R.r1, R.r2] : R.kind === 'double' ? [R.r] : [R.al], slow = Math.min(...rl.map((v) => Math.abs(v)).filter((v) => v > 0.02), Infinity), grow = Math.max(...rl) > 0.02;
      let T = R.kind === 'complexe' ? Math.min(6 * (2 * Math.PI) / R.w, grow ? 3 / slow : isFinite(slow) ? 5 / slow : 1e9) : grow ? 2.2 / Math.max(...rl) : isFinite(slow) ? 6 / slow : 6; T = Math.max(0.5, Math.min(60, T));
      const W = yWin(R.f, 0, T, { min: 0.4 }), s = sheet($('#os-fig'), { h: innerWidth < 700 ? 280 : 360, x: [-T * 0.04, T], y: W });
      if (R.kind === 'complexe' && Math.abs(R.al) > 1e-9) { const A = Math.hypot(R.l, R.m); s.curve((x) => A * Math.exp(R.al * x), 'cp dash', 0, T).curve((x) => -A * Math.exp(R.al * x), 'cp dash', 0, T); }
      s.curve(R.f, 'cf', 0, T).dot(0, st.y0, 'pt', 5).draw('Solution y(x)');
      const pts = R.kind === 'reel' ? [[R.r1, 0], [R.r2, 0]] : R.kind === 'double' ? [[R.r, 0]] : [[R.al, R.w], [R.al, -R.w]], m = Math.max(1, ...pts.flat().map(Math.abs)) * 1.35, p = sheet($('#os-pl'), { h: 230, maxW: 300, x: [-m, m], y: [-m, m], eq: true, lx: 'Re', ly: 'Im' });
      p.poly([[p.x0, p.y0], [0, p.y0], [0, p.y1], [p.x0, p.y1]], 'okz'); for (const q of pts) p.dot(q[0], q[1], 'pt', 6); p.draw('Racines de l\'équation caractéristique');
      const D = st.b * st.b - 4 * st.a * st.c, eq = `${sum([sg(st.a, "y''"), sg(st.b, "y'"), sg(st.c, 'y')])}=0`, car = `${sum([sg(st.a, 'r^2'), sg(st.b, 'r'), sg(st.c, '')])}=0`; let roots, gen, sys, fin;
      if (R.kind === 'reel') { const rx = (v, sg_) => (ANA.exact(v).ok ? E(v) : `\\frac{${E(-st.b)}${sg_}\\sqrt{${E(D)}}}{${E(2 * st.a)}}\\approx${E(v)}`), hi = st.a > 0 ? '+' : '-', lo = st.a > 0 ? '-' : '+'; roots = `r_1=${rx(R.r1, R.r1 > R.r2 ? hi : lo)},\\qquad r_2=${rx(R.r2, R.r2 > R.r1 ? hi : lo)}`; gen = `y=\\lambda\\,${ex(R.r1) || '1'}+\\mu\\,${ex(R.r2) || '1'}`; sys = `\\lambda+\\mu=${E(st.y0)},\\qquad ${sum([sg(R.r1, '\\lambda'), sg(R.r2, '\\mu')])}=${E(st.v0)}\\quad\\Rightarrow\\quad\\lambda=${E(R.l)},\\ \\mu=${E(R.m)}`; fin = `y=${sum([sg(R.l, ex(R.r1)), sg(R.m, ex(R.r2))])}`; } else if (R.kind === 'double') { roots = `r=${E(R.r)}\\ \\text{(double)}`; gen = `y=\\left(\\lambda x+\\mu\\right)${ex(R.r)}`; sys = `\\mu=${E(st.y0)},\\qquad\\lambda${sg(R.r, '\\mu')}=${E(st.v0)}\\quad\\Rightarrow\\quad\\lambda=${E(R.l)}`; fin = `y=\\left(${sum([sg(R.l, 'x'), sg(R.m, '')])}\\right)${ex(R.r)}`; } else { const w = `${Math.abs(R.w - 1) < 1e-13 ? '' : E(R.w)}x`; roots = `r=${sum([sg(R.al, '')]).replace(/^0$/, '')}\\pm ${Math.abs(R.w - 1) < 1e-13 ? '' : E(R.w)}i`; gen = `y=${ex(R.al)}\\left(\\lambda\\cos ${w}+\\mu\\sin ${w}\\right)`; sys = `\\lambda=${E(st.y0)},\\qquad ${sum([sg(R.al, '\\lambda'), sg(R.w, '\\mu')])}=${E(st.v0)}\\quad\\Rightarrow\\quad\\mu=${E(R.m)}`; fin = `y=${ex(R.al)}\\left(${sum([sg(R.l, `\\cos ${w}`), sg(R.m, `\\sin ${w}`)])}\\right)`; }
      $('#os-tex').innerHTML = `<ol class="res-l"><li><span>L'équation et son équation caractéristique</span><div class="dlx">${kx(`${eq}\\qquad\\longrightarrow\\qquad ${car}`, true)}</div></li><li><span>Le discriminant et les racines</span><div class="dlx">${kx(`\\Delta=${E(st.b)}^2-4\\times${par(st.a)}\\times${par(st.c)}=${E(D)}\\qquad\\Rightarrow\\qquad ${roots}`.replace(/=(-[^=^]*)\^2/, '=\\left($1\\right)^2'), true)}</div></li><li><span>La solution générale</span><div class="dlx">${kx(gen, true)}</div></li><li><span>Les constantes, avec y(0) et y′(0)</span><div class="dlx">${kx(sys, true)}</div></li><li><span>La solution</span><div class="dlx">${kx(fin, true)}</div></li></ol>`;
      say(`<p>${R.kind === 'complexe' ? (Math.abs(R.al) < 1e-9 ? `Racines imaginaires pures : l'oscillation dure sans s'amortir, avec une période de ${G(2 * Math.PI / R.w)}.` : `Racines complexes : une oscillation de période ${G(2 * Math.PI / R.w)}, dont l'amplitude ${R.al < 0 ? 'décroît' : 'augmente'} comme e<sup>${nf(R.al, 2)}x</sup> (en pointillés).`) : R.kind === 'double' ? 'Racine double : la frontière entre osciller et ne pas osciller.' : 'Deux racines réelles : aucune oscillation.'} ${grow ? 'Une racine est à droite de l\'axe vertical : la solution s\'éloigne à l\'infini.' : Math.max(...rl) < -1e-9 ? 'Les racines sont dans la zone de gauche : la solution revient vers 0.' : ''}</p>`);
    };
    bindCtl(root, st, upd); REDRAW = upd; upd();
  };
  ACT['os-pre'] = (el) => { const p = OS_PRE[+el.dataset.i]; Object.assign(LABST.oscillateur, { a: p[1], b: p[2], c: p[3], y0: p[4], v0: p[5] }); labSave(); rerenderHere(); };

  // ================================================================ (f) INTERPOLATION
  const rad = Math.PI / 180;
  const IP = {
    cos: { t: 'cos sur [0, 2π]', f: Math.cos, a: 0, b: 2 * Math.PI, n: 5, tex: '\\cos x', pi: true, n0: 'Projet 2025-2026, exercice 1 : cinq points équidistants.' },
    sin: { t: 'sin sur [0, 2π]', f: Math.sin, a: 0, b: 2 * Math.PI, n: 5, tex: '\\sin x', pi: true, n0: 'Projet 2025-2026, exercice 1.' },
    nq: { t: 'Nq sur [0°, 50°]', f: (d) => Math.exp(Math.PI * Math.tan(d * rad)) * Math.tan((45 + d / 2) * rad) ** 2, a: 0, b: 50, n: 4, X: [0, 15, 30, 45], tex: 'N_q(\\varphi)', n0: 'Projet 2025-2026, exercice 2. Essaie « interpoler le logarithme ».', log: true },
    runge: { t: '1/(1 + x²) sur [−5, 5]', f: (x) => 1 / (1 + x * x), a: -5, b: 5, n: 7, tex: '\\frac1{1+x^2}', n0: 'Le piège de Runge : plus de points équidistants, et l\'erreur grandit aux bords.' },
  };
  const ipX = (d, n, ch) => (d.X && d.X.length === n && !ch ? d.X.slice() : Array.from({ length: n }, (_, i) => (ch ? (d.a + d.b) / 2 - ((d.b - d.a) / 2) * Math.cos((Math.PI * (2 * i + 1)) / (2 * n)) : d.a + ((d.b - d.a) * i) / (n - 1))));
  const IP_DEF = () => ({ c: 'cos', n: 0, X: [], ch: false, ln: false, t: 0 });
  VIEWS['labo-interpolation'] = (r) => {
    const st = labState(r, 'interpolation', IP_DEF); if (!IP[st.c]) st.c = 'cos'; const d = IP[st.c]; if (!st.n) { st.n = d.n; st.X = ipX(d, d.n, st.ch); } if (!d.log) st.ln = false;
    return labFrame('interpolation', `${chipsF('ip-c', Object.entries(IP).map(([k, x]) => [k, esc(x.t)]), st.c)}<div class="lab-stage"><div id="ip-fig" class="shw drag"></div><p class="lg"><span class="k-cf">la fonction</span>, <span class="k-cp">le polynôme</span>. Fais glisser les points le long de la courbe.</p><div id="ip-err" class="shw"></div><p class="lg">L'erreur f − P : nulle aux points, grande entre eux.</p>${obs}</div>`
      + `<div class="lab-ctls"><fieldset><legend>Les points</legend>${ctl('n', 'Nombre de points', st.n, { min: 2, max: 10 })}<div class="row"><button type="button" class="btn sm" data-act="ip-eq">Équidistants</button><button type="button" class="btn sm" data-act="ip-ch">Resserrés aux bords</button></div>${d.log ? `<label class="check sm"><input type="checkbox" data-k="ln"${st.ln ? ' checked' : ''}> <span>Interpoler le logarithme, puis prendre l'exponentielle</span></label>` : ''}<p class="mut">${d.n0}</p></fieldset><fieldset><legend>Lire une valeur</legend>${ctl('t', d.log ? 'φ (degrés)' : 'x', st.t || +((d.a + d.b) * (st.c === 'nq' ? 0.96 / 1 : 0.125)).toFixed(3), { min: d.a, max: d.b, step: (d.b - d.a) / 200 })}<div id="ip-val"></div></fieldset></div><h2>Forme de Newton : les différences divisées</h2><div id="ip-tab"></div>`
      + aToi('ip', 'Avec tes calculs de Lagrange ou de Newton :', [{ k: 'p', lab: 'P à l\'abscisse choisie' }, { k: 'd', lab: 'dernière différence divisée (coefficient dominant)' }]));
  };
  VIEWS['labo-interpolation'].after = () => {
    const root = $('.lab', main), st = LABST.interpolation, d = IP[st.c], fig = $('#ip-fig'); if (!st.t) st.t = st.c === 'nq' ? 48 : +((d.b - d.a) * 0.125 + d.a).toFixed(4); for (const i of $$('[data-k=t]', root)) i.value = +st.t.toPrecision(6);
    let V = null, grab = -1;
    ATOI.ip = () => (V ? [{ k: 'p', get: () => V.P(st.t), scale: 0.1 }, { k: 'd', get: () => V.T[V.T.length - 1][0], scale: 0 }] : []);
    const upd = () => {
      const n = Math.max(2, Math.min(10, Math.round(st.n))); if (st.X.length !== n) st.X = ipX(d, n, st.ch); const X = st.X, Y = X.map(d.f), T = ANA.divdiff(X, st.ln ? Y.map(Math.log) : Y), P0 = ANA.newtonP(X, T), P = st.ln ? (x) => Math.exp(P0(x)) : P0; V = { P, T };
      const pad = (d.b - d.a) * 0.03, W = yWin(d.f, d.a, d.b), s = sheet(fig, { h: innerWidth < 700 ? 280 : 360, x: [d.a - pad, d.b + pad], y: W, pi: d.pi, lx: d.log ? 'φ' : 'x' });
      s.curve(d.f, 'cf', d.a, d.b).curve(P, 'cp', d.a, d.b); X.forEach((x, i) => s.dot(x, Y[i], 'pt hd', 7)); if (isFinite(P(st.t))) s.line([[st.t, d.f(st.t)], [st.t, P(st.t)]], 'gap'); s.draw('Fonction et polynôme d\'interpolation');
      const er = (x) => d.f(x) - P(x); let mx = 0, xm = d.a; for (let i = 0; i <= 600; i++) { const x = d.a + ((d.b - d.a) * i) / 600, e = Math.abs(er(x)); if (e > mx) { mx = e; xm = x; } }
      const q = sheet($('#ip-err'), { h: 130, x: [d.a - pad, d.b + pad], y: [-mx * 1.15 || -1, mx * 1.15 || 1], pi: d.pi, lx: '', ly: '' }); q.curve(er, 'cp', d.a, d.b); X.forEach((x) => q.dot(x, 0, 'pt', 4)); q.draw('Erreur');
      const rel = mx / Math.max(...Array.from({ length: 50 }, (_, i) => Math.abs(d.f(d.a + ((d.b - d.a) * i) / 49))));
      say(`<p>Degré ${T.length - 1}. Le plus grand écart est ${G(mx)}, en ${d.log ? 'φ' : 'x'} = ${nf(xm, 2)}, soit ${nf(100 * rel, 1)} % de la plus grande valeur.${st.ln ? ' Le logarithme de Nq est presque droit : le même nombre de points suffit.' : ''}</p>`);
      const e1 = d.f(st.t), p1 = P(st.t); $('#ip-val').innerHTML = kvs([['Exact', G(e1), ''], ['Polynôme', G(p1), ''], ['Erreur relative', Math.abs(e1) > 1e-9 ? `${nf((100 * (p1 - e1)) / e1, 2)} %` : '—', '']]);
      $('#ip-tab').innerHTML = `<div class="tbl"><table><thead><tr><th>${d.log ? 'φ' : 'x'}</th>${T.map((_, k) => `<th>ordre ${k}</th>`).join('')}</tr></thead><tbody>${X.map((x, i) => `<tr><td>${nf(x, 3)}</td>${T.map((c, k) => { const v = c[i - k]; return `<td${i === k ? ' class="dg"' : ''}>${i >= k ? (Math.abs(v) < 1e-13 ? '0' : Math.abs(v) < 1e-3 ? sciH(v, 3) : nf(v, 5)) : ''}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div><p class="mut">La diagonale, en couleur, donne les coefficients de ${kx(`P=f[x_0]+f[x_0,x_1](x-x_0)+\\dots`)}${st.ln ? ', ici pour ln Nq' : ''}.</p>`;
    };
    dragOn(fig, (x, y, ph) => { if (ph === 0) { grab = st.X.reduce((m, v, i) => (Math.abs(v - x) < Math.abs(st.X[m] - x) ? i : m), 0); if (Math.abs(st.X[grab] - x) > (d.b - d.a) * 0.09) grab = -1; } if (grab < 0) return; const g = (d.b - d.a) / 200, lo = grab ? st.X[grab - 1] + 4 * g : d.a, hi = grab < st.X.length - 1 ? st.X[grab + 1] - 4 * g : d.b; st.X[grab] = Math.max(lo, Math.min(hi, d.log ? Math.round(x * 2) / 2 : x)); upd(); });
    ACT['ip-eq'] = () => { st.ch = false; st.X = Array.from({ length: Math.round(st.n) }, (_, i) => d.a + ((d.b - d.a) * i) / (Math.round(st.n) - 1)); labSave(); upd(); }; ACT['ip-ch'] = () => { st.ch = true; st.X = ipX(d, Math.round(st.n), true); labSave(); upd(); };
    bindCtl(root, st, upd); REDRAW = upd; upd();
  };
  ACT['ip-c'] = (el) => { LABST.interpolation = Object.assign(IP_DEF(), { c: el.dataset.v }); labSave(); rerenderHere(); };

  // ================================================================ (g) INTÉGRATION APPROCHÉE
  const QD_DEF = () => ({ f: '21-24x+15x^2-2x^3', a: 1, b: 4, n: 10, m: 't' });
  const QD_PRE = [['21-24x+15x^2-2x^3', 1, 4], ['exp(x)', 0, 1], ['1/(1+x^2)', 0, 1], ['sin(x)', 0, Math.PI], ['sqrt(x)', 0, 1], ['exp(-x^2)', 0, 2]];
  VIEWS['labo-quadrature'] = (r) => {
    const st = labState(r, 'quadrature', QD_DEF);
    return labFrame('quadrature', `<div class="chips">${Object.entries(ANA.QUAD).map(([k, x]) => `<button type="button" class="chip${st.m === k ? ' on' : ''}" data-act="qd-m" data-v="${k}">${x[0]}</button>`).join('')}</div><div class="lab-stage"><div id="qd-fig" class="shw"></div>${obs}</div>`
      + `<div class="lab-ctls"><fieldset><legend>L'intégrale</legend>${exprIn('f', 'f(x) =', st.f, 'f(x)=')}${chipsF('qd-f', QD_PRE.map((p) => p[0]), st.f)}</fieldset><fieldset><legend>Bornes et découpage</legend>${ctl('a', 'a', st.a, { min: -5, max: 5, step: 0.1 })}${ctl('b', 'b', st.b, { min: -5, max: 10, step: 0.1 })}${ctl('n', 'Nombre de morceaux n', st.n, { min: 1, max: 40 })}</fieldset></div><h2>Les méthodes, et ce que gagne un découpage deux fois plus fin</h2><div id="qd-tab"></div>`
      + aToi('qd', 'Calcule sur ta feuille avec les réglages choisis.', [{ k: 'x', lab: 'valeur exacte' }, { k: 'g', lab: 'rectangles à gauche' }, { k: 't', lab: 'trapèzes' }, { k: 's', lab: 'Simpson' }]));
  };
  VIEWS['labo-quadrature'].after = () => {
    const root = $('.lab', main), st = LABST.quadrature; let V = null;
    ATOI.qd = () => (V ? [{ k: 'x', get: () => V.x, scale: 0 }, ...['g', 't', 's'].map((k) => ({ k, get: () => V[k], tol: 0.002 }))] : []);
    const upd = () => {
      const A = readExpr(root, 'f', st.f); if (!A || !(st.b > st.a)) { if (A) say('<p>Prends b plus grand que a.</p>'); return; } const F = ANA.fn2(A, ['x']), f = (x) => { const v = F(x); return isFinite(v) ? v : F(x + 1e-9); }, n = Math.max(1, Math.min(200, Math.round(st.n))), a = st.a, b = st.b, h = (b - a) / n, pad = (b - a) * 0.06, W = yWin(f, a, b); const s = sheet($('#qd-fig'), { h: innerWidth < 700 ? 280 : 380, x: [a - pad, b + pad], y: [Math.min(0, W[0]), Math.max(0, W[1])] });
      for (let i = 0; i < n; i++) { const p = a + i * h, q = p + h, m = p + h / 2; if (st.m === 't') s.poly([[p, 0], [p, f(p)], [q, f(q)], [q, 0]], 'bar'); else if (st.m === 's') { const A0 = f(p), B0 = f(m), C0 = f(q), P = []; for (let k = 0; k <= 10; k++) { const t = k / 10; P.push([p + t * h, A0 * (1 - t) * (1 - 2 * t) + 4 * B0 * t * (1 - t) + C0 * t * (2 * t - 1)]); } s.poly([[p, 0], ...P, [q, 0]], 'bar'); } else { const y = f(st.m === 'g' ? p : st.m === 'd' ? q : m); s.poly([[p, 0], [p, y], [q, y], [q, 0]], 'bar'); } if (n <= 24) s.dot(st.m === 'd' ? q : st.m === 'm' ? m : p, f(st.m === 'd' ? q : st.m === 'm' ? m : p), 'pt', 3.4); }
      s.curve(f, 'cf').draw('Intégration approchée');
      const x = Math.min(a, 0) === 0 && /sqrt/.test(st.f) ? ANA.gauss((t) => f(a + (b - a) * t * t) * 2 * t * (b - a), 0, 1, 60) : ANA.gauss(f, a, b, 200); V = { x }; for (const k of ['g', 't', 's']) V[k] = ANA.QUAD[k][2](f, a, b, n);
      const [nm, o, Q] = ANA.QUAD[st.m], v = Q(f, a, b, n), e = v - x; say(`<p>${nm}, n = ${n}, h = ${nf(h, 4)} : ${nf(v, 6)}. Valeur exacte : ${nf(x, 6)}. ${Math.abs(e) < 1e-10 * (1 + Math.abs(x)) ? 'La méthode tombe juste.' : `Erreur ${G(e)}.`}</p>`);
      $('#qd-tab').innerHTML = `<div class="tbl"><table><thead><tr><th>Méthode</th><th>n = ${n}</th><th>Erreur</th><th>n = ${2 * n}</th><th>Erreur</th><th>Erreur divisée par</th></tr></thead><tbody>${Object.entries(ANA.QUAD).map(([k, [l, , q]]) => { const u = q(f, a, b, n), w = q(f, a, b, 2 * n), z = (t) => Math.abs(t) < 1e-11 * (1 + Math.abs(x)), er = (t) => (z(t) ? '0' : Math.abs(t) < 1e-3 ? sciH(t, 1) : nf(t, 4)); return `<tr${k === st.m ? ' class="on"' : ''}><td>${l}</td><td>${nf(u, 6)}</td><td>${er(u - x)}</td><td>${nf(w, 6)}</td><td>${er(w - x)}</td><td>${z(u - x) ? 'exacte' : z(w - x) ? '—' : nf((u - x) / (w - x), 1)}</td></tr>`; }).join('')}</tbody></table></div><p class="mut">Quand n double, l'erreur est divisée par environ 2 à l'ordre 1, par 4 à l'ordre 2, par 16 à l'ordre 4.</p>`;
    };
    bindCtl(root, st, upd); REDRAW = upd; upd();
  };
  ACT['qd-m'] = (el) => { LABST.quadrature.m = el.dataset.v; labSave(); rerenderHere(); };
  ACT['qd-f'] = (el) => { const p = QD_PRE.find((q) => q[0] === el.dataset.v); Object.assign(LABST.quadrature, { f: p[0], a: p[1], b: p[2] }); labSave(); rerenderHere(); };

  // ================================================================ (h) LES GAMMES
  const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), rz = (a, b) => { let v = 0; while (!v) v = ri(a, b); return v; }, pk = (l) => l[ri(0, l.length - 1)];
  const lin = (a, b, v = 'x') => `${a === 1 ? '' : a === -1 ? '-' : a}${v}${b ? (b > 0 ? '+' : '-') + Math.abs(b) : ''}`;
  const texE = (s) => ANA.toTex(ANA.simp(ANA.parse(s))), texN = (v) => { const e = ANA.exact(v); return `${e.s < 0 ? '-' : ''}${e.t}`; };
  const GM = {
    der: { t: 'Dérivées', q: 'Dérive par rapport à x.', go() {
      const a = ri(2, 5), b = ri(1, 5), n = ri(2, 4), [f, r] = pk([[`(${lin(a, b)})^${n + 1}`, 'deriv-comp'], [`exp(${pk(['-', ''])}${a}x^2)`, 'deriv-comp'], [`sin(${lin(a, b)})`, 'deriv-comp'], [`cos(${a}x)`, 'deriv-comp'], [`ln(${a}x^2+${b})`, 'deriv-comp'], [`x^${n}*exp(${rz(-3, 3)}x)`, 'deriv-regles'], [`x^${n}*ln(x)`, 'deriv-regles'], [`sqrt(${a}x+${b})`, 'deriv-comp'], [`(${lin(a, b)})/(x^2+${b})`, 'deriv-regles'], [`arctan(${a}x)`, 'deriv-comp'], [`1/(${lin(1, b)})^${n}`, 'puissances'], [`sin(x)^${n}`, 'deriv-comp'], [`exp(x)/(x+${b})`, 'deriv-regles']]);
      const d = ANA.diff(ANA.parse(f), 'x'); return { p: `f(x)=${texE(f)}`, pre: "f'(x)=", ans: d, tex: ANA.toTex(d), r }; } },
    prim: { t: 'Primitives', q: 'Donne une primitive (la constante ne compte pas).', go() {
      const a = ri(2, 5), b = ri(1, 5), n = ri(2, 5), [f, F, r] = pk([[`${a}x^${n}`, `${a}*x^${n + 1}/${n + 1}`, 'prim-table'], [`cos(${lin(a, b)})`, `sin(${lin(a, b)})/${a}`, 'prim-comp'], [`exp(-${a}x)`, `-exp(-${a}x)/${a}`, 'prim-table'], [`1/(${lin(a, b)})`, `ln(${lin(a, b)})/${a}`, 'prim-comp'], [`x/(x^2+${b})`, `ln(x^2+${b})/2`, 'prim-comp'], [`x*exp(x^2)`, 'exp(x^2)/2', 'prim-comp'], [`x*exp(${a}x)`, `(x/${a}-1/${a * a})*exp(${a}x)`, 'ipp'], ['ln(x)', 'x*ln(x)-x', 'ipp'], [`1/sqrt(x+${b})`, `2*sqrt(x+${b})`, 'prim-comp'], ['sin(x)^2', 'x/2-sin(2x)/4', 'linearisation'], [`x/(x+${b})`, `x-${b}*ln(x+${b})`, 'elements-simples'], [`1/(x*(x+${b}))`, `(ln(x)-ln(x+${b}))/${b}`, 'elements-simples'], ['sin(x)*cos(x)^2', '-cos(x)^3/3', 'prim-comp'], [`x*sin(${a}x)`, `sin(${a}x)/${a * a}-x*cos(${a}x)/${a}`, 'ipp']]);
      return { p: `f(x)=${texE(f)}`, pre: 'F(x)=', ans: ANA.parse(F), tex: `${texE(F)}+c`, cste: true, r }; } },
    lim: { t: 'Limites en 0', q: 'Calcule la limite quand x tend vers 0.', go() {
      const a = ri(2, 5), b = ri(2, 5), f = pk([`sin(${a}x)/(${b}x)`, `(1-cos(${a}x))/x^2`, `(exp(${a}x)-1)/sin(${b}x)`, `ln(1+${a}x)/(${b}x)`, `(sqrt(1+${a}x)-1)/x`, `(exp(x)-1-x)/x^2`, `(exp(x^2)-cos(${a}x))/x^2`, `(x-sin(x))/x^3`, `(tan(x)-x)/x^3`, `(ln(1+x)-x)/(${b}x^2)`, `(1+${a}x)^(1/x)`, `(${a}^x-1)/x`, `(exp(${a}x)-exp(${b === a ? 1 : b}x))/x`]);
      const v = ANA.dl(f, 0, 0).c[0]; return { p: `\\lim_{x\\to0}\\ ${texE(f)}`, pre: '', num: v, tex: texN(v), r: /\^\(1\/x\)|\d\^x/.test(f) ? 'ln-exp' : 'limites-dl' }; } },
    dl: { t: 'Développements limités', q: 'Donne le coefficient demandé, dans le DL en 0.', go() {
      const a = ri(2, 3), f = pk([`exp(${a}x)`, `ln(1+${a}x)`, `sqrt(1+${a}x)`, `1/(1+${a}x)`, 'exp(x)*cos(x)', `sin(${a}x)`, 'exp(x)*ln(1+x)', 'cos(x)*ln(1+x)', `exp(x)/(1+${a}x)`, 'exp(sin(x))', 'ln(1+sin(x))', 'sin(x)*sqrt(1+x)', '1/cos(x)', '1/sqrt(1-x^2)']), D = ANA.dl(f, 0, 4).c, ks = [2, 3, 4].filter((k) => D[k]), k = pk(ks.length ? ks : [2]);
      return { p: `\\text{coefficient de }x^${k}\\text{ dans }${texE(f)}`, pre: '', num: D[k], tex: `${texN(D[k])},\\quad\\text{car }${texE(f)}=${ANA.polyTex(D, 0)}+o(x^4)`, r: 'dl-usuels' }; } },
    eq: { t: 'Équations y″', q: 'Écris la solution générale avec les racines : donne ce qui est demandé.', go() {
      if (Math.random() < 0.5) { const u = rz(-4, 4); let v = rz(-4, 4); if (u === v) v = u + 1 || 2; const B = -(u + v), C = u * v; return { p: `r^2${B ? (B < 0 ? '-' : '+') + (Math.abs(B) === 1 ? '' : Math.abs(B)) + 'r' : ''}${C < 0 ? '-' : '+'}${Math.abs(C)}=0\\qquad\\text{plus grande racine ?}`, pre: 'r=', num: Math.max(u, v), tex: `${Math.max(u, v)}\\quad\\text{(l'autre est }${Math.min(u, v)}\\text{)}`, r: 'second-degre' }; }
      const al = ri(-3, 0), w = ri(1, 5), B = -2 * al, C = al * al + w * w; return { p: `y''${B ? '+' + B + "y'" : ''}+${C}y=0\\qquad\\text{pulsation }\\beta\\text{ ?}`, pre: '\\beta=', num: w, tex: `${w},\\quad\\text{car }r=${al || ''}\\pm${w === 1 ? '' : w}i`, r: 'second-degre' }; } },
  };
  let GQ = null;
  VIEWS['labo-gammes'] = (r) => {
    const k = GM[r.params.get('c')] ? r.params.get('c') : GQ ? GQ.k : 'der'; if (!GQ || GQ.k !== k) GQ = { k, q: GM[k].go(), st: 0, v: '', t: 0 };
    return labFrame('gammes', `<div class="chips">${Object.entries(GM).map(([c, x]) => { const s = S.gam[c]; return `<button type="button" class="chip${c === k ? ' on' : ''}" data-act="gm-c" data-v="${c}">${x.t}${s ? ` <small>${s.ok}/${s.n}</small>` : ''}</button>`; }).join('')}</div><div class="lab-stage gm" id="gm"></div>${HELP}`);
  };
  VIEWS['labo-gammes'].after = () => gmDraw();
  function gmDraw() {
    const z = $('#gm'); if (!z) return; const g = GQ, q = g.q, s = S.gam[g.k] || { ok: 0, n: 0, s: 0 };
    z.innerHTML = `<p class="gm-i"><span>${GM[g.k].q}</span><span>${s.s > 1 ? `${s.s} d'affilée` : ''}</span></p><div class="gm-q">${kx(q.p, true)}</div>${g.st < 2 ? `<form id="gm-f">${exprIn('v', 'Ta réponse', g.v, q.pre, 'big')}<div class="row"><button type="submit" class="btn pri">Vérifier</button><button type="button" class="btn" data-act="gm-see">Je ne sais pas</button><button type="button" class="btn" data-act="rap" data-r="${q.r}">Revoir la règle</button></div></form>` : ''}<div id="gm-r" role="status">${g.msg || ''}</div>${g.st === 2 ? '<div class="row"><button type="button" class="btn pri" data-act="gm-n">Question suivante</button><button type="button" class="btn" data-act="rap" data-r="' + q.r + '">Revoir la règle</button></div>' : ''}`;
    const f = $('#gm-f'); if (f) { const i = $('input', f), w = $('.fexp-p', f); const pv = () => { if (!i.value.trim()) { w.textContent = ''; w.className = 'fexp-p'; } else readExpr(z, 'v', i.value, ['x']); }; i.addEventListener('input', () => { g.v = i.value; pv(); }); pv(); if (g.t && matchMedia('(pointer: fine)').matches) i.focus({ preventScroll: true }); f.addEventListener('submit', (ev) => { ev.preventDefault(); gmCheck(); }); } else { const b = $('[data-act=gm-n]', z); if (b) b.focus({ preventScroll: true }); }
  }
  function gmEnd(ok, msg) { const g = GQ, s = S.gam[g.k] || { ok: 0, n: 0, s: 0 }; s.n++; if (ok) { s.ok++; s.s = (s.s || 0) + 1; } else s.s = 0; S.gam[g.k] = s; save(); g.st = 2; g.msg = `<div class="tr-x ${ok ? 'ok' : 'ko'}"><b>${msg}</b><div class="dlx">${kx(`${g.q.pre}${g.q.tex}`, true)}</div></div>`; gmDraw(); }
  function gmCheck() {
    const g = GQ, q = g.q; if (!g.v.trim()) return; let ok = false;
    try { if ('num' in q) { const v = readNum(g.v); if (!isFinite(v)) throw new Error('écris un nombre, par exemple 3/2 ou exp(2)'); ok = Math.abs(v - q.num) <= 1e-3 * Math.max(0.05, Math.abs(q.num)); } else ok = ANA.same(ANA.compile(g.v, ['x']), (e) => ANA.ev(q.ans, e), 0.25, 1.35, !!q.cste); } catch (e) { g.msg = `<div class="tr-x ko">Formule illisible : ${esc(e.message)}.</div>`; g.t = 1; gmDraw(); return; }
    if (ok) return gmEnd(true, 'Juste.');
    if (g.st === 0) { g.st = 1; g.t = 1; g.msg = '<div class="tr-x ko">Pas encore. Relis chaque signe, puis réessaie.</div>'; gmDraw(); return; }
    gmEnd(false, 'La réponse :');
  }
  Object.assign(ACT, { 'gm-c'(el) { GQ = null; location.hash = `#labo-gammes?c=${el.dataset.v}`; }, 'gm-n'() { GQ = { k: GQ.k, q: GM[GQ.k].go(), st: 0, v: '', t: 1 }; gmDraw(); }, 'gm-see'() { gmEnd(false, 'La réponse :'); } });

  // ================================================================ ACCUEIL : un polynôme se colle à une courbe
  const HR = [['sin(x)', 7, 0], ['exp(x)', 3.2, 0], ['ln(1+x)', 3, 0], ['cos(x)', 7, 0], ['1/(1+x^2)', 3.4, 0], ['arctan(x)', 5, 0]];
  function heroHtml() {
    if (!LABST.hero || !HR[LABST.hero.i]) LABST.hero = { i: 0, n: 3, a: 0 }; const st = LABST.hero;
    return `<section class="hero bleed" data-ch="1"><div class="hero-fig drag-x" id="hero-fig"></div><div class="hero-t"><h1>Analyse Genius</h1><p>Un polynôme qui se fait passer pour <span class="k-cf" id="hero-f"></span>. Monte l'ordre, déplace le point.</p></div>`
      + `<div class="hero-b"><div class="hero-n"><button type="button" class="btn" data-act="hero-n" data-d="-1" aria-label="Baisser l'ordre">−</button><output id="hero-o">ordre ${st.n}</output><button type="button" class="btn" data-act="hero-n" data-d="1" aria-label="Monter l'ordre">+</button></div>${chipsF('hero-f', HR.map((h) => h[0]), HR[st.i][0])}<div class="hero-p" id="hero-p"></div><p id="hero-say"></p><a class="btn pri" id="hero-go" href="#labo-taylor">Ouvrir dans la loupe</a></div></section>`;
  }
  function heroDraw() {
    const st = LABST.hero, el = $('#hero-fig'); if (!el) return; const [src, z] = HR[st.i], F = ANA.fn2(src, ['x']), D = ANA.dl(src, st.a, 10); if (!D.ok) return;
    const c = D.c.slice(0, st.n + 1), P = horner(c, st.a), W = el.clientWidth || 800, wide = W > 900, H = wide ? 400 : 270, cx = src === 'ln(1+x)' ? 1.6 : 0, zx = wide && !/exp|ln/.test(src) ? z * 1.25 : z, s0 = yWin(F, cx - zx, cx + zx), hy = Math.max(s0[1] - s0[0], (2 * zx * H) / W * 0.55) / 2, my = (s0[0] + s0[1]) / 2, s = sheet(el, { h: H, x: [cx - zx, cx + zx], y: [my - hy * 1.25, my + hy * (wide ? 1.35 : 1.2)], maxW: 3000 }), ok = okZone(F, P, st.a, 0.05, 2 * zx);
    const l = Math.max(s.x0, ok.l), r = Math.min(s.x1, ok.r); s.add(`<rect class="okz" x="${r1(s.X(l))}" y="0" width="${r1(s.X(r) - s.X(l))}" height="${H}"/>`).curve(F, 'cf').curve(P, 'cp').dot(st.a, D.c[0], 'pt hd', 9).draw('Une fonction et son polynôme de Taylor');
    $('#hero-f').innerHTML = kx(ANA.toTex(ANA.parse(src))); $('#hero-o').textContent = `ordre ${st.n}`; $('#hero-p').innerHTML = kx(`P(x)=${ANA.polyTex(st.a === 0 ? c : c.map((v) => +v.toPrecision(3)), st.a)}`);
    $('#hero-say').innerHTML = ok.bl || ok.br ? `Écart sous 0,05 de ${nf(ok.l, 1)} à ${nf(ok.r, 1)}.` : 'Écart sous 0,05 partout ici.';
    $('#hero-go').href = `#labo-taylor?f=${encodeURIComponent(src)}&a=${st.a}&n=${st.n}&z=${z}`;
  }
  function heroStart() { const el = $('#hero-fig'); if (!el) return; dragOn(el, (x) => { const st = LABST.hero, lo = HR[st.i][0] === 'ln(1+x)' ? -0.7 : -HR[st.i][1] * 0.9; st.a = Math.max(lo, Math.min(HR[st.i][1] * 0.9 + (lo === -0.7 ? 1 : 0), Math.round(x * 10) / 10)); heroDraw(); }); REDRAW = heroDraw; heroDraw(); }
  ACT['hero-n'] = (el) => { const st = LABST.hero; st.n = Math.max(0, Math.min(9, st.n + +el.dataset.d)); labSave(); heroDraw(); };
  ACT['hero-f'] = (el) => { const st = LABST.hero; st.i = HR.findIndex((h) => h[0] === el.dataset.v); st.a = 0; labSave(); for (const c of $$('[data-act=hero-f]', main)) c.classList.toggle('on', c === el); heroDraw(); };

  // ================================================================ démarrage
  applyTheme();
  drawNav();
  route();
}

