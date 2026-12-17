import { readFile, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { getVectors, keywords, rankVectors, recordText, runInfo } from '../src/engine.mjs'
import { digest as hash, fit, review } from '../src/review.mjs'

const here = file => new URL(file, import.meta.url)
const load = async file => JSON.parse(await readFile(here(file), 'utf8'))
const save = (file, result) => writeFile(here(file), JSON.stringify(result, null, 2) + '\n')
const round = n => Number(n.toFixed(5))

export function summarize(rows, { includeTop5 = false } = {}) {
  const unique = rows.filter(r => r.kind === 'match')
  const summary = {}
  for (const [label, group] of [
    ['all unique targets', unique],
    ['cross-language', unique.filter(r => r.cross)],
    ['same-language', unique.filter(r => !r.cross)],
    ...['hi', 'mr', 'en', 'hinglish'].map(lang => [lang, unique.filter(r => r.lang === lang)])
  ]) {
    const n = group.length
    if (!n) continue
    const hits = k => group.filter(r => r.rank !== null && r.rank <= k).length
    summary[label] = {
      n,
      top1: hits(1),
      top3: hits(3),
      ...(includeTop5 && { top5: hits(5) }),
      mrr: round(group.reduce((sum, r) => sum + (r.rank ? 1 / r.rank : 0), 0) / n)
    }
  }
  const ambiguous = rows.filter(r => r.kind === 'ambiguous')
  const absent = rows.filter(r => r.kind === 'absent')
  return {
    unique: summary,
    ambiguous: {
      n: ambiguous.length,
      twoOrMoreExpectedInTop3: ambiguous.filter(r =>
        r.top5.slice(0, 3).filter(x => r.expected.includes(x.id)).length >= 2
      ).length
    },
    absent: { n: absent.length, returnedAny: absent.filter(r => r.top5.length).length }
  }
}

async function loadSuite() {
  const [items, queries, stress] = await Promise.all([
    load('../src/items.json'),
    load('queries.json'),
    load('stress.json')
  ])
  const byId = new Map(items.map(item => [item.id, item]))
  const splits = {
    dev: queries.filter(q => q.split === 'dev'),
    test: queries.filter(q => q.split === 'test'),
    stress
  }
  for (const [split, cases] of Object.entries(splits)) {
    if (!cases.length) throw Error('Empty split: ' + split)
    for (const q of cases) {
      if (q.expected.some(id => !byId.has(id))) throw Error('Unknown target in ' + q.id)
    }
  }
  return {
    items, byId, splits,
    corpusHash: hash(items),
    queriesHashes: { dev: hash(queries), test: hash(queries), stress: hash(stress) }
  }
}

function collectRows({ byId, splits }, rank) {
  return Object.fromEntries(Object.entries(splits).map(([split, cases]) => [
    split,
    cases.map((q, idx) => {
      const ranked = rank(q, split, idx)
      const position = ranked.findIndex(r => q.expected.includes(r.item.id))
      return {
        ...q,
        cross: q.kind === 'match' ? byId.get(q.expected[0]).lang !== q.lang : null,
        rank: position < 0 ? null : position + 1,
        top5: ranked.slice(0, 5).map(({ item, score }) => ({
          id: item.id, title: item.title, score: round(score)
        }))
      }
    })
  ]))
}

function buildReports(mode, rowsBySplit, { corpusHash, queriesHashes }, completedAt) {
  const system = runInfo(mode)
  const cutoff = fit(rowsBySplit.dev)
  return Object.fromEntries(Object.entries(rowsBySplit).map(([split, predictions]) => {
    const rows = predictions.map(q => ({ ...q, signal: review(q.top5[0]?.score, cutoff) }))
    const metrics = summarize(rows, { includeTop5: true })
    const absent = rows.filter(q => q.kind === 'absent')
    const present = rows.filter(q => q.kind === 'match')
    metrics.warning = {
      flaggedAbsent: absent.filter(q => q.signal !== 'review').length,
      unflaggedAbsent: absent.filter(q => q.signal === 'review').length,
      flaggedPresent: present.filter(q => q.signal !== 'review').length,
      correctTop3WithoutWarning: present.filter(q => q.signal === 'review' && q.rank && q.rank <= 3).length
    }
    return [split, { mode, split, system, completedAt, corpusHash, queriesHash: queriesHashes[split], cutoff, metrics, rows }]
  }))
}

function ablationResults(rowsBySplit, splits) {
  return Object.fromEntries(Object.entries(rowsBySplit).map(([split, rows]) => {
    const { unique, absent, ambiguous } = summarize(rows, { includeTop5: true })
    const groups = Object.fromEntries(Object.entries(unique).map(([name, group]) => [
      name,
      { ...group, hitRates: {
        top1: round(group.top1 / group.n),
        top3: round(group.top3 / group.n),
        top5: round(group.top5 / group.n)
      } }
    ]))
    return [split, {
      queriesHash: hash(splits[split]),
      metrics: { unique: groups, absent, ambiguous },
      ranks: rows.map(({ id, rank, kind, lang, cross }) => ({ id, rank, kind, lang, cross }))
    }]
  }))
}

async function vectorsFor(texts, isQuery, supplied, label) {
  const vectors = supplied ?? await getVectors(texts, isQuery)
  if (!Array.isArray(vectors) || vectors.length !== texts.length) {
    throw Error('Unexpected number of vectors for ' + label)
  }
  return vectors
}

async function saveReports(reports) {
  for (const report of Object.values(reports)) {
    await save(report.mode + '-' + report.split + '.json', report)
  }
}

export async function runSuite({ devVec, regVec, stressVec, vec0, rich } = {}) {
  const suite = await loadSuite()
  const { items, splits, corpusHash } = suite
  const queryVectors = {
    dev: await vectorsFor(splits.dev.map(q => q.text), true, devVec, 'dev queries'),
    test: await vectorsFor(splits.test.map(q => q.text), true, regVec, 'test queries'),
    stress: await vectorsFor(splits.stress.map(q => q.text), true, stressVec, 'stress queries')
  }
  const originalVectors = await vectorsFor(items.map(i => i.text), false, vec0, 'original records')
  const richVectors = await vectorsFor(items.map(recordText), false, rich, 'rich records')
  const semanticRows = (vectors, center) => collectRows(suite, (_q, split, idx) =>
    rankVectors(items, vectors, queryVectors[split][idx], center)
  )
  const keywordRows = useRich => collectRows(suite, q => keywords(q.text, items, useRich))
  const richKeyword = keywordRows(true)
  const richCentered = semanticRows(richVectors, true)
  const completedAt = new Date().toISOString()
  const keyword = buildReports('keyword', richKeyword, suite, completedAt)
  const semantic = buildReports('semantic', richCentered, suite, completedAt)
  const ablation = {
    completedAt,
    corpusHash,
    methods: Object.fromEntries([
      ['keyword-rich', richKeyword],
      ['semantic-rich-centered', richCentered],
      ['semantic-original-raw', semanticRows(originalVectors, false)],
      ['semantic-original-centered', semanticRows(originalVectors, true)],
      ['semantic-rich-raw', semanticRows(richVectors, false)],
      ['keyword-original', keywordRows(false)]
    ].map(([name, rows]) => [name, ablationResults(rows, splits)]))
  }

  await saveReports(keyword)
  await saveReports(semantic)
  await save('ablation.json', ablation)
  return { keyword, semantic, ablation }
}

async function runKeywordSuite() {
  const suite = await loadSuite()
  const rows = collectRows(suite, q => keywords(q.text, suite.items, true))
  const keyword = buildReports('keyword', rows, suite, new Date().toISOString())
  await saveReports(keyword)
  return { keyword }
}

if (globalThis.process?.argv?.[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { keyword, semantic } = process.argv.includes('--keyword-only')
    ? await runKeywordSuite()
    : await runSuite()
  for (const reports of [keyword, semantic].filter(Boolean)) {
    for (const { mode, split, metrics } of Object.values(reports)) {
      console.log(mode, split)
      console.table(metrics.unique)
      console.log('Ambiguous', metrics.ambiguous, 'Absent', metrics.absent, 'Warning', metrics.warning)
    }
  }
}
