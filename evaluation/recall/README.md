# Marathi volunteer recall pilot

One consented export returned on 17 December 2026 contained eight Marathi descriptions of fictional drawings. Six drawings had a preassigned register ID and two were absent controls. There were no skips or scoring errors. The export cannot verify prior familiarity with the register. This is a one-person observation, separate from the synthetic evaluation and the two unlabelled team examples.

## What happened

| Retrieval measure | Param 2 | BM25 |
|---|---:|---:|
| Correct ID first, out of six | 2 | 4 |
| Correct ID in the first three, out of six | 3 | 4 |
| Correct ID in the first five, out of six | 4 | 4 |

At three results, both methods found the target for two drawings. Param 2 alone found one, BM25 alone found two, and both missed one. A clerk who inspects both lists could see five of the six targets. This last count is a retrospective union of up to six leads, so it is not a top-three result for a combined system.

| Caution measure | Param 2 | BM25 |
|---|---:|---:|
| Score warning on absent controls | 1/2 | 2/2 |
| Score warning on present items | 2/6 | 4/6 |
| Score warning or type/colour caution on absent controls | 1/2 | 2/2 |
| Score warning or type/colour caution on present items | 2/6 | 5/6 |

BM25 found one more target in its first three and raised cautions more often, including when the item was present. A caution asks for a human check. It neither removes a result nor establishes that an item is absent. The comparison does not establish a general preference between engines. Drawing interpretation and recall can both affect performance.

## How we scored it

The fixed [48-item register](../../src/items.json) and preassigned drawing key were used without edits. Each non-skipped description went once to the live Param 2 search and once to local BM25. Neither station nor category was supplied. For each cutoff, the target ID had to appear among the first returned IDs before staff interaction. The two absent controls never entered those denominators. Score warnings were taken from the frozen desk response. The additional type/colour check was reproduced locally on each original shortlist with the same interface code. No thresholds or rankings were changed.

[Aggregate counts](aggregate.json) include the SHA-256 of the register file and paired top-three outcomes. The organizer rechecked the returned IDs, warning thresholds and BM25 rankings privately. The consent covers aggregate publication only. Public readers can check the arithmetic but cannot reconstruct individual reports or rerun the private data.

## Collection protocol

1. Invite participants who have not seen the register or the target descriptions. Explain the purpose and how anonymous text will be processed. Obtain consent first.
2. Present the same eight drawings in random order. Six correspond to distinct fictional items and two are absent controls. Fix the answer key before collecting answers. Hide each picture before the report is typed. Allow skipping. The participant chooses the language and phrasing.
3. Collect no names, contact details, serial numbers or real property details. The offline form has no network calls. Returning its export to the organizer is voluntary. Check privately for identifying text before sending any query to the event embedding service.
4. Score every non-skipped report once per method against the unchanged 48 records with no staff filters. Record failed API requests separately and keep misses. Count rank-one and top-three hits only for known targets. On absent controls record original warning signals separately. Never combine these cases with synthetic results.
5. Share only aggregates, including participant, answer, skip and error counts. The drawings and volunteer tool were created from the register. This tests independent wording and recall of visible details. It cannot measure outcomes with actual railway passengers.

The private form, answer key and scoring files are excluded from the repository and static demo to protect the exercise and volunteer data.

### Why investigate the language split?

We grouped the same six known targets by the language of the original register note, using the saved rankings only. For four Marathi notes, BM25 hit four and Param 2 hit two in the first three. For the other two notes, BM25 hit zero and Param 2 hit one. This locates the gap in this pilot without proving a cause. The sample is too small for a general claim. [Aggregate breakdown](language-summary.json)

The desk now lets staff ask for one more remembered detail and compare against the original search. A future test should collect that answer before revealing any leads. Use new participants and unseen targets, apply the same extra text to both methods and retain every miss. No improvement from clarification has been measured here.
