import argparse
import json
import random
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

TOOLS = Path(__file__).resolve().parent
ROOT = TOOLS.parent
SITE = ROOT / "site"
FONTS = TOOLS / "fonts"
OUTPUT = TOOLS / "output"

PREAMBLE = r"""
\documentclass[11pt]{article}
\usepackage[a4paper,margin=18mm,top=20mm,bottom=20mm]{geometry}
\usepackage{amsmath,amssymb}
\usepackage{fontspec}
\usepackage[Latin,Thai]{ucharclasses}
\usepackage{graphicx}
\usepackage[export]{adjustbox}
\usepackage{needspace}
\usepackage{enumitem}
\usepackage{multicol}
\usepackage{fancyhdr}
\usepackage{xcolor}
\usepackage{array}
\definecolor{brand}{HTML}{3B1D6E}
\definecolor{soft}{HTML}{6C6987}
\setmainfont{Inter}[Path=<<FONTS>>/,Extension=.ttf,UprightFont=*-Regular,BoldFont=*-Bold,Scale=0.92]
\newfontfamily\thaifont{Sarabun}[Path=<<FONTS>>/,Extension=.ttf,UprightFont=*-Regular,BoldFont=*-Bold,Scale=1.12]
\setTransitionsFor{Thai}{\begingroup\thaifont}{\endgroup}
\XeTeXlinebreaklocale "th"
\XeTeXlinebreakskip = 0pt plus 1pt
\setlength{\parindent}{0pt}
\setlength{\parskip}{3pt}
\linespread{1.25}
\pagestyle{fancy}
\fancyhf{}
\renewcommand{\headrulewidth}{0pt}
\fancyhead[L]{\small\color{soft}คลังข้อสอบ}
\fancyhead[R]{\small\color{soft}<<TITLE>>}
\fancyfoot[C]{\small\color{soft}\thepage}
\newcommand{\blank}[1]{\underline{\hspace{1.2em}#1\hspace{1.2em}}}
\begin{document}
"""


def esc_text(s):
    rep = {"\\": r"\textbackslash{}", "{": r"\{", "}": r"\}", "#": r"\#", "%": r"\%",
           "&": r"\&", "^": r"\^{}", "~": r"\textasciitilde{}", "$": r"\$"}
    s = "".join(rep.get(c, c) for c in s)
    s = re.sub(r"_{3,}(\(\d+\))?_*", lambda m: r"\blank{" + (m.group(1) or "") + "}", s)
    return s.replace("_", r"\_")


def text_block(s):
    s = re.sub(r"\n{2,}", "\n\n", esc_text(s))
    return "\n\n".join(p.replace("\n", r"\newline ") for p in s.split("\n\n"))


def to_latex(s):
    out, pos = [], 0
    for m in re.finditer(r"\$\$(.+?)\$\$|\$(.+?)\$", s, flags=re.S):
        out.append(text_block(s[pos:m.start()]))
        out.append(r"\[" + m.group(1) + r"\]" if m.group(1) is not None else "$" + m.group(2) + "$")
        pos = m.end()
    out.append(text_block(s[pos:]))
    return "".join(out)


def split_context(question):
    if "\n\n" not in question:
        return None, question
    return tuple(question.rsplit("\n\n", 1))


def image_path(path, tmpdir):
    if not path.exists():
        print(f"คำเตือน: ไม่พบไฟล์ภาพ {path}")
        return None
    if path.suffix.lower() != ".svg":
        return path
    target = tmpdir / (path.stem + ".pdf")
    if target.exists():
        return target
    try:
        import cairosvg
        cairosvg.svg2pdf(url=str(path), write_to=str(target))
        return target
    except ImportError:
        pass
    if shutil.which("rsvg-convert"):
        subprocess.run(["rsvg-convert", "-f", "pdf", "-o", str(target), str(path)], check=True)
        return target
    print(f"คำเตือน: แปลงภาพ SVG ไม่ได้ ({path.name}) ติดตั้งด้วย: pip install cairosvg")
    return None


def load_meta():
    return json.loads((SITE / "data/subjects.json").read_text(encoding="utf-8"))


def resolve(meta, wanted):
    groups = {g["id"]: g for g in meta.get("groups", [])}
    subjects = {s["id"]: s for s in meta["subjects"]}
    if wanted in groups:
        g = groups[wanted]
        return g["name"], g.get("topics", []), [s["id"] for s in meta["subjects"] if s.get("group") == wanted]
    if wanted in subjects:
        s = subjects[wanted]
        if s.get("group") in groups:
            return s["name"], groups[s["group"]].get("topics", []), [s["id"]]
        tests = [s["id"]] + [o["id"] for o in meta["subjects"] if o.get("group") == s["id"] and o is not s]
        return s["name"], s.get("topics", []), tests
    names = sorted(list(groups) + list(subjects))
    raise SystemExit(f"ไม่รู้จักวิชา '{wanted}' ใช้ได้: {', '.join(names)}")


