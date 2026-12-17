import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';

const [engineSource, warmupSource, inventory] = await Promise.all(
  ['engine.mjs', 'warmup.mjs', 'items.json']
    .map(file => readFile(new URL(`../src/${file}`, import.meta.url), 'utf8')),
);
const items = JSON.parse(inventory);

async function fixture(t) {
  const directory = await mkdtemp(new URL('../.fixture-', import.meta.url));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const src = path.join(directory, 'src');
  await mkdir(src);
  const provider = `
    export const settings = {
      BHARATGEN_API_KEY: 'test-only',
      BHARATGEN_EMBEDDINGS_URL: 'https://test.invalid/v1/embeddings',
    };
    const globalThis = { process: { env: settings } };
    export const calls = [];
    export const requests = [];
    async function fetch(url, options) {
      if (url !== settings.BHARATGEN_EMBEDDINGS_URL || options.redirect !== 'error') {
        throw new Error('Unexpected embedding destination');
      }
      const request = JSON.parse(options.body);
      requests.push(request);
      if (request.model !== 'param2-embedding' || ('instruction' in request && request.instruction!==settings.BHARATGEN_INSTRUCTION)) {
        throw new Error('Unexpected model or instruction');
      }
      calls.push(request.input);
      return Response.json({
        data: request.input.map((_, index) => ({ index, embedding: [index + 1, 1] })),
      });
    }
  `;
  const enginePath = path.join(src, 'engine.mjs');
  const warmupPath = path.join(src, 'warmup.mjs');
  const capture = `
    export const messages = [];
    export const errors = [];
    const console = { log: message => messages.push(message), error: message => errors.push(message) };
    const process = {};
  `;
  await Promise.all([
    writeFile(enginePath, engineSource + provider),
    writeFile(warmupPath, capture + warmupSource),
    writeFile(path.join(src, 'items.json'), inventory),
  ]);
  const engine = await import(pathToFileURL(enginePath).href);
  return { directory, engine, warmupPath };
}

test('warmup creates the cache with three document batches and reuses it on the next invocation', async t => {
  const { directory, engine, warmupPath } = await fixture(t);
  const cold = await import(pathToFileURL(warmupPath).href);
  assert.deepEqual(cold.errors, []);
  assert.match(cold.messages[0], /ready in \d+\.\d+s\. 48 records \(0 cached, 48 fetched in 3 requests\)/);
  assert.equal((await readdir(path.join(directory, '.cache'))).length, 48);

  const warm = await import(pathToFileURL(warmupPath).href + '?warm');
  assert.deepEqual(warm.errors, []);
  assert.match(warm.messages[0], /ready in \d+\.\d+s\. 48 records \(48 cached, 0 fetched in 0 requests\)/);
  assert.deepEqual(engine.calls.map(batch => batch.length), [16, 16, 16]);
  assert.deepEqual(engine.calls.flat(), items.map(engine.recordText));
});

test('concurrent cold searches share the three document batches and embed each query once', async t => {
  const { engine } = await fixture(t);
  await Promise.all([
    engine.semantic('first query', items),
    engine.semantic('second query', items.slice(0, 1), items),
  ]);
  const documents = items.map(engine.recordText);
  assert.deepEqual(engine.calls.filter(batch => batch.length > 1), [
    documents.slice(0, 16),
    documents.slice(16, 32),
    documents.slice(32),
  ]);
  assert.deepEqual(engine.calls.filter(batch => batch.length === 1), [['first query'], ['second query']]);
  await engine.semantic('first query', items);
  assert.deepEqual(engine.calls.slice(5), [['first query']]);
});

test('missing or blank model defaults to Param 2 and alternate settings never send a request', async t => {
  const { engine } = await fixture(t);
  assert.equal(engine.configured(), true);
  assert.equal(engine.runInfo('semantic').model, 'param2-embedding');
  assert.equal(engine.runInfo('semantic').instruction, null);
  engine.settings.BHARATGEN_MODEL = ' ';
  await engine.getVectors(['query with default model'], true);

  engine.settings.BHARATGEN_MODEL = 'alternate';
  assert.equal(engine.configured(), false);
  await assert.rejects(engine.semantic('alternate model', items), /configured embedding endpoint/);
  engine.settings.BHARATGEN_MODEL = 'param2-embedding';
  engine.settings.BHARATGEN_INSTRUCTION = 'custom instruction';
  assert.equal(engine.configured(), false);
  await assert.rejects(engine.warmDocumentCache(items), /configured embedding endpoint/);
  assert.deepEqual(engine.calls, [['query with default model']]);
});

test('the optional instruction is sent only for queries, never document indexing',async t=>{
  const {engine}=await fixture(t);
  engine.settings.BHARATGEN_INSTRUCTION=engine.RETRIEVAL_INSTRUCTION;
  await engine.getVectors(['one document','another document'],false);
  await engine.getVectors(['the query'],true);
  await engine.embedTermBatch(['bag','umbrella']);
  assert.deepEqual(engine.requests.map(r=>r.instruction),[undefined,engine.RETRIEVAL_INSTRUCTION,engine.RETRIEVAL_INSTRUCTION]);
  assert(!Object.hasOwn(engine.requests[0],'instruction'));
  assert.equal(engine.runInfo('semantic').instruction,engine.RETRIEVAL_INSTRUCTION);
  await assert.rejects(engine.embedTermBatch(Array(17).fill('term')), /1 to 16/);
});
