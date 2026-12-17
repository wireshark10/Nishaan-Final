import { readFile, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { keywords, runInfo, semantic } from '../src/engine.mjs'
import { digest, readCutoff, review } from '../src/review.mjs'
import { summarize } from './run.mjs'

const languageCodes = ['ta', 'bn', 'gu', 'te']
const split = 'languages'
const load = async file => JSON.parse(await readFile(new URL(file, import.meta.url), 'utf8'))

function validate(items, queries) {
  if (items.length !== 48) throw Error('The language evaluation requires the full 48-item register.')
  const byId = new Map(items.map(item => [item.id, item]))
  if (queries.length !== 16 ||
      new Set(queries.map(q => q.id)).size !== queries.length ||
      languageCodes.some(code => !queries.some(q => q.lang === code)) ||
      queries.some(q => q.split !== split || q.kind !== 'match' || !languageCodes.includes(q.lang) ||
        typeof q.text !== 'string' || !q.text.trim() ||
        !Array.isArray(q.expected) || q.expected.length !== 1 || !byId.has(q.expected[0]))) {
    throw Error('Expected 16 distinct matched queries across Tamil, Bengali, Gujarati, and Telugu.')
  }
  return byId
}

// Use the same per-query search and full reference register as the live app.
// Apply the existing development cutoffs without fitting on these cases.
async function runLanguages() {
  const [items, queries] = await Promise.all([load('../src/items.json'), load('languages.json')])
  const byId = validate(items, queries)
  const methods = [
    ['keyword', text => keywords(text, items)],
    ['semantic', text => semantic(text, items)]
  ]
  const cutoffs = new Map(methods.map(([mode]) => [mode, readCutoff(mode, items)]))
  for (const [mode, cutoff] of cutoffs) {
    if (!Number.isFinite(cutoff)) throw Error('No matching development cutoff for ' + mode)
  }

  const corpusHash = digest(items)
  const queriesHash = digest(queries)
  const reports = []
  for (const [mode, search] of methods) {
    const cutoff = cutoffs.get(mode)
    const rows = []
    for (const query of queries) {
      const ranked = await search(query.text)
      const [target] = query.expected
      const position = ranked.findIndex(({ item }) => item.id === target)
      const top5 = ranked.slice(0, 5).map(({ item, score }) => ({
        id: item.id, title: item.title, score: Number(score.toFixed(5))
      }))
      rows.push({
        ...query,
        cross: query.lang !== byId.get(target).lang,
        rank: position === -1 ? null : position + 1,
        top5,
        signal: review(top5[0]?.score, cutoff)
      })
    }

    const metrics = summarize(rows, { includeTop5: true })
    for (const lang of languageCodes) {
      metrics.unique[lang] = summarize(rows.filter(q => q.lang === lang), { includeTop5: true })
        .unique['all unique targets']
    }
    metrics.warning = {
      flaggedAbsent: 0,
      unflaggedAbsent: 0,
      flaggedPresent: rows.filter(row => row.signal !== 'review').length,
      correctTop3WithoutWarning: rows.filter(row =>
        row.signal === 'review' && row.rank !== null && row.rank <= 3
      ).length
    }
    reports.push({ mode, split, system: runInfo(mode), corpusHash, queriesHash, cutoff, metrics, rows })
  }

  const completedAt = new Date().toISOString()
  for (const report of reports) {
    report.completedAt = completedAt
    const file = new URL(report.mode + '-languages.json', import.meta.url)
    await writeFile(file, JSON.stringify(report, null, 2) + '\n')
    console.log(report.mode, split)
    console.table(report.metrics.unique)
  }
}

// Run explicitly with node evaluation/languages.mjs.
if (globalThis.process?.argv?.[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  await runLanguages()
}
