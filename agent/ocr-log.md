# OCR Log

PDFs in `agent/resource/` that have already been converted to JSON. One row per PDF.

Status values:
- `awaiting review`: JSON is in `agent/output/`, not yet checked by a person.
- `published`: reviewed and copied into `site/`.

| PDF | OCR date | Output | Problems | Images | Answer key | Status |
|---|---|---|---|---|---|---|
| alevel-physics-2568.pdf | 2026-11-06 | alevel-physics-2568.json | 30 | 9 | Inside PDF (page 23) | published |
| alevel-math1-2568.pdf | 2026-11-06 | alevel-math1-2568.json | 30 | 2 | Inside PDF (page 21) | published |
| alevel-english-2568.pdf | 2026-11-06 | alevel-english-2568.json | 80 | 3 | Inside PDF (page 37) | awaiting review |
