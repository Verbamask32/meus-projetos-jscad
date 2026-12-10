// ============================================================
//  CAVALEIRO MEDIEVAL — JSCAD V2 (@jscad/modeling)
//  Escala: 1 unidade = 1 mm | Altura ≈ 178 mm (pés em Z = 0)
//  Frente do personagem: -Y | Mão direita dele: -X | Esquerda: +X
// ============================================================

const jscad = require('@jscad/modeling')
const { cuboid, cylinder, cylinderElliptic, sphere, ellipsoid, polygon } = jscad.primitives
const { union, subtract, intersect } = jscad.booleans
const { translate, rotate, scale } = jscad.transforms
const { colorize } = jscad.colors
const { extrudeLinear } = jscad.extrusions
const { hull } = jscad.hulls

const DEG = Math.PI / 180
const SEG = 24
const LEFT = 1
const RIGHT = -1

const COLOR = {
  steel: [0.80, 0.82, 0.86],
  steelMid: [0.66, 0.69, 0.74],
  steelDark: [0.50, 0.53, 0.59],
  mail: [0.27, 0.28, 0.32],
  gold: [0.86, 0.68, 0.20],
  leather: [0.37, 0.21, 0.10],
  cloth: [0.50, 0.05, 0.08],
  black: [0.04, 0.04, 0.05]
}

// ------------------------------------------------------------
//  UTILITÁRIOS
// ------------------------------------------------------------
const paint = (color, parts) => colorize(color, [parts].flat(Infinity).filter(Boolean))

const box = (sx, sy, sz, x = 0, y = 0, z = 0) =>
  cuboid({ size: [sx, sy, sz], center: [x, y, z] })

const ell = (rx, ry, rz, x = 0, y = 0, z = 0, seg = 20) =>
  ellipsoid({ radius: [rx, ry, rz], center: [x, y, z], segments: seg })

const ball = (r, x = 0, y = 0, z = 0, seg = 12) =>
  sphere({ radius: r, center: [x, y, z], segments: seg })

const cyl = (r, h, x = 0, y = 0, z = 0, seg = SEG) =>
  cylinder({ radius: r, height: h, center: [x, y, z], segments: seg })

// tronco de cone elíptico: raio inferior (r1) -> raio superior (r2)
const cone = (r1x, r1y, r2x, r2y, h, x = 0, y = 0, z = 0, seg = SEG) =>
  cylinderElliptic({
    height: h,
    startRadius: [r1x, r1y],
    endRadius: [r2x, r2y],
    center: [x, y, z],
    segments: seg
  })

// anel oco (flare = quanto a base é mais larga que o topo)
const tube = (rx, ry, wall, h, x = 0, y = 0, z = 0, flare = 0, seg = SEG) =>
  subtract(
    cone(rx + flare, ry + flare, rx, ry, h, x, y, z, seg),
    cone(rx + flare - wall, ry + flare - wall, rx - wall, ry - wall, h + 0.6, x, y, z, seg)
  )

// caixa com cantos arredondados (casco de 8 esferas)
const rbox = (sx, sy, sz, r, x = 0, y = 0, z = 0, seg = 8) => {
  const rr = Math.min(r, Math.min(sx, sy, sz) / 2 - 0.05)
  const hx = sx / 2 - rr
  const hy = sy / 2 - rr
  const hz = sz / 2 - rr
  const pts = []
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) {
      for (const c of [-1, 1]) {
        pts.push(ball(rr, x + a * hx, y + b * hy, z + c * hz, seg))
      }
    }
  }
  return hull(pts)
}

const lerp3 = (a, b, t) => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t
]

const capsule = (p1, p2, r1, r2, seg = 12) =>
  hull(ball(r1, p1[0], p1[1], p1[2], seg), ball(r2, p2[0], p2[1], p2[2], seg))

// constrói uma peça ao longo do eixo +Z (0..len) e a orienta de p1 para p2
const along = (p1, p2, make) => {
  const v = [p2[0] - p1[0], p2[1] - p1[1], p2[2] - p1[2]]
  const len = Math.hypot(v[0], v[1], v[2])
  const theta = Math.atan2(Math.hypot(v[0], v[1]), v[2])
  const phi = Math.atan2(v[1], v[0])
  return translate(p1, rotate([0, theta, phi], make(len)))
}

