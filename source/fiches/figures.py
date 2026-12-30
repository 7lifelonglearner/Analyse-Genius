"""Les dessins des fiches d'Analyse, tracés à partir des formules et des exemples."""
import math
from dessin import D
def cercle_trigo():
    d = D(360, 214, 'Cercle trigonométrique avec les angles π/6, π/4, π/3 et leurs cosinus et sinus'); cx, cy, r = 128, 116, 82; p = lambda a, k=1: (cx + r * k * math.cos(a), cy - r * k * math.sin(a))
    d.circ(cx, cy, r, 'k', 1.8, 'p').arrow(cx - r - 16, cy, cx + r + 26, cy, 'k', 1.3, 7).arrow(cx, cy + r + 10, cx, cy - r - 20, 'k', 1.3, 7).text(cx + r + 30, cy + 5, 'cos', 's', 'm', 12.5).text(cx - 6, cy - r - 12, 'sin', 'e', 'm', 12.5)
    for a, t in ((math.pi / 6, '*π*/6'), (math.pi / 4, '*π*/4'), (math.pi / 3, '*π*/3')): x, y = p(a); b = t.endswith('6'); d.line(cx, cy, x, y, 'a' if b else 'm', 2.2 if b else 1.2).dot(x, y, 3.6).text(p(a, 1.09)[0], p(a, 1.09)[1] + 2, t, 's', 'a' if b else 'k', 13, b)
    x, y = p(math.pi / 6); d.line(x, y, x, cy, 'a', 1.4, '4 3').line(x, y, cx, y, 'a', 1.4, '4 3').arc(cx, cy, 24, 0, 30, 'a', 1.5)
    X = (262, 300, 338)
    for i, (a, c, s) in enumerate((('*x*', 'cos', 'sin'), ('*π*/6', '√3/2', '1/2'), ('*π*/4', '√2/2', '√2/2'), ('*π*/3', '1/2', '√3/2'))):
        Y = 148 + 20 * i
        for q, t in zip(X, (a, c, s)): d.text(q, Y, t, c='k' if i else 'm', z=12.5, b=i == 0)
    return d.line(244, 154, 358, 154, 'm', 1)
def sinus_dl():
    d = D(360, 206, 'Courbe du sinus et de ses développements à l’ordre 1, 3 et 5'); X = lambda x: 26 + 84 * x; Y = lambda y: 118 - 62 * y; d.arrow(20, 118, 352, 118, 'k', 1.4).arrow(26, 200, 26, 10, 'k', 1.4).text(350, 136, '*x*', 'e', b=1)
    C = lambda f, a, b, c, w, dash='': d.poly([(X(a + (b - a) * i / 80), Y(f(a + (b - a) * i / 80))) for i in range(81)], c, w, '', False, dash)
    C(lambda x: x, 0, 1.62, 'm', 1.6, '7 4'); C(lambda x: x - x ** 3 / 6, 0, 2.98, 'k', 1.7, '3 3'); C(lambda x: x - x ** 3 / 6 + x ** 5 / 120, 0, 3.55, 'k', 1.7); C(math.sin, 0, 3.75, 'a', 2.9)
    for k, t in ((1, '1'), (2, '2'), (3, '3')): d.line(X(k), 115, X(k), 121, 'k', 1.2).text(X(k) + (0 if k < 3 else 6), 134, t, c='m', z=12)
    return d.text(X(1.62) + 6, Y(1.62) + 10, 'ordre 1', 's', 'm', 12.5).text(X(2.93) - 24, Y(-1.05), 'ordre 3', 'e', 'k', 12.5).text(X(3.2), Y(.92), 'ordre 5', 'm', 'k', 12.5).text(X(3.75) + 6, Y(-.62) + 14, 'sin *x*', 'e', 'a', 13.5, 1)
