// COTMES (กสพท) score planner. Reads data/cotmes.json. See COTMES-PLANNER.md at the repo root.
// Used by two pages: index.html (compact: filters + latest scores) and planner.html (full planner).
(() => {
  const STORE_KEY = 'cotmesPlan';
  const TYPE_LABEL = {
    medicine: 'แพทยศาสตร์',
    dentistry: 'ทันตแพทยศาสตร์',
    veterinary: 'สัตวแพทยศาสตร์',
    pharmacy: 'เภสัชศาสตร์',
  };
  // Keys must match scoring.weights in data/cotmes.json
  const SUBJECTS = [
    { key: 'tpat1', label: 'TPAT1 ความถนัดแพทย์', group: 'TPAT1' },
    { key: 'alevel_physics', label: 'A-Level ฟิสิกส์', group: 'A-Level' },
    { key: 'alevel_chemistry', label: 'A-Level เคมี', group: 'A-Level' },
    { key: 'alevel_biology', label: 'A-Level ชีววิทยา', group: 'A-Level' },
    { key: 'alevel_math1', label: 'A-Level คณิตศาสตร์ประยุกต์ 1', group: 'A-Level' },
    { key: 'alevel_english', label: 'A-Level ภาษาอังกฤษ', group: 'A-Level' },
    { key: 'alevel_thai', label: 'A-Level ภาษาไทย', group: 'A-Level' },
    { key: 'alevel_social', label: 'A-Level สังคมศึกษา', group: 'A-Level' },
  ];

  const $ = (id) => document.getElementById(id);
  // Full planner (planner.html) has the sliders; the home page only has the compact summary.
  const FULL = !!document.getElementById('sliders');
  const fmt = (n, d = 2) => (n === null || n === undefined ? '–' : Number(n).toFixed(d));
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

  let data = null;
  let programs = [];
  let weights = {};
  let minPct = 30;
  const state = { program: null, useBest: false, target: null, scores: {} };

  function save() { Store.set('localStorage', STORE_KEY, state); }

  function latestYear(p) {
    return Object.keys(p.years).sort().pop();
  }

  function latestMin(p) { return p.years[latestYear(p)].min; }

  // We advise students to aim this many points above last year's minimum, as a safety margin.
  const BUFFER = 5;
  function recommended(p) { return Math.round(Math.min(100, latestMin(p) + BUFFER) * 100) / 100; }

  // The program with the highest minimum score (latest year) among programs of one type.
  function bestProgram(type) {
    return programs.filter((p) => p.type === type).reduce((a, b) => (latestMin(b) > latestMin(a) ? b : a));
  }

  // Filter 1: faculty type
  function renderFaculties() {
    const types = Object.keys(TYPE_LABEL).filter((t) => programs.some((p) => p.type === t));
    $('faculty-select').innerHTML = types
      .map((t) => `<option value="${t}">${escapeHtml(TYPE_LABEL[t])}</option>`)
      .join('');
  }

  // Filter 2: universities of the chosen faculty type, plus the "highest score" option
  function renderUniversities(type) {
    const list = programs
      .map((p, i) => ({ p, i }))
      .filter(({ p }) => p.type === type)
      .sort((a, b) => latestMin(b.p) - latestMin(a.p) || a.p.name.localeCompare(b.p.name, 'th')); // highest cutoff first
    $('program-select').innerHTML =
      `<option value="best">★ ใช้คะแนนสูงสุดของ${escapeHtml(TYPE_LABEL[type])}</option>` +
      list.map(({ p, i }) => `<option value="${i}">${escapeHtml(p.name)}</option>`).join('');
  }

  function currentProgram() { return programs[state.program]; }

  function totalScore() {
    const raw = SUBJECTS.reduce((sum, s) => sum + (state.scores[s.key] || 0) * weights[s.key] / 100, 0);
    return Math.round(raw * 10000) / 10000; // avoid floating-point noise when comparing with the 4-decimal cutoffs
  }

  function renderHistory() {
    const p = currentProgram();
    const years = Object.keys(p.years).sort();
    const rows = years.map((y, idx) => {
      const v = p.years[y];
      const comp = v.seats && v.applicants ? (v.applicants / v.seats).toFixed(1) + ' : 1' : '–';
      return `<tr class="${idx === years.length - 1 ? 'is-latest' : ''}">
        <td>${y}</td><td>${fmt(v.min, 4)}</td><td>${fmt(v.max, 4)}</td><td>${fmt(v.avg, 4)}</td>
        <td>${v.seats ?? '–'}</td><td>${v.applicants ?? '–'}</td><td>${comp}</td></tr>`;
    }).join('');
    const bars = years.map((y) => {
      const v = p.years[y];
      return `<div class="pl-range-row"><span>${y}</span>
        <div class="pl-track" data-year="${y}">
          <span class="pl-fill" style="left:${clamp(v.min, 0, 100)}%;width:${clamp(v.max - v.min, 0.5, 100)}%"></span>
          ${v.avg ? `<span class="pl-avg" style="left:${clamp(v.avg, 0, 100)}%"></span>` : ''}
          <span class="pl-you" style="left:0"></span>
        </div></div>`;
    }).join('');
    $('history').innerHTML = `
      <div class="pl-table-wrap"><table class="pl-table">
        <thead><tr><th>ปี</th><th>ต่ำสุด</th><th>สูงสุด</th><th>เฉลี่ย</th><th>จำนวนรับ</th><th>ผู้สมัคร</th><th>แข่งขัน</th></tr></thead>
        <tbody>${rows}</tbody></table></div>
      <div class="pl-range">${bars}</div>
      <div class="pl-legend">
        <span><i style="background:var(--violet-200)"></i>ช่วงต่ำสุด–สูงสุดของผู้ได้รับคัดเลือก</span>
        <span><i style="background:var(--violet-600)"></i>ค่าเฉลี่ย</span>
        <span><i style="background:var(--orange)"></i>คะแนนของคุณ</span>
      </div>
      <p class="muted pl-small">ปี 2567–2569 จากประกาศ กสพท. ปี 2566 จาก mytcas.com · จำนวนรับปี 2570 ยังไม่ประกาศ ใช้ตัวเลขปี 2569 เป็นแนวทาง</p>`;
  }

  function renderSliders() {
    let html = '';
    let last = '';
    SUBJECTS.forEach((s) => {
      if (s.group !== last) { html += `<div class="pl-group-title">${escapeHtml(s.group)}</div>`; last = s.group; }
      html += `<div class="pl-slider-row" data-key="${s.key}">
        <div class="pl-slider-label"><span>${escapeHtml(s.label)}</span><small>น้ำหนัก ${fmt(weights[s.key], 2)} คะแนน</small></div>
        <input type="range" min="0" max="100" step="1" aria-label="${escapeHtml(s.label)}">
        <input type="number" min="0" max="100" step="0.5" aria-label="${escapeHtml(s.label)} (ตัวเลข)">
      </div>`;
    });
    $('sliders').innerHTML = html;
    $('sliders').addEventListener('input', (e) => {
      const row = e.target.closest('.pl-slider-row');
      if (!row) return;
      state.scores[row.dataset.key] = clamp(parseFloat(e.target.value) || 0, 0, 100);
      syncSliders();
      renderResult();
      save();
    });
  }

  function syncSliders() {
    document.querySelectorAll('.pl-slider-row').forEach((row) => {
      const v = state.scores[row.dataset.key] ?? 0;
      const range = row.querySelector('input[type=range]');
      const num = row.querySelector('input[type=number]');
      if (document.activeElement !== range) range.value = v;
      if (document.activeElement !== num) num.value = Math.round(v * 100) / 100;
      row.classList.toggle('is-low', row.dataset.key !== 'tpat1' && v < minPct);
    });
  }

  function renderResult() {
    const p = currentProgram();
    const total = totalScore();
    const years = Object.keys(p.years).sort();
    const ly = latestYear(p);
    const latest = p.years[ly];

    document.querySelectorAll('.pl-track').forEach((t) => {
      t.querySelector('.pl-you').style.left = clamp(total, 0, 100) + '%';
    });

    const gaps = years.map((y) => {
      const d = total - p.years[y].min;
      return `<li><span>เทียบคะแนนต่ำสุดปี ${y}</span><span class="${d >= 0 ? 'pl-pos' : 'pl-neg'}">${d >= 0 ? '+' : ''}${d.toFixed(2)}</span></li>`;
    }).join('');

    let verdict;
    if (total >= (latest.avg ?? latest.min)) {
      verdict = ['ok', `คะแนนของคุณสูงกว่าค่าเฉลี่ยของผู้ได้รับคัดเลือกปี ${ly}`];
    } else if (total >= latest.min) {
      verdict = ['ok', `คะแนนของคุณสูงกว่าคะแนนต่ำสุดปี ${ly} อยู่ ${(total - latest.min).toFixed(2)} คะแนน แต่ยังต่ำกว่าค่าเฉลี่ย`];
    } else {
      verdict = ['warn', `ยังต่ำกว่าคะแนนต่ำสุดปี ${ly} อีก ${(latest.min - total).toFixed(2)} คะแนน`];
    }

    const low = SUBJECTS.filter((s) => s.key !== 'tpat1' && (state.scores[s.key] || 0) < minPct);
    const warnings = low.length
      ? `<ul class="pl-warnings">${low.map((s) => `<li>${escapeHtml(s.label)} ต่ำกว่าเกณฑ์ขั้นต่ำ ${minPct}% ของคะแนนเต็ม</li>`).join('')}</ul>`
      : '';

    const rec = recommended(p);
    const recLine = total >= rec
      ? `ถึงเป้าที่แนะนำแล้ว (${fmt(rec)})`
      : `เป้าที่แนะนำ ${fmt(rec)} ขาดอีก ${(rec - total).toFixed(2)} คะแนน`;

    $('result').innerHTML = `
      <div class="pl-total">${total.toFixed(2)} <small>/ 100</small></div>
      <div class="pl-verdict ${verdict[0]}">${escapeHtml(verdict[1])}</div>
      <p class="pl-reco ${total >= rec ? 'ok' : ''}">${escapeHtml(recLine)} <small>(ต่ำสุด + ${BUFFER})</small></p>
      <ul class="pl-gaps">${gaps}</ul>${warnings}`;
  }

  function renderTargetHint() {
    const t = state.target ?? 0;
    const p = currentProgram();
    $('target-hint').innerHTML =
      `<strong>แนะนำ:</strong> ตั้งเป้าให้สูงกว่าคะแนนต่ำสุดปี ${latestYear(p)} (${fmt(latestMin(p))}) อยู่ ${BUFFER} คะแนน = <strong>${fmt(recommended(p))}</strong> ` +
      `เผื่อไว้เพราะคะแนนแต่ละปีไม่เท่ากัน<br>ถ้าทำได้เท่ากันทุกวิชา ต้องได้ประมาณ ${t.toFixed(2)} คะแนนจาก 100 ในทุกวิชา`;
  }

  function selectProgram(index, useBest = false) {
    state.program = index;
    state.useBest = useBest;
    const p = currentProgram();
    state.programName = p.name;
    const latest = p.years[latestYear(p)];
    if (state.target === null) state.target = recommended(p);
    $('faculty-select').value = p.type;
    renderUniversities(p.type);
    $('program-select').value = useBest ? 'best' : String(index);
    $('program-note').textContent = useBest
      ? `ใช้เกณฑ์ของหลักสูตรที่คะแนนต่ำสุดสูงที่สุดใน${TYPE_LABEL[p.type]} ปี ${latestYear(p)}: ${p.name} (${fmt(latest.min)})`
      : '';
    if (FULL) {
      $('target-input').value = Number(state.target).toFixed(2);
      renderHistory();
      renderTargetHint();
      syncSliders();
      renderResult();
    } else {
      renderSummary();
    }
    save();
  }

  // Compact view for the home page: latest scores only. The planner page has the full tool.
  function renderSummary() {
    const p = currentProgram();
    const ly = latestYear(p);
    const v = p.years[ly];
    const years = Object.keys(p.years).sort();
    $('summary').innerHTML = `
      <p class="pl-sum-name">${escapeHtml(p.name)}</p>
      <div class="pl-sum-tiles">
        <div><span>คะแนนต่ำสุด ปี ${ly}</span><strong>${fmt(v.min)}</strong></div>
        <div><span>คะแนนสูงสุด</span><strong>${fmt(v.max)}</strong></div>
        <div><span>ค่าเฉลี่ย</span><strong>${fmt(v.avg)}</strong></div>
        <div><span>จำนวนรับ</span><strong>${v.seats ?? '–'}</strong></div>
      </div>
      <p class="pl-sum-trend">คะแนนต่ำสุดย้อนหลัง: ${years.map((y) => `${y}: <b>${fmt(p.years[y].min)}</b>`).join(' · ')}</p>
      <p class="muted pl-small">แนะนำให้ตั้งเป้าอย่างน้อย <strong>${fmt(recommended(p))}</strong> (คะแนนต่ำสุด + ${BUFFER})</p>`;
  }

  function fillFromTarget() {
    SUBJECTS.forEach((s) => { state.scores[s.key] = clamp(Number(state.target) || 0, 0, 100); });
    syncSliders();
    renderResult();
    save();
  }

  async function init() {
    // planner.html sets <body data-layout="planner"> and we build its header/footer here.
    // On the home page, home.js already calls Layout.init, so we skip it.
    if (document.body.dataset.layout) await Layout.init(document.body.dataset.layout);
    try {
      const res = await fetch('data/cotmes.json');
      if (!res.ok) throw new Error(`โหลดข้อมูล cotmes.json ไม่สำเร็จ (${res.status})`);
      data = await res.json();
    } catch (error) {
      showError($(FULL ? 'history' : 'summary'), error.message);
      return;
    }
    weights = data.scoring.weights;
    minPct = data.scoring.minPerAlevelSubjectPercent;
    const typeOrder = Object.keys(TYPE_LABEL);
    programs = data.programs
      .filter((p) => p.active2569)
      .sort((a, b) => typeOrder.indexOf(a.type) - typeOrder.indexOf(b.type));

    const saved = Store.get('localStorage', STORE_KEY) || {};
    SUBJECTS.forEach((s) => { state.scores[s.key] = clamp(Number(saved.scores?.[s.key]) || 0, 0, 100); });
    state.target = typeof saved.target === 'number' ? saved.target : null;

    renderFaculties();
    if (FULL) renderSliders();

    // Step 1: faculty type. Picks the first university of that type.
    $('faculty-select').addEventListener('change', (e) => {
      state.target = null; // reset the goal to the new program's latest minimum
      const first = programs.findIndex((p) => p.type === e.target.value);
      selectProgram(first, false);
    });
    // Step 2: university, or "best" = the program with the highest cutoff in this faculty type.
    $('program-select').addEventListener('change', (e) => {
      state.target = null;
      if (e.target.value === 'best') {
        selectProgram(programs.indexOf(bestProgram($('faculty-select').value)), true);
      } else {
        selectProgram(Number(e.target.value), false);
      }
    });
    if (FULL) {
      $('target-input').addEventListener('input', (e) => {
        state.target = clamp(parseFloat(e.target.value) || 0, 0, 100);
        renderTargetHint();
        save();
      });
      $('fill-btn').addEventListener('click', fillFromTarget);
      $('reco-btn').addEventListener('click', () => {
        state.target = recommended(currentProgram());
        $('target-input').value = state.target.toFixed(2);
        renderTargetHint();
        save();
      });
    }

    const savedIndex = programs.findIndex((p) => p.name === saved.programName);
    selectProgram(savedIndex >= 0 ? savedIndex : 0, !!saved.useBest && savedIndex >= 0);
  }

  init();
})();
