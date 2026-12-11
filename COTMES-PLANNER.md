# COTMES score planner

Two parts, for students who want a COTMES (กสพท) program (medicine, dentistry, veterinary or pharmacy):

1. **Home page (`site/index.html`, section `#dream`)**: a short view that replaced the old
   "dream university" section. Two filters (faculty, then university) and a summary card with the
   latest min / max / average score, seats, and the 2566-2569 minimum scores. A **"วางแผนคะแนน"**
   button opens the planner.
2. **Planner page (`site/planner.html`)**: the full tool. Same two filters, TCAS rounds, score history,
   and sliders to set a target score per subject.

Both parts use the same script, `js/planner.js`. It detects the page: if the `#sliders` element exists
it runs the full planner, otherwise the compact summary. The student's choice is saved in
`localStorage` (key `cotmesPlan`), so the planner opens on the same program picked on the home page.

## What changed in existing files

Because the planner replaced the old section, **two existing files were edited**.
If you merge and get a conflict, this is what the change was:

| File | Change |
|---|---|
| `site/index.html` | The `#dream` section (old university/faculty selects and `#dream-result`) was replaced with the compact planner markup. Added `<link rel="stylesheet" href="css/planner.css">` in `<head>` and `<script src="js/planner.js">` after `js/home.js`. |
| `site/js/home.js` | The old dream-university code (`renderDream`, `initDream`, etc.) was removed. The file now only calls `Layout.init('home')`. |

`site/data/universities.json` and `DataStore.getUniversityData()` are no longer used by the
home page. They were left in place and can be deleted later if nobody else needs them.
`planner.html` is **not in the menu** yet; students reach it from the home page button.

## New files

| File | What it is |
|---|---|
| `site/planner.html` | The full planner page. Has `<body data-layout="planner">`, which makes `planner.js` build the shared header/footer. |
| `site/js/planner.js` | All planner logic (compact + full). Reads `data/cotmes.json`. |
| `site/css/planner.css` | Styles for the planner only. Reuses the colour variables from `style.css`. |
| `site/data/cotmes.json` | The data (see below). |
| `COTMES-PLANNER.md` | This file. |
## What the planner page does

1. **Pick a program with two filters.** First the faculty (medicine, dentistry, veterinary,
   pharmacy), then the university. Only the 56 programs offered in 2569 are listed.
   The university list starts with **"★ use the highest score of this faculty"**: it picks the
   program with the highest minimum score in the latest year (for example Chula in medicine)
   and uses it as the benchmark, with a note saying which program that is.
2. **TCAS rounds.** A short note on rounds 1, 2 and 3. Round 3 is highlighted because
   that is what we coach. Round 1 and 2 details change each year, so the page links to mytcas.com.
3. **Past scores.** Min / max / average, seats, applicants and competition ratio for 2566-2569,
   plus a bar per year showing the min-max range.
4. **Plan.** Seven A-Level sliders plus TPAT1 (each 0-100). The page shows the weighted
   total out of 100 and the gap to each year's minimum. **Recommended target = latest minimum + 5
   points** (the `BUFFER` constant in `planner.js`), used as the default goal, because cutoffs change
   from year to year. The result card shows how far the student is from it. It warns when an A-Level subject
   is under 30% of full marks. You can also type a target total and fill every subject with it.
   Choices are remembered in the browser (`localStorage`, key `cotmesPlan`).

Not built yet: estimating a student's real score from practice results.

## Scoring (same for every COTMES program, confirmed by the site owner)

Total = 100 points. TPAT1 is 30%, A-Level is 70%.

| Part | Points |
|---|---|
| TPAT1 | 30 |
| A-Level Physics / Chemistry / Biology | 28 / 3 = 9.33 each (Science is 40% of A-Level, split equally) |
| A-Level Applied Math 1 | 14 |
| A-Level English | 14 |
| A-Level Thai | 7 |
| A-Level Social | 7 |

Each A-Level subject must reach at least 30% of its full marks.
The weights live in `scoring.weights` inside `data/cotmes.json`.

## Where the data comes from

| Years | Source |
|---|---|
| 2567, 2568, 2569 | Official COTMES announcements of max / min / average admitted scores: <https://cotmesadmission.com/cotmes_stat.html> (PDFs) |
| 2566 | CUPT statistics, `TCAS66_maxmin.xlsx` on <https://www.mytcas.com/stat/> |
| Seats, applicants, admitted | The CUPT (mytcas) xlsx file for the same year |

Things to know before trusting the numbers:

- **min / max are the final values after the 2nd score processing.** The mytcas files also
  contain a min after the 1st processing, which is slightly lower. Blog sites often quote
  that one. We use the final one, which matches the official COTMES PDFs.
- **Where the mytcas file and the official PDF disagree**, we used the official PDF
  (15 of the 56 programs in 2569 had small differences).
- **Only 2566 onward is included.** 2564-2565 used the older GAT/PAT scoring and are not
  comparable. 2561-2563 have no COTMES rows in mytcas.
- **Seats for 2570 (TCAS70) are not published yet.** The page shows the 2569 figures.
  Update them once the official announcement is out.
- Programs are matched across years by name. 14 programs in the file were only offered
  in earlier years (`active2569: false`); the page hides them.
- The A-Level split is TPAT1 30 / A-Level 70 as confirmed by the site owner.
- **Every program is still `verified: false`.** Someone should check the numbers against the PDFs.

## Data file format (`site/data/cotmes.json`)

```json
{
  "scoring": { "weights": { "tpat1": 30, "alevel_physics": 9.3333, "...": 0 },
               "minPerAlevelSubjectPercent": 30 },
  "years": [2566, 2567, 2568, 2569],
  "programs": [
    {
      "type": "medicine",            // medicine | dentistry | veterinary | pharmacy
      "name": "คณะแพทยศาสตร์ศิริราชพยาบาล มหาวิทยาลัยมหิดล",
      "active2569": true,            // false = no longer offered, hidden on the page
      "verified": false,
      "years": {
        "2569": { "max": 90.6363, "min": 74.1223, "avg": 77.3774,
                  "seats": 167, "applicants": 846, "admitted": 167,
                  "source": "cotmes-official" }
      }
    }
  ]
}
```

`avg` is `null` for 2566 (not published). `source` is `cotmes-official` or `mytcas`.

## Updating the data next year

1. Download the new COTMES statistics PDF and the new mytcas `...MinMax...xlsx` file.
2. Add the year to every program in `cotmes.json` (match on the program name).
3. Add the year to the `years` list, then check the page.

The scripts used to build the first version are not in the repo. They only read the
two sources above, so ask the author if you want them added.
