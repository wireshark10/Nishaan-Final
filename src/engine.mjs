import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import * as util from 'node:util';

const cacheRoot = new URL('../.cache/', import.meta.url);
const EMBEDDING_MODEL = 'param2-embedding';
export const RETRIEVAL_INSTRUCTION = 'Retrieve text based on user query.';
const DOCUMENT_BATCH_SIZE = 16;
const pendingDocumentLoads = new Map();
let fileEnvironment = {};

function parseEnv(text) {
  if (typeof util.parseEnv === 'function') return util.parseEnv(text);
  const values = {};
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const at = line.indexOf('=');
    if (at < 1) continue;
    let value = line.slice(at + 1).trim();
    const quote = /^["'`]/.test(value) ? value[0] : '';
    const close = quote ? value.indexOf(quote, 1) : -1;
    if (close > 0) value = value.slice(1, close);
    else if (!quote) value = value.replace(/\s+#.*$/, '').trim();
    values[line.slice(0, at).trim()] = value;
  }
  return values;
}


try {
  fileEnvironment = parseEnv(readFileSync(new URL('../.env', import.meta.url), 'utf8'));
} catch (error) {
  if (error.code !== 'ENOENT') throw new Error('Could not load the embedding configuration file.');
}

function configuration() {
  const environment = globalThis.process?.env ?? {};
  const setting = name => (environment[name] ?? fileEnvironment[name])?.trim();
  const model = setting('BHARATGEN_MODEL') || EMBEDDING_MODEL;
  const instruction = setting('BHARATGEN_INSTRUCTION') || null;
  if (model !== EMBEDDING_MODEL || (instruction && instruction !== RETRIEVAL_INSTRUCTION)) return null;

  let key = setting('BHARATGEN_API_KEY');
  const keyFile = setting('BHARATGEN_API_KEY_FILE');
  if (!key && keyFile) {
    try { key = readFileSync(keyFile, 'utf8').trim(); }
    catch { return null; }
  }
  const endpoint = setting('BHARATGEN_EMBEDDINGS_URL');
  if (!key || /\s/u.test(key) || !endpoint) return null;

  let url;
  try {
    url = new URL(endpoint);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.hash) return null;

  return { key, url: url.href, model, instruction };
}

export function configured() {
  return configuration() !== null;
}

function requireConfiguration() {
  const config = configuration();
  if (!config) throw new Error('Semantic search requires a configured embedding endpoint.');
  return config;
}

function tokens(text) {
  return text.normalize('NFC').toLowerCase().replace(/[\u200C\u200D]/gu, '')
    .match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
}

export function recordText(item) {
  return item.title && item.feature ? `${item.title}. ${item.feature}. ${item.text}` : item.text;
}

export function keywords(query, items, rich = true) {
  const terms = [...new Set(tokens(query))];
  if (!terms.length || !items.length) return [];

  const documents = items.map(item => {
    const words = tokens(rich ? recordText(item) : item.text);
    const counts = new Map();
    for (const word of words) counts.set(word, (counts.get(word) ?? 0) + 1);
    return { item, counts, length: words.length };
  });

  const averageLength = documents.reduce((sum, doc) => sum + doc.length, 0) / documents.length || 1;
  const weights = terms.map(term => {
    const frequency = documents.filter(doc => doc.counts.has(term)).length;
    return Math.log1p((documents.length - frequency + 0.5) / (frequency + 0.5));
  });
  const k = 1.2;
  const b = 0.75;

  return documents.map(({ item, counts, length }) => {
    const normalization = k * (1 - b + b * length / averageLength);
    const score = terms.reduce((sum, term, index) => {
      const count = counts.get(term) ?? 0;
      return sum + weights[index] * count * (k + 1) / (count + normalization);
    }, 0);
    return { item, score };
  }).filter(result => result.score > 0).sort((a, b) => b.score - a.score);
}

function norm(vector) {
  return Math.hypot(...vector);
}

function validVector(vector) {
  if (!Array.isArray(vector) || !vector.length || vector.length > 16_384) return false;
  if (!vector.every(Number.isFinite)) return false;
  const magnitude = norm(vector);
  return magnitude > 0 && Number.isFinite(magnitude);
}

export function cosine(a, b) {
  if (!validVector(a) || !validVector(b) || a.length !== b.length) {
    throw new Error('Embedding vectors have incompatible dimensions or values.');
  }
  const aNorm = norm(a);
  const bNorm = norm(b);
  const score = a.reduce((sum, value, index) => sum + (value / aNorm) * (b[index] / bNorm), 0);
  return Math.max(-1, Math.min(1, score));
}

function mean(vectors) {
  const result = Array(vectors[0].length).fill(0);
  for (const vector of vectors) {
    for (let index = 0; index < result.length; index += 1) result[index] += vector[index];
  }
  return result.map(value => value / vectors.length);
}

function unitVector(vector) {
  const magnitude = norm(vector);
  return vector.map(value => value / magnitude);
}

function subtract(vector, offset) {
  return vector.map((value, index) => value - offset[index]);
}

export function rankVectors(items, recordVectors, queryVector, center = true) {
  if (items.length !== recordVectors.length) throw new Error('Expected one vector per record.');
  if (!items.length) return [];

  const rank = (vectors, query) => items.map((item, index) => ({ item, score: cosine(query, vectors[index]) }))
    .sort((a, b) => b.score - a.score);
  const raw = () => rank(recordVectors, queryVector);
  if (!center || items.some(item => !item.lang)) return raw();
  if (!validVector(queryVector) || recordVectors.some(vector => !validVector(vector) ||
      vector.length !== queryVector.length)) return raw();

  const records = recordVectors.map(unitVector);
  const groups = new Map();
  for (const [index, item] of items.entries()) {
    if (!groups.has(item.lang)) groups.set(item.lang, []);
    groups.get(item.lang).push(records[index]);
  }
  if ([...groups.values()].some(group => group.length < 2)) return raw();

  const groupMeans = new Map([...groups].map(([lang, group]) => [lang, mean(group)]));
  const centeredRecords = records.map((vector, index) => subtract(vector, groupMeans.get(items[index].lang)));
  const centeredQuery = subtract(unitVector(queryVector), mean(records));
  // Treat numerical residue around zero as degenerate too.
  if ([centeredQuery, ...centeredRecords].some(vector => norm(vector) <= 1e-12)) return raw();
  return rank(centeredRecords, centeredQuery);
}

const MAX_RESPONSE_BYTES = 16 * 1024 * 1024;

async function responseJson(response) {
  if (!response.body || Number(response.headers.get('content-length')) > MAX_RESPONSE_BYTES) {
    await response.body?.cancel();
    throw new Error('Invalid embedding response.');
  }
  const reader = response.body.getReader();
  const chunks = [];
  let length = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > MAX_RESPONSE_BYTES) {
        await reader.cancel();
        throw new Error('Embedding response exceeded the size limit.');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return JSON.parse(Buffer.concat(chunks, length).toString('utf8'));
}

async function embed(input, { url, key, model }, instruction = null) {
  let data;
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ input, model, ...(instruction && { instruction }) }),
      redirect: 'error',
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error('Embedding request failed.');
    }
    ({ data } = await responseJson(response));
  } catch {
    throw new Error('The embedding service is unavailable or returned an invalid response.');
  }
  if (!Array.isArray(data) || data.length !== input.length) {
    throw new Error('The embedding service returned an unexpected number of vectors.');
  }

  const indexed = data.some(row => row?.index !== undefined);
  const vectors = Array(input.length).fill(null);
  for (const [position, row] of data.entries()) {
    const index = indexed ? row?.index : position;
    if (!Number.isInteger(index) || index < 0 || index >= input.length || vectors[index] ||
        !validVector(row?.embedding)) {
      throw new Error('The embedding service returned invalid vectors.');
    }
    vectors[index] = row.embedding;
  }
  if (vectors.some(vector => vector.length !== vectors[0].length)) {
    throw new Error('The embedding service returned incompatible vector dimensions.');
  }
  return vectors;
}