def load_problems(test_ids):
    problems = []
    for t in test_ids:
        path = SITE / f"data/problems/{t}.json"
        if path.exists():
            problems += json.loads(path.read_text(encoding="utf-8"))
    return problems


def list_subjects():
    meta = load_meta()
    ids = [g["id"] for g in meta.get("groups", [])] + [s["id"] for s in meta["subjects"]]
    for sid in ids:
        name, topics, tests = resolve(meta, sid)
        problems = load_problems(tests)
        years = sorted({p["year"] for p in problems})
        span = f"{years[0]}–{years[-1]}" if years else "-"
        print(f"\n{sid}  ({name})  {len(problems)} ข้อ  ปี {span}  ชุด: {', '.join(tests)}")
        counts = {t["id"]: sum(t["id"] in p["topics"] for p in problems) for t in topics}
        print("  หัวข้อ: " + ", ".join(f"{t['id']}={counts[t['id']]}" for t in topics if counts[t["id"]]))


def build(args):
    if not shutil.which("xelatex"):
        raise SystemExit("ไม่พบ xelatex: ติดตั้ง MiKTeX (Windows) หรือ TeX Live ก่อน แล้วลองใหม่")
    meta = load_meta()
    name, topics, tests = resolve(meta, args.subject)
    topic_names = {t["id"]: t["name"] for t in topics}
    unknown = [t for t in args.topics if t not in topic_names]
    if unknown:
        raise SystemExit(f"ไม่รู้จักหัวข้อ {', '.join(unknown)} ใช้ได้: {', '.join(topic_names)}")
    source_names = {s["id"]: s["name"] for s in meta["sources"]}
    test_names = {s["id"]: s["name"] for s in meta["subjects"]}

    sel = [p for p in load_problems(tests)
           if args.year_from <= p["year"] <= args.year_to
           and (not args.topics or set(p["topics"]) & set(args.topics))
           and (not args.sources or p["source"] in args.sources)]
    order = lambda p: (p["year"], tests.index(p["subject"]) if p["subject"] in tests else 0, p["number"])
    sel.sort(key=order)
    if args.count and args.count < len(sel):
        sel = sorted(random.Random(args.seed).sample(sel, args.count), key=order)
    if not sel:
        raise SystemExit("ไม่พบข้อสอบที่ตรงเงื่อนไข")

    ys = sorted({p["year"] for p in sel})
    years = str(ys[0]) if ys[0] == ys[-1] else f"{ys[0]}–{ys[-1]}"
    title = args.title or f"ชุดข้อสอบ {name}"
    topic_label = ", ".join(topic_names[t] for t in args.topics) if args.topics else "ทุกหัวข้อ"
    fonts = FONTS.as_posix()
    tex = [PREAMBLE.replace("<<FONTS>>", fonts).replace("<<TITLE>>", esc_text(title))]
    tex.append(r"{\color{brand}\LARGE\bfseries " + esc_text(title) + r"\par}\vspace{2pt}")
    tex.append(r"{\small\color{soft}" + esc_text(f"{name} · ปี {years} · {len(sel)} ข้อ · หัวข้อ: {topic_label}") + r"\par}")
    tex.append(r"\vspace{4pt}{\color{brand}\rule{\linewidth}{1.2pt}}\vspace{6pt}")

    tmpdir = Path(tempfile.mkdtemp())

    def image(p, height):
        path = image_path(SITE / p["image"], tmpdir)
        if path is None:
            return r"\begin{center}{\small\color{soft}[ภาพประกอบ: ดูบนเว็บไซต์]}\end{center}"
        return (r"\begin{center}\includegraphics[max width=0.85\linewidth,max height=" + height + "]{"
                + path.as_posix() + r"}\end{center}")

    prev_context = None
    for i, p in enumerate(sel, 1):
        src = f"{source_names.get(p['source'], p['source'])} {test_names.get(p['subject'], '')} {p['year']} ข้อ {p['number']}"
        context, stem = split_context(p["question"])
        shared = context is not None and context == prev_context
        if context is not None and not shared:
            end = i
            while end < len(sel) and split_context(sel[end]["question"])[0] == context:
                end += 1
            if end > i:
                tex.append(r"\needspace{8\baselineskip}{\small\bfseries\color{brand}" + esc_text(f"ใช้ตอบข้อ {i}–{end}") + r"}\par")
                tex.append(r"\begingroup\small " + to_latex(context) + r"\par\endgroup")
                if p.get("image"):
                    tex.append(image(p, "9cm"))
                tex.append(r"\vspace{4pt}")
                shared = True
        prev_context = context
        tex.append(r"\needspace{6\baselineskip}")
        tex.append(r"\textbf{\color{brand}" + str(i) + r".}\enspace{\scriptsize\color{soft}[" + esc_text(" ".join(src.split())) + r"]}\par")
        tex.append(to_latex(stem if shared else p["question"]) + r"\par")
        if p.get("image") and not shared:
            tex.append(image(p, "8cm"))
        if p.get("choices"):
            tex.append(r"\begin{enumerate}[label=(\arabic*),leftmargin=2.2em,itemsep=1pt,topsep=3pt]")
            tex += [r"\item " + to_latex(c) for c in p["choices"]]
            tex.append(r"\end{enumerate}")
        else:
            tex.append(r"\vspace{4pt}ตอบ \underline{\hspace{6cm}}\par")
        tex.append(r"\vspace{6pt}{\color{black!12}\rule{\linewidth}{0.4pt}}\vspace{4pt}")

    if not args.no_answers:
        tex.append(r"\newpage{\color{brand}\Large\bfseries เฉลย\par}\vspace{6pt}\begin{multicols}{4}\raggedcolumns")
        for i, p in enumerate(sel, 1):
            if p["answer"] is None:
                ans = "–"
            elif p.get("choices"):
                ans = f"({p['answer']})"
            else:
                ans = to_latex(p["answer"])
            tex.append(r"\textbf{" + str(i) + r".}~" + ans + r"\par")
        tex.append(r"\end{multicols}")
    tex.append(r"\end{document}")

    if args.out:
        out = Path(args.out).resolve()
    else:
        tag = "-".join(args.topics) if args.topics else "all"
        out = OUTPUT / f"problemset-{args.subject}-{tag}-{years.replace('–', '-')}.pdf"
    out.parent.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory() as tmp:
        (Path(tmp) / "set.tex").write_text("\n".join(tex), encoding="utf-8")
        for _ in range(2):
            r = subprocess.run(["xelatex", "-interaction=nonstopmode", "-halt-on-error", "set.tex"],
                               cwd=tmp, capture_output=True, text=True, encoding="utf-8", errors="replace")
            if r.returncode != 0:
                log = out.with_suffix(".log")
                log.write_text(r.stdout, encoding="utf-8")
                raise SystemExit(f"xelatex ล้มเหลว ดูรายละเอียดที่ {log}")
        if args.keep_tex:
            shutil.copy(Path(tmp) / "set.tex", out.with_suffix(".tex"))
        shutil.copy(Path(tmp) / "set.pdf", out)
    shutil.rmtree(tmpdir, ignore_errors=True)
    print(f"สร้างแล้ว: {out}  ({len(sel)} ข้อ)")


