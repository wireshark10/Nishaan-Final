import { createHash, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { configured, keywords, semantic, runInfo } from './engine.mjs';
import { createRegister, deskId, RegisterError } from './register.mjs';
import { readCutoff, review } from './review.mjs';

const publicFiles = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/index.html', ['index.html', 'text/html; charset=utf-8']],
  ['/coverage.js', ['coverage.js', 'text/javascript; charset=utf-8']],
  ['/rapid.html', ['rapid.html', 'text/html; charset=utf-8']],
  ['/rapid.js', ['rapid.js', 'text/javascript; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/style.css', ['style.css', 'text/css; charset=utf-8']],
]);
const readData = name => JSON.parse(readFileSync(new URL('../evaluation/rapid/'+name+'.json', import.meta.url),'utf8'));
const archive = readData('groups');
const history = readData('results').rows;
const MAX_BODY_BYTES = 8192;
const WINDOW_MS = 60_000;
const SEARCHES_PER_WINDOW = 60;
const INTAKES_PER_WINDOW = 20;
const MAX_TRACKED_CLIENTS = 2048;
const MAX_CONCURRENT_SEMANTIC_SEARCHES = 3;
const loopbackAddresses = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

function allowedRequest(request) {
  if (!loopbackAddresses.has(request.socket.remoteAddress) || !loopbackAddresses.has(request.socket.localAddress) ||
      request.headersDistinct.host?.length !== 1) return false;
  const host = request.headers.host.toLowerCase();
  const port = request.socket.localPort;
  const validHosts = ['localhost', '127.0.0.1', '[::1]'];
  if (!validHosts.some(name => host === `${name}:${port}` || (port === 80 && host === name))) return false;
  if (request.headers.origin !== undefined && request.headers.origin !== new URL(`http://${host}`).origin) return false;
  const fetchSite = request.headers['sec-fetch-site'];
  return request.method !== 'POST' || fetchSite === undefined || fetchSite === 'same-origin' || fetchSite === 'none';
}

const hashPassword = password => createHash('sha256').update(password).digest();
const unknownPassword = hashPassword('');

function staffPasswords(value) {
  const users = new Map();
  if (!value) return users;
  const credentials = value.split(',');
  if (credentials.length > 64) throw new Error('NISHAAN_STAFF supports up to 64 staff accounts.');
  for (const credential of credentials) {
    const match = /^([A-Za-z0-9_.-]{1,32}):([ -~]{1,128})$/.exec(credential);
    if (!match || users.has(match[1])) {
      throw new Error('NISHAAN_STAFF requires unique username:password entries separated by commas.');
    }
    const [, name, password] = match;
    users.set(name, hashPassword(password));
  }
  return users;
}

function staffIdentity(request, users) {
  if (request.headersDistinct.authorization?.length !== 1) return null;
  const match = /^Basic ([A-Za-z0-9+/]{1,216}={0,2})$/i.exec(request.headers.authorization);
  if (!match) return null;
  const credential = Buffer.from(match[1], 'base64');
  const separator = credential.indexOf(58);
  if (separator < 1) return null;
  const name = credential.subarray(0, separator).toString('utf8');
  const supplied = hashPassword(credential.subarray(separator + 1));
  const expected = users.get(name);
  return timingSafeEqual(supplied, expected ?? unknownPassword) && expected ? name : null;
}

function json(response, status, value) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(value));
}

function reject(response, status, error) {
  json(response, status, { error });
}

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function jsonInput(request) {
  const type = request.headers['content-type']?.split(';', 1)[0].trim().toLowerCase();
  if (type !== 'application/json') throw new RequestError(415, 'Send a JSON request body.');
  if (Number(request.headers['content-length']) > MAX_BODY_BYTES) {
    throw new RequestError(413, 'The request body is too large.');
  }
  const chunks = [];
  let length = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    length += chunk.length;
    if (length > MAX_BODY_BYTES) throw new RequestError(413, 'The request body is too large.');
    chunks.push(chunk);
  }

  try {
    const body = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks, length));
    return JSON.parse(body);
  } catch {
    throw new RequestError(400, 'Enter a valid JSON request.');
  }
}