function cacheFile(text, config) {
  const digest = createHash('sha256')
    .update(JSON.stringify([1, config.url, config.model, config.key, text]))
    .digest('hex');
  return new URL(`${digest}.json`, cacheRoot);
}

async function readVector(file) {
  try {
    const vector = JSON.parse(await readFile(file, 'utf8'));
    return validVector(vector) ? vector : null;
  } catch {
    return null;
  }
}

async function writeVector(file, vector) {
  const temporary = new URL(`.${randomUUID()}.tmp`, cacheRoot);
  try {
    await mkdir(cacheRoot, { recursive: true, mode: 0o700 });
    await writeFile(temporary, JSON.stringify(vector), { mode: 0o600, flag: 'wx' });
    await rename(temporary, file);
    return true;
  } catch {
    await rm(temporary, { force: true }).catch(() => {});
    return false;
  }
}

async function queryVectors(texts, config) {
  const vectors = [];
  for (const text of texts) {
    const [vector] = await embed([text], config, config.instruction);
    vectors.push(vector);
  }
  return vectors;
}

async function loadDocumentVectors(records, config, expectedDimensions) {
  const entries = await Promise.all(records.map(async ({ text, file }) => {
    const cached = await readVector(file);
    const compatible = cached && (expectedDimensions === undefined || cached.length === expectedDimensions);
    return { text, file, vector: compatible ? cached : null };
  }));
  const missing = entries.filter(record => !record.vector);
  let batches = 0;
  let failedWrites = 0;
  let fetchedDimensions = expectedDimensions;
  for (let offset = 0; offset < missing.length; offset += DOCUMENT_BATCH_SIZE) {
    const batch = missing.slice(offset, offset + DOCUMENT_BATCH_SIZE);
    const vectors = await embed(batch.map(record => record.text), config);
    if (fetchedDimensions !== undefined && vectors[0].length !== fetchedDimensions) {
      throw new Error('The embedding service returned incompatible vector dimensions.');
    }
    fetchedDimensions = vectors[0].length;
    const written = await Promise.all(batch.map((record, index) => {
      record.vector = vectors[index];
      return writeVector(record.file, record.vector);
    }));
    failedWrites += written.filter(success => !success).length;
    batches += 1;
  }

  return {
    byText: new Map(entries.map(record => [record.text, record.vector])),
    fetchedDimensions,
    cached: entries.length - missing.length,
    fetched: missing.length,
    batches,
    failedWrites,
  };
}

