import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createContext, runInContext } from 'node:vm';
import { createMultiplayerStore } from './multiplayer-store.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));
const ROOM_CODE = /^[A-HJ-NP-Z2-9]{8}$/;
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_TTL = 24 * 60 * 60 * 1000;
const ONLINE_WINDOW = 30_000;
const MAX_PLAYERS = 8;
const MAX_ROOMS = 128;
const BODY_LIMIT = 4096;
const MARKET_STOCK = 45;
const GRAIN_PRICE = 8;
const MAP_SPEED = 147;
const TOWN_RANGE = 155;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const PUBLIC_FILES = new Set(`
  index.html campaign-battle.html battle-practice.html classic.html lab.html
  campaign.css campaign-holding.css campaign.js campaign-holding-ui.js
  world-data.js world-crossings.js world-settlement-expansion.js map-painter.js
  battle-practice.js battle-tactics.js battle-terrain.js battle-terrain-art.js
  battle-terrain-routing.js battle-obstacles.js battle-navigation.js
  battle-deployment-ui.js battle-forge.js
  campaign-armory.js campaign-bandit-camps.js campaign-bandit-profiles.js
  campaign-character-ui.js campaign-characters.js campaign-corridors.js
  campaign-noble-houses.js campaign-nobles.js campaign-place-roles.js campaign-prisoners.js
  campaign-smithy-ui.js campaign-troop-designs.js campaign-workshops.js
  character-perks.js character-specialists.js character-stats.js
  equipment-requirements.js melee-weapon-stats.js
  multiplayer.html multiplayer.js multiplayer.css multiplayer-client.js multiplayer-world.js
  campaign-multiplayer.js campaign-multiplayer.css
`.trim().split(/\s+/));

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function loadWorld() {
  const context = createContext({ window: {} });
  for (const filename of ['world-settlement-expansion.js', 'world-crossings.js', 'world-data.js']) {
    const source = await readFile(join(ROOT, filename), 'utf8');
    runInContext(source, context, { filename });
  }
  return context.window.UAWorld;
}

function json(response, status, value) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  response.end(JSON.stringify(value));
}

async function readBody(request) {
  if (Number(request.headers['content-length']) > BODY_LIMIT) {
    request.resume();
    throw new RequestError(413, 'The request is too large.');
  }
  let size = 0;
  const parts = [];
  for await (const part of request) {
    size += part.length;
    if (size <= BODY_LIMIT) parts.push(part);
  }
  if (size > BODY_LIMIT) throw new RequestError(413, 'The request is too large.');
  let parsed;
  try { parsed = JSON.parse(Buffer.concat(parts).toString('utf8')); }
  catch { throw new RequestError(400, 'Enter a valid JSON request.'); }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new RequestError(400, 'Enter a valid JSON object.');
  }
  return parsed;
}

function playerName(value) {
  if (typeof value !== 'string') throw new RequestError(400, 'Enter a name to continue.');
  const name = value.replace(/[\p{Cc}\p{Cf}]/gu, '').replace(/\s+/gu, ' ').trim();
  if (!name || [...name].length > 24) throw new RequestError(400, 'Use a name between 1 and 24 characters.');
  return name;
}

function digest(value) {
  return createHash('sha256').update(value).digest('hex');
}

function bearer(request) {
  const [, token] = /^Bearer ([A-Za-z0-9_-]{43})$/i.exec(request.headers.authorization || '') || [];
  if (!token) throw new RequestError(401, 'Your room session is missing. Join the room again.');
  return digest(token);
}

function authenticate(room, tokenHash) {
  const candidate = Buffer.from(tokenHash, 'hex');
  const player = Object.values(room.players).find(entry => typeof entry.tokenHash === 'string' &&
    /^[0-9a-f]{64}$/.test(entry.tokenHash) && timingSafeEqual(Buffer.from(entry.tokenHash, 'hex'), candidate));
  if (!player) throw new RequestError(401, 'Your room session is invalid. Join the room again.');
  return player;
}

function addPlayer(room, name, spawns, now) {
  const token = randomBytes(32).toString('base64url');
  const id = randomUUID();
  const start = spawns[Object.keys(room.players).length];
  const player = { id, name, ...start, gold: 120, grain: 0, tokenHash: digest(token), seenAt: now, movedAt: now, path: [] };
  room.players[id] = player;
  room.lastActiveAt = now;
  return { player, token };
}

function inviteCode(rooms) {
  for (let attempt = 0; attempt < 12; attempt++) {
    const code = Array.from(randomBytes(8), byte => ALPHABET[byte & 31]).join('');
    if (!Object.hasOwn(rooms, code)) return code;
  }
  throw new RequestError(503, 'A room code could not be issued. Try again.');
}

