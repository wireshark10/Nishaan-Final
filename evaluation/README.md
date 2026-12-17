# Evaluation guide

All cases and inventory records are fictional. There are 48 records in [the source register](../src/items.json).

| Split | Inputs | Saved rankings |
|---|---|---|
| Development, 24 reports | [Original queries](queries.json), entries with `split: "dev"` | [Param 2](semantic-dev.json) and [BM25](keyword-dev.json) |
| Main test, 48 reports | [Original queries](queries.json), entries with `split: "test"` | [Param 2](semantic-test.json) and [BM25](keyword-test.json) |
| Short reports, 48 reports | [Short queries](stress.json) | [Param 2](semantic-stress.json) and [BM25](keyword-stress.json) |

Each saved row joins the query, expected record IDs, returned IDs and scores, and the warning state. For headline top-three accuracy, keep rows with `kind: "match"` and count a hit when the expected ID appears in the first three. The main test also holds six ambiguous and six absent reports with their own metrics. Main-test reports were inspected during development, so they are regression tests.

The [six retrieval configurations](ablation.json) show the effect of richer record text and centring. The [repeat run](stability.json) gave identical top-5 order for 48/48 main-split queries.

| Check | Param 2 | BM25, same enriched text |
|---|---:|---:|
| Main, top-1 (36) | 30/36 (83%) | 10/36 (28%) |
| Main, top-3 (36) | 34/36 (94%, 95% CI 82–98%) | 17/36 (47%, 95% CI 32–63%) |
| Main, top-5 (36) | 35/36 (97%) | 19/36 (53%) |
| Main, MRR | 0.898 | 0.394 |
| Short, top-1 (48) | 39/48 (81%) | 23/48 (48%) |
| Short, top-3 (48) | 43/48 (90%, 95% CI 78–95%) | 31/48 (65%, 95% CI 50–77%) |
| Short, top-5 (48) | 48/48 (100%) | 31/48 (65%) |
| Short, MRR | 0.876 | 0.554 |
| Hindi/Marathi reports, record in another language, top-3, main | 14/16 | 0/16 |
| Hindi/Marathi reports, record in another language, top-3, short | 11/16 | 0/16 |
| Ambiguous, both in top-3 (6) | 4/6 | 2/6 |

Per language, top-3, Param 2 / keyword: main EN 12/12 / 9/12, HI 12/12 / 4/12, MR 10/12 / 4/12; short EN 12/12 / 11/12, HI 11/12 / 4/12, MR 8/12 / 4/12, Hinglish 12/12 / 12/12. English reports share a language with the English fields, so Hindi/Marathi reports whose record is in another language are the clean cross-language test. For all Hindi/Marathi reports, top-3 Param 2 / keyword: main 22/24 / 8/24, short 19/24 / 8/24.

Comparison panel (Param 2): appears for 33/36 main and 48/48 short single-target reports; contains the intended record for 32/36 and 44/48. It holds both ambiguous items for 4/6 (misses Q53, Q54).

Absent items: 6/6 still return candidates; the warning fired on 2/6 and on 4/36 present items. The cutoff was fitted on the development split only.

Use the [replay](../extra/replay.html) to inspect saved Param 2 rankings without credentials. See the [main README](../README.md) for commands and limitations.

## Further evidence

The four synthetic splits contain 136 reports. There are three additional demonstrations without benchmark credit.

| Inputs | Evidence | Interpretation |
|---|---|---|
| [16 additional language reports](languages.json) | [Param 2](semantic-languages.json) · [BM25](keyword-languages.json) · [runner](languages.mjs) | Four examples each in Tamil, Bengali, Gujarati and Telugu. Param 2 placed 15 first and 16 in the top three. BM25 had no shared tokens. |
| [Two human-written desk checks](desk-checks.json) | [Both outputs](desk-results.json) · [runner](desk-checks.mjs) | One team participant supplied two fictional Hinglish descriptions. There are no verified target IDs. Category retrieval alone cannot show identity. |
| [D01](../extra/live-example.json) | A saved live search and keyword comparison, including elapsed times | One illustrative Hindi-to-Marathi example. The latency of this single request is machine and network dependent. |

The 16 prompts were constructed with access to the inventory. We fixed the questions and selected targets before running the unchanged model and development cutoff. SHA-256 of the parsed array serialized with JavaScript JSON.stringify was `000107bbb894cd7ea946cf2952c680139561e81520e3b98cab0d6d592e1fc433`. Each target is distinct. No native-speaker review was performed. L08 ranks NS-034 above NS-033. L04 and L13 give weak warnings on first-place hits.

H01 and H02 were tried after freezing the register. The top semantic results were a wireless headset for a wired report and a lunchbox with a dented lid for a square pattern. Both passed the original score threshold. We added the literal wording aid after observing these examples. Its behavior on them is a regression check. No search result or threshold changed.

## Verify without event access