// placa cilíndrica/cônica entre dois pontos
const segment = (p1, p2, r1, r2, seg = 20) =>
  along(p1, p2, (len) =>
    cylinderElliptic({
      height: len,
      startRadius: [r1, r1],
      endRadius: [r2, r2],
      center: [0, 0, len / 2],
      segments: seg
    })
  )

// superfície frontal aproximada do peitoral (elipsoide superior)
const chestY = (x, z) =>
  0.3 - 11.8 * Math.sqrt(Math.max(0, 1 - (x / 20.5) ** 2 - ((z - 127) / 13) ** 2))

// ------------------------------------------------------------
//  CABEÇA — capacete fechado
// ------------------------------------------------------------
const createHelmet = () => {
  const skull = hull(
    ell(8.4, 9.3, 10.6, 0, 0.6, 163.6, 28),
    ell(7.6, 8.5, 5.5, 0, 0.2, 152.4, 24)
  )
  const bevor = hull(
    ell(6.4, 5.6, 5.2, 0, -4.5, 152.0, 20),
    ell(5.2, 4.4, 3.6, 0, -6.4, 149.0, 20)
  )
  // viseira pontiaguda
  const visor = hull(
    ell(6.8, 3.2, 3.8, 0, -6.2, 162.8, 20),
    ell(5.6, 3.4, 4.8, 0, -6.4, 155.8, 20),
    ell(2.2, 2.6, 5.2, 0, -9.0, 158.6, 20)
  )
  // fenda dos olhos + furos de respiração (operações booleanas)
  const eyeSlit = box(9.4, 12, 1.3, 0, -8, 162.6)
  const breathHole = (x, z) =>
    translate([x, -10.6, z], rotate([90 * DEG, 0, 0], cylinder({ radius: 0.55, height: 7, segments: 8 })))
  const holes = [
    breathHole(-2.7, 153.9), breathHole(0, 153.9), breathHole(2.7, 153.9),
    breathHole(-1.35, 156.1), breathHole(1.35, 156.1),
    breathHole(0, 158.3)
  ]
  const helm = subtract(union(skull, bevor, visor), [eyeSlit, ...holes])
  const slitBack = box(9.4, 0.4, 1.3, 0, -2.2, 162.6)

  // proteções laterais (faces) e saia do pescoço
  const cheeks = [LEFT, RIGHT].map((s) => ell(1.7, 5.8, 6.2, s * 8.0, -0.2, 158.2, 16))
  const neckGuard = [
    cone(8.9, 9.6, 8.2, 8.9, 2.4, 0, 0.4, 148.4, 28),
    cone(8.4, 9.2, 7.9, 8.6, 2.4, 0, 0.4, 150.6, 28)
  ]

  // detalhes dourados
  const browRing = tube(8.9, 9.8, 0.9, 1.3, 0, 0.6, 165.6, 0, 32)
  const rivets = [LEFT, RIGHT].flatMap((s) =>
    [[-3, 160.4], [0.5, 157.4], [4, 160.4]].map(([y, z]) => ball(0.75, s * 9.5, y, z, 8))
  )
  const pivots = [LEFT, RIGHT].map((s) =>
    translate([s * 9.4, -4.6, 160.2], rotate([0, 90 * DEG, 0], cylinder({ radius: 1.9, height: 1.0, segments: 16 })))
  )

  // crista decorativa (perfil extrudado)
  const crestProfile = polygon({
    points: [
      [-7.0, 166.8], [-2.0, 168.5], [3.0, 168.5], [7.5, 166.5],
      [8.8, 169.4], [8.0, 171.6], [6.0, 175.0], [3.5, 177.4],
      [0.6, 178.0], [-3.0, 176.6], [-6.0, 173.5], [-8.0, 168.4]
    ]
  })
  const crest = rotate(
    [90 * DEG, 0, 90 * DEG],
    translate([0, 0, -1.2], extrudeLinear({ height: 2.4 }, crestProfile))
  )

  return [
    paint(COLOR.steel, [helm]),
    paint(COLOR.steelMid, [cheeks, neckGuard]),
    paint(COLOR.gold, [browRing, rivets, pivots, crest]),
    paint(COLOR.black, [slitBack])
  ]
}

