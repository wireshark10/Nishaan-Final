import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { get as httpGet } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createServer } from '../src/server.mjs';

const sample = {
  title: 'Steel lunchbox',
  text: 'झाकणावर एक तारा आहे. A lavender camellia label is inside.',
  lang: 'mr',
  station: 'Borivali',
  date: '2024-02-29',
  category: 'Lunchbox',
  color: 'Silver',
  feature: 'Lavender camellia label',
};

async function serve(t, options) {
  const server = createServer(options);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const stop = async () => {
    if (!server.listening) return;
    const closed = once(server, 'close');
    server.close();
    server.closeAllConnections();
    await closed;
  };
  t.after(stop);
  const root = `http://127.0.0.1:${server.address().port}`;
  const get = (path, headers) => fetch(root + path, { headers });
  const post = (path, body, headers) => fetch(root + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body),
  });
  return { root, get, post, stop };
}

test('intake preserves the seed and serializes submissions into a private file', async t => {
  const dataDir = await mkdtemp(join(tmpdir(), 'nishaan-test-'));
  t.after(() => rm(dataDir, { recursive: true, force: true }));
  const seedPath = new URL('../src/items.json', import.meta.url);
  const seedBefore = await readFile(seedPath, 'utf8');
  const source = JSON.parse(seedBefore);
  const first = await serve(t, { dataDir, items: source });
  const pending = await Promise.all([
    first.post('/api/items', sample),
    first.post('/api/items', { ...sample, title: '  Spare lunchbox  ' }),
    first.post('/api/items', { ...sample, title: 'Round lunchbox' }),
  ]);
  const items = await Promise.all(pending.map(async response => {
    assert.equal(response.status, 201);
    return (await response.json()).item;
  }));
  assert.deepEqual(items.map(item => item.id).sort(), ['NS-049', 'NS-050', 'NS-051']);
  assert(items.some(item => item.title === 'Spare lunchbox'));
  assert.equal(source.length, 48);
  assert.equal(await readFile(seedPath, 'utf8'), seedBefore);
  await first.stop();

  const saved = JSON.parse(await readFile(join(dataDir, 'items.json'), 'utf8'));
  assert.deepEqual(saved, items.sort((left, right) => left.id.localeCompare(right.id)));
  assert.equal((await stat(join(dataDir, 'items.json'))).mode & 0o777, 0o600);
  assert.deepEqual(await readdir(dataDir), ['items.json']);

  const second = await serve(t, { dataDir });
  const info = await (await second.get('/api/info')).json();
  assert.equal(info.items.length, 51);
  const found = await (await second.post('/api/search', { query: 'camellia', mode: 'keyword' })).json();
  assert.equal(found.results.length, 3);
  assert(found.results.every(({ item }) => item.id >= 'NS-049'));
  assert.equal(found.signal, 'unrated');
  assert.equal(found.referenceWeak, true);
  const filtered = await (await second.post('/api/search', { query: 'camellia', mode: 'keyword', station: 'Borivali' })).json();
  assert.equal(filtered.signal, 'unrated');
  assert.equal(filtered.referenceWeak, undefined);
  const missing = await (await second.post('/api/search', { query: 'xyzzy', mode: 'keyword' })).json();
  assert.equal(missing.signal, 'empty');
  assert.equal(missing.referenceWeak, undefined);

  await writeFile(join(dataDir, 'register.lock'), '', { mode: 0o600 });
  assert.equal((await second.post('/api/items', sample)).status, 409);
  assert.equal((await (await second.get('/api/info')).json()).items.length, 51);
  await rm(join(dataDir, 'register.lock'));
  const receipt = await second.post('/api/items', sample);
  assert.equal(receipt.status, 201);
  assert.equal((await receipt.json()).item.id, 'NS-052');
});

test('intake validates field types, request JSON, and bounded UTF-8 bodies', async t => {
  const app = await serve(t);
  const invalid = [null, [], { ...sample, id: 'NS-016' }, { ...sample, title: ' ' },
    { ...sample, text: 'x'.repeat(1001) }, { ...sample, feature: '\u0000bad' },
    { ...sample, color: 1234 }, { ...sample, date: '2025-02-29' }, { ...sample, lang: 'ML' },
    { ...sample, station: 'Central' }, { ...sample, category: 'Unknown' }];
  for (const value of invalid) {
    const response = await app.post('/api/items', value);
    assert.equal(response.status, 400);
    assert.equal(typeof (await response.json()).error, 'string');
  }
  assert.equal((await app.get('/api/items')).status, 405);
  assert.equal((await app.post('/api/items', sample, { 'Content-Type': 'text/plain' })).status, 415);
  assert.equal((await app.post('/api/items', { ...sample, text: 'अ'.repeat(4000) })).status, 413);
  const malformed = await fetch(app.root + '/api/items', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{',
  });
  assert.equal(malformed.status, 400);
  assert.equal((await (await app.get('/api/info')).json()).items.length, 48);
  assert.equal((await app.post('/api/items', sample)).status, 201);
  const isolated = await serve(t);
  assert.equal((await (await isolated.get('/api/info')).json()).items.length, 48);
});

