# What a public lost-property register can tell us

The [Rapid Metro Lost & Found Record hosted by Delhi Metro](https://backend.delhimetrorail.com/documents/9620/Lost-Found-Data-Nov-2025.pdf) contains 140 numbered entries from June 2019 to July 2025, across 11 station labels. The PDF lists objects, dates, quantities and locations. It supplies no passenger descriptions paired with a verified return. This demonstration cannot check availability, identity or ownership. These entries are separate from the fictional Mumbai register.

## Reproduce the register

Save the linked source PDF privately. From the repository root, run the commands below with Python 3 and Poppler's pdftotext installed.

```sh
python3 evaluation/rapid/extract.py /path/to/source.pdf > /tmp/rapid-groups.json
cmp /tmp/rapid-groups.json evaluation/rapid/groups.json
node evaluation/rapid/run.mjs
```

The [extractor](extract.py) checks the PDF hash, reads all source row numbers in order and joins multi-line entries 33, 121 and 136 using simplified names. It normalizes capitalization, variants and spelling, groups two complex descriptions as mixed belongings, and keeps the source number, station and year. Some variants like earphones and ear pods remain distinct. Counts refer to entries. A row with several objects still counts once.

The [55 normalized English labels](groups.json) are retrieval candidates. Each maps to all its original entries. For example, 18 entries at six stations share the lunch box label. Showing one particular lunch box as a confirmed match would overstate what the source can tell us. The manual Marathi directory is a separate way to navigate the same entries. Its labels are interface text, excluded from retrieval.

## Fixed illustrative run

The author saw the type list and prepared [16 synthetic reports](queries.json) with distinct target types before calling the API. The question hash is `ce9dce33a6fce792df8da64a9ba2c730a40947fef3321ab1cc1c83074aef2e99` using SHA-256 of JavaScript JSON.stringify. We used the same centred cosine search as the staff desk. The 55 labels are all English, so they share a single mean. BM25 used those same labels. No station or year was sent for embedding.

| Report language | First | First three | First five |
|---|---:|---:|---:|
| Marathi | 5/6 | 5/6 | 6/6 |
| Hindi | 3/4 | 4/4 | 4/4 |
| Tamil | 2/2 | 2/2 | 2/2 |
| Bengali | 1/2 | 1/2 | 1/2 |
| Gujarati | 1/1 | 1/1 | 1/1 |
| Telugu | 1/1 | 1/1 | 1/1 |
| Total | 13/16 | 14/16 | 15/16 |

[See every rank and miss](results.json). R05 ranked spectacles fifth, R08 ranked earrings third, and R14 missed the sunglasses case in its first five. BM25 returned no results because there were no shared tokens. The small set and script mismatch make this an illustration of cross-script search. It supplies no estimate of field performance. In a separate live browser check, the Marathi query “माझी छत्री गाडीत राहिली.” returned a watch first even though the longer R02 umbrella example succeeded.

The dry run above validates the inputs without credentials. With event access, `node evaluation/rapid/run.mjs --live` replaces the saved rankings. Run `npm run replay` afterward. The historical source could change. The extractor deliberately stops if the source bytes change.