// ------------------------------------------------------------
//  TRONCO — peitoral, placas articuladas, cinto, gorjal
// ------------------------------------------------------------
const createTorso = () => {
  // peitoral/couraça com sulcos gravados (subtração)
  const cuirassBase = hull(
    ell(20.5, 11.8, 13.0, 0, 0.3, 127, 28),
    ell(14.3, 9.6, 5.0, 0, 0, 110.5, 24)
  )
  const groove = (s, z0) =>
    translate([s * 9.6, -11.2, z0], rotate([0, -s * 18 * DEG, 0], box(16, 6, 0.9)))
  const cuirass = subtract(cuirassBase, [
    groove(LEFT, 122.6), groove(RIGHT, 122.6),
    groove(LEFT, 119.4), groove(RIGHT, 119.4)
  ])
  const plackart = ell(17.4, 11.4, 7.0, 0, 0, 111.5, 28)

  // núcleo do abdômen (gibão/malha)
  const core = hull(
    ell(13.6, 9.4, 3.5, 0, 0, 105.5, 20),
    ell(14.2, 9.8, 3.0, 0, 0, 92.5, 20)
  )

  // placas articuladas do abdômen (faulds) com rebites
  const lames = []
  const lameRivets = []
  for (let i = 0; i < 4; i++) {
    const z = 106.2 - i * 4.2
    const rx = 14.6 + 1.2 * i
    const ry = 10.0 + 0.9 * i
    lames.push(paint(i % 2 === 0 ? COLOR.steel : COLOR.steelMid, cone(rx + 0.5, ry + 0.45, rx, ry, 5.0, 0, 0, z, 36)))
    const rxm = rx + 0.25
    const rym = ry + 0.22
    for (const x of [-6, 0, 6]) {
      lameRivets.push(ball(0.7, x, -rym * Math.sqrt(1 - (x / rxm) ** 2) - 0.05, z + 0.4, 8))
    }
  }
  const skirtTrim = tube(18.85, 13.3, 1.1, 0.8, 0, 0, 91.5, 0, 40)

  // cinto metálico, fivela e bolsa
  const belt = cone(17.1, 12.1, 16.6, 11.6, 3.2, 0, 0, 107.4, 40)
  const beltY = (x) => -11.85 * Math.sqrt(1 - (x / 16.85) ** 2)
  const beltStuds = [-12, -8, -4, 4, 8, 12].map((x) => ball(0.65, x, beltY(x) - 0.1, 107.4, 8))
  const buckle = [
    subtract(rbox(6.4, 1.8, 5.4, 0.7, 0, -12.1, 107.4), box(3.6, 4, 2.8, 0, -12.1, 107.4)),
    box(0.8, 1.0, 3.2, 0, -12.2, 107.4)
  ]
  const px = -10.6
  const py = beltY(px) - 1.0
  const pouch = [
    rbox(6.2, 3.0, 6.6, 0.9, px, py, 103.4),
    rbox(6.4, 3.4, 2.6, 0.8, px, py - 0.2, 105.6)
  ]
  const pouchStud = ball(0.7, px, py - 1.7, 104.6, 8)

  // gorjal (3 anéis sobrepostos) + friso dourado
  const gorget = [
    cone(11.8, 9.8, 10.6, 8.8, 3.0, 0, 0, 141.1, 32),
    cone(10.2, 8.6, 9.2, 7.6, 2.8, 0, 0, 143.6, 32),
    cone(8.9, 7.6, 8.2, 7.0, 2.4, 0, 0, 145.8, 28)
  ]
  const gorgetTrim = tube(12.1, 10.1, 0.9, 0.8, 0, 0, 140.0, 0, 32)

  // medalhão dourado no centro do peito, com cruz
  const medal = (g) => translate([0, -11.2, 128.5], g)
  const medalDisc = medal(rotate([90 * DEG, 0, 0], cyl(4.4, 1.6, 0, 0, 0, 24)))
  const medalRing = medal(rotate([90 * DEG, 0, 0], subtract(cyl(4.9, 1.8, 0, 0, 0, 28), cyl(4.1, 2.6, 0, 0, 0, 28))))
  const medalCross = medal([box(1.0, 0.7, 5.6, 0, -0.9, -0.2), box(3.8, 0.7, 1.0, 0, -0.9, 0.9)])

  // crista vertical do peitoral
  const frontRidge = hull(ell(0.9, 1.4, 1.5, 0, -9.6, 109.5, 10), ell(0.9, 1.4, 1.5, 0, -10.5, 117.5, 10))
  const backRidge = hull(ell(0.9, 1.4, 1.5, 0, 9.6, 109.5, 10), ell(0.9, 1.4, 1.5, 0, 11.4, 124, 10))

  // fechos e corrente dourada
  const clasp = (s) =>
    translate([s * 11, chestY(s * 11, 134.5), 134.5], rotate([90 * DEG, 0, 0], cyl(2.4, 3.0, 0, 0, 0, 16)))
  const chain = []
  for (let i = 0; i <= 10; i++) {
    const u = i / 10
    const x = -11 + 22 * u
    const z = 134.5 - 4.2 * Math.sin(Math.PI * u)
    chain.push(ball(0.55, x, chestY(x, z) - 0.2, z, 8))
  }

  return [
    paint(COLOR.steel, [cuirass, gorget]),
    paint(COLOR.steelMid, [plackart]),
    lames,
    paint(COLOR.steelDark, [belt, backRidge]),
    paint(COLOR.mail, [core]),
    paint(COLOR.black, [medalDisc]),
    paint(COLOR.leather, [pouch]),
    paint(COLOR.gold, [
      lameRivets, skirtTrim, beltStuds, buckle, pouchStud, gorgetTrim,
      medalRing, medalCross, frontRidge, clasp(LEFT), clasp(RIGHT), chain
    ])
  ]
}

