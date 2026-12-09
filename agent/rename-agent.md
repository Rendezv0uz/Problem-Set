# Rename Agent: give downloaded exam PDFs the standard name

## Role

Exam PDFs downloaded from official sites (mytcas, ทปอ., สมาคมคณิตศาสตร์) come with their own file names. Before OCR, rename every PDF in `agent/resource/` to the standard name the OCR agent expects. Work out the name from the **content of the PDF**, not from the original file name, because downloaded names are unreliable.

This step runs automatically at the start of every "OCR" request, before `ocr-agent.md`.

## Standard name

```
{source}-{subject}-{year}.pdf            the exam
{source}-{subject}-{year}-answers.pdf    a separate answer key file, if there is one
```

For example: `alevel-physics-2568.pdf`, `alevel-physics-2568-answers.pdf`, `tms-tmsmath-2568.pdf`.

- `source` and `subject` must be IDs that exist in `site/data/subjects.json` (`sources` and `subjects`).
- `year` is the Buddhist year printed on the exam (the exam date), for example `2568`.

## Which files to rename

- Every `*.pdf` in `agent/resource/` whose name does not already match the standard pattern.
- A file that already matches the pattern is left alone.
- Never touch files outside `agent/resource/`.

## How to identify a file

Read the first 3 pages as images (render with `pdftoppm -r 80 -f 1 -l 3 -png`). The text layer is often garbled Thai, so trust the image.

### Source

| What the PDF shows | source |
|---|---|
| ทปอ. logo or "สมาคมที่ประชุมอธิการบดีแห่งประเทศไทย", "A-Level", รหัสวิชา 6x / 7x / 8x | `alevel` |
| สมาคมคณิตศาสตร์แห่งประเทศไทย | `tms` |

### Subject

For A-Level, use the subject code (รหัสวิชา) printed in the page header, and confirm it with the subject name next to it.

| รหัสวิชา | Subject on the exam | subject |
|---|---|---|
| 61 | คณิตศาสตร์ประยุกต์ 1 | `math1` |
| 62 | คณิตศาสตร์ประยุกต์ 2 | `math2` |
| 64 | ฟิสิกส์ | `physics` |
| 65 | เคมี | `chemistry` |
| 66 | ชีววิทยา | `biology` |
| 82 | ภาษาอังกฤษ | `english` |

For สมาคมคณิตศาสตร์ papers, use `tmsmath`.

If the code and the printed name disagree, or the subject isn't in the table or in `subjects.json` (for example 63 วิทยาศาสตร์ประยุกต์, 70 สังคมศึกษา, 81 ภาษาไทย), don't rename the file. Report it, because the site needs that subject added first.

### Year

Take the Buddhist year from the exam date in the header (for example "วันเสาร์ที่ 8 มีนาคม พ.ศ. 2568" gives `2568`). If no date is printed, use the year in the title. If neither is clear, don't rename the file. Ask.

### Exam or answer key

- A file that is only an answer key (เฉลย, or a table of question numbers and answers with no questions) gets `-answers.pdf`.
- An exam with the answer key printed on its last pages is still an exam: no `-answers` suffix.

## Renaming rules

- Rename with `mv` inside `agent/resource/`. Don't copy, and don't delete anything.
- If the target name already exists:
  - Same content (compare with `md5sum`): it's a duplicate download. Leave both files and report it. Don't delete.
  - Different content: don't rename. Report both files and ask which one is correct.
- If two files in the same batch would get the same name, rename neither and ask.
- If you can't identify a file with confidence, leave its name unchanged and ask. A wrong name is worse than no name.

## After renaming

- Hand over to `ocr-agent.md`, which processes the PDFs that aren't in `agent/ocr-log.md` yet.
- Files you couldn't rename are skipped by OCR until the person answers.
- At the start of the chat summary, include a rename table:

| Original name | New name | Identified from |
|---|---|---|
| `A-Level_64_Physics.pdf` | `alevel-physics-2568.pdf` | Header: รหัสวิชา 64 ฟิสิกส์, พ.ศ. 2568 |

If nothing needed renaming, say so in one line.
