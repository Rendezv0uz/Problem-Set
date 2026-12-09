# ProblemWeb guide

How to get the project running on your computer, make PDFs, add new exams and share your changes.

## What's in the project

| Folder | What it is |
|---|---|
| `site/` | The website: plain HTML, CSS and JavaScript, no build step. This is the only folder that gets deployed. |
| `site/data/` | All the content: `subjects.json` (subjects, tests and topics), `problems/*.json` (questions), `exams.json` (full exam PDFs), `universities.json`. |
| `tools/make_pdf.py` | Makes print-quality problem-set PDFs (LaTeX) from the JSON. |
| `tools/output/` | PDFs made by the tool. They're kept in Git so everyone can see them. |
| `agent/` | Instructions for Claude to turn exam PDFs into JSON (`ocr-agent.md`, `rename-agent.md`), plus the OCR log and output. |

## 1. Get the project

Install [Git](https://git-scm.com/downloads), then:

```
git clone <repo URL>
cd ProblemWeb
```

Already have it? Update before you start working:

```
git pull
```

## 2. Run the website on your computer

The pages load data with `fetch`, so double-clicking `index.html` won't work. Use a local web server:

**Option A: VS Code.** Install the "Live Server" extension, right-click `site/index.html` and choose "Open with Live Server".

**Option B: Python.**

```
cd site
python -m http.server 8000
```

Then open http://localhost:8000 in your browser.

## 3. Make LaTeX PDFs with `tools/make_pdf.py`

### Install (once)

1. **Python 3.10 or newer**: https://www.python.org/downloads/ (on Windows, tick "Add Python to PATH").
2. **A LaTeX distribution with XeLaTeX**:
   - Windows: `winget install MiKTeX.MiKTeX`, then open "MiKTeX Console" → Settings → set "Install missing packages" to **Always**.
   - macOS: `brew install --cask mactex-no-gui`
   - Ubuntu/Debian: `sudo apt install texlive-xetex texlive-latex-extra`
3. **Optional, only for questions with SVG images**: `pip install cairosvg`. If this fails (common on Windows), the tool still works and prints "[ภาพประกอบ: ดูบนเว็บไซต์]" in place of SVG images. The real exam images are PNG and always work.

Check that it worked:

```
xelatex --version
python tools/make_pdf.py --list
```

The fonts (Sarabun for Thai, Inter for English) are already in `tools/fonts/`, so you don't need to install them.

### Use it

Run from the project folder:

```
python tools/make_pdf.py --list
python tools/make_pdf.py --subject math --topics set logic --year-from 2560 --year-to 2568
python tools/make_pdf.py --subject physics --count 10 --title "ฟิสิกส์ สุ่ม 10 ข้อ"
```

| Option | Meaning |
|---|---|
| `--list` | Show every subject, its topics and how many questions each has. |
| `--subject` | A test (`math1`) or a whole group (`math` = Math 1 + Math 2 + TMS). |
| `--topics` | Topic IDs, e.g. `set logic`. Leave out for all topics. |
| `--sources` | e.g. `alevel tms`. Leave out for all sources. |
| `--year-from`, `--year-to` | Buddhist years. |
| `--count` | Pick this many questions at random. `--seed` with the same number gives the same set again. |
| `--title` | Title printed at the top. |
| `--no-answers` | Leave out the answer page. |
| `--out` | Output file. Default: `tools/output/problemset-....pdf`. |
| `--keep-tex` | Also save the `.tex` file. |

If XeLaTeX fails, the tool writes a `.log` file next to the PDF with the error.

## 4. Add a new exam (with Claude)

1. Put the downloaded exam PDF in `agent/resource/`. Any file name is fine.
2. Ask Claude: **"OCR"**. It renames the file to the standard name (e.g. `alevel-physics-2568.pdf`), turns it into JSON in `agent/output/`, and adds a row to `agent/ocr-log.md` as "awaiting review".
3. Check the JSON and images in `agent/output/` against the PDF.
4. Ask Claude to **publish** it. It copies the questions into `site/data/problems/` and the images into `site/images/`, and marks the log row "published".

### Question format (`site/data/problems/<test>.json`)

```json
{
  "id": "alevel-physics-2568-05",
  "source": "alevel",
  "subject": "physics",
  "topics": ["mechanics"],
  "year": 2568,
  "number": 5,
  "type": "choice",
  "question": "ข้อความโจทย์ ใช้ $...$ สำหรับสมการ",
  "image": null,
  "choices": ["...", "...", "...", "...", "..."],
  "answer": "5"
}
```

- `type` is `"choice"` or `"written"`. Written questions have `"choices": null` and the answer as text, plus an optional `"accept"` list of other accepted forms.
- Math uses LaTeX between `$...$` (inline) or `$$...$$` (displayed). In JSON every backslash is doubled: `\\frac`.
- `topics` must be IDs from `subjects.json`. Tests with a `group` (all math tests use `"group": "math"`) use that group's topic list.
- Optional `explanation` is shown on the practice page after answering.

## 5. Share your changes with Git

```
git pull
git add -A
git commit -m "describe what you changed"
git push
```

Always commit your own changes before `git pull`, so Git can merge cleanly.

If Git reports a conflict:

1. `git status` lists the conflicted files.
2. For each file, pick one:
   - `git checkout --theirs path/to/file` keeps the other person's version.
   - `git checkout --ours path/to/file` keeps yours.
   - Or edit the file by hand and remove the `<<<<<<<`, `=======` and `>>>>>>>` markers.
3. `git add path/to/file` marks it resolved.
4. `git commit` finishes the merge.

Other useful commands:
- `git merge --abort` cancels a merge and puts everything back.
- To move files, use `git mv old new` and commit right away, so everyone gets the move on their next pull.

## 6. Deploy (Cloudflare Pages)

Connect the GitHub repo in Cloudflare Pages with:

- Build command: *(leave empty)*
- Build output directory: `site`

Every push to `main` updates the live site.