// ------------------------------------------------------------
//  OMBREIRAS — 3 camadas, aro dourado, rebites e pico
// ------------------------------------------------------------
const createPauldron = (s) => {
  const P = [s * 28.5, 0, 133.5]
  const steel = []
  const gold = []
  for (let k = 0; k < 3; k++) {
    const cz = -3.6 * k
    const rx = 11 + k
    const ry = 10.4 + 0.8 * k
    const rz = 6.6
    steel.push(intersect(ell(rx, ry, rz, 0, 0, cz, 24), box(2 * rx + 2, 2 * ry + 2, rz + 1, 0, 0, cz + (rz + 1) / 2)))
    gold.push(tube(rx + 0.15, ry + 0.15, 1.0, 0.9, 0, 0, cz + 0.45, 0, 28))
  }
  gold.push(cone(1.9, 1.9, 0.2, 0.2, 2.6, 0, 0, 7.5, 12))
  const f = Math.sqrt(1 - (2.4 / 6.6) ** 2)
  for (let a = 0; a < 6; a++) {
    const phi = a * 60 * DEG
    gold.push(ball(0.75, 12 * f * Math.cos(phi), 11.2 * f * Math.sin(phi), -3.6 + 2.4, 8))
  }
  const place = (g) => translate(P, rotate([0, s * 12 * DEG, 0], g))
  return [paint(COLOR.steel, place(steel)), paint(COLOR.gold, place(gold))]
}
const createPauldrons = () => [createPauldron(LEFT), createPauldron(RIGHT)]

