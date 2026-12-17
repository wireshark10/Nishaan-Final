import { readFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';

const started = performance.now();

try {
  const { configured, warmDocumentCache } = await import('./engine.mjs');
  if (!configured()) {
    console.error('Configure the event HTTPS URL and a private BharatGen key. Use model param2-embedding and leave the instruction blank.');
    process.exitCode = 1;
  } else {
    const items = JSON.parse(await readFile(new URL('./items.json', import.meta.url), 'utf8'));
    const { records, cached, fetched, batches } = await warmDocumentCache(items);
    const seconds = ((performance.now() - started) / 1000).toFixed(2);
    const requests = batches === 1 ? 'request' : 'requests';
    console.log(`Param 2 document cache ready in ${seconds}s. ${records} records (${cached} cached, ${fetched} fetched in ${batches} ${requests}).`);
  }
} catch {
  console.error('Warmup failed. Check the BharatGen configuration, event API availability, and .cache write access.');
  process.exitCode = 1;
}