function documentVectors(texts, config, expectedDimensions) {
  const records = [...new Set(texts)].map(text => ({ text, file: cacheFile(text, config) }));
  const signature = JSON.stringify([expectedDimensions, records.map(record => record.file.href)]);
  let pending = pendingDocumentLoads.get(signature);
  if (!pending) {
    pending = loadDocumentVectors(records, config, expectedDimensions)
      .finally(() => pendingDocumentLoads.delete(signature));
    pendingDocumentLoads.set(signature, pending);
  }
  return pending;
}

export async function warmDocumentCache(items) {
  const texts = items.map(recordText);
  const config = requireConfiguration();
  let documents = await documentVectors(texts, config);
  if (documents.failedWrites) throw new Error('Could not persist the document cache.');
  const dimensions = documents.fetchedDimensions ?? documents.byText.get(texts[0])?.length;
  if ([...documents.byText.values()].some(vector => vector.length !== dimensions)) {
    const repaired = await documentVectors(texts, config, dimensions);
    documents = {
      cached: documents.cached - repaired.fetched,
      fetched: documents.fetched + repaired.fetched,
      batches: documents.batches + repaired.batches,
      failedWrites: repaired.failedWrites,
    };
  }
  const { cached, fetched, batches, failedWrites } = documents;
  if (failedWrites) throw new Error('Could not persist the document cache.');
  return { records: items.length, cached, fetched, batches };
}

export async function getVectors(texts, isQuery) {
  if (!texts.length) return [];
  const config = requireConfiguration();
  if (isQuery) return queryVectors(texts, config);
  const documents = await documentVectors(texts, config);
  return texts.map(text => documents.byText.get(text));
}

export async function semantic(query, items, referenceItems = items) {
  return (await semanticBatch([query], items, referenceItems))[0];
}

export async function semanticBatch(queries, items, referenceItems = items) {
  const config = requireConfiguration();
  if (!items.length || !queries.length) return queries.map(() => []);

  const texts = referenceItems.map(recordText);
  const [queriesEmbedded, documents] = await Promise.all([
    queryVectors(queries, config),
    documentVectors(texts, config),
  ]);
  const dimensions = queriesEmbedded[0].length;
  if (documents.fetchedDimensions !== undefined && documents.fetchedDimensions !== dimensions) {
    throw new Error('The embedding service returned incompatible query and record dimensions.');
  }
  const compatible = [...documents.byText.values()].every(vector => vector.length === dimensions);
  const records = compatible ? documents : await documentVectors(texts, config, dimensions);
  const recordVectors = texts.map(text => records.byText.get(text));
  const eligible = new Set(items);
  return queriesEmbedded.map(vector => rankVectors(referenceItems, recordVectors, vector)
    .filter(result => eligible.has(result.item)));
}

export function runInfo(mode) {
  if (mode === 'keyword') return {name:'BM25', k1:1.2, b:0.75, strategy:'rich-bm25-v2'}
  return {name:'Param 2 Embedding', model:EMBEDDING_MODEL,
    instruction:configuration()?.instruction ?? null, queryBatch:1, strategy:'rich-language-centered-cosine-v2'}
}

// Offline term index only. The sentence evaluation always sends a single query.
export async function embedTermBatch(terms) {
  if (!terms.length || terms.length > DOCUMENT_BATCH_SIZE) throw Error('Expected 1 to 16 terms.');
  return embed(terms, requireConfiguration(), RETRIEVAL_INSTRUCTION);
}
