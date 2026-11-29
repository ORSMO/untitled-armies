(() => {
  'use strict';

  const PRESETS = new Set(['plain', 'ridge', 'woodedRidge', 'forest', 'mud', 'river', 'rocks', 'mixed']);
  const FEATURE_TYPES = new Set(['crest', 'slope', 'cover', 'ford', 'bank', 'lane']);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const smooth = (v) => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  function create(options = {}) {
    const width = Math.max(200, Number(options.width) || 1000);
    const height = Math.max(200, Number(options.height) || 600);
    const preset = PRESETS.has(options.preset) ? options.preset : 'plain';
    const seedRaw = Number(options.seed);
    const seed = Number.isFinite(seedRaw) ? ((Math.floor(seedRaw) % 50) + 50) % 50 : 0;
    const context = options.context && typeof options.context === 'object' ? options.context : null;
    const theme = String(options.theme || context?.theme || preset);
    const roadTier = clamp(Math.floor(Number(options.road) || 0), 0, 2);
    const approach = Number(options.approach) || 0;
    const bearing = Number.isFinite(context?.bearing) ? context.bearing : (approach < 0 ? -Math.PI / 2 : approach > 0 ? Math.PI / 2 : 0);
    let state = (0x9e3779b9 ^ Math.imul(seed + 1, 0x85ebca6b)) >>> 0;
    const random = () => {
      state += 0x6d2b79f5;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const jitter = (amount) => (random() * 2 - 1) * amount;
    const wx = (u) => u * width, wy = (v) => v * height;
    const zones = [], features = [], rivers = [], roads = [], crossings = [];
    let nextId = 0;
    function smoothPath(anchors, pointsPerSegment = 8) {
      const path = [];
      for (let i = 0; i < anchors.length - 1; i++) {
        const a = anchors[Math.max(0, i - 1)], b = anchors[i], c = anchors[i + 1], d = anchors[Math.min(anchors.length - 1, i + 2)];
        for (let j = 0; j < pointsPerSegment; j++) {
          const t = j / pointsPerSegment, t2 = t * t, t3 = t2 * t;
          const curve = (p0, p1, p2, p3) => .5 * ((2 * p1) + (-p0 + p2) * t +
            (2*p0 - 5*p1 + 4*p2 - p3) * t2 + (-p0 + 3*p1 - 3*p2 + p3) * t3);
          path.push({ x: wx(curve(a.x,b.x,c.x,d.x)), y: wy(curve(a.y,b.y,c.y,d.y)) });
        }
      }
      const last = anchors[anchors.length - 1];
      path.push({ x: wx(last.x), y: wy(last.y) });
      return path;
    }
    const feature = (type, name, u, v, span = .12) => {
      if (!FEATURE_TYPES.has(type)) return null;
      const f = { id: `terrain-${seed}-${nextId++}`, type, name,
        x: clamp(wx(u), 0, width), y: clamp(wy(v), 0, height), width: clamp(wx(span), width * .025, width * .8) };
      features.push(f); return f;
    };
    function addZone(kind, u, v, ru, rv, strength = 1) {
      const z = { kind, x: clamp(wx(u), 0, width), y: clamp(wy(v), 0, height),
        rx: clamp(wx(ru), width * .006, width * .8), ry: clamp(wy(rv), height * .006, height * .8),
        strength: clamp(strength, .15, 1) };
      zones.push(z); return z;
    }
    function pair(kind, u, v, ru, rv, strength = 1) {
      addZone(kind, u, v, ru, rv, strength);
      addZone(kind, 1 - u, v, ru, rv, strength);
    }

    // Seeded value noise gives the macro terrain a continuous, non-tiled surface.
    function lattice(ix, iy, salt = 0) {
      let n = (Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263) + Math.imul(seed + salt + 1, 1442695041)) | 0;
      n = Math.imul(n ^ (n >>> 13), 1274126177);
      return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
    }
    function valueNoise(x, y, frequency, salt) {
      const px = x * frequency, py = y * frequency;
      const x0 = Math.floor(px), y0 = Math.floor(py), tx = smooth(px - x0), ty = smooth(py - y0);
      const a = lattice(x0, y0, salt), b = lattice(x0 + 1, y0, salt);
      const c = lattice(x0, y0 + 1, salt), d = lattice(x0 + 1, y0 + 1, salt);
      return (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty;
    }

    // Context locations are north-up in source space and rotated about their center.
    const csize = Math.max(0, Math.floor(Number(context?.size) || 0));
    const cells = Array.isArray(context?.cells) ? context.cells : [];
    // Context is north-up; rotate it opposite the party bearing so its travel axis
    // lands in the battle's west-to-east frame. Use one scale on both source axes.
    const angle = -bearing;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const contextSpan = Math.max(100, Number(context?.span) || Math.min(width, height));
    const separation = Number(context?.separation);
    const fit = Number.isFinite(separation) && separation > 0
      ? width * .44 / Math.max(separation, 120)
      : Math.min(1, width / (contextSpan * (Math.abs(cos) + Math.abs(sin))),
        height / (contextSpan * (Math.abs(cos) + Math.abs(sin))));
    const rotateNormalized = (u, v) => {
      const x = (u - .5) * contextSpan, y = (v - .5) * contextSpan;
      return { x: width / 2 + (x * cos - y * sin) * fit,
        y: height / 2 + (x * sin + y * cos) * fit };
    };
    const toNormalized = (point) => {
      if (!point || !Number.isFinite(Number(point.x)) || !Number.isFinite(Number(point.y))) return null;
      let u = Number(point.x), v = Number(point.y);
      if (context?.pathSpace === 'world') { u /= width; v /= height; }
      else if (context?.pathSpace === 'grid' && csize > 1) { u /= csize - 1; v /= csize - 1; }
      return { u, v };
    };
    const toWorld = (point) => {
      const uv = toNormalized(point); if (!uv) return null;
      return rotateNormalized(uv.u, uv.v);
    };
    const asPolylines = (value) => {
      if (!Array.isArray(value) || !value.length) return [];
      const paths = Array.isArray(value[0]) ? value : [value];
      return paths.map(path => path.map(toWorld).filter(Boolean)).filter(path => path.length >= 2);
    };
    rivers.push(...asPolylines(context?.rivers));
    roads.push(...asPolylines(context?.roads));
    if (Array.isArray(context?.crossings)) for (const p of context.crossings) {
      const world = toWorld(p);
      if (world && world.x >= 0 && world.x <= width && world.y >= 0 && world.y <= height) crossings.push(world);
    }
    const contextCrossingCount = crossings.length;
    const flatCellList = csize > 1 && cells.length === csize * csize &&
      cells.every(cell => Array.isArray(cell) && !Array.isArray(cell[0]));
    const climateValues = flatCellList ? cells : cells.flatMap(row =>
      Array.isArray(row) ? row.map(cell => Array.isArray(cell) ? cell : null).filter(Boolean) : []);
    const maxElevation = Math.max(0, ...climateValues.map(cell => Number(cell[0]) || 0));
    const maxMoisture = Math.max(0, ...climateValues.map(cell => Number(cell[1]) || 0));
    const elevDiv = maxElevation > 20 ? 100 : maxElevation > 2 ? 10 : 1;
    const moistureDiv = maxMoisture > 10 ? 100 : maxMoisture > 1 ? 3 : 1;
    const sampleContext = (u, v) => {
      if (csize < 2 || climateValues.length < csize * csize) return null;
      const wxp = (u - .5) * width, wyp = (v - .5) * height;
      const sourceX = ((wxp * cos + wyp * sin) / fit / contextSpan) + .5;
      const sourceY = ((-wxp * sin + wyp * cos) / fit / contextSpan) + .5;
      if (sourceX < 0 || sourceX > 1 || sourceY < 0 || sourceY > 1) return null;
      const gx = sourceX * (csize - 1), gy = sourceY * (csize - 1);
      const x0 = Math.floor(gx), y0 = Math.floor(gy), x1 = Math.min(csize - 1, x0 + 1), y1 = Math.min(csize - 1, y0 + 1);
      const tx = smooth(gx - x0), ty = smooth(gy - y0);
      const at = (x, y) => climateValues[y * csize + x] || [0, 0, '', 0];
      const a = at(x0, y0), b = at(x1, y0), c = at(x0, y1), d = at(x1, y1);
      const lerp = (p, q, t) => p + (q - p) * t;
      const bilerp = index => lerp(lerp(Number(a[index]) || 0, Number(b[index]) || 0, tx),
        lerp(Number(c[index]) || 0, Number(d[index]) || 0, tx), ty);
      const weightedKinds = [[a[2], (1-tx)*(1-ty)], [b[2], tx*(1-ty)],
        [c[2], (1-tx)*ty], [d[2], tx*ty]];
      return { elevation: clamp(bilerp(0) / elevDiv, 0, 1), moisture: clamp(bilerp(1) / moistureDiv, 0, 1),
        weightedKinds, road: clamp(bilerp(3) / 2, 0, 1) };
    };

    // Landmark layout: wooded ridge is the showcase; other named presets keep their identity.
    const hillStrength = (.78 + random() * .2);
    const variantRidge = preset === 'ridge' || preset === 'woodedRidge';
    const ridgeSpine = [];
    if (preset === 'plain') {
      pair('hill', .22, .28 + jitter(.035), .08, .1, .4 + random() * .16);
      pair('hill', .23, .72 + jitter(.035), .09, .1, .38 + random() * .15);
      feature('lane', 'Open central ground', .5, .5, .3);
    } else if (variantRidge) {
      // A broken north-south ridge creates two natural west-east approaches.
      const bend = jitter(.025);
      const spinePoints = [[0,.49+bend],[.13,.52+bend],[.25,.54+bend],[.35,.5+bend*.5],
        [.49,.53-bend*.45],[.63,.49-bend*.3],[.76,.47+bend*.7],[.9,.51+bend],[1,.5+bend*.6]];
      for (const [v, u] of spinePoints) {
        ridgeSpine.push({x:wx(u),y:wy(v)});
      }
      if (preset === 'ridge') {
        for (const [v, u, ry] of [[.18, .49 + bend, .13], [.47, .53 - bend * .45, .17], [.83, .48 + bend * .7, .12]]) {
          addZone('hill', u, v + jitter(.012), .112 + random() * .018, ry, hillStrength);
        }
      }
      // One continuous named spine, with visible shoulder and saddle markers.
      feature('crest', 'Winding ridge', .52 + bend * .4, .48, .22);
      feature('slope', 'Western ridge shoulder', .39 + bend, .51, .16);
      feature('slope', 'Eastern ridge shoulder', .64 + bend, .58, .16);
      for (const v of [.345, .655]) {
        const u = .5 + bend * (v - .5) * 1.5;
        if (v < .5) feature('lane', 'North ridge pass', u, v, .13);
        else feature('lane', 'South ridge pass', u, v, .13);
      }
      addZone('rock', .155, .47, .034, .055, .88);
      addZone('rock', .91, .61, .028, .048, .77);
      feature('cover', 'Rocky western flank', .155, .47, .12);
      feature('cover', 'Rocky eastern flank', .91, .61, .12);
    } else if (preset === 'forest') {
      for (const v of [.23, .5, .77]) {
        pair('forest', .19 + random() * .04, v + jitter(.025), .115, .12, .88);
        pair('hill', .34, v + .04, .06, .07, .32);
        feature('cover', 'Old woodland', .2, v, .19);
      }
      feature('lane', 'Forest clearing', .5, .5, .22);
    } else if (preset === 'mud') {
      addZone('mud', .5, .5, .29, .32, .82);
      pair('mud', .23, .27, .1, .1, .6); pair('mud', .23, .73, .1, .1, .6);
      pair('hill', .16, .5, .055, .15, .4);
      feature('lane', 'Firm western shoulder', .15, .5, .18);
      feature('lane', 'Firm eastern shoulder', .85, .5, .18);
    } else if (preset === 'river') {
      // A continuous central stream is crossed only at marked shallow fords.
      if (!rivers.length && !(context && csize > 1)) {
        const u = .5 + jitter(.025);
        rivers.push(smoothPath(Array.from({ length: 7 }, (_, i) => ({
          x: u + Math.sin(i * .52 + seed) * .027, y: i / 6
        })), 8));
      }
      if (rivers.length && !(context && csize > 1)) {
        feature('bank', 'Western river bank', .4, .5, .16);
        feature('bank', 'Eastern river bank', .6, .5, .16);
        for (const v of [.33, .68]) {
          const center = rivers[0][Math.round(v * (rivers[0].length - 1))];
          const u = center.x / width;
          addZone('ford', u, v, .12, .045, 1);
          const p = { x: wx(u), y: wy(v) }; crossings.push(p);
          feature('ford', 'Shallow ford', u, v, .23);
          feature('lane', 'Ford approach', u, v, .3);
        }
      }
    } else if (preset === 'rocks') {
      for (const v of [.14, .5, .86]) {
        pair('rock', .115 + random() * .02, v + jitter(.02), .035, .06, .88);
        pair('hill', .31, v, .055, .065, .36);
      }
      feature('lane', 'Open center', .5, .5, .24);
    } else { // mixed
      pair('hill', .23, .5, .09, .18, .62);
      pair('forest', .15, .25, .065, .085, .78); pair('forest', .15, .75, .065, .085, .78);
      pair('mud', .33, .25, .065, .08, .5); pair('mud', .33, .75, .065, .08, .5);
      pair('rock', .12, .5, .03, .05, .8);
      feature('crest', 'Twin high ground', .23, .5, .16);
      feature('lane', 'Central approach', .5, .5, .25);
    }

    // Campaign river crossings are tactical ground at supplied creek locations.
    for (let i = 0; i < contextCrossingCount; i++) {
      const p = crossings[i], u = p.x / width, v = p.y / height;
      addZone('ford', u, v, .075, .042, 1);
      feature('ford', 'Campaign crossing', u, v, .16);
      feature('bank', 'Crossing bank', clamp(u - .09, .05, .95), v, .14);
      feature('bank', 'Crossing bank', clamp(u + .09, .05, .95), v, .14);
    }

    if (preset === 'woodedRidge' && !(context && csize > 1)) {
      // The central creek bends between the armies and meets the single main road.
      const creek = smoothPath([{x:.56,y:0},{x:.59,y:.18},{x:.56,y:.35},
        {x:.62,y:.56},{x:.58,y:.79},{x:.6,y:1}], 8);
      rivers.push(creek);
      addZone('ford', .56, .35, .075, .045, .96);
      crossings.push({x:wx(.56),y:wy(.35)});
      feature('ford', 'Ridge road ford', .56, .35, .15);
      roads.push(smoothPath([{x:0,y:.4},{x:.2,y:.37},{x:.4,y:.35},
        {x:.56,y:.35},{x:.78,y:.38},{x:1,y:.42}], 8));
      feature('lane', 'Winding ridge road', .49, .36, .28);
    }

    if (!roads.length && !(context && csize > 1) && (roadTier > 0 || ['woodedRidge', 'ridge', 'forest', 'mixed'].includes(preset))) {
      const centerV = preset === 'ridge' ? .34 : .49;
      roads.push(smoothPath([{x:0,y:centerV + jitter(.012)},{x:.25,y:centerV + jitter(.02)},
        {x:.5,y:centerV + jitter(.025)},{x:.76,y:centerV + jitter(.02)},
        {x:1,y:centerV + jitter(.012)}], 8));
    }
    if (!rivers.length && Array.isArray(context?.rivers)) rivers.push(...asPolylines(context.rivers));
    if (Number.isFinite(Number(context?.roadTier))) {
      // Context paths are supplied as normalized world coordinates and rotated with the tile.
    }

    const rocks = zones.filter(z => z.kind === 'rock').map((z, i) => ({
      id: `rock-${seed}-${i}`, kind: 'rock', x: z.x, y: z.y, rx: z.rx, ry: z.ry,
      height: 18 + random() * 10, variant: i % 3
    }));
    const riverWidth = Math.min(width, height) * (preset === 'woodedRidge' ? .018 : .055);
    const roadWidth = Math.min(width, height) * (roadTier > 1 ? .024 : roadTier ? .018 : .012);
    const pathDistance = (x, y, paths) => {
      let bestSquared = Infinity;
      for (const line of paths) {
        for (let i = 1; i < line.length; i++) {
          const a = line[i - 1], b = line[i], dx = b.x - a.x, dy = b.y - a.y;
          const len2 = dx * dx + dy * dy;
          const t = len2 ? clamp(((x - a.x) * dx + (y - a.y) * dy) / len2, 0, 1) : 0;
          const px = x - a.x - dx * t, py = y - a.y - dy * t;
          bestSquared = Math.min(bestSquared, px * px + py * py);
        }
      }
      return Math.sqrt(bestSquared);
    };
    const stroke = (d, radius, feather) => 1 - smooth((d - radius) / Math.max(1, feather));
    function zoneStrength(z, x, y) {
      const dx = (x - z.x) / z.rx, dy = (y - z.y) / z.ry;
      const d2 = dx * dx + dy * dy;
      return d2 >= 1 ? 0 : Math.pow(1 - d2, 2) * (z.strength || 1);
    }
    const kindValue = (kind, test) => test.some(word => kind.includes(word));
    function groundBase(x, y) {
      const u = x / width, v = y / height;
      const ctx = sampleContext(u, v);
      const kinds = [ctx?.kind || ''];
      let elevation = ctx?.elevation || 0, moisture = ctx?.moisture || 0;
      let forest = 0, mud = 0, water = 0, ford = 0;
      for (const z of zones) {
        const value = zoneStrength(z, x, y);
        if (z.kind === 'hill') elevation = Math.max(elevation, value * 1.72);
        else if (z.kind === 'forest') forest = 1 - (1 - forest) * (1 - value);
        else if (z.kind === 'mud') mud = Math.max(mud, value);
        else if (z.kind === 'water') water = Math.max(water, value);
        else if (z.kind === 'ford') ford = Math.max(ford, value);
        else if (z.kind === 'rock') elevation = Math.max(elevation, value * .8);
      }
      if (preset === 'woodedRidge' && ridgeSpine.length > 1) {
        const ridgeDistance = pathDistance(x, y, [ridgeSpine]);
        const ridgeWidth = Math.min(width, height) * .115;
        const ridgeCore = Math.exp(-.5 * (ridgeDistance / ridgeWidth) ** 2);
        const passNorth = Math.exp(-.5 * ((v - .345) / .047) ** 2);
        const passSouth = Math.exp(-.5 * ((v - .655) / .052) ** 2);
        const saddle = clamp(1 - .68 * passNorth - .58 * passSouth, .25, 1);
        elevation = Math.max(elevation, ridgeCore * (1.18 + .13 * valueNoise(u, v, 2.2, 83)) * saddle);
      }
      const n1 = valueNoise(u, v, 3.1, 7) - .5, n2 = valueNoise(u, v, 8.5, 19) - .5;
      elevation = clamp(elevation + n1 * .16 + n2 * .055, 0, 2);
      const riverDistance = pathDistance(x, y, rivers), roadDistance = pathDistance(x, y, roads);
      const stream = rivers.length ? stroke(riverDistance, riverWidth, riverWidth * .72) : 0;
      water = Math.max(water, stream);
      const roadValue = roads.length ? stroke(roadDistance, roadWidth, roadWidth * 1.3) : 0;
      const kindWeight = tests => ctx?.weightedKinds?.reduce((sum, item) =>
        sum + (kindValue(String(item[0] || '').toLowerCase(), tests) ? item[1] : 0), 0) || 0;
      forest = Math.max(forest, kindWeight(['forest','wood','taiga','jungle']) * .72);
      mud = Math.max(mud, kindWeight(['marsh','swamp','bog','wetland']) * .8);
      if (!rivers.length) water = Math.max(water, kindWeight(['river','water','lake']) * .72);
      elevation = Math.max(elevation, kindWeight(['hill','mountain','ridge','highland']) * .82);
      const broadTemp = 1 - v;
      const climateForest = ['woodedRidge','forest','mixed'].includes(preset) ? .12 + .14 * valueNoise(u, v, 2.6, 31) : .025;
      forest = Math.max(forest, climateForest + (moisture * .32));
      forest = clamp(forest + (valueNoise(u, v, 4.5, 53) - .52) * .14, 0, 1);
      const naturalWet = preset === 'mud' ? .34 : preset === 'river' ? .08 : .045;
      mud = Math.max(mud, naturalWet + moisture * .28 + Math.max(0, .42 - elevation) * .08);
      mud *= 1 - roadValue * .55;
      const bank = rivers.length ? stroke(riverDistance, riverWidth * 1.1, riverWidth * 2.5) * (1 - stream) : 0;
      mud = clamp(mud + bank * .24, 0, 1);
      for (const z of zones) if (z.kind === 'ford') ford = Math.max(ford, zoneStrength(z, x, y));
      ford = clamp(ford, 0, 1);
      water = clamp(water * (1 - ford * .985), 0, 1);
      const featureNoise = (valueNoise(u, v, 3.8, 101) - .5) * .08;
      return { elevation: clamp(elevation, 0, 2), forest, mud: clamp(mud + featureNoise, 0, 1),
        water, ford, road: clamp(Math.max(roadValue * (.7 + roadTier * .15), (ctx?.road || 0) * .75), 0, 1), riverDistance };
    }
    function materialAt(x, y) {
      x = clamp(Number(x) || 0, 0, width); y = clamp(Number(y) || 0, 0, height);
      const material = groundBase(x, y);
      delete material.riverDistance;
      return material;
    }
    function sample(x, y) {
      x = clamp(Number(x) || 0, 0, width); y = clamp(Number(y) || 0, 0, height);
      const center = groundBase(x, y), step = Math.max(2, Math.min(width, height) * .006);
      const dx = (groundBase(clamp(x + step, 0, width), y).elevation - groundBase(clamp(x - step, 0, width), y).elevation) / (2 * step);
      const dy = (groundBase(x, clamp(y + step, 0, height)).elevation - groundBase(x, clamp(y - step, 0, height)).elevation) / (2 * step);
      center.slope = clamp(Math.hypot(dx * width, dy * height) / 1.6, 0, 1);
      delete center.riverDistance;
      return center;
    }

    // Guaranteed, deterministic stands of trees live on wooded slopes and edges,
    // outside generous initial staging ellipses. Canopies never become movement blockers.
    const trees = [];
    const desiredTrees = preset === 'woodedRidge' ? 44 : preset === 'forest' ? 42 : preset === 'mixed' ? 34 : 28;
    const groves = preset === 'woodedRidge'
      ? [[.13,.16],[.29,.19],[.43,.24],[.64,.17],[.84,.29],[.16,.78],[.39,.86],[.61,.82],[.86,.73],[.19,.42]]
      : preset === 'forest' ? [[.16,.2],[.84,.22],[.14,.78],[.86,.8],[.2,.49],[.8,.52]]
      : [[.12,.2],[.88,.2],[.12,.8],[.88,.8],[.18,.35],[.82,.68]];
    const spawnSafe = (u, v, radius = 0) => {
      for (const sx of [.30,.74]) {
        if (Math.abs(u - sx) < .13 + radius && Math.abs(v - .51) < .27 + radius) return false;
      }
      return true;
    };
    const treeFits = (x, y, rx, ry) => trees.every(tree =>
      Math.hypot((x - tree.x) / (rx + tree.rx + 5), (y - tree.y) / (ry + tree.ry + 5)) >= 1 &&
      Math.hypot(x - tree.x, y - tree.y) >= Math.min(rx, ry) + Math.min(tree.rx, tree.ry) + 5) &&
      rocks.every(rock => Math.hypot((x - rock.x) / (rx + rock.rx + 8),
        (y - rock.y) / (ry + rock.ry + 8)) >= 1 &&
        Math.hypot(x - rock.x, y - rock.y) >= Math.min(rx, ry) + Math.min(rock.rx, rock.ry) + 8);
    let attempts = 0;
    while (trees.length < desiredTrees && attempts++ < 4000) {
      const grove = groves[Math.floor(random() * groves.length)];
      const u = clamp(grove[0] + jitter(.075), .075, .925);
      const v = clamp(grove[1] + jitter(.085), .08, .92);
      if (!spawnSafe(u, v, .015)) continue;
      const x = wx(u), y = wy(v), ground = groundBase(x, y);
      if (ground.water > .26 || ground.road > .5) continue;
      const rx = 6 + random() * 4, ry = 6 + random() * 4;
      if (!treeFits(x, y, rx, ry)) continue;
      const canopy = 22 + random() * 20;
      let variant = 'oak';
      if (ground.elevation > .62 || preset === 'ridge' || preset === 'woodedRidge') variant = random() < .7 ? 'pine' : 'birch';
      else if (ground.water > .08 || ground.mud > .58) variant = random() < .55 ? 'willow' : 'birch';
      else if (random() < .12) variant = 'deadwood';
      trees.push({ id: `tree-${seed}-${trees.length}`, kind: 'tree', x, y, rx, ry,
        height: 56 + random() * 8, canopy, variant });
    }
    // Sparse fallback placement ensures a healthy woodland count even on wet maps.
    for (let i = 0; trees.length < desiredTrees && i < 250; i++) {
      const u = .08 + random() * .84, v = .08 + random() * .84;
      if (!spawnSafe(u, v, .01)) continue;
      const x = wx(u), y = wy(v), ground = groundBase(x, y);
      if (ground.water > .4) continue;
      const rx = 6 + random() * 4, ry = 6 + random() * 4;
      if (!treeFits(x, y, rx, ry)) continue;
      trees.push({ id: `tree-${seed}-${trees.length}`, kind: 'tree', x, y, rx, ry,
        height: 56 + random() * 8,
        canopy: 22 + random() * 20, variant: ground.elevation > .7 ? 'pine' : 'oak' });
    }
    const obstacles = [...trees, ...rocks];
    const deployment = {
      friend: { x: wx(.30), y: wy(.51) },
      foe: { x: wx(.74), y: wy(.51) }
    };
    return { width, height, preset, seed, theme, context, bearing, approach, roadTier,
      zones, trees, rocks, obstacles, features, rivers, roads, crossings, deployment, materialAt, sample };
  }

  window.UABattleTerrain = { create };
})();
