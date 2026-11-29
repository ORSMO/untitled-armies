(function () {
  'use strict';

  const PROJECTILE_PADDING = 1.5;
  const EPSILON = 1e-9;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const finitePoint = point => Number.isFinite(point?.x) && Number.isFinite(point?.y);
  const paddingValue = value => Number.isFinite(value) ? Math.max(0, value) : 0;

  function ellipse(raw, center, fallbackHeight) {
    if (!Number.isFinite(raw?.rx) || !Number.isFinite(raw?.ry) || raw.rx <= 0 || raw.ry <= 0) return null;
    const x = Number.isFinite(raw.x) ? raw.x : center?.x;
    const y = Number.isFinite(raw.y) ? raw.y : center?.y;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    const { rx, ry } = raw;
    const height = Number.isFinite(raw.height) ? Math.max(0, raw.height) : fallbackHeight;
    const minHeight = Number.isFinite(raw.minHeight) ? clamp(raw.minHeight, 0, height) : 0;
    return { x, y, rx, ry, height, minHeight, left: x - rx, top: y - ry, right: x + rx, bottom: y + ry };
  }

  function ellipseInterval(from, to, shape) {
    const rx = shape.rx + PROJECTILE_PADDING, ry = shape.ry + PROJECTILE_PADDING;
    const x = (from.x - shape.x) / rx, y = (from.y - shape.y) / ry;
    const dx = (to.x - from.x) / rx, dy = (to.y - from.y) / ry;
    const a = dx * dx + dy * dy, b = x * dx + y * dy, c = x * x + y * y - 1;
    if (a < EPSILON) return c <= EPSILON ? [0, 1] : null;
    const discriminant = b * b - a * c;
    if (discriminant < 0) return null;
    const root = Math.sqrt(discriminant);
    const entry = Math.max(0, (-b - root) / a), exit = Math.min(1, (-b + root) / a);
    return entry <= exit ? [entry, exit] : null;
  }

  function firstHeight(start, end, cutoff, ascending, heightAt) {
    for (let attempt = 0; attempt < 15; attempt++) {
      const midpoint = (start + end) * .5;
      const height = heightAt(midpoint);
      if (ascending ? height >= cutoff : height <= cutoff) end = midpoint;
      else start = midpoint;
    }
    return end;
  }

  function heightIntercept(entry, exit, shape, heightAt) {
    const { minHeight, height } = shape;
    const first = heightAt(entry), last = heightAt(exit);
    if (!Number.isFinite(first) || !Number.isFinite(last)) return null;
    if (first >= minHeight && first <= height) return entry;
    if (exit - entry < EPSILON) return null;

    // Rising shots can enter a raised branch and falling shots can hit the
    // top while already inside its footprint. The game flight is quadratic.
    if (first > height) return last <= height ? firstHeight(entry, exit, height, false, heightAt) : null;
    if (last >= minHeight) return firstHeight(entry, exit, minHeight, true, heightAt);
    const middle = heightAt((entry + exit) * .5);
    const curvature = 2 * (first + last - 2 * middle);
    if (!Number.isFinite(middle) || curvature >= -EPSILON) return null;
    const vertex = -(last - first - curvature) / (2 * curvature);
    if (vertex <= 0 || vertex >= 1) return null;
    const peak = entry + (exit - entry) * vertex;
    return heightAt(peak) >= minHeight ? firstHeight(entry, peak, minHeight, true, heightAt) : null;
  }

  function create(obstacles, cellSize = 96) {
    const size = Number.isFinite(cellSize) && cellSize > 0 ? Math.max(16, cellSize) : 96;
    const cells = new Map();
    const cell = value => Math.floor(value / size);
    let minRow = Infinity, maxRow = -Infinity;
    for (const [index, object] of (Array.isArray(obstacles) ? obstacles : []).entries()) {
      const body = ellipse(object, null, object?.kind === 'tree' ? 0 : 42);
      if (!body) continue;
      const branches = (Array.isArray(object.branches) ? object.branches : []).map(branch => ellipse(branch, body, body.height)).filter(Boolean);
      const shapes = [body, ...branches];
      const bounds = {
        left: Math.min(...shapes.map(shape => shape.left)), top: Math.min(...shapes.map(shape => shape.top)),
        right: Math.max(...shapes.map(shape => shape.right)), bottom: Math.max(...shapes.map(shape => shape.bottom))
      };
      const record = { index, object, body, shapes, bounds };
      const startRow = cell(bounds.top), endRow = cell(bounds.bottom);
      const startCol = cell(bounds.left), endCol = cell(bounds.right);
      minRow = Math.min(minRow, startRow);
      maxRow = Math.max(maxRow, endRow);
      for (let row = startRow; row <= endRow; row++) {
        if (!cells.has(row)) cells.set(row, new Map());
        const columns = cells.get(row);
        for (let col = startCol; col <= endCol; col++) {
          if (!columns.has(col)) columns.set(col, []);
          columns.get(col).push(record);
        }
      }
    }

    function collect(from, to, padding, branches) {
      if (!finitePoint(from) || !finitePoint(to)) return [];
      const left = Math.min(from.x, to.x) - padding, right = Math.max(from.x, to.x) + padding;
      const top = Math.min(from.y, to.y) - padding, bottom = Math.max(from.y, to.y) + padding;
      const dx = to.x - from.x, dy = to.y - from.y;
      const records = new Set();
      for (let row = Math.max(minRow, cell(top)); row <= Math.min(maxRow, cell(bottom)); row++) {
        const columns = cells.get(row);
        if (!columns) continue;
        let firstCol = cell(left), lastCol = cell(right);
        if (Math.abs(dy) > EPSILON) {
          const enter = (row * size - padding - from.y) / dy;
          const leave = ((row + 1) * size + padding - from.y) / dy;
          const start = from.x + dx * clamp(Math.min(enter, leave), 0, 1);
          const end = from.x + dx * clamp(Math.max(enter, leave), 0, 1);
          firstCol = cell(Math.min(start, end) - padding);
          lastCol = cell(Math.max(start, end) + padding);
        }
        for (let col = firstCol; col <= lastCol; col++) {
          const candidates = columns.get(col);
          if (!candidates) continue;
          for (const record of candidates) {
            const bounds = branches ? record.bounds : record.body;
            if (bounds.left <= right && bounds.right >= left && bounds.top <= bottom && bounds.bottom >= top) records.add(record);
          }
        }
      }
      return [...records].sort((a, b) => a.index - b.index);
    }

    function near(x, y, padding = 0) {
      const point = { x, y };
      return collect(point, point, paddingValue(padding), false).map(record => record.object);
    }

    function along(from, to, padding = 0) {
      return collect(from, to, paddingValue(padding), false).map(record => record.object);
    }

    function hit(from, to, heightAt = () => 0) {
      if (typeof heightAt !== 'function') return null;
      let best = null;
      for (const record of collect(from, to, PROJECTILE_PADDING, true)) {
        for (const shape of record.shapes) {
          const interval = ellipseInterval(from, to, shape);
          if (!interval || (best && interval[0] >= best.t)) continue;
          const t = heightIntercept(interval[0], interval[1], shape, heightAt);
          if (t !== null && (!best || t < best.t)) best = { object: record.object, t };
        }
      }
      return best;
    }

    return { near, along, hit };
  }

  window.UABattleObstacles = { create };
}());