Run `node tests/evidence.test.mjs` from the project root. It checks input hashes, recomputes BM25 shortlists, recounts top-1, top-3 and top-5 hits from IDs, verifies warning logic and checks the replay against the files. This audits the saved evidence. Reproducing the underlying embeddings requires event access. See [run instructions](../README.md#run-it-locally).

## Additional checks kept separate from ranking

Run `node evaluation/checks.mjs` to regenerate the [per-case warnings, category filters and initial comparison panels](review-checks.json) from saved results without a network request.

* The similarity cutoff alone warned on 2/6 absent items. The additional item-type and body-colour check identified four cases on the initial pass. After examining Q43 we broadened the allowed luggage modifiers and reached 5/6 on the same six cases. Q45 is the remaining miss. The combined signal still flags 4/36 present main targets. This is post-hoc analysis.
* The recorded rank of each missed short Marathi target is fourth (S02, S06, S18) or fifth (S30). With perfect category confirmation, filtering the saved five before displaying the first three yields 12/12. This is an upper bound that assumes correct input. The unassisted result stays 8/12. The UI only filters after a human chooses a category.
* The [Rapid Metro archive](rapid/README.md) measures item type against historical entries. Its manual Marathi directory is excluded from scoring.
* In a separate [Marathi recall pilot](recall/README.md), one volunteer completed eight drawings. On the six known targets, Param 2 found three and BM25 four in the first three. Both reached four in the first five. Two absent controls were scored separately. The two Hinglish team examples remain qualitative feedback.

## Follow-up comparisons

These are retrospective checks on the original fictional reports. The default application, presentation and first table retain the original full-sentence results. The extra runs used no volunteer text.

| Correct ID in first three | Original Param 2 | Param 2 with instruction | Plain BM25 | Dictionary BM25 | Offline terms |
|---|---:|---:|---:|---:|---:|
| Main, 36 targets | 34 | 35 | 17 | 24 | 19 |
| Main, 24 cross-language targets | 22 | 23 | 5 | 12 | 14 |
| Main, 8 Hindi ↔ Marathi targets | 8 | 8 | 0 | 4 | 3 |
| Short, 48 targets | 43 | 46 | 31 | 35 | 37 |
| Additional languages, 16 targets | 16 | 16 | 0 | 6 | 6 |

The main subgroups overlap. English titles and details are included above. With only original notes, centred Param 2 retrieved 6/8 Hindi ↔ Marathi targets, uncentred Param 2 retrieved 7/8 and BM25 retrieved 0/8. The small counts do not establish that centring helps generally. [Per-case ranks and subgroup counts](subsets.json) · [Field controls](ablation.json)

### Query instruction

[Paired trial](instruction.json) · [Runner](instruction.mjs). We alternated which arm went first, keeping the register, ranking and model fixed. Each query was sent once per arm. The instructed arm used the API field `instruction` with `Retrieve text based on user query.` as in the [model release](https://bharatgen.com/blogs/introducing-param-2-embedding-model/). We fitted each warning cutoff on the same 24 development reports separately. The new plain run reproduced the same top-one, top-three and top-five hit or miss for every known target. Ten of the 136 ordered top-five lists differed from the earlier capture. The demo lets you select either fresh run or the original capture.

Comparing the two arms of this fresh run, main first-place hits went from 30 to 28 and top-five hits from 35 to 36. Both arms flagged two of six absent reports. Present-item score warnings fell from four to two out of 36. For Q42 the target went from outside the first five to second. Q22 slipped from first to third. Short-report first-place hits stayed at 39/48. These results concern ranking and warning behaviour on known examples. The differences are small and do not establish a general improvement or measure passenger outcomes.

### Stronger keyword comparison

[Dictionary BM25](dictionary.json) · [Implementation](dictionary.mjs). Replace the longest exact category and colour aliases from the desk warning vocabulary with their canonical words in both the query and each record field. Then make one BM25 pass with the original settings. No target IDs, station or structured category fields enter the text. This tests whether simple multilingual vocabulary explains the gap. It does explain part of it. Inflections, context and unlisted aliases remain limitations. The dictionary was developed with knowledge of this project and has no independent native-language validation.

### What typed text on Pages actually does

The vocabulary was developed with knowledge of the project and example descriptions. The result is a demonstration on known cases. The [vocabulary](terms.json) has 554 distinct normalised terms across seven languages plus Hinglish. The [builder](build-terms.mjs) uses instructed Param 2 term queries and the original document vectors to compute [similarities](term-scores.json), rounded to five decimal places. The [offline code](../src/offline.mjs) matches whole words, preferring longer phrases, and averages the saved similarities for each distinct recognised term once. It ranks the eligible original records directly. Unknown terms are ignored, and zero recognised terms yields no result. The main set had one such miss, the additional language set two. This method loses order, context and negation. New browser additions are available to Keyword and direct ID lookup only.

### Reproduce

Run `node evaluation/dictionary.mjs`, `node evaluation/subsets.mjs` and `npm test` to rebuild and verify the comparisons offline. With a configured event endpoint, `node evaluation/instruction.mjs` and `node evaluation/build-terms.mjs` regenerate the two model-dependent files. These commands replace their respective reports. Then rebuild the subsets and run `npm run replay` before testing. New API responses can differ from saved scores.