async function searchInput(request) {
  const value = await jsonInput(request);
  const query = typeof value?.query === 'string' ? value.query.trim() : '';
  if (!query || query.length > 500) throw new RequestError(400, 'Enter a query of 1 to 500 characters.');
  if (value.mode !== 'semantic' && value.mode !== 'keyword') {
    throw new RequestError(400, 'Choose semantic or keyword search.');
  }
  for (const name of ['station', 'category']) {
    const filter = value[name];
    if (filter !== undefined && (typeof filter !== 'string' || filter.length > 120)) {
      throw new RequestError(400, `The ${name} filter must be a string of at most 120 characters.`);
    }
  }
  return { query, mode: value.mode, station: value.station, category: value.category };
}

function rateLimit(maximum) {
  const clients = new Map();
  let nextCleanup = 0;
  return client => {
    const now = Date.now();
    if (now >= nextCleanup) {
      for (const [identity, entry] of clients) {
        if (entry.expires <= now) clients.delete(identity);
      }
      nextCleanup = now + WINDOW_MS;
    }
    const entry = clients.get(client);
    if (entry && entry.expires > now) {
      if (entry.count >= maximum) return false;
      entry.count += 1;
      return true;
    }
    if (!entry && clients.size >= MAX_TRACKED_CLIENTS) return false;
    clients.set(client, { count: 1, expires: now + WINDOW_MS });
    return true;
  };
}