def niveau():
    d = D(360, 214, 'Courbes de niveau de x²+y² : cercles de rayon 1, 1,41, 1,73 et 2'); cx, cy, u = 150, 110, 44; d.circ(cx, cy, 2 * u, 'a', 1.8, 'b')
    for k in (3, 2, 1): d.circ(cx, cy, math.sqrt(k) * u, 'a', 1.8)
    d.arrow(cx - 106, cy, cx + 116, cy, 'k', 1.3, 7).arrow(cx, cy + 100, cx, cy - 102, 'k', 1.3, 7).text(cx + 114, cy + 17, '*x*', b=1).text(cx - 9, cy - 92, '*y*', 'e', b=1)
    for i, k in enumerate((1, 2, 3, 4)): r = math.sqrt(k) * u; a = math.radians(40); x, y = cx + r * math.cos(a), cy - r * math.sin(a); Y = 26 + 21 * (3 - i) - 4; d.dot(x, y, 2.8).line(x, y, 282, Y, 'm', .9).text(286, Y + 4, f'*k* = {k}', 's', 'k', 12.5)
    return d
def nature():
    d = D(360, 168, 'Trois surfaces : creux, sommet et col')
    for cx, f, t, s in ((62, lambda x, y: x * x + y * y, 'creux', 'minimum'), (180, lambda x, y: -x * x - y * y, 'sommet', 'maximum'), (298, lambda x, y: x * x - y * y, 'col', 'ni l’un ni l’autre')):
        o = {'creux': 92, 'sommet': 46, 'col': 66}[t]; P = (lambda x, y: (cx + x * 36 + y * 14, o + y * 13 - f(x, y) * 24)) if t == 'col' else (lambda x, y: (cx + (x - y) * 27, o + (x + y) * 13 - f(x, y) * 24)); G = [-1 + i / 4 for i in range(9)]
        for g in G:
            z = abs(g) < .01; w, c = (2.2, 'a') if z else (.9, 'm'); d.poly([P(g, -1 + i / 12) for i in range(25)], c, w); d.poly([P(-1 + i / 12, g) for i in range(25)], c, w)
        d.dot(*P(0, 0), 4).text(cx, 146, t, z=13.5, b=1).text(cx, 162, s, c='m', z=12)
    return d
def tranche():
    d = D(360, 214, 'Domaine entre la parabole y=x² et la droite y=1, avec une tranche verticale'); X = lambda x: 176 + 118 * x; Y = lambda y: 176 - 122 * y; P = [(X(-1 + i / 30), Y((-1 + i / 30) ** 2)) for i in range(61)]
    d.poly(P, '0', 0, 'b', True).poly(P, 'k', 2).line(X(-1.1), Y(1), X(1.1), Y(1), 'k', 2).arrow(28, Y(0), 346, Y(0), 'k', 1.3, 7).arrow(X(0), 206, X(0), 12, 'k', 1.3, 7).text(346, Y(0) + 17, '*x*', 'e', b=1).text(X(0) - 8, 22, '*y*', 'e', b=1)
    a, b = .42, .52; d.poly([(X(a), Y(a * a)), (X(b), Y(b * b)), (X(b), Y(1)), (X(a), Y(1))], 'a', 1.8, 'c', True); m = X(.47); d.arrow(m, Y(.47 ** 2) - 3, m, Y(1) + 3, 'a', 2.2, 8).line(m, Y(.23), m, Y(0), 'm', 1, '3 3').text(m, Y(0) + 17, '*x* fixé', c='a', z=12.5, b=1)
    return d.text(X(.62), Y(1) - 9, 'haut : *y* = 1', 's', 'k', 12.5).text(X(.78), Y(.42), 'bas : *y* = *x*²', 's', 'k', 12.5).text(X(-1), Y(0) + 17, '−1', z=12, c='m').text(X(1), Y(0) + 17, '1', z=12, c='m')