test('desk ID lookup skips ranking and honors filters', async t => {
  const app = await serve(t);
  const search = (query, filters = {}) => app.post('/api/search', { query, mode: 'semantic', ...filters });
  const found = await search('  ns-016 ');
  assert.equal(found.status, 200);
  const payload = await found.json();
  assert.equal(payload.exact, true);
  assert.equal(payload.signal, 'unrated');
  assert.deepEqual(payload.results.map(({ item }) => item.id), ['NS-016']);

  for (const [query, filters] of [['NS-999', {}], ['NS-016', { station: 'Dadar' }]]) {
    const response = await search(query, filters);
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.exact, true);
    assert.equal(result.signal, 'empty');
    assert.deepEqual(result.results, []);
  }
  for (const filter of ['station', 'category']) {
    const response = await search('NS-016', { [filter]: 'unknown' });
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, new RegExp(`Unknown ${filter}`));
  }
});

test('loopback host and origin checks block foreign browser requests', async t => {
  const app = await serve(t);
  const hostStatus = host => new Promise((resolve, reject) => {
    httpGet(app.root + '/api/info', { headers: { Host: host } }, response => {
      response.resume();
      resolve(response.statusCode);
    }).on('error', reject);
  });
  assert.equal(await hostStatus('demo.invalid'), 403);
  assert.equal(await hostStatus('127.0.0.1:1'), 403);
  assert.equal((await app.get('/api/info', { Origin: 'https://demo.invalid' })).status, 403);
  assert.equal((await app.post('/api/items', sample, { Origin: 'null' })).status, 403);
  assert.equal((await app.post('/api/items', sample, { Origin: 'http://localhost:1' })).status, 403);
  assert.equal((await app.post('/api/items', sample, { 'Sec-Fetch-Site': 'same-site' })).status, 403);
  assert.equal((await app.post('/api/items', sample, { Origin: app.root, 'Sec-Fetch-Site': 'same-origin' })).status, 201);
  assert.equal((await (await app.get('/api/info')).json()).items.length, 49);
});

test('optional staff authentication protects all routes and isolates search budgets', async t => {
  assert.throws(() => createServer({ staff: 'demo:one,demo:two' }), /unique/);
  const app = await serve(t, { staff: 'demo-a:example-a,demo-b:example-b' });
  const credentials = value => ({ Authorization: 'Basic ' + Buffer.from(value).toString('base64') });
  const first = credentials('demo-a:example-a');
  const second = credentials('demo-b:example-b');
  for (const path of ['/', '/app.js', '/api/info', '/api/rapid-info', '/unknown']) {
    const response = await app.get(path);
    assert.equal(response.status, 401);
    assert.match(response.headers.get('www-authenticate'), /^Basic /);
  }
  assert.equal((await app.post('/api/items', sample, credentials('demo-a:wrong'))).status, 401);
  assert.equal((await app.get('/', first)).status, 200);
  const search = headers => app.post('/api/search', { query: 'NS-016', mode: 'semantic' }, headers);
  for (let i = 0; i < 60; i += 1) assert.equal((await search(first)).status, 200);
  const limited = await search(first);
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get('retry-after'), '60');
  assert.equal((await search(second)).status, 200);
});

test('read-only browsing needs no created folder and clearly reports inaccessible additions', async t => {
  const root=await mkdtemp(join(tmpdir(),'nishaan-read-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const dataDir=join(root,'desk');
  const app=await serve(t,{dataDir});
  const initial=await (await app.get('/api/info')).json();
  assert.equal(initial.items.length,48);
  assert.equal(initial.storageWarning,undefined);
  assert.deepEqual(await readdir(root),[]);
  await writeFile(dataDir,'invalid as a directory');
  const fallback=await (await app.get('/api/info')).json();
  assert.equal(fallback.items.length,48);
  assert.match(fallback.storageWarning,/Only the original/);
  const result=await (await app.post('/api/search',{query:'lunchbox',mode:'keyword'})).json();
  assert(result.results.length>0);
  assert.equal(result.storageWarning,fallback.storageWarning);
  assert((await app.post('/api/items',sample)).status>=400);
  assert.equal(await readFile(dataDir,'utf8'),'invalid as a directory');
});