export function createServer({ items = JSON.parse(readFileSync(new URL('./items.json', import.meta.url), 'utf8')),
  dataDir, staff } = {}) {
  const originalSize = items.length;
  const register = createRegister(items, dataDir);
  const users = staffPasswords(staff);
  const trackSearch = rateLimit(SEARCHES_PER_WINDOW);
  const trackIntake = rateLimit(INTAKES_PER_WINDOW);
  let activeSemantic = 0;

  // Never expose an unsafe local file, or silently imply its entries were searched.
  async function currentDesk() {
    try { return { items: await register.snapshot() }; }
    catch { return { items, storageWarning: 'Local additions unavailable. Only the original fictional records are visible. Check the private data directory and reload.' }; }
  }

  async function handle(request, response) {
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Referrer-Policy', 'no-referrer');
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    response.setHeader('Content-Security-Policy', [
      "default-src 'self'", "img-src 'self' data:", "object-src 'none'", "base-uri 'none'",
      "frame-ancestors 'none'", "form-action 'self'",
    ].join('; '));

    if (!allowedRequest(request)) {
      response.setHeader('Connection', 'close');
      return reject(response, 403, 'Use this application from its local address.');
    }
    const client = users.size ? staffIdentity(request, users) : request.socket.remoteAddress;
    if (!client) {
      response.setHeader('WWW-Authenticate', 'Basic realm="Nishaan staff", charset="UTF-8"');
      response.setHeader('Connection', 'close');
      return reject(response, 401, 'Sign in with your staff credentials.');
    }

    const path = request.url?.split('?', 1)[0];
    const file = publicFiles.get(path);
    if (file) {
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        response.setHeader('Allow', 'GET, HEAD');
        return reject(response, 405, 'Use GET or HEAD for this resource.');
      }
      const [name, type] = file;
      const content = await readFile(new URL(`./public/${name}`, import.meta.url));
      response.writeHead(200, { 'Content-Type': type, 'Content-Length': content.length });
      return response.end(request.method === 'HEAD' ? undefined : content);
    }
    if (path === '/api/info') {
      if (request.method !== 'GET') {
        response.setHeader('Allow', 'GET');
        return reject(response, 405, 'Use GET for this resource.');
      }
      return json(response, 200, { configured: configured(), instructed: Boolean(runInfo('semantic').instruction), ...await currentDesk() });
    }
    if (path === '/api/items') {
      if (request.method !== 'POST') {
        response.setHeader('Allow', 'POST');
        return reject(response, 405, 'Use POST to add a found item.');
      }
      if (!trackIntake(client)) {
        response.setHeader('Retry-After', '60');
        response.setHeader('Connection', 'close');
        return reject(response, 429, 'Too many found-item submissions. Try again in a minute.');
      }
      const item = await register.add(await jsonInput(request));
      return json(response, 201, { item });
    }
    if (path === '/api/rapid-info' && request.method === 'GET') {
      return json(response,200,{configured: configured(), groups:archive, rows:history});
    }
    const historical = path === '/api/rapid';
    if (!historical && path !== '/api/search') return reject(response, 404, 'Resource not found.');
    if (request.method !== 'POST') {
      response.setHeader('Allow', 'POST');
      return reject(response, 405, 'Use POST for search.');
    }
    if (!trackSearch(client)) {
      response.setHeader('Retry-After', '60');
      response.setHeader('Connection', 'close');
      return reject(response, 429, 'Too many searches. Try again in a minute.');
    }

    const { query, station, category, mode } = await searchInput(request);
    if (historical && (station || category)) return reject(response,400,'Use the archive without desk filters.');
    if (station && !register.stations.has(station)) return reject(response, 400, 'Unknown station. Choose a station in the desk register.');
    if (category && !register.categories.has(category)) return reject(response, 400, 'Unknown category. Choose a category in the desk register.');
    const {items:corpus,storageWarning} = historical ? {items:archive} : await currentDesk();
    const eligible = corpus.filter(item => (!station || item.station === station) &&
      (!category || item.category === category));

    if (!historical && deskId.test(query)) {
      const item = eligible.find(row => row.id === query.toUpperCase());
      const results = item ? [{ item, score: 1 }] : [];
      return json(response, 200, { results, mode, total: eligible.length, signal: item ? 'unrated' : 'empty', exact: true, storageWarning });
    }

    const send = matches => {
      const usesCutoff = !historical && !station && !category;
      const score = matches[0]?.score;
      const cutoff = usesCutoff ? readCutoff(mode, corpus) : null;
      const signal = review(score, cutoff);
      const result = { results: matches.slice(0, 5), mode, total: eligible.length, signal, storageWarning };
      if (usesCutoff && score != null && corpus.length > originalSize &&
          review(score, readCutoff(mode, corpus.slice(0, originalSize))) === 'weak') {
        result.referenceWeak = true;
      }
      return json(response, 200, result);
    };
    if (mode === 'keyword') {
      return send(keywords(query, eligible));
    }
    if (!configured()) return reject(response, 503, 'Semantic search is not configured.');
    if (activeSemantic >= MAX_CONCURRENT_SEMANTIC_SEARCHES) {
      response.setHeader('Retry-After', '5');
      return reject(response, 429, 'Semantic search is busy. Try again in a moment.');
    }
    activeSemantic += 1;
    let matches;
    try {
      matches = await semantic(query, eligible, corpus);
    } catch {
      return reject(response, 502, 'The embedding service did not complete the search. Try again.');
    } finally {
      activeSemantic -= 1;
    }
    return send(matches);
  }

  return createHttpServer({
    requestTimeout: 10_000,
    headersTimeout: 5000,
    connectionsCheckingInterval: 1000,
    maxHeaderSize: 8192,
  }, (request, response) => {
    handle(request, response).catch(error => {
      if (response.destroyed || response.headersSent) return;
      if (error instanceof RequestError || error instanceof RegisterError) {
        if (!request.complete) response.setHeader('Connection', 'close');
        return reject(response, error.status, error.message);
      }
      reject(response, 500, 'The server could not complete the request.');
    });
  });
}

const entryPoint = globalThis.process?.argv?.[1];
if (entryPoint && pathToFileURL(resolve(entryPoint)).href === import.meta.url) {
  const port = Number(globalThis.process.env.PORT || 3000);
  const host = process.env.HOST || '127.0.0.1';
  if (!Number.isInteger(port) || port < 0 || port > 65_535) throw new Error('PORT must be between 0 and 65535.');
  if (!['localhost', '127.0.0.1', '::1'].includes(host)) throw new Error('HOST must be localhost, 127.0.0.1, or ::1.');
  const server = createServer({
    dataDir: process.env.NISHAAN_DATA_DIR || join(homedir(), '.local', 'share', 'nishaan'),
    staff: process.env.NISHAAN_STAFF,
  });
  server.on('error', () => {
    console.error('Nishaan could not start on the requested host and port.');
    globalThis.process.exitCode = 1;
  });
  server.listen(port, host === 'localhost' ? '127.0.0.1' : host, () => {
    const { address, family, port: listeningPort } = server.address();
    const hostname = family === 'IPv6' ? `[${address}]` : address;
    console.log(`Nishaan is listening on http://${hostname}:${listeningPort}`);
  });
}