// ------------------------------------------------------------
//  BRAÇOS — braçadeiras, cotoveleiras e luvas articuladas
// ------------------------------------------------------------
const createArm = (s, grip) => {
  const S = [s * 28.2, 0, 133]
  const E = [s * 31, 3.5, 110]
  const W = [s * 34, -15.5, 104.8]
  const F = [s * 34, -18.5, 101]

  const mail = [capsule(S, E, 4.1, 3.7), capsule(E, W, 3.6, 3.1)]

  const plates = [
    segment(lerp3(S, E, 0.10), lerp3(S, E, 0.52), 5.1, 4.9),
    segment(lerp3(S, E, 0.46), lerp3(S, E, 0.86), 4.4, 4.2),
    ell(5.3, 5.0, 5.5, E[0], E[1], E[2], 16),
    segment(lerp3(E, W, 0.12), lerp3(E, W, 0.60), 4.8, 4.4),
    segment(lerp3(E, W, 0.54), lerp3(E, W, 0.98), 4.0, 3.6),
    segment(lerp3(E, W, 0.86), lerp3(E, W, 1.0), 4.3, 3.9)
  ]

  // luva: dorso da mão, 4 anéis de dedos articulados e polegar
  const ringZ = [-3.45, -1.15, 1.15, 3.45]
  const rings = ringZ.map((dz) => cyl(3.4, 2.6, 0, 0, dz, 20))
  const studs = ringZ.map((dz) => ball(0.6, 0, -3.35, dz, 8))
  const place = (g) => translate(F, grip === 'vertical' ? g : rotate([0, 90 * DEG, 0], g))
  const hand = [
    capsule(W, F, 3.4, 3.1),
    place(rings),
    capsule(
      [F[0] - s * 2.2, F[1] + 1.8, F[2] + 3.0],
      [F[0] - s * 1.2, F[1] - 3.0, F[2] - 0.4],
      1.4, 1.1, 10
    )
  ]

  const gold = [
    segment(lerp3(E, W, 0.10), lerp3(E, W, 0.14), 5.0, 5.0),
    segment(lerp3(E, W, 0.855), lerp3(E, W, 0.895), 4.5, 4.5),
    segment(lerp3(S, E, 0.50), lerp3(S, E, 0.54), 5.15, 5.15),
    along(
      [E[0] + s * 0.4, E[1] + 3.8, E[2] + 0.4],
      [E[0] + s * 0.8, E[1] + 10.0, E[2] + 2.0],
      (len) => cylinderElliptic({
        height: len,
        startRadius: [2.3, 2.3],
        endRadius: [0.2, 0.2],
        center: [0, 0, len / 2],
        segments: 12
      })
    ),
    ball(1.4, E[0] + s * 4.6, E[1] + 0.5, E[2], 10),
    place(studs)
  ]

  return [
    paint(COLOR.mail, mail),
    paint(COLOR.steel, [plates, hand]),
    paint(COLOR.gold, gold)
  ]
}

// ------------------------------------------------------------
//  PERNAS — coxotes, joelheiras, caneleiras e botas
// ------------------------------------------------------------
const createBoot = (s) => {
  const foot = hull(
    ell(4.8, 4.9, 4.6, 0, 3.4, 6.0, 20),
    ell(5.6, 6.0, 5.8, 0, -3.0, 7.4, 20),
    ell(5.6, 5.0, 3.3, 0, -9.0, 4.7, 20),
    ell(3.7, 3.8, 2.6, 0, -16.8, 4.0, 20)
  )
  const shaft = cone(4.7, 4.8, 4.2, 4.3, 10, 0, 1.0, 11.0, 20)
  const ridge = hull(ell(1.3, 3.2, 1.6, 0, -5.2, 12.4, 10), ell(1.1, 2.6, 1.4, 0, -15.5, 5.8, 10))
  const sole = hull(
    cyl(5.2, 2.4, 0, 3.4, 1.2, 20),
    cyl(6.1, 2.4, 0, -8.5, 1.2, 20),
    cyl(4.1, 2.4, 0, -17.0, 1.2, 20)
  )
  const strap = ell(5.9, 1.4, 6.0, 0, -3.0, 7.4, 16)
  const buckle = box(2.4, 1.6, 1.1, 0, -3.0, 13.3)
  const topBand = tube(4.5, 4.6, 0.7, 0.9, 0, 1.0, 15.6, 0, 20)

  const place = (g) => translate([s * 8.8, 0, 0], rotate([0, 0, s * 8 * DEG], g))
  return [
    paint(COLOR.steel, place([foot, shaft])),
    paint(COLOR.steelMid, place([ridge])),
    paint(COLOR.leather, place([sole, strap])),
    paint(COLOR.gold, place([buckle, topBand]))
  ]
}

