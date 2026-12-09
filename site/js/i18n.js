const I18n = (() => {
  const STORAGE_KEY = 'problemweb.lang';
  const SUPPORTED = ['th', 'en'];
  const DEFAULT = 'th';
  const strings = window.I18N_STRINGS || {};

  function readLang() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return SUPPORTED.includes(saved) ? saved : DEFAULT;
    } catch {
      return DEFAULT;
    }
  }

  const lang = readLang();
  document.documentElement.lang = lang;

  function t(key, vars = {}) {
    const text = strings[lang]?.[key] ?? strings[DEFAULT]?.[key] ?? key;
    return text.replace(/\{(\w+)\}/g, (match, name) => (name in vars ? vars[name] : match));
  }

  function localize(value) {
    if (lang === DEFAULT || value === null || typeof value !== 'object') return value;
    if (Array.isArray(value)) {
      value.forEach(localize);
      return value;
    }
    Object.keys(value).forEach((key) => {
      if (key.endsWith('_en')) return;
      const english = value[`${key}_en`];
      if (english !== undefined) value[key] = english;
      localize(value[key]);
    });
    return value;
  }

  function apply(root = document) {
    root.querySelectorAll('[data-i18n]').forEach((el) => {
      el.textContent = t(el.dataset.i18n);
    });
    root.querySelectorAll('[data-i18n-attr]').forEach((el) => {
      el.dataset.i18nAttr.split(',').forEach((pair) => {
        const [attr, key] = pair.split(':').map((s) => s.trim());
        if (attr && key) el.setAttribute(attr, t(key));
      });
    });
  }

  function set(next) {
    if (!SUPPORTED.includes(next) || next === lang) return;
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {}
    location.reload();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => apply());
  } else {
    apply();
  }

  return { lang, t, localize, apply, set, supported: SUPPORTED };
})();

const t = I18n.t;
