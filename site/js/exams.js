function renderSubjects(subjects) {
  const grid = document.getElementById('subject-grid');
  grid.innerHTML = subjects
    .map(
      (s) => `
      <a class="subject-card" href="subject.html?s=${s.id}">
        <span class="subject-icon">${icon(s.icon)}</span>
        <span class="subject-text">
          <strong>${escapeHtml(s.name)}</strong>
          <span>${escapeHtml(s.description)}</span>
          ${s.tests.length > 1 ? `<span class="subject-tests">${s.tests.map((t) => escapeHtml(t.name)).join(' · ')}</span>` : ''}
        </span>
        <span class="subject-arrow">${icon('chevronRight')}</span>
      </a>`
    )
    .join('');
}

(async () => {
  const subjects = await Layout.init('exams');
  if (!subjects.length) {
    showError(document.getElementById('subject-grid'), 'โหลดรายชื่อวิชาไม่สำเร็จ');
    return;
  }
  renderSubjects(subjects);
})();