const createLeg = (s) => {
  const x0 = s * 8.8
  const H = [x0, 0, 91]
  const K = [x0, -1, 48.5]
  const A = [x0, 0.2, 13.5]

  const under = [capsule(H, K, 6.0, 4.9, 14), capsule(K, A, 4.4, 3.5, 14)]

  const cuisse = [
    segment(lerp3(H, K, 0.02), lerp3(H, K, 0.50), 7.0, 6.7),
    segment(lerp3(H, K, 0.44), lerp3(H, K, 0.93), 6.2, 5.4)
  ]
  const tasset = (zc, h, rOut) =>
    intersect(tube(rOut, rOut, 1.5, h, x0, -0.1, zc, 0, 24), box(30, 20, h + 2, x0, -10, zc))
  const tassets = [tasset(86.6, 9, 7.9), tasset(79.6, 8, 7.5)]

  const poleyn = [
    ell(6.0, 3.6, 6.0, x0, K[1] - 3.0, 48.5, 18),
    ell(1.6, 3.4, 3.6, x0 + 5.6, K[1] - 0.6, 48.5, 12),
    ell(1.6, 3.4, 3.6, x0 - 5.6, K[1] - 0.6, 48.5, 12)
  ]
  const poleynRidge = hull(
    ell(0.9, 0.9, 1.4, x0, -6.2, 53.6, 10),
    ell(0.9, 0.9, 1.4, x0, -7.7, 48.5, 10),
    ell(0.9, 0.9, 1.4, x0, -6.2, 43.4, 10)
  )

  const greave = [
    segment(lerp3(K, A, 0.08), lerp3(K, A, 0.55), 5.4, 4.9),
    segment(lerp3(K, A, 0.50), lerp3(K, A, 0.96), 4.5, 3.9)
  ]
  const shinCrest = hull(ell(1.1, 1.6, 6, x0, -5.7, 40, 10), ell(0.9, 1.3, 4, x0, -3.9, 20, 10))

  const gold = [
    segment(lerp3(H, K, 0.015), lerp3(H, K, 0.05), 7.25, 7.25),
    segment(lerp3(H, K, 0.90), lerp3(H, K, 0.93), 5.6, 5.6),
    segment(lerp3(K, A, 0.08), lerp3(K, A, 0.11), 5.65, 5.65),
    segment(lerp3(K, A, 0.90), lerp3(K, A, 0.94), 4.25, 4.25),
    ball(1.5, x0 + 6.6, K[1] - 0.6, 48.5, 10),
    ball(1.5, x0 - 6.6, K[1] - 0.6, 48.5, 10),
    poleynRidge,
    ball(0.7, x0, -0.1 - 7.9, 86.6, 8),
    ball(0.7, x0, -0.1 - 7.5, 79.6, 8)
  ]

  return [
    paint(COLOR.mail, under),
    paint(COLOR.steel, [cuisse, tassets, poleyn, greave]),
    paint(COLOR.steelMid, [shinCrest]),
    paint(COLOR.gold, gold),
    createBoot(s)
  ]
}

// ------------------------------------------------------------
//  ESPADA LONGA — ponta no chão, empunhada pela mão direita
// ------------------------------------------------------------
const createSword = () => {
  const bladeShape = polygon({
    points: [
      [-2.8, 96.4], [-2.8, 34], [-2.2, 16], [-1.0, 5], [0, 0],
      [1.0, 5], [2.2, 16], [2.8, 34], [2.8, 96.4]
    ]
  })
  const rawBlade = rotate([90 * DEG, 0, 0], translate([0, 0, -0.8], extrudeLinear({ height: 1.6 }, bladeShape)))
  // canal central (fuller) dos dois lados
  const blade = subtract(rawBlade, [box(1.3, 0.7, 70, 0, 0.8, 60), box(1.3, 0.7, 70, 0, -0.8, 60)])

  const guard = [
    rbox(6.4, 3.8, 2.8, 0.8, 0, 0, 95.6),
    capsule([-2.5, 0, 95.7], [-11.8, 0, 94.0], 1.45, 1.05),
    capsule([2.5, 0, 95.7], [11.8, 0, 94.0], 1.45, 1.05),
    ball(1.4, -12.0, 0, 94.0, 10),
    ball(1.4, 12.0, 0, 94.0, 10)
  ]
  const grip = cyl(1.5, 9.6, 0, 0, 101.5, 14)
  const wraps = []
  for (let i = 0; i < 8; i++) wraps.push(cyl(1.75, 0.55, 0, 0, 97.4 + i * 1.1, 14))
  const pommel = [ell(2.7, 2.7, 2.3, 0, 0, 108.3, 14), ball(1.0, 0, 0, 110.8, 10)]

  const place = (g) => translate([-34, -18.5, 0], g)
  return [
    paint(COLOR.steel, place(blade)),
    paint(COLOR.gold, place([guard, pommel])),
    paint(COLOR.leather, place(grip)),
    paint(COLOR.mail, place(wraps))
  ]
}

// ------------------------------------------------------------
//  ESCUDO GRANDE — preso à mão esquerda (empunhadura + tira)
// ------------------------------------------------------------
const shieldOutline = () => {
  const w = 20
  const top = 33
  const side = 8
  const tip = -33
  const n = 16
  const left = []
  const right = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const x = w * (1 - Math.pow(t, 1.7))
    const z = side + (tip - side) * t
    left.push([-x, z])
    right.push([x, z])
  }
  return polygon({ points: [[-w, top], ...left, ...right.slice(0, n).reverse(), [w, top]] })
}