def polaire():
    d = D(360, 214, 'Élément d’aire en coordonnées polaires, de côtés dr et r dθ'); ox, oy = 46, 184; p = lambda r, a: (ox + r * math.cos(math.radians(a)), oy - r * math.sin(math.radians(a))); arc = lambda r, a, b: [p(r, a + (b - a) * i / 24) for i in range(25)]
    d.arrow(ox - 14, oy, 340, oy, 'k', 1.3, 7).arrow(ox, oy + 14, ox, 12, 'k', 1.3, 7).text(340, oy + 17, '*x*', 'e', b=1).text(ox - 8, 22, '*y*', 'e', b=1)
    d.line(ox, oy, *p(206, 32), 'm', 1.2).line(ox, oy, *p(206, 50), 'm', 1.2).poly(arc(150, 0, 90), 'm', 1, '', False, '4 3').poly(arc(192, 0, 62), 'm', 1, '', False, '4 3')
    d.poly(arc(150, 32, 50) + arc(192, 50, 32), 'a', 2.2, 'b', True).arc(ox, oy, 46, 0, 32, 'k', 1.4).arc(ox, oy, 70, 32, 50, 'a', 1.6)
    a, b, c, e = p(58, 15), p(86, 41), p(216, 40), p(171, 24); d.text(a[0] + 2, a[1] + 5, '*θ*', 'm', 'k', 14, 1).text(b[0] + 2, b[1] + 4, 'd*θ*', 'm', 'a', 13, 1).text(e[0], e[1] + 4, 'd*r*', 'm', 'a', 13.5, 1).text(c[0] + 2, c[1] + 2, '*r* d*θ*', 's', 'a', 14, 1)
    m = p(171, 41); return d.text(m[0], m[1] + 5, 'd*A*', 'm', 'k', 13.5, 1).text(322, 30, 'd*A* = *r* d*r* d*θ*', 'e', 'k', 13.5, 1)
def trois_cas():
    d = D(360, 206, 'Réponse selon le signe du discriminant'); X = lambda t: 34 + 31 * t; Y = lambda y: 124 - 92 * y; d.arrow(28, 124, 352, 124, 'k', 1.4).arrow(34, 200, 34, 12, 'k', 1.4).text(350, 142, '*x*', 'e', b=1).text(42, 20, '*y*', 's', b=1)
    C = lambda f, c, w, dash='': d.poly([(X(i / 14), Y(f(i / 14))) for i in range(141)], c, w, '', False, dash)
    r1, r2 = -.35, -2.6; C(lambda t: (r2 * math.exp(r1 * t) - r1 * math.exp(r2 * t)) / (r2 - r1), 'm', 1.9, '7 4'); C(lambda t: (1 + t) * math.exp(-t), 'k', 1.9); a, w = .22, 1.7; C(lambda t: math.exp(-a * t) * (math.cos(w * t) + a / w * math.sin(w * t)), 'a', 2.6); C(lambda t: math.exp(-a * t), 'a', 1, '3 4')
    return d.text(232, 40, '*Δ* > 0 : retour lent', 's', 'm', 12.5).text(232, 60, '*Δ* = 0 : le plus rapide', 's', 'k', 12.5).text(232, 80, '*Δ* < 0 : oscille', 's', 'a', 12.5, 1).text(106, 196, 'racines négatives, *y*(0) = 1, *y*′(0) = 0', 's', 'm', 11.5)
def trapeze():
    d = D(360, 206, 'Méthode des trapèzes avec trois morceaux'); f = lambda x: 26 + 118 * math.sin(.35 + x * 2.2) ** 1.25; X = lambda x: 52 + 252 * x; Y = lambda x: 172 - f(x); N = [0, 1 / 3, 2 / 3, 1]
    d.poly([(X(i / 60), Y(i / 60)) for i in range(61)] + [(X(1), 172), (X(0), 172)], '0', 0, 'c', True).poly([(X(n), Y(n)) for n in N] + [(X(1), 172), (X(0), 172)], '0', 0, 'b', True)
    for n in N: d.line(X(n), 172, X(n), Y(n), 'a', 1.5)
    d.poly([(X(n), Y(n)) for n in N], 'a', 2.2).poly([(X(i / 60), Y(i / 60)) for i in range(61)], 'k', 2.6).arrow(30, 172, 346, 172, 'k', 1.4)
    for i, n in enumerate(N): d.dot(X(n), Y(n), 4).text(X(n), 189, f'*x*_{i}', c='m', z=13)
    d.arrow(X(1 / 3) + 2, 158, X(2 / 3) - 2, 158, 'k', 1.3, 7, True).text(X(.5), 152, '*h*', z=14, b=1)
    return d.text(X(.5), Y(.5) - 10, '*f*', b=1, z=15).text(X(1) + 6, Y(1) + 4, 'segment', 's', 'a', 12)