def main():
    ap = argparse.ArgumentParser(description="สร้างชุดข้อสอบ PDF (LaTeX) จากข้อมูล JSON ในโฟลเดอร์ site/")
    ap.add_argument("--list", action="store_true", help="แสดงวิชา หัวข้อ และจำนวนข้อที่มี")
    ap.add_argument("--subject", help="รหัสวิชาหรือกลุ่ม เช่น math, math1, physics")
    ap.add_argument("--topics", nargs="*", default=[], help="รหัสหัวข้อ เช่น set logic (ไม่ใส่ = ทุกหัวข้อ)")
    ap.add_argument("--sources", nargs="*", default=[], help="แหล่งข้อสอบ เช่น alevel tms (ไม่ใส่ = ทุกแหล่ง)")
    ap.add_argument("--year-from", type=int, default=0)
    ap.add_argument("--year-to", type=int, default=9999)
    ap.add_argument("--count", type=int, default=0, help="สุ่มเลือกจำนวนข้อ (ไม่ใส่ = ทุกข้อที่ตรงเงื่อนไข)")
    ap.add_argument("--seed", type=int, default=1, help="เลขสุ่ม ใช้ค่าเดิมจะได้ชุดเดิม")
    ap.add_argument("--title", default="", help="ชื่อชุดข้อสอบบนหัวกระดาษ")
    ap.add_argument("--out", default="", help="ไฟล์ผลลัพธ์ (ค่าเริ่มต้น: tools/output/...)")
    ap.add_argument("--no-answers", action="store_true", help="ไม่ใส่หน้าเฉลย")
    ap.add_argument("--keep-tex", action="store_true", help="เก็บไฟล์ .tex ไว้ข้าง PDF")
    args = ap.parse_args()
    if args.list:
        list_subjects()
    elif args.subject:
        build(args)
    else:
        ap.print_help()


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    main()
