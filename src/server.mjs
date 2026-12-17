import { readCutoff, review } from './review.mjs'
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { configured, keywords, semantic } from './engine.mjs';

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
const SEARCH_WINDOW_MS = 60_000;
const SEARCHES_PER_WINDOW = 60;
const MAX_TRACKED_CLIENTS = 2048;
const MAX_CONCURRENT_SEMANTIC_SEARCHES = 3;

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

async function input(request) {
  const type = request.headers['content-type']?.split(';', 1)[0].trim().toLowerCase();
  if (type !== 'application/json') throw new RequestError(415, 'Send a JSON request body.');
  if (Number(request.headers['content-length']) > MAX_BODY_BYTES) {
    throw new RequestError(413, 'The search request is too large.');
  }
  const chunks = [];
  let length = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    length += chunk.length;
    if (length > MAX_BODY_BYTES) throw new RequestError(413, 'The search request is too large.');
    chunks.push(chunk);
  }

  let value;
  try {
    value = JSON.parse(Buffer.concat(chunks, length).toString('utf8'));
  } catch {
    throw new RequestError(400, 'Enter a valid JSON search request.');
  }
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

export function createServer({ items = JSON.parse(readFileSync(new URL('./items.json', import.meta.url), 'utf8')) } = {}) {
  const searches = new Map();
  let nextCleanup = 0;
  let activeSemantic = 0;

  function trackSearch(client) {
    const now = Date.now();
    if (now >= nextCleanup) {
      for (const [address, entry] of searches) {
        if (entry.expires <= now) searches.delete(address);
      }
      nextCleanup = now + SEARCH_WINDOW_MS;
    }
    const entry = searches.get(client);
    if (entry && entry.expires > now) {
      if (entry.count >= SEARCHES_PER_WINDOW) return false;
      entry.count += 1;
      return true;
    }
    if (!entry && searches.size >= MAX_TRACKED_CLIENTS) return false;
    searches.set(client, { count: 1, expires: now + SEARCH_WINDOW_MS });
    return true;
  }

  async function handle(request, response) {
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Referrer-Policy', 'no-referrer');
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('Content-Security-Policy', [
      "default-src 'self'", "img-src 'self' data:", "object-src 'none'", "base-uri 'none'",
      "frame-ancestors 'none'", "form-action 'self'",
    ].join('; '));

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
      return json(response, 200, { configured: configured(), items });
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
    if (!trackSearch(request.socket.remoteAddress)) {
      response.setHeader('Retry-After', '60');
      response.setHeader('Connection', 'close');
      return reject(response, 429, 'Too many searches. Try again in a minute.');
    }

    const { query, station, category, mode } = await input(request);
    const corpus = historical ? archive : items;
    if (historical && (station || category)) return reject(response,400,'Use the archive without desk filters.');
    const eligible = corpus.filter(item => (!station || item.station === station) &&
      (!category || item.category === category));

    const send = matches => {
      const cutoff = historical || station || category ? null : readCutoff(mode,items)
      const signal = review(matches[0]?.score,cutoff)
      return json(response, 200, { results: matches.slice(0,5), mode, total: eligible.length, signal })
    }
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
      if (error instanceof RequestError) {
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
  const host = globalThis.process.env.HOST || '127.0.0.1';
  if (!Number.isInteger(port) || port < 0 || port > 65_535) throw new Error('PORT must be between 0 and 65535.');
  const server = createServer();
  server.on('error', () => {
    console.error('Nishaan could not start on the requested host and port.');
    globalThis.process.exitCode = 1;
  });
  server.listen(port, host, () => {
    const { address, family, port: listeningPort } = server.address();
    const hostname = family === 'IPv6' ? `[${address}]` : address;
    console.log(`Nishaan is listening on http://${hostname}:${listeningPort}`);
  });
}
