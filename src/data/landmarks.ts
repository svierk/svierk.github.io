import type { PlaceId } from './talks';

/**
 * A city's landmark, drawn as a hologram standing on the globe.
 *
 * The drawings are line art in SVG, laid out after photographs of the real
 * buildings and generated at build time. Every view box has its own units, as
 * strokes keep their width on screen whatever the scale. Shapes take a class
 * that the globe styles:
 *
 *   solid   outlined, lightly filled      line    outline only
 *   glass   outlined, barely filled       fine    thin detail line
 *   win     filled light, no outline      dim     with `win`: a weaker light
 *
 * Anchored at the bottom centre - that point sits on the city.
 */
export interface Landmark {
  /** Name of the building, for documentation only (the holograms are decorative). */
  name: string;
  viewBox: string;
  /** Rendered size in CSS px at the reference distance; the globe scales it with perspective. */
  width: number;
  height: number;
  svg: string;
}

type Point = [number, number];

/** Maps u (along) and v (down), both 0..1, to a point on a wall. */
type Wall = (u: number, v: number) => Point;

const round = (value: number) => Math.round(value * 10) / 10;
const at = ([x, y]: Point) => `${round(x)} ${round(y)}`;
const shape = (kind: string, d: string) => `<path class="${kind}" d="${d}" />`;
const poly = (...points: Point[]) => `M${points.map(at).join('L')}Z`;
const lines = (...points: Point[]) => `M${points.map(at).join('L')}`;
const box = (x0: number, y0: number, x1: number, y1: number) => `M${round(x0)} ${round(y0)}H${round(x1)}V${round(y1)}H${round(x0)}Z`;
const range = (count: number) => Array.from({ length: count }, (_, i) => i);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * A wall between four corners (top left, top right, bottom right, bottom left).
 * `depth` above 1 squeezes the far, right-hand end together, as perspective does.
 */
function wall(tl: Point, tr: Point, br: Point, bl: Point, depth = 1): Wall {
  return (u, v) => {
    const s = (u * depth) / (1 + (depth - 1) * u);
    return [mix(mix(tl[0], tr[0], s), mix(bl[0], br[0], s), v), mix(mix(tl[1], tr[1], s), mix(bl[1], br[1], s), v)];
  };
}

/** Windows in a grid on a wall; `fill` is the part of each cell they take up. */
function grid(on: Wall, cols: number, rows: number, fill: Point, keep: (col: number, row: number, p: Point) => boolean = () => true): string {
  const padU = (1 - fill[0]) / 2;
  const padV = (1 - fill[1]) / 2;
  let d = '';
  for (const row of range(rows)) {
    for (const col of range(cols)) {
      const u0 = (col + padU) / cols;
      const u1 = (col + 1 - padU) / cols;
      const v0 = (row + padV) / rows;
      const v1 = (row + 1 - padV) / rows;
      if (!keep(col, row, on((u0 + u1) / 2, v0))) continue;
      const corners = [on(u0, v0), on(u1, v0), on(u1, v1), on(u0, v1)];
      d += `M${at(corners[0])}l${[1, 2, 3].map((i) => at([corners[i][0] - corners[i - 1][0], corners[i][1] - corners[i - 1][1]])).join(' ')}z`;
    }
  }
  return d;
}

/** Level lines across a wall. */
const courses = (on: Wall, count: number) => range(count - 1).map((i) => lines(on(0, (i + 1) / count), on(1, (i + 1) / count))).join('');
/** Upright lines on a wall. */
const mullions = (on: Wall, count: number) => range(count - 1).map((i) => lines(on((i + 1) / count, 0), on((i + 1) / count, 1))).join('');

/** A pointed Gothic window, standing on its sill. */
const lancet = (x: number, sill: number, w: number, h: number) =>
  `M${round(x - w / 2)} ${sill}V${round(sill - h * 0.6)}Q${round(x - w / 2)} ${round(sill - h * 0.85)} ${x} ${round(sill - h)}Q${round(x + w / 2)} ${round(sill - h * 0.85)} ${round(x + w / 2)} ${round(sill - h * 0.6)}V${sill}Z`;

/** A mast tapering to its tip, painted in alternating bands. */
function mast(x: number, foot: number, tip: number, half: number, bands: number): string {
  const y = (t: number) => mix(foot, tip, t);
  const w = (t: number) => mix(half, half * 0.3, t);
  const painted = range(bands)
    .filter((i) => i % 2 === 0)
    .map((i) => {
      const a = i / bands;
      const b = (i + 1) / bands;
      return poly([x - w(a), y(a)], [x + w(a), y(a)], [x + w(b), y(b)], [x - w(b), y(b)]);
    });
  return shape('line', poly([x - w(0), foot], [x + w(0), foot], [x + w(1), tip], [x - w(1), tip])) + shape('win', painted.join(''));
}