function snapshot(room, self, start, marketId, now) {
  return {
    code: room.code, serverTime: now, hostId: room.hostId,
    day: Math.floor((now - room.createdAt) / 720_000) + 1,
    players: Object.values(room.players).map(({ id, name, x, y, seenAt }) => ({ id, name, x, y, online: now - seenAt <= ONLINE_WINDOW })),
    self: { id: self.id, gold: self.gold, grain: self.grain },
    market: { siteId: marketId, stock: room.stock, price: GRAIN_PRICE },
    start
  };
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function marketSpawns(world, town) {
  const candidates = Array.from({ length: 32 }, (_, index) => {
    const heading = Math.PI / 4 + index * Math.PI / 16;
    const radius = index % 2 === 0 ? 96 : 72;
    return { x: town.x + Math.cos(heading) * radius, y: town.y + Math.sin(heading) * radius };
  }).filter(point => world.isPassable(point.x, point.y) &&
    Number.isFinite(world.travelSegmentCost(point.x, point.y, town.x, town.y)));
  if (candidates.length < MAX_PLAYERS) throw new Error('Valdoria needs eight reachable multiplayer spawn positions.');
  const spawns = [candidates.shift()];
  while (spawns.length < MAX_PLAYERS) {
    candidates.sort((a, b) => Math.min(...spawns.map(point => distance(b, point))) - Math.min(...spawns.map(point => distance(a, point))));
    spawns.push(candidates.shift());
  }
  return spawns;
}

function advancePlayer(player, world, now) {
  if (!player.path.length || now <= player.movedAt) return false;
  let time = Math.min(300, (now - player.movedAt) / 1000);
  player.movedAt = now;
  while (time > .001 && player.path.length) {
    const target = player.path[0];
    const remaining = distance(player, target);
    if (remaining < .01) {
      player.x = target.x;
      player.y = target.y;
      player.path.shift();
      continue;
    }
    const speed = MAP_SPEED * world.walkingSpeed(player.x, player.y);
    if (speed <= 0) {
      player.path = [];
      break;
    }
    const step = Math.min(remaining, speed * time, world.TILE / 2);
    player.x += (target.x - player.x) * (step / remaining);
    player.y += (target.y - player.y) * (step / remaining);
    time -= step / speed;
  }
  return true;
}

function updateTravel(player, target, world, now) {
  if (distance(player, target) < .75) {
    player.path = [];
    return;
  }
  if (player.path.length && distance(player.path[player.path.length - 1], target) < .75) return;
  const path = world.findTravelPath(player.x, player.y, target.x, target.y);
  if (!path.length || path.length > 512 || distance(path[path.length - 1], target) > .01) {
    throw new RequestError(422, 'No route reaches that point.');
  }
  player.path = path;
  player.movedAt = now;
}

function rateLimiter() {
  const buckets = new Map();
  let nextPrune = 0;
  return (key, now, limit, period) => {
    if (now >= nextPrune) {
      for (const [id, bucket] of buckets) if (bucket.until <= now) buckets.delete(id);
      nextPrune = now + 60_000;
    }
    let bucket = buckets.get(key);
    if (!bucket || bucket.until <= now) {
      if (buckets.size >= 12_000) throw new RequestError(429, 'Too many requests. Wait a moment and try again.');
      bucket = { count: 0, until: now + period };
      buckets.set(key, bucket);
    }
    if (++bucket.count > limit) throw new RequestError(429, 'Too many requests. Wait a moment and try again.');
  };
}

function clientAddress(request) {
  const proxy = request.headers['x-forwarded-for'];
  return process.env.RENDER && typeof proxy === 'string' ? proxy.split(',').pop().trim().slice(0, 64)
    : request.socket.remoteAddress || 'unknown';
}

async function serveFile(request, response, pathname) {
  if (request.method !== 'GET' && request.method !== 'HEAD') throw new RequestError(405, 'Method not permitted.');
  const filename = pathname === '/' ? 'index.html' : pathname.slice(1);
  if (!PUBLIC_FILES.has(filename)) throw new RequestError(404, 'Page not found.');
  let content;
  try { content = await readFile(join(ROOT, filename)); }
  catch (error) {
    if (error.code === 'ENOENT') throw new RequestError(404, 'Page not found.');
    throw error;
  }
  response.writeHead(200, {
    'Content-Type': TYPES[extname(filename)],
    'Content-Length': content.length,
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff'
  });
  response.end(request.method === 'HEAD' ? undefined : content);
}

export async function createMultiplayerServer({ store = createMultiplayerStore(), clock = Date.now, world } = {}) {
  world ??= await loadWorld();
  const town = world.settlements[48];
  if (town?.id !== 48 || town.type !== 'capital') throw new Error('Valdoria is missing from the world.');
  const spawns = marketSpawns(world, town);
  const start = spawns[0];
  const limit = rateLimiter();

  async function handle(request, response) {
    const pathname = new URL(request.url, 'http://localhost').pathname;
    if (pathname === '/healthz' && request.method === 'GET') return json(response, 200, { ok: true });
    if (!pathname.startsWith('/api/')) return serveFile(request, response, pathname);
    const address = clientAddress(request);
    const requestTime = clock();
    limit(`ip:${address}`, requestTime, 900, 60_000);
    const createRoom = pathname === '/api/rooms';
    const endpoint = /^\/api\/rooms\/([a-z0-9]{8})\/(join|state|move|buy)$/i.exec(pathname);
    const code = endpoint?.[1].toUpperCase(), action = endpoint?.[2].toLowerCase();
    if (!createRoom && (!code || !ROOM_CODE.test(code))) throw new RequestError(404, 'Room or action not found.');
    if (request.method !== (action === 'state' ? 'GET' : 'POST')) throw new RequestError(405, 'Method not permitted.');

    let tokenHash;
    if (createRoom) limit(`create:${address}`, requestTime, 8, 3_600_000);
    else if (action === 'join') limit(`join:${address}`, requestTime, 24, 300_000);
    else {
      tokenHash = bearer(request);
      limit(`session:${tokenHash}:${action}`, requestTime, action === 'state' ? 360 : 65, 60_000);
    }
    const body = request.method === 'POST' ? await readBody(request) : null;
    const name = createRoom || action === 'join' ? playerName(body.name) : null;
    if (action === 'move' && (!Number.isFinite(body.x) || !Number.isFinite(body.y) ||
      body.x < 0 || body.y < 0 || body.x >= world.WIDTH || body.y >= world.HEIGHT || !world.isPassable(body.x, body.y))) {
      throw new RequestError(422, 'Choose a reachable spot on the map.');
    }
    if (action === 'buy' && body.item !== 'grain') throw new RequestError(400, 'Only grain can be bought here.');

    const data = await store.transact(state => {
      const now = clock();
      if (createRoom) {
        for (const [oldCode, old] of Object.entries(state.rooms)) {
          if (now - old.lastActiveAt > ROOM_TTL) delete state.rooms[oldCode];
        }
        if (Object.keys(state.rooms).length >= MAX_ROOMS) throw new RequestError(503, 'The server is at capacity. Try again later.');
        const code = inviteCode(state.rooms);
        const room = { code, createdAt: now, lastActiveAt: now, hostId: null, stock: MARKET_STOCK, players: {} };
        const { player, token } = addPlayer(room, name, spawns, now);
        room.hostId = player.id;
        state.rooms[code] = room;
        return { changed: true, value: { code, token, playerId: player.id, snapshot: snapshot(room, player, start, town.id, now) } };
      }

      const room = state.rooms[code];
      if (!room || now - room.lastActiveAt > ROOM_TTL) throw new RequestError(404, 'This room does not exist or has expired.');
      if (action === 'join') {
        if (Object.keys(room.players).length >= MAX_PLAYERS) throw new RequestError(409, 'This room is full.');
        for (const player of Object.values(room.players)) advancePlayer(player, world, now);
        const { player, token } = addPlayer(room, name, spawns, now);
        return { changed: true, value: { code, token, playerId: player.id, snapshot: snapshot(room, player, start, town.id, now) } };
      }

      const self = authenticate(room, tokenHash);
      let changed = false;
      for (const player of Object.values(room.players)) changed = advancePlayer(player, world, now) || changed;
      if (now - self.seenAt >= 5000) {
        self.seenAt = now;
        room.lastActiveAt = now;
        changed = true;
      }
      if (action === 'move') {
        updateTravel(self, body, world, now);
        changed = true;
      } else if (action === 'buy') {
        if (distance(self, town) > TOWN_RANGE || !Number.isFinite(world.travelSegmentCost(self.x, self.y, town.x, town.y))) {
          throw new RequestError(409, 'Travel to Valdoria to buy grain.');
        }
        if (room.stock === 0) throw new RequestError(409, 'Valdoria is out of grain.');
        if (self.gold < GRAIN_PRICE) throw new RequestError(409, 'You need more gold to buy grain.');
        room.stock--;
        self.gold -= GRAIN_PRICE;
        self.grain++;
        changed = true;
      }
      return { changed, value: snapshot(room, self, start, town.id, now) };
    });
    return json(response, createRoom || action === 'join' ? 201 : 200, data);
  }

  const server = createServer({ headersTimeout: 8000, requestTimeout: 12_000 }, (request, response) => {
    handle(request, response).catch(error => {
      if (response.destroyed) return;
      if (error instanceof RequestError) json(response, error.status, { error: error.message });
      else {
        console.error('Multiplayer request failed', error.code || error.name);
        json(response, 503, { error: 'The room service is temporarily unavailable.' });
      }
    });
  });
  server.once('close', () => store.close().catch(error => console.error('Could not close room storage', error.code || error.name)));
  return server;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? 3000);
  const store = createMultiplayerStore();
  if (process.env.MULTIPLAYER_REQUIRE_DATABASE === '1') {
    try { await store.transact(() => ({ changed: false })); }
    catch (error) {
      await store.close().catch(() => {});
      throw new Error(`Could not initialize multiplayer database (${error.code || error.name}).`);
    }
  }
  const server = await createMultiplayerServer({ store });
  server.listen(port, '0.0.0.0', () => console.log(`Untitled Armies listening on port ${server.address().port}`));
  const shutdown = () => server.close(() => {});
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}
