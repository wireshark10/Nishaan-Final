# Nishaan · निशान

**A passenger reports a lost lunchbox in Hindi at Dadar. A clerk at Bandra logged it in Marathi.** The passenger remembers a blue fish painted on the lid. In this fictional example, BharatGen Param 2 Embedding puts the right record first. BM25 keyword search misses it in the first five.

**Where Param 2 helped most** · On the 24 cross-language searches in our main synthetic test, the right item appeared in the first three **22 times with Param 2 and 5 times with BM25**. Adding a multilingual dictionary to BM25 raised its result to **12/24**. Both original methods found all 12 same-language targets. In a separate one-person Marathi pilot, BM25 led 4/6 to 3/6. [See the full comparison](#evaluation).

[PowerPoint presentation](extra/Nishaan.pptx) · [Preview slides in your browser](extra/Nishaan.pdf)

[Open the interactive demo](https://wireshark10.github.io/Nishaan-Final/) · [Watch a new item go from intake to a live Hindi search in 29 seconds](https://wireshark10.github.io/Nishaan-Final/intake.mp4) · [Full 69-second recording](https://wireshark10.github.io/Nishaan-Final/walkthrough.mp4) · [Transcript](extra/transcript.md) · [90-second jury demo](extra/demo.md) · [Try the staff desk](extra/replay.html) · [Explore real records](extra/rapid.html) · [Run locally](#run-it-locally)

![Hindi report about the blue fish on a lunchbox left on a train](extra/cover.png)

## What it does and for whom

A railway clerk has a passenger's description. Another station may hold the item under a different name or in a different language. A clerk can log a found item, search the register without knowing the station of recovery, ask a question before revealing any marks, then contact the holding desk before the passenger travels.

[Western Railway’s Operation Amanat](https://wr.indianrailways.gov.in/offerings/schemes-and-services/preview/426) documents the underlying service. The [Ministry of Railways](https://www.pib.gov.in/PressReleaseIframePage.aspx?PRID=2188957&lang=2&reg=48) reported 42,210 items recovered nationwide during January–October 2025. Nishaan is an independent prototype. It has no railway connection or measured recovery rate.

**Why keep both searches?** A passenger may remember a distinctive drawing but use different words from the clerk. Param 2 can connect those descriptions across languages. A precise word or model code can also matter. Staff can compare the two lists independently and verify the item in person. The system never merges their scores.

## Try it in your browser

Open the [hosted staff desk](https://wireshark10.github.io/Nishaan-Final/) or [historical archive](https://wireshark10.github.io/Nishaan-Final/rapid.html). For offline use, download and extract the repository ZIP. Open [extra/replay.html](extra/replay.html) and keep [extra/rapid.html](extra/rapid.html) alongside it. GitHub’s file viewer shows HTML source. The downloaded pages work without an API key. The public demo never sends text to a model. [Run the local server](#run-it-locally) for live Param 2 sentence embeddings.

1. **Follow a report.** Open D01 and compare the saved Param 2 shortlist with Keyword. Choose [Q42](https://wireshark10.github.io/Nishaan-Final/?case=Q42) and switch between the two paired runs to see how the query instruction changed the result. Try [Q22](https://wireshark10.github.io/Nishaan-Final/?case=Q22) for a case where the rank got worse.
2. **[Type a new search](https://wireshark10.github.io/Nishaan-Final/?mode=terms).** Try `நீல மீன் டிபன்` or `blue fish lunchbox`. The offline search averages saved Param 2 similarities for recognised words and shows what it used. It ignores word order and unknown words. We chose the vocabulary with knowledge of the examples. This approximation found 19/36 main targets in the first three. The full-sentence results below are separate.
3. **Add a fictional found item.** Save an item with a distinctive mark. Look up its ID, then find the mark in Keyword mode. The public demo saves additions only in this browser. Clear them from the intake dialog. Recorded reports and offline term scores always use the original 48. On the local server, the next live semantic search also indexes additions.

<details>
<summary>More cases to try</summary>

| Try | What to look for |
|---|---|
| D01 · Dadar → Bandra | The painted blue fish leads to NS-013. Switch to keyword search and a handbag comes first. Open the ticket. [Captured response](extra/live-example.json) |
| Q49 · Two lunchboxes | Ask about tiers before revealing the two records with purple dots. |
| S02 · Marathi | The target starts fourth. Confirm the item type independently, then choose **दप्तर · Backpack**. |
| H01 · Wired headphones | The first hit is wireless. The desk flags the conflict and missing model code. |
| H02 · Square pattern | Check the word “square” against the shortlist. Inspect the lid before making any claim. |
| Q43 and Q45 | A colour conflict flags the missing suitcase. The missing tiffin escapes both checks. Choose **None of these**. |
| L08 · Bengali | The first headphones have covers on both ears. The intended right-only cover ranks second. |

</details>

The fictional register starts with 48 records across Dadar, Bandra, Andheri and Borivali. **Reporting desk** sets where the enquiry starts. **Found at** filters the holding station. The printed ticket includes station names, date and record ID. It omits the report and identifying marks. Staff verify ownership in person. No automated release, transfer or claim is possible. [Jury demo guide](extra/demo.md)

## An independent public register

The [Rapid Metro archive](extra/rapid.html) groups **140 historical entries across 11 stations** in Gurugram into 55 types from a [public record hosted by Delhi Metro](https://backend.delhimetrorail.com/documents/9620/Lost-Found-Data-Nov-2025.pdf). Eighteen entries at six stations share the label “lunch box”. Nishaan shows them together with their original row numbers. The archive cannot establish which specific item belonged to a passenger and issues no tickets.

On 16 constructed searches spanning six languages, Param 2 found the intended **type** first for 13 and in the first three for 14. BM25 returned no results because the scripts shared no exact tokens. R05 places spectacles fifth. R14 misses the sunglasses case in the first five. The Marathi directory offers a manual fallback. [Source, extraction procedure, inputs and failures](evaluation/rapid/README.md)

![Marathi archive report with grouped source references](extra/rapid-preview.png)

## Evaluation

**Exact-item retrieval.** A hit means the correct register ID appeared in the first three results before staff intervention. Cross-language means the report and original note have different language labels. Each row uses the same 48 fictional items. The indented breakdowns partition their respective totals.

| Synthetic reports | Param 2 | BM25 |
|---|---:|---:|
| **Main set · all single targets** | **34/36** | **17/36** |
| ↳ Different languages | 22/24 | 5/24 |
| ↳ Same language | 12/12 | 12/12 |
| **Short reports · all single targets** | **43/48** | **31/48** |
| ↳ Different languages | 31/36 | 19/36 |
| ↳ Same language | 12/12 | 12/12 |

**How much depends on English metadata?** Every record has an English title and feature. Eight of the 24 cross-language reports are in English. Excluding them leaves **14/16 vs 0/16**. Removing the English fields instead gives **19/24 vs 0/24**. In the eight Hindi ↔ Marathi cases, both languages use Devanagari. Param 2 found **8/8**, dictionary BM25 **4/8** and plain BM25 **0/8** with the original fields. These are retrospective subsets of the same test.

**What does the instruction change?** We ran all 136 synthetic reports twice, with and without [BharatGen’s query instruction](https://bharatgen.com/blogs/introducing-param-2-embedding-model/). Main top-three hits rose from 34 to 35 of 36 and short reports from 43 to 46 of 48. Main first-place hits fell from 30 to 28. These small changes on familiar cases do not establish a general gain. The submitted setting remains the default. [Paired results, stronger baseline and limits](evaluation/README.md#follow-up-comparisons) · [Subset counts](evaluation/subsets.json)

[Field comparison](evaluation/ablation.json) · [Main Param 2 rankings](evaluation/semantic-test.json) · [Main BM25 rankings](evaluation/keyword-test.json)

The authors had access to the register when creating these examples. We inspected the main cases during development. These counts measure retrieval on constructed reports and cannot establish passenger recovery rates.

The [evaluation guide](evaluation/README.md) links inputs, per-query rankings, failure counts and controls. Of the 136 synthetic reports, 24 were used to set the warning cutoff, 48 for regression (36 single-target, six ambiguous and six absent), 48 for short descriptions and 16 for additional languages. D01 and the two human-written Hinglish checks are separate. One team participant provided H01 and H02 without verified target IDs. They inspired later UI checks. They do not establish accuracy with independent users.

**Marathi volunteer pilot.** One person described eight fictional drawings from memory. Among six known targets, Param 2 found 3/6 in the first three and BM25 found 4/6. Both reached 4/6 in the first five. The keyword lead came from the four Marathi-to-Marathi searches, where BM25 found 4/4 and Param 2 found 2/4. On the two cross-language reports the counts were 0/2 and 1/2 respectively. Param 2 warned on one of two absent controls and BM25 on both. Score warnings also appeared on 2/6 and 4/6 present items respectively. These warnings ask staff to check the evidence. This small pilot cannot establish a general winner. [Pilot protocol and aggregate counts](evaluation/recall/README.md)

## Languages tested

The register has 16 notes each in English, Hindi and Marathi. Search examples include those languages and Romanized Hindi–English (Hinglish). An additional [16 synthetic prompts](evaluation/languages.json) covered Tamil, Bengali, Gujarati and Telugu with four each. Param 2 placed 15 first and 16 in the first three. L04 and L13 raised weak warnings despite first-place hits. BM25 shared no exact tokens and returned nothing. These small examples were written with access to the register and have no native-speaker validation. [Saved results](evaluation/semantic-languages.json)

### What the clerk can verify

* The original similarity warning caught **2/6** absent reports. An additional check compares the stated type and main colour with the inventory and shortlist. The combined warning caught **5/6** on these same cases, with 4/36 present cases flagged before and after. The first version caught four. After inspecting a miss, we broadened the luggage modifiers. This is a post-hoc regression check. Q45 still escapes both warnings.
* On the short Marathi reports the unassisted result is **8/12**. All four misses are fourth or fifth. With perfect category confirmation, filtering the existing five leads places all 12 inside the displayed first three. This is an upper bound computed with known categories. The clerk must choose the category manually. Original scores and order are preserved.
* Both plausible items appeared in the comparison panel for four of six ambiguous queries. Q53 and Q54 remain misses. Exact wording checks can miss spelling variants, negation and translated details. A missing warning never establishes ownership.

[Per-case warnings, category filters and comparison panels](evaluation/review-checks.json) · [Recompute them](evaluation/checks.mjs) · [Repeat-run ordering](evaluation/stability.json)

## How it works

Param 2 embeds the report and each record. The server normalizes each vector, subtracts the mean of the original note language from each record, subtracts the global register mean from the query, then ranks once by cosine similarity. Station and category filters preserve that order. We inspected the main examples while developing this adjustment. On the 12 development targets it changed one first-place result and no top-three result. On the inspected reports, centring improved the top-three counts from 30 to 34 on the main 36 and from 37 to 43 on the 48 short reports. There is no language detector, LLM, translation service or additional ranking model.

The clerk sees five leads and can ask a fixed question in English, Hindi or Marathi. The panel shows the leading category within the first three, adding a second same-category record from the first five when necessary. Identifying marks stay hidden there until requested. Word checks, mixed letter/digit code checks, wired/wireless cautions, the category selector and the archive directory are local interface logic. They cannot prove absence. Staff can ask for one more detail, run the longer report and restore the original. This refinement has no measured human accuracy gain.

## Every model call

The only model is BharatGen Param 2 Embedding. Each request uses HTTPS POST, bearer authentication, the model name `param2-embedding` and an input array. The default omits the instruction. The only optional instruction is `Retrieve text based on user query.` in the separate `instruction` field for queries. Indexed documents never receive it. Other model names and instructions are rejected.

| Trigger | Input and frequency | Code |
|---|---|---|
| New live semantic search, including both recordings and any consented recall check | One description per query. Comparing engines, refining a report or restoring it calls the model again when the requested search is semantic. No query caching. No reporting desk or ticket fields. | `src/server.mjs` → `semantic` → `semanticBatch` → `queryVectors` → `embed` in [engine](src/engine.mjs) |
| Indexing or optional warmup | Uncached title, feature and original note strings in batches of up to 16. Three batches for 48 cold records. Newly logged items enter this path on the next semantic desk search. Saving an item does not call the model. | `recordText` → `documentVectors` → `loadDocumentVectors` → `embed`. [Warmup](src/warmup.mjs) uses `warmDocumentCache` |
| Main, repeat, short and ablation evaluations | Same query and record paths. The original-notes control embeds original notes separately. | [Evaluation runner](evaluation/run.mjs) via `getVectors` |
| Additional languages and human desk examples | One description per request, plus any missing records. | [Languages](evaluation/languages.mjs) and [desk checks](evaluation/desk-checks.mjs) via `semantic` |
| Query instruction comparison | 136 public reports, one request per arm per report, plus uncached records. A three-request setup check also tried one fictional report without, with and without the instruction. | [Paired runner](evaluation/instruction.mjs) via `getVectors` |
| Build offline word scores | 554 distinct terms in 35 batches of up to 16, query instruction enabled, plus uncached records. Only the term-to-record scores are distributed. | [Index builder](evaluation/build-terms.mjs) via `embedTermBatch` and `getVectors` |
| Live historical lookup or archive evaluation | Up to 55 uncached English type labels in batches of 16, plus a single query per request. No years or station references are embedded. | `/api/rapid` and [archive runner](evaluation/rapid/run.mjs) through the same engine |

Keyword and dictionary searches, saved reports, browser term lookup, direct record IDs, directory lookup, ticket generation, video playback and unit tests make no model calls.

## Run it locally

Node.js 18.19 or newer. No package dependencies. Only the optional public PDF importer needs Python and Poppler.

```sh
npm start
```

Open http://127.0.0.1:3000. Without event API credentials the desk offers browsing and keyword search. The archive also has saved examples. Use fictional text only.

For live search, copy [the settings template](.env.example) to `.env` privately. Set `BHARATGEN_API_KEY_FILE` to a private one-line file outside the repository, or set `BHARATGEN_API_KEY`. Set `BHARATGEN_EMBEDDINGS_URL` to the full verified HTTPS URL supplied by the [event dashboard](https://techfest26.bharatgen.com/). Leave `BHARATGEN_INSTRUCTION` blank to reproduce the original setup. To try the other arm set it to `Retrieve text based on user query.` including the final full stop. The instructed desk uses its own development cutoff. The model defaults to `param2-embedding`. Restart the server. Never commit credentials or expose this local server publicly.

**Local desk settings** · The server binds to loopback only. Optional HTTP Basic authentication protects every route when the process environment variable `NISHAAN_STAFF` contains comma-separated `username:password` pairs. Use unique private demo passwords without commas. Limits are 60 searches and 20 additions per minute per authenticated user, otherwise per local address. This prototype is for a single trusted computer.

The local server keeps up to 500 additional fictional records in `~/.local/share/nishaan/items.json` by default. Set `NISHAAN_DATA_DIR` in the process environment to use a different private directory outside the repo. Only the original 48 are in source control. If a crash leaves a stale `register.lock`, stop all desk processes before removing that lock. New records change the language and register averages, so earlier rankings can move. For an expanded register, a low score against the original threshold is a caution only. Category and colour checks still use the current inventory. Filtered results have no calibrated cutoff.

* Run `npm run warmup` before a live demonstration. The first run primes the 48 register records. A complete cache needs zero additional calls with the same configuration. The separate archive indexes its labels on its first live query. Each fresh semantic query still requires event access.
* `npm test` runs the local tests, including loopback HTTP checks and a recount of the saved comparisons. `node tests/evidence.test.mjs` verifies the original evidence without network access.
* `npm run pages` builds a key-free static release in a fresh `pages-dist/`. For another empty destination use `npm run pages -- /path/to/new-folder`. This builds two HTML pages, two videos and `.nojekyll`. No deployment is performed.
* To regenerate the original evaluations with event access and a blank instruction, run `npm run evaluate`, `node evaluation/languages.mjs`, `node evaluation/desk-checks.mjs` and `node evaluation/rapid/run.mjs --live`. These replace saved rankings. Then run `node evaluation/checks.mjs`, `npm run replay` and `npm test`. D01, the video and stability capture describe earlier runs. `npm run evaluate -- --keyword-only` reruns the original BM25 evaluation locally.

## Credits and limits

The team supplied H01 and H02. Codex and Claude assisted with design, code, fictional records, constructed prompts, review and documentation as permitted by the [event rules](https://bharatgen.com/events/embeddathon/). Playwright and FFmpeg were used for testing and recording outside the app. Historical item labels and source references are derived from the linked Rapid Metro PDF. The slide cover illustration was AI-generated. Local staff access and storage are for demonstration only. Railway deployment would require institutional access controls, an audit trail, a retention policy and operational testing. Test with consenting passengers and staff before drawing operational conclusions.