/**
 * Elbphilharmonie from the water, at the western tip: the narrow front on the
 * left, the long side receding on the right. The roof peaks where they meet and
 * falls away in concave sweeps. Below it the open Plaza and the brick Kaispeicher.
 */
function elbphilharmonie(): string {
  // Crests of the long side, each sweep sagging towards the next one.
  const sweeps: [Point, Point, Point][] = [
    [[304, 10], [338, 100], [380, 89]],
    [[380, 89], [410, 172], [443, 161]],
    [[443, 161], [464, 202], [487, 196]],
  ];
  const roofAt = (x: number) => {
    for (const [a, c, b] of sweeps) {
      if (x > b[0]) continue;
      for (let t = 0; t <= 1; t += 0.02) {
        const px = (1 - t) ** 2 * a[0] + 2 * t * (1 - t) * c[0] + t * t * b[0];
        if (px >= x) return (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * c[1] + t * t * b[1];
      }
    }
    return 196;
  };
  const sweep = sweeps.map(([, c, b]) => `Q${at(c)} ${at(b)}`).join('');

  const front = wall([222, 48], [304, 48], [304, 273], [222, 272]);
  const side = wall([304, 14], [487, 80], [487, 308], [304, 273], 1.5);
  const sideRows = 17;
  // Bulging panes and open loggias: scattered, yet in rows. Fixed pattern, no randomness.
  const scatter = (col: number, row: number) => (col * 5 + row * 3 + ((col * row) % 4)) % 5 < 3;

  const brickFront = wall([224, 285], [304, 286], [304, 393], [224, 393]);
  const brickSide = wall([304, 286], [484, 319], [480, 382], [304, 393], 1.5);
  const strips = [0.12, 0.38, 0.62, 0.86].map((u) => poly(brickSide(u, 0), brickSide(u + 0.045, 0), brickSide(u + 0.045, 1), brickSide(u, 1)));

  return [
    // Quay wall
    shape('glass', poly([208, 395], [500, 384], [500, 394], [208, 408])),
    // Kaispeicher
    shape('solid', poly([224, 285], [304, 286], [304, 393], [224, 393])),
    shape('solid', poly([304, 286], [484, 319], [480, 382], [304, 393])),
    shape('win dim', strips.join('')),
    shape('win', box(242, 302, 268, 322)),
    shape('win dim', grid(brickFront, 6, 6, [0.22, 0.2], (col, row) => row > 2 || col > 3) + grid(brickSide, 16, 6, [0.24, 0.2], (col, row) => ![2, 6, 10, 14].includes(col) && (col + row) % 2 === 0)),
    // Plaza: slender columns in the gap, and the arch in the long side
    shape('fine', range(6).map((i) => lines([228 + i * 15, 272], [228 + i * 15, 285])).join('') + range(9).map((i) => lines(side(i / 9 + 0.05, 1), brickSide(i / 9 + 0.05, 0))).join('')),
    // Glass body
    shape('glass', `M222 272V38Q250 58 272 40Q292 26 304 10V273Z`),
    shape('glass', `M304 273V10${sweep}V308Z`),
    shape('fine', courses(front, 12) + range(3).map((i) => lines([242.5 + i * 20.5, 48], [242.5 + i * 20.5, 272])).join('')),
    shape('fine', range(9).map((i) => {
      const u = (i + 1) / 10;
      const foot = side(u, 1);
      return lines([foot[0], roofAt(foot[0])], foot);
    }).join('')),
    shape('win', grid(front, 4, 12, [0.56, 0.42], (col, row) => scatter(col + 1, row) || (col + row) % 3 === 0)),
    shape('win', grid(side, 13, sideRows, [0.58, 0.46], (col, row, [x, y]) => y > roofAt(x) + 9 && y > roofAt(x + 7) + 4 && scatter(col, row))),
    shape('glass', 'M404 291Q420 268 438 297Z'),
    // The roof line once more, so that the crests read first
    shape('line', `M222 38Q250 58 272 40Q292 26 304 10${sweep}`),
  ].join('');
}

/**
 * Berliner Fernsehturm: folded pavilion roofs, the tapering shaft, the faceted
 * sphere with its two rings of windows, the antenna carrier and the banded mast.
 * One unit is a metre in height; widths are drawn fuller so it stays readable.
 */
function fernsehturm(): string {
  const y = (metres: number) => 372 - metres;
  const r = 27;
  const cy = y(214);
  // A circle of latitude on the sphere, seen slightly from above.
  const ring = (dy: number) => {
    const half = Math.sqrt(r * r - dy * dy);
    return `M${round(-half)} ${round(cy + dy)}Q0 ${round(cy + dy + half * 0.28)} ${round(half)} ${round(cy + dy)}`;
  };
  const band = (dy: number, thick: number) => {
    const a = Math.sqrt(r * r - dy * dy);
    const b = Math.sqrt(r * r - (dy + thick) ** 2);
    return `M${round(-a)} ${round(cy + dy)}Q0 ${round(cy + dy + a * 0.28)} ${round(a)} ${round(cy + dy)}L${round(b)} ${round(cy + dy + thick)}Q0 ${round(cy + dy + thick + b * 0.28)} ${round(-b)} ${round(cy + dy + thick)}Z`;
  };
  const meridians = [0.3, 0.62, 0.88].flatMap((k) => [-1, 1].map((s) => `M0 ${round(cy - r)}Q${round(s * k * r * 2)} ${round(cy)} 0 ${round(cy + r)}`));
  const folds: Point[] = range(13).map((i) => [-60 + i * 10, y(i % 2 ? 20 - Math.abs(i - 6) : 8)]);

  return [
    // Shaft: a flared foot, then almost straight
    shape('solid', `M-17 ${y(6)}Q-11 ${y(40)} -10 ${y(80)}L-7 ${y(190)}H7L10 ${y(80)}Q11 ${y(40)} 17 ${y(6)}Z`),
    shape('fine', `M-4 ${y(8)}L-2.6 ${y(188)}M4 ${y(8)}L2.6 ${y(188)}${[50, 90, 130, 165].map((h) => `M${-10.5 + h / 55} ${y(h)}H${10.5 - h / 55}`).join('')}`),
    shape('win', range(8).map((i) => box(-0.9, y(172 - i * 18), 0.9, y(168 - i * 18))).join('')),
    shape('solid', box(-10, y(192), 10, y(184))),
    // Pavilions at the foot
    shape('solid', `${lines([-60, y(0)], ...folds, [60, y(0)])}Z`),
    shape('fine', folds.filter((_, i) => i % 2).map((p) => lines(p, [p[0], y(0)])).join('')),
    // Sphere
    shape('solid', `M${-r} ${cy}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`),
    shape('fine', [-21, -15, -9, -3, 18, 22].map(ring).join('') + meridians.join('')),
    shape('win', band(2, 3.6) + band(8.5, 3.6)),
    // Antenna carrier: a drum of rings
    shape('solid', poly([-11, y(241)], [11, y(241)], [9, y(247)], [-9, y(247)])),
    shape('solid', box(-7, y(268), 7, y(247))),
    shape('fine', [251, 255, 259, 263].map((h) => `M-8.5 ${y(h)}H8.5`).join('') + `M-3 ${y(268)}V${y(247)}M3 ${y(268)}V${y(247)}`),
    shape('solid', box(-9, y(272), 9, y(268))),
    mast(0, y(272), y(368), 3.6, 9),
  ].join('');
}

/**
 * Golden Gate Bridge from Fort Point: the near tower with its stepped Art Deco
 * legs, the deck running out to the far one, and the concrete pylon ashore.
 */
function goldenGate(): string {
  type Curve = [Point, Point, Point];
  const on = ([a, c, b]: Curve, t: number): Point => [
    (1 - t) ** 2 * a[0] + 2 * t * (1 - t) * c[0] + t * t * b[0],
    (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * c[1] + t * t * b[1],
  ];
  const curve = ([a, c, b]: Curve) => `M${at(a)}Q${at(c)} ${at(b)}`;

  // Top edge and thickness of the deck, thinning towards the far shore.
  const deckY = (x: number) => (x < 1060 ? mix(694, 712, (x - 745) / 315) : mix(712, 766, ((x - 1060) / 245) ** 0.92));
  const deckH = (x: number) => mix(24, 6, Math.min(1, Math.max(0, (x - 800) / 440)));
  const xs = (from: number, to: number, count: number) => range(count + 1).map((i) => mix(from, to, i / count));

  const landward: Curve[] = [
    [[1041, 508], [945, 622], [770, 686]],
    [[1079, 508], [985, 632], [812, 690]],
  ];
  const seaward: Curve[] = [
    [[1079, 508], [1130, 726], [1196, 742]],
    [[1044, 510], [1102, 724], [1186, 741]],
  ];
  const far: Curve = [[1196, 742], [1222, 748], [1240, 684]];
  const beyond: Curve = [[1253, 684], [1268, 740], [1304, 762]];

  const hangers = (c: Curve, count: number) =>
    range(count)
      .map((i) => on(c, (i + 1) / (count + 1)))
      .filter((p) => deckY(p[0]) - p[1] > 5)
      .map((p) => lines(p, [p[0], deckY(p[0])]))
      .join('');

  // Truss under the roadway: a zigzag between the two chords.
  const steps = [...xs(745, 1036, 26), ...xs(1086, 1238, 22)];
  const truss = steps
    .map((x, i) => {
      if (i === 0 || i === 27) return `M${round(x)} ${round(deckY(x))}`;
      return `L${round(x)} ${round(deckY(x) + (i % 2 ? deckH(x) : 0))}`;
    })
    .join('');
  const edge = xs(745, 1304, 24);
  const deck = poly(...edge.map((x): Point => [x, deckY(x)]), ...[...edge].reverse().map((x): Point => [x, deckY(x) + deckH(x)]));

  // Legs step in at every strut on the way up.
  const legLeft = poly([1039, 506], [1047, 506], [1047, 548], [1048, 548], [1048, 606], [1049, 606], [1049, 664], [1050, 664], [1050, 816], [1032, 816], [1033, 664], [1035, 664], [1035, 606], [1037, 606], [1037, 548], [1039, 548]);
  const legRight = poly([1073, 506], [1081, 506], [1081, 548], [1083, 548], [1083, 606], [1085, 606], [1085, 664], [1087, 664], [1089, 816], [1071, 816], [1070, 664], [1071, 664], [1071, 606], [1072, 606], [1072, 548], [1073, 548]);
  const struts = [
    [506, 522],
    [541, 554],
    [598, 613],
    [656, 673],
  ].map(([a, b]) => box(1047, a, 1073, b));
  const flutes = [510, 545, 602, 661].flatMap((y) => range(4).map((i) => `M${1051 + i * 6} ${y}V${y + 9}`));

  return [
    shape('fine', landward.map((c) => hangers(c, 20)).join('') + hangers(seaward[0], 15) + hangers(seaward[1], 13) + hangers(far, 5) + hangers(beyond, 5)),
    ...[...landward, ...seaward, far, beyond].map((c) => shape('line', curve(c))),
    // Pylon at Fort Point
    shape('solid', poly([784, 676], [788, 672], [810, 672], [814, 676], [814, 834], [784, 834])),
    shape('fine', 'M793 680V834M805 680V834M784 726H814'),
    shape('solid', deck),
    shape('fine', truss),
    // Far tower
    shape('solid', box(1238, 681, 1243, 792) + box(1249, 681, 1254, 792)),
    shape('line', 'M1243 684H1249M1243 700H1249M1243 720H1249M1243 742H1249M1243 768L1249 788M1249 768L1243 788'),
    shape('win dim', box(1231, 792, 1261, 796)),
    // Near tower
    shape('line', 'M1050 744L1070 776M1070 744L1050 776M1050 780L1071 812M1071 780L1050 812M1050 778H1070'),
    shape('solid', legLeft + legRight),
    shape('solid', struts.join('')),
    shape('fine', `${flutes.join('')}M1043 510V812M1077 510V812`),
    shape('win', box(1041, 498, 1045, 506) + box(1075, 498, 1079, 506)),
    // Pier in the water
    shape('solid', poly([1026, 816], [1095, 816], [1097, 826], [1024, 826])),
    shape('glass', 'M998 830Q1000 826 1012 826H1112Q1126 826 1127 830Q1126 835 1112 835H1012Q1000 835 998 830Z'),
  ].join('');
}

/**
 * Frankfurt's skyline: the Messeturm under its pyramid, the round Main Tower
 * with the square one behind it, the Japan Center's overhanging roof and the
 * Commerzbank Tower with its sky gardens. One unit is a metre.
 */
function frankfurtSkyline(): string {
  const y = (metres: number) => 312 - metres;
  const front = (x0: number, x1: number, top: number, foot = 0) => wall([x0, y(top)], [x1, y(top)], [x1, y(foot)], [x0, y(foot)]);
  // Window bays on a round tower narrow towards its edges.
  const round_ = (cx: number, half: number, top: number, count: number) =>
    range(count - 1)
      .map((i) => {
        const x = cx + half * Math.sin((((i + 1) / count) * 2 - 1) * (Math.PI / 2));
        return `M${round(x)} ${y(top)}V${y(0)}`;
      })
      .join('');

  return [
    // Low blocks between the towers
    shape('glass', box(74, y(62), 88, y(0)) + box(238, y(74), 260, y(0)) + box(0, y(48), 20, y(0))),
    shape('win dim', grid(front(238, 260, 74), 4, 12, [0.5, 0.45]) + grid(front(0, 20, 48), 4, 8, [0.5, 0.45])),

    // Messeturm: red granite shaft, glass drum, stepped pyramid
    shape('solid', poly([22, y(0)], [22, y(186)], [26, y(186)], [26, y(196)], [64, y(196)], [64, y(186)], [68, y(186)], [68, y(0)])),
    shape('win', grid(front(26, 64, 182, 14), 9, 24, [0.52, 0.45], (col) => col !== 4)),
    shape('fine', `M43 ${y(196)}V${y(14)}M47 ${y(196)}V${y(14)}M26 ${y(186)}V${y(0)}M64 ${y(186)}V${y(0)}`),
    shape('win', `M37 ${y(0)}V${y(10)}Q45 ${y(18)} 53 ${y(10)}V${y(0)}Z`),
    shape('glass', box(29, y(214), 61, y(196))),
    shape('fine', `${round_(45, 16, 214, 8).replaceAll(`V${y(0)}`, `V${y(196)}`)}M29 ${y(202)}H61M29 ${y(208)}H61`),
    shape('solid', poly([31, y(214)], [59, y(214)], [55, y(226)], [35, y(226)])),
    shape('solid', poly([36, y(226)], [54, y(226)], [45, y(257)])),
    shape('fine', `M45 ${y(257)}V${y(214)}M45 ${y(257)}L40 ${y(226)}M45 ${y(257)}L50 ${y(226)}M39 ${y(236)}H51M42 ${y(246)}H48`),

    // Main Tower
    shape('solid', box(90, y(168), 106, y(0))),
    shape('win dim', grid(front(90, 104, 164, 4), 3, 20, [0.5, 0.5])),
    shape('solid', `M102 ${y(0)}V${y(198)}Q119 ${y(204)} 136 ${y(198)}V${y(0)}Z`),
    shape('fine', round_(119, 17, 197, 9) + range(12).map((i) => `M102 ${y(184 - i * 15)}Q119 ${y(180 - i * 15)} 136 ${y(184 - i * 15)}`).join('')),
    shape('win dim', `M102 ${y(198)}Q119 ${y(204)} 136 ${y(198)}V${y(191)}Q119 ${y(197)} 102 ${y(191)}Z`),
    mast(119, y(201), y(240), 2, 7),

    // Japan Center
    shape('solid', box(143, y(108), 163, y(0))),
    shape('solid', poly([138, y(116)], [168, y(116)], [163, y(108)], [143, y(108)])),
    shape('win', grid(front(143, 163, 104, 2), 4, 13, [0.52, 0.5])),

    // Commerzbank Tower: core with the mast, two slabs around the round corner
    shape('glass', box(172, y(270), 188, y(228))),
    shape('fine', range(6).map((i) => `M172 ${y(264 - i * 6)}H188`).join('')),
    mast(183, y(270), y(306), 1.8, 7),
    shape('solid', box(170, y(230), 194, y(0))),
    shape('solid', box(216, y(202), 238, y(0))),
    shape('solid', `M192 ${y(0)}V${y(250)}Q205 ${y(258)} 218 ${y(250)}V${y(0)}Z`),
    shape('fine', courses(front(170, 192, 230), 20) + courses(front(218, 238, 202), 18) + round_(205, 13, 251, 7)),
    // Sky gardens, spiralling around the tower
    shape('win', [44, 92, 140, 188].map((h) => box(174, y(h + 12), 189, y(h))).join('') + [22, 70, 118, 166].map((h) => box(221, y(h + 12), 235, y(h))).join('')),
  ].join('');
}

/**
 * Wrocław Old Town Hall, east front: the tall gable with its tracery and
 * pinnacles, the astronomical clock below, stepped side gables, the oriel
 * turrets on the left and the clock tower's Renaissance helmet behind.
 */
function ratusz(): string {
  // Pinnacles climbing both slopes of the main gable.
  const apex: Point = [1323, 104];
  const pinnacles = range(6).flatMap((i) => {
    const t = (i + 0.5) / 6;
    return [1255, 1390].map((foot) => {
      const x = mix(foot, apex[0], t);
      const y = mix(262, apex[1], t);
      return poly([x - 2.4, y + 3], [x - 2.4, y - 9], [x, y - 17], [x + 2.4, y - 9], [x + 2.4, y + 3]);
    });
  });
  // Blind tracery: rows of pointed arches filling the gable.
  const tracery = range(5).flatMap((row) => {
    const y = 238 - row * 21;
    const half = ((y - 118) / 144) * 58 - 5;
    const count = Math.max(1, Math.floor((half * 2) / 13));
    return range(count).map((i) => lancet(round(1323 + (i - (count - 1) / 2) * 13), y, 8, 17));
  });
  const turret = (x: number, half: number, tip: number, eaves: number) =>
    shape('solid', `M${x - half} ${eaves}Q${x - half * 0.35} ${mix(eaves, tip, 0.45)} ${x} ${tip}Q${x + half * 0.35} ${mix(eaves, tip, 0.45)} ${x + half} ${eaves}Z`) +
    shape('line', `M${x} ${tip}V${tip - 14}M${x - 2.5} ${tip - 9}H${x + 2.5}`);

  return [
    // Clock tower
    shape('solid', box(1231, 130, 1271, 262)),
    shape('fine', 'M1239 134V256M1263 134V256M1231 158H1271M1231 196H1271M1231 226H1271'),
    shape('solid', 'M1240 177a11 11 0 1 0 22 0a11 11 0 1 0 -22 0Z'),
    shape('line', 'M1251 170V177L1256 180'),
    shape('win', lancet(1251, 152, 7, 14) + lancet(1251, 218, 7, 15)),
    shape('solid', poly([1227, 130], [1275, 130], [1272, 123], [1230, 123])),
    shape('fine', range(9).map((i) => `M${1231 + i * 5} 123V130`).join('')),
    shape('glass', 'M1235 123V100Q1236 92 1243 90H1259Q1266 92 1267 100V123Z'),
    shape('win', [1241, 1251, 1261].map((x) => lancet(x, 121, 6, 19)).join('')),
    shape('solid', 'M1233 97Q1240 90 1243 82H1259Q1262 90 1269 97Z'),
    shape('glass', box(1243, 62, 1259, 82)),
    shape('win', lancet(1247.5, 81, 4.5, 16) + lancet(1254.5, 81, 4.5, 16)),
    shape('solid', 'M1240 63Q1248 58 1249 48L1251 26L1253 48Q1254 58 1262 63Z'),
    shape('line', 'M1251 26V15M1248 20H1254'),

    // Roof ridge and the long south side running back
    shape('glass', poly([1207, 262], [1207, 236], [1232, 206], [1290, 178], [1255, 262])),
    // Stepped gable beside the turret
    shape('solid', poly([1203, 262], [1203, 216], [1208, 216], [1208, 194], [1213, 194], [1213, 172], [1218, 172], [1218, 156], [1222, 148], [1226, 156], [1226, 172], [1231, 172], [1231, 262])),
    shape('win', lancet(1217, 206, 5, 14) + lancet(1212, 234, 5, 16) + lancet(1222, 234, 5, 16)),

    // Oriel turrets on the left
    shape('solid', box(1127, 268, 1153, 386)),
    turret(1140, 14, 172, 270),
    shape('win', lancet(1134, 304, 6, 22) + lancet(1145, 304, 6, 22) + lancet(1140, 344, 7, 20)),
    shape('solid', poly([1166, 220], [1210, 220], [1210, 300], [1204, 312], [1204, 386], [1172, 386], [1172, 312], [1166, 300])),
    turret(1188, 24, 130, 222),
    shape('win', range(4).map((i) => lancet(1173 + i * 10, 254, 6, 22) + lancet(1173 + i * 10, 292, 6, 22)).join('')),
    shape('fine', 'M1166 262H1210M1166 300H1210M1172 312H1204M1172 346H1204M1127 312H1153M1127 350H1153'),
    shape('win dim', box(1180, 322, 1196, 338) + box(1180, 356, 1196, 372)),

    // Main hall
    shape('solid', box(1210, 262, 1455, 386)),
    // Right-hand stepped gable
    shape('solid', poly([1394, 262], [1394, 236], [1402, 236], [1402, 208], [1411, 208], [1411, 186], [1418, 186], [1418, 176], [1424, 164], [1430, 176], [1430, 186], [1437, 186], [1437, 208], [1446, 208], [1446, 236], [1455, 236], [1455, 262])),
    shape('win', [1419, 1429].map((x) => lancet(x, 206, 6, 15)).join('') + [1409, 1419, 1429, 1439].map((x) => lancet(x, 232, 6, 18)).join('') + range(5).map((i) => lancet(1403 + i * 10.6, 258, 6, 17)).join('')),
    // Main gable
    shape('solid', poly([1252, 262], apex, [1393, 262])),
    shape('solid', pinnacles.join('')),
    shape('line', 'M1323 104V84M1319.5 92H1326.5'),
    shape('win dim', tracery.join('')),
    shape('fine', 'M1267 262L1323 128L1379 262M1210 270H1455M1210 340H1455'),
    // Astronomical clock
    shape('solid', box(1308, 246, 1340, 282)),
    shape('line', 'M1312 264a12 12 0 1 0 24 0a12 12 0 1 0 -24 0Z'),
    shape('win', 'M1320.5 264a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0Z'),
    shape('fine', range(8).map((i) => {
      const a = (i / 8) * Math.PI * 2;
      return lines([1324 + Math.cos(a) * 6, 264 + Math.sin(a) * 6], [1324 + Math.cos(a) * 11, 264 + Math.sin(a) * 11]);
    }).join('')),
    // Windows, portal and base
    shape('win', [1236, 1280, 1292, 1348, 1360, 1408, 1432].map((x) => lancet(x, 326, 9, 30)).join('')),
    shape('win dim', [1234, 1300, 1322, 1350, 1376, 1408, 1432].map((x) => box(x - 5, 350, x + 5, 364)).join('')),
    shape('solid', lancet(1266, 386, 16, 40)),
    shape('fine', 'M1127 380H1455'),
  ].join('');
}

/**
 * Pyramid of Tirana: broad concrete ribs fanning out from the cap, glazing in
 * between, the big central window with the entrance - and, since the 2023
 * conversion, steps up the ribs and boxes scattered around the foot.
 */
function pyramid(): string {
  const both = (draw: (s: number) => string) => draw(-1) + draw(1);
  const face = wall([-19, 8], [19, 8], [125, 200], [-125, 200]);
  const inner = wall([-15, 8], [15, 8], [80, 200], [-80, 200]);

  const rib = (s: number) => wall([s * 19, 6], [s * 32, 4], [s * 208, 198], [s * 125, 200]);
  const outer = (s: number) => wall([s * 35, 4], [s * 44, 5], [s * 286, 180], [s * 232, 194]);

  return [
    // Side wings with their stepped ends
    shape('solid', both((s) => poly([s * 44, 5], [s * 176, 66], [s * 176, 78], [s * 232, 100], [s * 232, 116], [s * 274, 132], [s * 274, 150], [s * 300, 158], [s * 300, 180], [s * 286, 180]))),
    shape('fine', both((s) => lines([s * 44, 5], [s * 274, 150]) + lines([s * 176, 78], [s * 176, 103]) + lines([s * 232, 116], [s * 232, 141]))),
    // Outer ribs, glazing strips, main ribs
    shape('solid', both((s) => poly(outer(s)(0, 0), outer(s)(1, 0), outer(s)(1, 1), outer(s)(0, 1)))),
    shape('win dim', both((s) => poly([s * 32, 4], [s * 35, 4], [s * 232, 194], [s * 208, 198]))),
    shape('solid', both((s) => poly(rib(s)(0, 0), rib(s)(1, 0), rib(s)(1, 1), rib(s)(0, 1)))),
    shape('fine', both((s) => range(15).map((i) => lines(rib(s)(0.3, 0.16 + i * 0.056), rib(s)(0.72, 0.16 + i * 0.056))).join('') + lines(rib(s)(0.3, 0.1), rib(s)(0.3, 1)) + lines(rib(s)(0.72, 0.1), rib(s)(0.72, 1)))),
    // Central window
    shape('glass', poly(face(0, 0), face(1, 0), face(1, 1), face(0, 1))),
    shape('line', lines(inner(0, 0), inner(0, 1)) + lines(inner(1, 0), inner(1, 1))),
    shape('fine', courses(face, 12) + mullions(inner, 7)),
    shape('win dim', grid(inner, 7, 12, [0.7, 0.7], (col, row) => row > 0 && row < 9 && (col * 3 + row * 2) % 5 < 2)),
    // Entrance under its lintel
    shape('solid', box(-60, 148, 60, 163)),
    shape('win', range(6).map((i) => box(-64 + i * 22, 168, -47 + i * 22, 200)).join('')),
    // Cap and dome
    shape('solid', poly([-26, 0], [26, 0], [28, 8], [-28, 8])),
    shape('solid', 'M-15 0Q-13 -13 0 -14Q13 -13 15 0Z'),
    shape('fine', 'M0 -14V0M-8 0Q-7 -9 0 -14Q7 -9 8 0'),
    // Forecourt and the boxes of the conversion
    shape('line', 'M-312 200H312M-150 207H150M-164 214H164'),
    shape('solid', box(-262, 176, -236, 200) + box(-292, 186, -268, 200) + box(238, 180, 260, 200) + box(268, 170, 296, 200) + box(150, 184, 170, 200)),
    shape('win', box(-257, 182, -241, 194) + box(273, 177, 291, 192) + box(154, 188, 166, 196)),
  ].join('');
}

/**
 * Elizabeth Tower, turned slightly so that two clock faces show: the panelled
 * shaft, the clock stage with its corner pinnacles, the belfry arcade, the
 * iron roof with the Ayrton Light and the spire.
 */
function elizabethTower(): string {
  // Two sides per storey: from the left edge over the corner to the right edge.
  type Storey = { left: [number, number]; corner: [number, number]; right: [number, number]; top: number; foot: number };
  const near = (s: Storey) => wall([s.left[0], s.top], [s.corner[0], s.top], [s.corner[1], s.foot], [s.left[1], s.foot]);
  const aside = (s: Storey) => wall([s.corner[0], s.top], [s.right[0], s.top], [s.right[1], s.foot], [s.corner[1], s.foot]);
  const sides = (kind: string, s: Storey) => shape(kind, poly(near(s)(0, 0), near(s)(1, 0), near(s)(1, 1), near(s)(0, 1))) + shape(kind, poly(aside(s)(0, 0), aside(s)(1, 0), aside(s)(1, 1), aside(s)(0, 1)));

  const shaft: Storey = { left: [18, 16], corner: [76, 76], right: [100, 102], top: 180, foot: 372 };
  const clock: Storey = { left: [13, 14], corner: [78, 78], right: [105, 104], top: 126, foot: 180 };
  const belfry: Storey = { left: [17, 16], corner: [77, 77], right: [102, 103], top: 105, foot: 126 };
  const roof: Storey = { left: [33, 17], corner: [72, 77], right: [87, 102], top: 78, foot: 105 };
  const light: Storey = { left: [36, 36], corner: [71, 71], right: [85, 85], top: 61, foot: 78 };

  const pinnacle = (x: number, foot: number, h: number) => poly([x - 2.6, foot], [x - 2.6, foot - h * 0.5], [x, foot - h], [x + 2.6, foot - h * 0.5], [x + 2.6, foot]);
  const hours = range(12).map((i) => {
    const a = (i / 12) * Math.PI * 2;
    return lines([46 + Math.cos(a) * 16.5, 153 + Math.sin(a) * 16.5], [46 + Math.cos(a) * 20, 153 + Math.sin(a) * 20]);
  });

  return [
    // Shaft with its panels and string courses
    sides('solid', shaft),
    shape('fine', mullions(near(shaft), 7) + mullions(aside(shaft), 4) + courses(near(shaft), 7) + courses(aside(shaft), 7)),
    shape('win', grid(near(shaft), 7, 14, [0.34, 0.6], (col, row) => col > 0 && col < 6 && row % 2 === 1) + grid(aside(shaft), 4, 14, [0.36, 0.6], (col, row) => col > 0 && col < 3 && row % 2 === 1)),
    shape('solid', poly([10, 384], [10, 372], [106, 372], [106, 384])),
    // Clock stage
    sides('solid', clock),
    shape('line', 'M25 153a21 21 0 1 0 42 0a21 21 0 1 0 -42 0Z'),
    shape('win dim', 'M25 153a21 21 0 1 0 42 0a21 21 0 1 0 -42 0Z'),
    shape('fine', `${hours.join('')}M33 153a13 13 0 1 0 26 0a13 13 0 1 0 -26 0Z`),
    shape('line', 'M46 153V137M46 153L56 158'),
    shape('line', 'M83.5 153a7.8 20 0 1 0 15.6 0a7.8 20 0 1 0 -15.6 0Z'),
    shape('win dim', 'M83.5 153a7.8 20 0 1 0 15.6 0a7.8 20 0 1 0 -15.6 0Z'),
    shape('line', 'M91.3 153V139M91.3 153L95 157'),
    shape('win', grid(near({ ...clock, top: 174, foot: 180 }), 9, 1, [0.5, 0.6]) + grid(aside({ ...clock, top: 174, foot: 180 }), 4, 1, [0.5, 0.6])),
    // Belfry arcade
    sides('glass', belfry),
    shape('win', range(7).map((i) => lancet(round(22 + i * 8.2), 124, 5, 17)).join('') + range(4).map((i) => lancet(round(81 + i * 6), 124, 3.6, 17)).join('')),
    shape('solid', [13, 78, 105].map((x) => pinnacle(x, 126, 30)).join('')),
    // Iron roof with dormers, the Ayrton Light and the spire
    sides('solid', roof),
    shape('win', range(4).map((i) => box(29 + i * 12, 95, 32 + i * 12, 100)).join('') + range(3).map((i) => box(38 + i * 12, 85, 41 + i * 12, 90)).join('') + box(83, 95, 85, 100) + box(91, 95, 93, 100)),
    sides('glass', light),
    shape('win', range(5).map((i) => lancet(round(39.5 + i * 7), 77, 4.4, 14)).join('') + range(3).map((i) => lancet(round(74 + i * 4.4), 77, 2.6, 14)).join('')),
    shape('solid', 'M34 61Q52 36 60 -2H62L71 61Z'),
    shape('solid', 'M71 61L62 -2Q70 36 87 61Z'),
    shape('fine', 'M43 48H69.2L78 48M50 34H67L72.5 34M55 18H65L67.5 18'),
    shape('win', range(3).map((i) => box(44 + i * 8, 53, 46.6 + i * 8, 58)).join('')),
    shape('line', 'M61 -2V-17M57.5 -10H64.5M34 61V51M71 61V51M87 61V51'),
  ].join('');
}

export const landmarks: Partial<Record<PlaceId, Landmark>> = {
  hamburg: { name: 'Elbphilharmonie', viewBox: '206 4 296 406', width: 75, height: 103, svg: elbphilharmonie() },
  berlin: { name: 'Berliner Fernsehturm', viewBox: '-62 0 124 373', width: 49, height: 147, svg: fernsehturm() },
  'san-francisco': { name: 'Golden Gate Bridge', viewBox: '743 496 564 340', width: 196, height: 118, svg: goldenGate() },
  frankfurt: { name: 'Frankfurt skyline', viewBox: '-1 4 263 309', width: 90, height: 106, svg: frankfurtSkyline() },
  wroclaw: { name: 'Wrocław Old Town Hall', viewBox: '1124 13 334 375', width: 88, height: 99, svg: ratusz() },
  tirana: { name: 'Pyramid of Tirana', viewBox: '-314 -16 628 232', width: 138, height: 51, svg: pyramid() },
  london: { name: 'Elizabeth Tower', viewBox: '6 -18 104 403', width: 35, height: 136, svg: elizabethTower() },
};
