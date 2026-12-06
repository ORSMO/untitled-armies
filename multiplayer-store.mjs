import { randomBytes } from 'node:crypto';
import { mkdir, open, readFile, rename, rm } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const EMPTY_STATE = () => ({ version: 1, rooms: {} });

function decode(data) {
  const state = typeof data === 'string' ? JSON.parse(data) : data;
  if (state?.version !== 1 || !state.rooms || typeof state.rooms !== 'object' || Array.isArray(state.rooms)) {
    throw new Error('Unsupported multiplayer store format');
  }
  return state;
}

function fileStore(filename) {
  const path = resolve(filename);
  let state;
  let pending = Promise.resolve();

  async function load() {
    try { return decode(await readFile(path, 'utf8')); }
    catch (error) {
      if (error.code !== 'ENOENT') throw error;
      return EMPTY_STATE();
    }
  }

  async function commit(next) {
    await mkdir(dirname(path), { recursive: true, mode: 0o700 });
    const temporary = `${path}.${process.pid}.${randomBytes(8).toString('hex')}.tmp`;
    try {
      const file = await open(temporary, 'wx', 0o600);
      try {
        await file.writeFile(JSON.stringify(next));
        await file.sync();
      } finally {
        await file.close();
      }
      await rename(temporary, path);
    } finally {
      await rm(temporary, { force: true });
    }
  }

  return {
    transact(operation) {
      const transaction = pending.then(async () => {
        state ??= await load();
        const next = structuredClone(state);
        const { value, changed } = operation(next);
        if (changed) {
          await commit(next);
          state = next;
        }
        return value;
      });
      pending = transaction.catch(() => {});
      return transaction;
    },
    close() { return pending; }
  };
}

function postgresStore(connectionString) {
  let poolPromise, initialized;

  function pool() {
    poolPromise ??= import('pg').then(module => {
      const Pool = module.Pool || module.default.Pool;
      const database = new Pool({
        connectionString, max: 4, connectionTimeoutMillis: 5000,
        statement_timeout: 8000, idle_in_transaction_session_timeout: 8000
      });
      database.on('error', error => console.error('Multiplayer database connection dropped', error.code || error.name));
      return database;
    }).catch(error => {
      poolPromise = null;
      throw error;
    });
    return poolPromise;
  }

  async function connect() {
    const database = await pool();
    initialized ??= (async () => {
      await database.query('CREATE TABLE IF NOT EXISTS ua_multiplayer_state (id integer PRIMARY KEY, payload jsonb NOT NULL)');
      await database.query('INSERT INTO ua_multiplayer_state (id, payload) VALUES (1, $1) ON CONFLICT (id) DO NOTHING', [JSON.stringify(EMPTY_STATE())]);
    })().catch(error => {
      initialized = null;
      throw error;
    });
    await initialized;
    return database.connect();
  }

  return {
    async transact(operation) {
      const client = await connect();
      try {
        await client.query('BEGIN');
        const result = await client.query('SELECT payload FROM ua_multiplayer_state WHERE id = 1 FOR UPDATE');
        const state = decode(result.rows[0]?.payload);
        const { value, changed } = operation(state);
        if (changed) await client.query('UPDATE ua_multiplayer_state SET payload = $1 WHERE id = 1', [JSON.stringify(state)]);
        await client.query('COMMIT');
        return value;
      } catch (error) {
        try { await client.query('ROLLBACK'); } catch {}
        throw error;
      } finally {
        client.release();
      }
    },
    async close() {
      if (poolPromise) await (await poolPromise).end();
    }
  };
}

export function createMultiplayerStore({
  databaseUrl = process.env.DATABASE_URL,
  filename = process.env.MULTIPLAYER_DATA_FILE || '.data/multiplayer.json',
  requireDatabase = process.env.MULTIPLAYER_REQUIRE_DATABASE === '1'
} = {}) {
  if (requireDatabase && !databaseUrl) throw new Error('DATABASE_URL is required for multiplayer.');
  return databaseUrl ? postgresStore(databaseUrl) : fileStore(filename);
}
