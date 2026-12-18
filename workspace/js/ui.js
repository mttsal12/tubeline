/* Shared UI helpers. Lead-owned; builders import, and ask before changing a signature (adding new helpers is fine). */
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** Tagged template that escapes every interpolation unless wrapped in raw(). */
export function html(strings, ...vals) { return strings.reduce((o, s, i) => o + s + (i < vals.length ? (vals[i]?.__raw ?? (Array.isArray(vals[i]) ? vals[i].map(v => v?.__raw ?? esc(v)).join('') : esc(vals[i]))) : ''), ''); }
export const raw = (s) => ({ __raw: String(s ?? '') });
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function tz(doc) { return doc?.profile?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone; }
/** "Tue 9 Dec, 5:00 pm" in the owner's time zone. */
export function when(isoStr, doc, opts = {}) {
  if (!isoStr) return '—';
  try { return new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: tz(doc), ...opts }).format(new Date(isoStr)); } catch { return isoStr; }
}
export function dateOnly(isoStr, doc) { return when(isoStr, doc, { hour: undefined, minute: undefined, weekday: undefined }); }
/** "3 h ago" / "in 2 days" */
/* One rule for "3 hours ago" / "2 days ago" on every screen: shell.js hands its relTime (calendar days in the owner's time
 * zone) to useRel at load; this fallback is only for a screen that runs before that. */
let relImpl = null;
export function useRel(fn) { relImpl = typeof fn === 'function' ? fn : null; }
export function rel(isoStr) {
  if (relImpl) return relImpl(isoStr);
  if (!isoStr) return 'never';
  const d = (new Date(isoStr) - Date.now()) / 1000, a = Math.abs(d), f = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
  const [n, u] = a < 60 ? [d, 'second'] : a < 3600 ? [d / 60, 'minute'] : a < 86400 ? [d / 3600, 'hour'] : [d / 86400, 'day'];
  return f.format(Math.round(n), u);
}
export const num = (n) => n == null ? '—' : new Intl.NumberFormat(undefined, { notation: Math.abs(n) >= 100000 ? 'compact' : 'standard', maximumFractionDigits: 1 }).format(n);
export const money = (n) => n == null ? '—' : new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD', maximumFractionDigits: 2 }).format(n);
export const pct = (n) => n == null ? '—' : (Math.round(n * 10) / 10) + '%';
export function delta(now, prev) { if (now == null || prev == null || prev === 0) return null; return ((now - prev) / prev) * 100; }

/** Status chip: colour AND words. kind: ok | warn | bad | info | demo | idle */
export function chip(label, kind = 'idle') { return `<span class="chip chip-${esc(kind)}"><i aria-hidden="true"></i>${esc(label)}</span>`; }
/** Demo badge for any synthetic number or record. */
export const demoBadge = () => '<span class="chip chip-demo" title="Synthetic demo data, not a real channel"><i aria-hidden="true"></i>Demo data</span>';
/** Thumbnail: real image URL, or "grad:<hue>" placeholder with the title drawn on it. */
export function thumb(src, title = '', cls = '') {
  if (src && src.startsWith('grad:')) { const h = Number(src.slice(5)) || 0; return `<div class="thumb ${esc(cls)}" role="img" aria-label="${esc('Placeholder thumbnail: ' + title)}" style="--h:${h}"><span>${esc(title)}</span></div>`; }
  if (src) return `<img class="thumb ${esc(cls)}" src="${esc(src)}" alt="${esc('Thumbnail: ' + title)}" loading="lazy">`;
  return `<div class="thumb thumb-empty ${esc(cls)}" role="img" aria-label="No thumbnail yet"><span>No thumbnail yet</span></div>`;
}
/** Minimal accessible dialog using <dialog>. Returns the element; caller wires buttons. */
export function dialog({ title, body, actions = [] }) {
  const d = document.createElement('dialog'); d.className = 'dlg'; const hid = 'dlg-' + Math.random().toString(36).slice(2, 8); d.setAttribute('aria-labelledby', hid);
  d.innerHTML = `<form method="dialog"><h2 id="${hid}">${esc(title)}</h2><div class="dlg-body">${body}</div><div class="dlg-actions">${actions.map((a, i) => `<button class="btn ${a.primary ? 'btn-primary' : 'btn-ghost'}" value="${i}">${esc(a.label)}</button>`).join('')}</div></form>`;
  let ran = false;
  const finish = (i) => { if (ran) return; ran = true; if (d.open) d.close(); d.remove(); actions[i]?.run?.(); };
  d.querySelector('form').addEventListener('submit', (e) => { const i = Number(e.submitter?.value); if (!(i in actions)) return; e.preventDefault(); finish(i); });
  /* R76: Escape runs the first (safe) action at once, not on the 'close' event, which a page the browser is not drawing gets late */
  d.addEventListener('cancel', (e) => { e.preventDefault(); finish(0); });
  d.addEventListener('close', () => finish(Number(d.returnValue)));
  document.body.append(d); d.showModal(); return d;
}
