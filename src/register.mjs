import { randomUUID } from 'node:crypto';
import { constants } from 'node:fs';
import { lstat, mkdir, open, rename, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';

export const deskId = /^NS-(\d{3,9})$/i;
const MAX_ADDITIONS = 500;
const MAX_FILE_BYTES = 2 * 1024 * 1024;
const MAX_PENDING_WRITES = 32;
const fields = { title: 120, text: 1000, lang: 2, station: 120, date: 10, category: 120, color: 60, feature: 240 };
const languages = new Set(['en', 'hi', 'mr']);

export class RegisterError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function validate(value, stations, categories) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).some(key => !Object.hasOwn(fields, key))) {
    throw new RegisterError(400, 'Send only the found-item fields.');
  }

  const item = {};
  for (const [field, max] of Object.entries(fields)) {
    const text = typeof value[field] === 'string' ? value[field].trim() : '';
    const controls = field === 'text' ? /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F\p{Cs}]/u : /[\x00-\x1F\x7F\p{Cs}]/u;
    if (!text || text.length > max || controls.test(text)) {
      throw new RegisterError(400, `Enter a valid ${field} of 1 to ${max} characters.`);
    }
    item[field] = text;
  }
  if (!stations.has(item.station)) throw new RegisterError(400, 'Choose a station in the desk register.');
  if (!categories.has(item.category)) throw new RegisterError(400, 'Choose a category in the desk register.');
  if (!languages.has(item.lang)) throw new RegisterError(400, 'Choose Marathi (mr), Hindi (hi), or English (en).');
  const date = new Date(item.date);
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(item.date) || item.date.startsWith('0000') ||
      !Number.isFinite(date.valueOf()) || date.toISOString().slice(0, 10) !== item.date) {
    throw new RegisterError(400, 'Enter a valid found date in YYYY-MM-DD format.');
  }
  return item;
}

async function prepareDirectory(directory, create = true) {
  if (create) await mkdir(directory, { recursive: true, mode: 0o700 });
  let stat;
  try {
    stat = await lstat(directory);
  } catch (error) {
    if (!create && error.code === 'ENOENT') return false;
    throw error;
  }
  if (!stat.isDirectory() || (stat.mode & 0o077) !== 0 ||
      (process.getuid && stat.uid !== process.getuid())) {
    throw new Error('The register directory must be private and owned by the server user.');
  }
  return true;
}

async function readAdditions(path) {
  let file;
  try {
    file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
  try {
    const stat = await file.stat();
    if (!stat.isFile() || (stat.mode & 0o077) !== 0 || stat.size > MAX_FILE_BYTES ||
        (process.getuid && stat.uid !== process.getuid())) {
      throw new Error('The register file is not a private, bounded local file.');
    }
    const buffer = Buffer.alloc(stat.size + 1);
    let length = 0;
    while (length < buffer.length) {
      const { bytesRead } = await file.read(buffer, length, buffer.length - length, length);
      if (!bytesRead) break;
      length += bytesRead;
    }
    if (length !== stat.size) throw new Error('The register file changed during the read.');
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0, length)));
  } finally {
    await file.close();
  }
}

async function saveAdditions(path, additions) {
  const body = JSON.stringify(additions) + '\n';
  if (Buffer.byteLength(body) > MAX_FILE_BYTES) {
    throw new RegisterError(507, 'The local register has reached its storage limit.');
  }
  const temporary = `${path}.${randomUUID()}.tmp`;
  const file = await open(temporary, 'wx', 0o600);
  try {
    try {
      await file.writeFile(body);
      await file.sync();
    } finally {
      await file.close();
    }
    await rename(temporary, path);
  } catch (error) {
    await rm(temporary, { force: true });
    throw error;
  }
}

async function lockRegister(path, update) {
  let lock;
  try {
    lock = await open(path, 'wx', 0o600);
  } catch (error) {
    if (error.code === 'EEXIST') {
      throw new RegisterError(409, 'The local register is being updated. Try again shortly.');
    }
    throw error;
  }
  try {
    return await update();
  } finally {
    try {
      await lock.close();
      await rm(path);
    } catch {
      // A failed lock cleanup must not change the outcome of a committed item.
    }
  }
}

export function createRegister(items, dataDir) {
  const seed = items.map(item => ({ ...item }));
  const seedIds = new Set(seed.map(item => item.id));
  const stations = new Set(seed.map(item => item.station));
  const categories = new Set(seed.map(item => item.category));
  const options = { stations, categories };
  const directory = dataDir ? resolve(dataDir) : null;
  const path = directory ? join(directory, 'items.json') : null;
  const lockPath = directory ? join(directory, 'register.lock') : null;
  let additions = [];
  let pending = 0;
  let queue = Promise.resolve();

  async function load() {
    if (!directory) return additions;
    if (!await prepareDirectory(directory, false)) return [];
    const saved = await readAdditions(path);
    if (!Array.isArray(saved) || saved.length > MAX_ADDITIONS) throw new Error('Invalid local register.');
    const ids = new Set(seedIds);
    return saved.map(record => {
      const { id, ...details } = record;
      if (typeof id !== 'string' || !id.startsWith('NS-') || !deskId.test(id) || ids.has(id)) {
        throw new Error('Invalid or duplicate ID in local register.');
      }
      ids.add(id);
      try {
        return { id, ...validate(details, stations, categories) };
      } catch {
        throw new Error('Invalid item in local register.');
      }
    });
  }

  return {
    ...options,
    async snapshot() {
      return seed.concat(await load());
    },
    async add(value) {
      const details = validate(value, stations, categories);
      if (pending >= MAX_PENDING_WRITES) throw new RegisterError(503, 'The local register is busy. Try again shortly.');
      pending += 1;
      const update = async () => {
        const existing = await load();
        if (existing.length >= MAX_ADDITIONS) throw new RegisterError(507, 'The local register is full.');
        let latest = 0;
        for (const { id } of seed.concat(existing)) {
          const match = deskId.exec(id);
          if (match) latest = Math.max(latest, Number(match[1]));
        }
        if (latest >= 999_999_999) throw new RegisterError(507, 'The local register is out of IDs.');
        const item = { id: `NS-${String(latest + 1).padStart(3, '0')}`, ...details };
        const next = existing.concat(item);
        if (directory) await saveAdditions(path, next);
        else additions = next;
        return item;
      };
      const write = queue.then(async () => {
        if (!directory) return update();
        await prepareDirectory(directory);
        return lockRegister(lockPath, update);
      });
      queue = write.catch(() => {});
      try {
        return await write;
      } finally {
        pending -= 1;
      }
    },
  };
}