const createShield = () => {
  const outline = shieldOutline()
  const extr = (shape, h) => rotate([90 * DEG, 0, 0], extrudeLinear({ height: h }, shape))
  const body = extr(scale([0.93, 0.94, 1], outline), 2.4)
  const rim = subtract(
    extr(outline, 3.4),
    translate([0, 0.6, 0], extr(scale([0.86, 0.88, 1], outline), 4.6))
  )
  const cross = [box(4.6, 0.9, 51, 0, -2.75, 1.5), box(28, 0.9, 4.6, 0, -2.75, 14)]
  const studs = [
    ball(0.9, -14, -3.3, 14, 8), ball(0.9, 14, -3.3, 14, 8),
    ball(0.9, 0, -3.3, 27, 8), ball(0.9, 0, -3.3, -24, 8)
  ]
  const boss = ell(5.2, 2.6, 5.2, 0, -2.4, 14, 18)

  // empunhadura horizontal e tira no antebraço (coordenadas locais do escudo)
  const bar = translate([-6, 4.9, 8], rotate([0, 90 * DEG, 0], cylinder({ radius: 1.5, height: 15, segments: 12 })))
  const brackets = [-7.4, 7.4].map((dx) => box(1.8, 5.4, 4.2, -6 + dx, 2.1, 8))
  const strap = box(4.2, 7.8, 1.8, -6, 3.6, 14)

  const place = (g) => translate([40, -23.4, 93], g)
  return [
    paint(COLOR.cloth, place(body)),
    paint(COLOR.gold, place([rim, cross, studs])),
    paint(COLOR.steel, place(boss)),
    paint(COLOR.leather, place([bar, brackets, strap]))
  ]
}

// ------------------------------------------------------------
//  CAPA VERMELHA — gola sobre os ombros, casca cônica, dobras
// ------------------------------------------------------------
const capeR = (z) => {
  const t = (139.5 - z) / 114.5
  return { rx: 30 + 10 * t, ry: 12 + 10 * t }
}

const capeSolid = (z0, z1, inset) => {
  const a = capeR(z0)
  const b = capeR(z1)
  return cone(a.rx - inset, a.ry - inset, b.rx - inset, b.ry - inset, z1 - z0, 0, 5, (z0 + z1) / 2, 56)
}

const capeShell = (z0, z1, wall, outset = 0) =>
  intersect(
    subtract(capeSolid(z0, z1, -outset), capeSolid(z0 - 1, z1 + 1, wall)),
    box(200, 60, 300, 0, 33, 80)
  )

const createCape = () => {
  const yoke = hull(
    ell(9.5, 9.0, 2.5, 0, 1.5, 141.5, 20),
    ell(27, 11, 2.2, 0, 6, 137.5, 24)
  )
  const main = capeShell(25, 139.5, 1.6)
  const hem = capeShell(25, 27.2, 1.9, 0.4)

  const ribs = []
  const top = capeR(134)
  const bot = capeR(32)
  for (let i = 0; i < 8; i++) {
    const phi = (20 + i * 20) * DEG
    const phi2 = phi + (i % 2 ? 4 : -4) * DEG
    ribs.push(
      hull(
        ell(0.9, 0.9, 3, top.rx * Math.cos(phi), 5 + top.ry * Math.sin(phi), 134, 8),
        ell(2.3, 2.3, 5, bot.rx * Math.cos(phi2), 5 + bot.ry * Math.sin(phi2), 32, 8)
      )
    )
  }

  return [
    paint(COLOR.cloth, [yoke, main, ribs]),
    paint(COLOR.gold, [hem])
  ]
}

// ------------------------------------------------------------
//  MAIN
// ------------------------------------------------------------
const main = () => {
  return [
    createHelmet(),
    createTorso(),
    createPauldrons(),
    createArm(LEFT, 'horizontal'),   // segura a empunhadura do escudo
    createArm(RIGHT, 'vertical'),    // segura o punho da espada
    createLeg(LEFT),
    createLeg(RIGHT),
    createSword(),
    createShield(),
    createCape()
  ].flat(Infinity)
}

module.exports = { main }
