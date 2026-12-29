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
