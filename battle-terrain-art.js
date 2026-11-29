(() => {
  'use strict';

  const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));
  const lerp = (a, b, amount) => a + (b - a) * amount;
  const smooth = (value) => {
    const t = clamp(value);
    return t * t * (3 - 2 * t);
  };
  const TAU = Math.PI * 2;
  const GROUND = {
    meadow: [110, 131, 82],
    dry: [142, 129, 82],
    cold: [110, 126, 102],
    wet: [104, 123, 77],
    highland: [118, 126, 96]
  };
  const FOLIAGE = {
    oak: [[41, 65, 36], [97, 128, 65]],
    pine: [[31, 59, 47], [75, 112, 72]],
    birch: [[47, 68, 36], [125, 147, 76]],
    willow: [[38, 66, 45], [100, 132, 78]]
  };
  const brush = new Map();

  function hash(x, y, seed) {
    let value = Math.imul(x ^ seed, 0x9e3779b1) ^ Math.imul(y, 0x85ebca6b);
    value = Math.imul(value ^ (value >>> 16), 0x7feb352d);
    return ((value ^ (value >>> 15)) >>> 0) / 4294967296;
  }

  function noise(x, y, seed) {
    const a = Math.floor(x), b = Math.floor(y);
    const u = smooth(x - a), v = smooth(y - b);
    return lerp(lerp(hash(a, b, seed), hash(a + 1, b, seed), u),
      lerp(hash(a, b + 1, seed), hash(a + 1, b + 1, seed), u), v);
  }

  function rgb(color) {
    return 'rgb(' + color.map(value => Math.round(clamp(value, 0, 255))).join(',') + ')';
  }

  function blend(a, b, amount) {
    return [lerp(a[0], b[0], amount), lerp(a[1], b[1], amount), lerp(a[2], b[2], amount)];
  }

  function canvasOf(width, height, alpha = true) {
    const surface = document.createElement('canvas');
    surface.width = width;
    surface.height = height;
    return { surface, pen: surface.getContext('2d', { alpha }) };
  }

  function groundPalette(field) {
    const theme = String(field.theme || '').toLowerCase();
    if (/desert|dry|arid|steppe|scrub/.test(theme)) return GROUND.dry;
    if (/snow|cold|tundra|taiga|winter/.test(theme)) return GROUND.cold;
    if (/marsh|wet|swamp/.test(theme) || field.preset === 'mud') return GROUND.wet;
    if (/ridge|alpine|highland/.test(theme)) return GROUND.highland;
    return GROUND.meadow;
  }

  function paintRelief(pen, field, seed, width, height) {
    const step = Math.max(6.5, Math.sqrt(width * height / 106000));
    const columns = Math.ceil(width / step) + 1;
    const rows = Math.ceil(height / step) + 1;
    const dx = width / (columns - 1), dy = height / (rows - 1);
    const heightMap = new Float32Array(columns * rows);
    const channels = new Uint8Array(columns * rows * 5);
    const raster = canvasOf(columns, rows, false);
    const image = raster.pen.createImageData(columns, rows);
    const grass = groundPalette(field);
    const materialAt = (field.materialAt || field.sample).bind(field);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < columns; x++) {
        const index = y * columns + x, i = index * 5;
        const sample = materialAt(x * dx, y * dy);
        heightMap[index] = sample.elevation || 0;
        channels[i] = clamp(sample.forest || 0) * 255;
        channels[i + 1] = clamp(sample.mud || 0) * 255;
        channels[i + 2] = clamp(sample.water || 0) * 255;
        channels[i + 3] = clamp(sample.ford || 0) * 255;
        channels[i + 4] = clamp(sample.road || 0) * 255;
      }
    }
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < columns; x++) {
        const index = y * columns + x, c = index * 5, i = index * 4;
        const elevation = heightMap[index];
        const forest = channels[c] / 255, mud = channels[c + 1] / 255, water = channels[c + 2] / 255;
        const ford = channels[c + 3] / 255, road = channels[c + 4] / 255;
        const wx = x * dx, wy = y * dy;
        const soil = noise(wx / 235, wy / 205, seed);
        const grain = noise(wx / 44, wy / 49, seed + 81);
        const grit = hash(x, y, seed + 17) - .5;
        const gradientX = heightMap[y * columns + Math.min(x + 1, columns - 1)] -
          heightMap[y * columns + Math.max(x - 1, 0)];
        const gradientY = heightMap[Math.min(y + 1, rows - 1) * columns + x] -
          heightMap[Math.max(y - 1, 0) * columns + x];
        const slope = clamp(Math.hypot(gradientX, gradientY) * 5);
        const light = clamp((gradientX * .65 + gradientY) * 5.8, -1, 1);
        const climate = 18 * (soil - .5) + 13 * (grain - .5) + 5 * grit;
        let color = [grass[0] + climate * 1.2, grass[1] + climate, grass[2] + climate * .53];
        color = blend(color, [153, 151, 122], smooth((elevation + grain * .16 - .95) / .85) * .87);
        color = blend(color, [48, 72, 48], smooth(forest * 1.34) * .88);
        color = blend(color, [100 + grain * 15, 78 + grain * 13, 56 + soil * 10], smooth(mud * 1.25) * .98);
        color = blend(color, [168 + climate, 141 + climate * .7, 95 + climate * .45], smooth((road - .13) / .87) * .82);
        color = blend(color, [151, 143, 105], smooth(ford * 1.35) * .83);
        const shaded = 1 + light * .35 + elevation * .045 - slope * .055;
        const wet = smooth(water * 1.65 + ford * .36);
        const current = noise(wx / 17, wy / 75, seed + 73);
        const waterColor = blend([49 + grain * 14, 91 + current * 13, 103 + current * 11],
          [117 + grain * 17, 145 + current * 11, 127 + grain * 10],
          clamp(1 - water * 1.42 + ford * .28));
        image.data[i] = lerp(color[0] * shaded, waterColor[0], wet);
        image.data[i + 1] = lerp(color[1] * shaded, waterColor[1], wet);
        image.data[i + 2] = lerp(color[2] * shaded, waterColor[2], wet);
        image.data[i + 3] = 255;
      }
    }
    raster.pen.putImageData(image, 0, 0);
    pen.drawImage(raster.surface, 0, 0, width, height);
    return (x, y) => {
      const index = clamp(Math.round(y / dy), 0, rows - 1) * columns + clamp(Math.round(x / dx), 0, columns - 1);
      const i = index * 5;
      return {
        elevation: heightMap[index], forest: channels[i] / 255, mud: channels[i + 1] / 255,
        water: channels[i + 2] / 255, ford: channels[i + 3] / 255, road: channels[i + 4] / 255
      };
    };
  }

  function linesOf(polylines) {
    const lines = [];
    for (const path of polylines || []) {
      for (let index = 1; index < path.length; index++) {
        const start = path[index - 1], end = path[index];
        const dx = end.x - start.x, dy = end.y - start.y;
        const length = dx * dx + dy * dy;
        if (length > 0) lines.push({ x: start.x, y: start.y, dx, dy, length });
      }
    }
    return lines;
  }

  function nearestLine(lines, x, y) {
    let nearest = null, distance = Infinity;
    for (const line of lines) {
      const dx = x - line.x, dy = y - line.y;
      const progress = clamp((dx * line.dx + dy * line.dy) / line.length);
      const gap = (dx - line.dx * progress) ** 2 + (dy - line.dy * progress) ** 2;
      if (gap < distance) {
        distance = gap;
        nearest = line;
      }
    }
    return nearest;
  }

  function paintBrushstrokes(pen, field, materialAt, seed, width, height) {
    const marks = [
      ['#283f2b55', 1.3], ['#e4d29375', 1.1], ['#668150aa', 1.1], ['#39332669', 1.4],
      ['#e5cf9c74', 1.35], ['#ceeee57a', 1.65], ['#1b586b72', 1.35], ['#c0ab6482', 1.5],
      ['#345e41b5', 1.7], ['#b1be716e', 1.25], ['#dfd0af78', 1.3], ['#776a4f84', 1.5]
    ].map(([color, weight]) => ({ color, weight, path: new Path2D() }));
    const watercourses = linesOf(field.rivers), tracks = linesOf(field.roads);
    const step = Math.max(10, Math.sqrt(width * height / 21000));
    const line = (layer, x, y, dx, dy) => {
      const p = marks[layer].path;
      p.moveTo(x, y);
      p.lineTo(x + dx, y + dy);
    };
    for (let row = 0; row * step < height; row++) {
      for (let col = 0; col * step < width; col++) {
        const micro = hash(col, row, seed + 44);
        const x = (col + .04 + .92 * hash(col, row, seed + 8)) * step;
        const y = (row + .04 + .92 * hash(col, row, seed + 19)) * step;
        const t = materialAt(x, y);
        const local = noise(x / 110, y / 92, seed + 651);
        const turn = hash(col, row, seed + 233) - .5;
        if (t.water > .28 || t.ford > .45) {
          if (micro < .36) continue;
          const flow = nearestLine(watercourses, x, y);
          const angle = flow ? Math.atan2(flow.dy, flow.dx) : .8;
          const length = 5 + micro * (t.water > .67 ? 15 : 9);
          const vx = Math.cos(angle), vy = Math.sin(angle);
          line(micro > .80 ? 5 : 6, x, y, vx * length, vy * length);
          if (micro > .94) line(5, x + 5, y + 4, vx * (length + 4), vy * (length + 4));
        } else if ((t.water > .035 || t.mud > .65) && t.road < .3 && micro + local > 1.07) {
          for (let stalk = -1; stalk <= 1; stalk++) {
            const height = 7 + local * 10 + stalk * turn * 4;
            line(8, x + stalk * 2, y, stalk * 4 + turn * 4, -height);
            line(7, x + stalk * 6 + turn * 4, y - height, turn * 2, -3);
          }
        } else if (t.road > .35) {
          if (micro < .30) continue;
          const track = nearestLine(tracks, x, y);
          const angle = track ? Math.atan2(track.dy, track.dx) : turn;
          const length = 4 + micro * 6;
          line(micro > .71 ? 4 : 11, x, y, Math.cos(angle) * length, Math.sin(angle) * length);
        } else if (t.forest > .4 || t.mud > .52 || t.elevation > 1.25) {
          if (micro < .28) continue;
          line(t.elevation > 1.25 && micro > .62 ? 10 : micro > .87 ? 4 : 3,
            x, y, 3 + micro * 8, -2 + turn * 8);
        } else if (micro > .42) {
          const seedHead = t.forest < .18 && t.mud < .24 && local > .54 && micro > .78;
          const height = (4 + micro * 4) * (seedHead ? 1.7 : 1);
          line(seedHead ? 7 : micro > .74 ? 1 : 2, x, y, turn * 5 - 1.5, -height);
          line(0, x - 1.5, y + .7, 4 + turn * 3, -1);
          if (seedHead || micro > .89) line(seedHead ? 9 : 2, x + 2, y, turn * 5 + 4, -height * .8);
          if (seedHead) line(1, x + turn * 5 - 1.5, y - height, 2, -3);
        }
      }
    }
    pen.lineCap = 'round';
    for (const mark of marks) {
      pen.strokeStyle = mark.color;
      pen.lineWidth = mark.weight;
      pen.stroke(mark.path);
    }
  }

  function polygon(pen, points, color) {
    pen.fillStyle = color;
    pen.beginPath();
    pen.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) pen.lineTo(points[i][0], points[i][1]);
    pen.closePath();
    pen.fill();
  }

  function paintRock(pen, rock, seed, index) {
    const { x, y, rx, ry } = rock;
    const height = Math.min(Math.max(0, rock.height || 16), ry * 1.12);
    const edges = 8 + Math.floor(hash(index, 7, seed) * 3);
    const footprint = [], upper = [];
    for (let i = 0; i < edges; i++) {
      const angle = i * TAU / edges + (hash(index, i + 23, seed) - .5) * .28;
      const scale = .83 + hash(index, i, seed) * .25;
      const dx = Math.cos(angle) * rx * scale, dy = Math.sin(angle) * ry * scale;
      const shelf = .56 + hash(index, i + 151, seed) * .18;
      footprint.push([x + dx, y + dy]);
      upper.push([x - rx * .06 + dx * shelf, y - height * .27 + dy * shelf]);
    }
    polygon(pen, footprint.map(([a, b]) => [a + height * .36, b + height * .31]), '#18281d70');
    polygon(pen, footprint, '#4e5247');
    for (let i = 0; i < edges; i++) {
      const next = (i + 1) % edges, a = footprint[i], b = footprint[next];
      const amount = hash(index, i + 85, seed);
      const south = ((a[1] + b[1]) * .5 - y) / ry;
      const east = ((a[0] + b[0]) * .5 - x) / rx;
      const lit = clamp(.44 - south * .34 - east * .15 + amount * .26);
      polygon(pen, [a, b, upper[next], upper[i]], rgb(blend([61, 64, 57], [147, 142, 123], lit)));
    }
    const tint = hash(index, 97, seed) * .3;
    pen.save();
    polygon(pen, upper, rgb(blend([133, 130, 114], [167, 162, 141], tint)));
    pen.clip();
    const variation = Math.min(90, Math.ceil(rx * ry / 44));
    for (let i = 0; i < variation; i++) {
      const px = x + (hash(i, 31 + index, seed) - .5) * rx * 1.68;
      const py = y - height * .24 + (hash(i, 97 + index, seed) - .5) * ry * 1.68;
      const amount = hash(i, index, seed + 17), size = 1.3 + amount * 3.4;
      polygon(pen, [[px, py], [px + size * 2, py - size * .33],
        [px + size * .65, py + size * .84]], amount > .64 ? '#d1c7a96d' : '#6d73526a');
    }
    pen.lineCap = 'round';
    for (let line = 0; line < 3; line++) {
      const ledge = y - height * .3 + (line - 1) * ry * .31;
      const offset = hash(line, index, seed + 61);
      pen.strokeStyle = ['#5d605b8f', '#d3c8a986', '#767a5a65'][line];
      pen.lineWidth = 1.2 + offset * 1.15;
      pen.beginPath();
      pen.moveTo(x - rx, ledge + ry * .24);
      pen.lineTo(x - rx * .37, ledge - ry * offset * .32);
      pen.lineTo(x + rx * .03, ledge + ry * (offset - .2) * .36);
      pen.lineTo(x + rx * .84, ledge - ry * .20);
      pen.stroke();
    }
    pen.restore();
  }

  function lobes(pen, x, y, rx, ry, seed, shape = 10) {
    const points = [];
    for (let i = 0; i < shape; i++) {
      const angle = i / shape * TAU;
      const scale = .76 + hash(i, 3, seed) * .31;
      points.push([x + Math.cos(angle) * rx * scale, y + Math.sin(angle) * ry * scale]);
    }
    const midpoint = (a, b) => [(a[0] + b[0]) * .5, (a[1] + b[1]) * .5];
    pen.beginPath();
    pen.moveTo(...midpoint(points.at(-1), points[0]));
    for (let i = 0; i < shape; i++) pen.quadraticCurveTo(...points[i], ...midpoint(points[i], points[(i + 1) % shape]));
    pen.closePath();
  }

  function treeSprite(variant, pattern) {
    const key = variant + ':' + pattern;
    if (brush.has(key)) return brush.get(key);
    const { surface, pen } = canvasOf(112, 112);
    const seed = pattern * 173 + variant.length * 947;
    pen.translate(56, 56);
    if (variant === 'deadwood') {
      pen.lineCap = 'round';
      for (let i = 0; i < 5; i++) {
        const angle = i * 1.31 + hash(i, 9, seed) * .65;
        const x = Math.cos(angle), y = Math.sin(angle);
        const length = 30 + 20 * hash(i, 2, seed);
        pen.strokeStyle = i % 2 ? '#6b6144' : '#9b865f';
        pen.lineWidth = 4 - i * .5;
        pen.beginPath();pen.moveTo(0, 4);
        pen.lineTo(x * length * .41, y * length * .45);
        pen.lineTo(x * length, y * length);
        pen.moveTo(x * length * .51, y * length * .55);
        pen.lineTo(x * length * .76 - y * 8, y * length * .62 + x * 8);
        pen.stroke();
      }
    } else {
      const [shade, sunlight] = FOLIAGE[variant] || FOLIAGE.oak;
      const pine = variant === 'pine';
      const crownX = pine ? 39 : variant === 'willow' ? 53 : 51;
      const crownY = pine ? 53 : variant === 'birch' ? 44 : 49;
      lobes(pen, 0, 0, crownX, crownY, seed, pine ? 16 : 12);
      pen.fillStyle = rgb(shade);
      pen.fill();
      pen.save();pen.clip();
      const count = pine ? 20 : 15;
      for (let i = 0; i < count; i++) {
        const angle = i * 2.39996 + hash(i, 15, seed);
        const spread = Math.sqrt((i + .5) / count) * (pine ? .84 : .90);
        const x = Math.cos(angle) * crownX * spread, y = Math.sin(angle) * crownY * spread;
        const radius = 12 + hash(i, 17, seed) * 16;
        const light = clamp(.56 - (x + y) / 143 + hash(i, 11, seed) * .21);
        lobes(pen, x, y, radius, radius * (pine ? .58 : .79), seed + i * 71, pine ? 8 : 10);
        pen.fillStyle = rgb(blend(shade, sunlight, light));
        pen.fill();
      }
      for (let i = 0; i < 114; i++) {
        const x = (hash(i, 31, seed) - .5) * 98, y = (hash(i, 32, seed) - .5) * 98;
        const amount = hash(i, 33, seed), size = 1.2 + amount * 3;
        const light = clamp(.52 - (x + y) / 166 + amount * .42);
        pen.globalAlpha = .42 + amount * .41;
        polygon(pen, [[x, y], [x + size * 1.32, y - size * .54], [x + size * 1.9, y + size * .1],
          [x + size * .53, y + size * .65]], rgb(blend(shade, sunlight, light)));
      }
      pen.restore();
    }
    brush.set(key, surface);
    return surface;
  }

  function prepTree(tree, index, seed) {
    const variant = tree.variant || 'oak';
    const radius = Math.max(12, tree.canopy || tree.rx * 3.6);
    const height = Math.max(5, tree.height || radius);
    const crown = 2.25 * radius;
    const x = tree.x - height * .04, y = tree.y - height * .22;
    return {
      tree, size: crown, x, y, radius,
      sprite: treeSprite(variant, Math.floor(hash(index, 71, seed) * 6)),
      variant
    };
  }

  function paintTrunk(pen, crown) {
    const { tree, radius, variant } = crown;
    const { x, y, rx, ry } = tree;
    const height = tree.height || radius;
    const shadeX = x + height * .36, shadeY = y + height * .23;
    lobes(pen, shadeX, shadeY, radius * 1.04, radius * .61, Math.floor(x + y), 12);
    pen.fillStyle = variant === 'deadwood' ? '#14291b31' : '#172f224e';
    pen.fill();
    const branch = Math.min(radius * .67, height * .32);
    polygon(pen, [[x - rx * .92, y + ry * .58], [x - rx * .56, y - branch], [x + rx * .39, y - branch * 1.12],
      [x + rx * .82, y + ry * .39], [x + rx * .36, y + ry * .78]], variant === 'birch' ? '#655a44' : '#473727');
    polygon(pen, [[x - rx * .64, y + ry * .41], [x - rx * .50, y - branch], [x - rx * .09, y - branch],
      [x - rx * .17, y + ry * .39]], variant === 'birch' ? '#d1c1a0' : '#9e8055');
  }

  function paintCrown(pen, crown, opacity = 1) {
    const half = crown.size * .5;
    pen.globalAlpha = opacity;
    pen.drawImage(crown.sprite, crown.x - half, crown.y - half, crown.size, crown.size);
  }

  function crownOpacity(crown, units) {
    let nearest = Infinity;
    const edge = crown.radius + 22;
    for (const unit of units) {
      if (unit.dead || Math.abs(unit.x - crown.x) > edge || Math.abs(unit.y - crown.y) > edge) continue;
      const distance = (unit.x - crown.x) ** 2 + (unit.y - crown.y) ** 2;
      nearest = Math.min(nearest, distance);
      if (nearest < (crown.radius * .64) ** 2) return .24;
    }
    return .24 + .76 * smooth((Math.sqrt(nearest) - crown.radius * .64) / (crown.radius * .54 + 17));
  }

  function create(field) {
    const { width, height } = field;
    const seed = (Number(field.seed) || 0) + 137;
    const scale = Math.min(.70, 1600 / width, 1050 / height, Math.sqrt(1280000 / (width * height)));
    const surfaceWidth = Math.max(1, Math.ceil(width * scale)), surfaceHeight = Math.max(1, Math.ceil(height * scale));
    const trees = (field.trees || []).map((tree, index) => prepTree(tree, index, seed));
    const rocks = field.rocks || [];
    let groundLayer = null, overviewLayer = null;

    function layer(alpha, paint) {
      const { surface, pen } = canvasOf(surfaceWidth, surfaceHeight, alpha);
      pen.scale(surfaceWidth / width, surfaceHeight / height);
      paint(pen);
      return surface;
    }

    function ground(pen) {
      if (!groundLayer) groundLayer = layer(false, (cache) => {
        const materialAt = paintRelief(cache, field, seed, width, height);
        paintBrushstrokes(cache, field, materialAt, seed, width, height);
        trees.forEach(crown => paintTrunk(cache, crown));
        rocks.forEach((rock, index) => paintRock(cache, rock, seed, index));
      });
      pen.drawImage(groundLayer, 0, 0, width, height);
    }

    function canopies(pen, visibleUnits = [], overview = false, bounds) {
      if (!trees.length) return;
      pen.save();
      if (overview) {
        if (!overviewLayer) overviewLayer = layer(true, (cache) => trees.forEach(crown => paintCrown(cache, crown)));
        pen.globalAlpha *= .76;
        pen.drawImage(overviewLayer, 0, 0, width, height);
      } else {
        const alpha = pen.globalAlpha;
        for (const crown of trees) {
          if (bounds) {
            const pad = crown.size * .5;
            if (crown.x + pad < bounds.x || crown.x - pad > bounds.x + bounds.width ||
                crown.y + pad < bounds.y || crown.y - pad > bounds.y + bounds.height) continue;
          }
          paintCrown(pen, crown, alpha * crownOpacity(crown, visibleUnits));
        }
      }
      pen.restore();
    }

    return { ground, canopies };
  }

  window.UABattleTerrainArt = { create };
})();
