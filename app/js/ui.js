// Petits utilitaires d'affichage : échappement, dates, formulaires génériques.

export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function today() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
export function addDays(iso, n) {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}
export function daysBetween(a, b) {
  return Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000);
}
export function fmtDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}
export const byDateDesc = (a, b) => (b.date || '').localeCompare(a.date || '');
export const byDateAsc = (a, b) => (a.date || '').localeCompare(b.date || '');
export const num = (v) => { const n = parseFloat(v); return isNaN(n) ? 0 : n; };

// ---------- Formulaires génériques ----------
// Champ : { k, label, type, options:[[val,label]], required, step, placeholder, help, wide }
// types : text, number, date, textarea, select, chips (choix unique), multi (choix multiples), check
function fieldHtml(f, v) {
  const id = 'f_' + f.k;
  const req = f.required ? 'required' : '';
  const lab = `<label for="${id}">${esc(f.label)}${f.required ? ' *' : ''}</label>`;
  const help = f.help ? `<small class="help">${esc(f.help)}</small>` : '';
  const cls = 'field' + (f.wide || f.type === 'textarea' || f.type === 'chips' || f.type === 'multi' ? ' wide' : '');
  switch (f.type) {
    case 'textarea':
      return `<div class="${cls}">${lab}<textarea id="${id}" name="${f.k}" rows="3" ${req} placeholder="${esc(f.placeholder || '')}">${esc(v)}</textarea>${help}</div>`;
    case 'select':
      return `<div class="${cls}">${lab}<select id="${id}" name="${f.k}" ${req}>
        <option value="">—</option>
        ${f.options.map(([val, l]) => `<option value="${esc(val)}" ${String(val) === String(v ?? '') ? 'selected' : ''}>${esc(l)}</option>`).join('')}
      </select>${help}</div>`;
    case 'chips':
      return `<div class="${cls}"><span class="lbl">${esc(f.label)}</span><div class="chips">
        ${f.options.map(([val, l]) => `<label class="chip"><input type="radio" name="${f.k}" value="${esc(val)}" ${String(val) === String(v ?? '') ? 'checked' : ''}><span>${esc(l)}</span></label>`).join('')}
      </div>${help}</div>`;
    case 'multi': {
      const set = new Set(Array.isArray(v) ? v : []);
      return `<div class="${cls}"><span class="lbl">${esc(f.label)}</span><div class="chips">
        ${f.options.map(([val, l]) => `<label class="chip"><input type="checkbox" name="${f.k}" value="${esc(val)}" ${set.has(val) ? 'checked' : ''}><span>${esc(l)}</span></label>`).join('')}
      </div>${help}</div>`;
    }
    case 'check':
      return `<div class="${cls} checkfield"><label><input type="checkbox" name="${f.k}" ${v ? 'checked' : ''}> ${esc(f.label)}</label>${help}</div>`;
    default:
      return `<div class="${cls}">${lab}<input id="${id}" name="${f.k}" type="${f.type || 'text'}" ${f.step ? `step="${f.step}"` : ''} ${f.type === 'number' ? 'inputmode="decimal"' : ''} value="${esc(v)}" ${req} placeholder="${esc(f.placeholder || '')}">${help}</div>`;
  }
}

export function formHtml(fields, values = {}) {
  return `<div class="grid">${fields.map(f => fieldHtml(f, values[f.k])).join('')}</div>`;
}

export function readForm(form, fields) {
  const out = {};
  for (const f of fields) {
    if (f.type === 'multi') out[f.k] = [...form.querySelectorAll(`input[name="${f.k}"]:checked`)].map(i => i.value);
    else if (f.type === 'check') out[f.k] = form.querySelector(`input[name="${f.k}"]`).checked;
    else if (f.type === 'chips') out[f.k] = form.querySelector(`input[name="${f.k}"]:checked`)?.value || '';
    else {
      const el = form.elements[f.k];
      const val = el ? el.value.trim() : '';
      out[f.k] = f.type === 'number' && val !== '' ? parseFloat(val.replace(',', '.')) : val;
    }
  }
  return out;
}

// ---------- Fenêtre modale ----------
const dlg = () => document.getElementById('modal');

export function closeModal() { const d = dlg(); if (d.open) d.close(); }

/**
 * Ouvre un formulaire dans une modale.
 * opts: { title, fields, values, onSave(data) -> void|false, onDelete, extraButtons:[{label, onClick(data)}], intro }
 */
export function openForm(opts) {
  const d = dlg();
  d.innerHTML = `<form method="dialog" class="modal-form">
    <header><h2>${esc(opts.title)}</h2><button type="button" class="icon-btn" data-close aria-label="Fermer">✕</button></header>
    <div class="modal-body">${opts.intro || ''}${formHtml(opts.fields, opts.values || {})}</div>
    <footer>
      ${opts.onDelete ? '<button type="button" class="btn danger" data-del>Supprimer</button>' : ''}
      <span class="spacer"></span>
      ${(opts.extraButtons || []).map((b, i) => `<button type="submit" class="btn" data-extra="${i}">${esc(b.label)}</button>`).join('')}
      <button type="submit" class="btn primary" data-save>Enregistrer</button>
    </footer>
  </form>`;
  const form = d.querySelector('form');
  d.querySelector('[data-close]').onclick = closeModal;
  const del = d.querySelector('[data-del]');
  if (del) del.onclick = () => { if (confirm('Supprimer cette fiche ?')) { opts.onDelete(); closeModal(); } };
  form.onsubmit = (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const data = readForm(form, opts.fields);
    const extra = e.submitter?.dataset.extra;
    let res;
    if (extra !== undefined) res = opts.extraButtons[+extra].onClick(data);
    else res = opts.onSave(data);
    if (res !== false && d.querySelector('form') === form) closeModal();
  };
  if (!d.open) d.showModal();
  const first = form.querySelector('input:not([type=radio]):not([type=checkbox]), select, textarea');
  if (first && window.matchMedia('(min-width: 700px)').matches) first.focus();
}

export function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.classList.add('show'), 10);
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 2500);
}

export function download(filename, content, type = 'text/plain') {
  const blob = new Blob([content], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

export function toCSV(rows, columns) {
  const q = (v) => {
    const s = Array.isArray(v) ? v.join(', ') : String(v ?? '');
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '﻿' + [columns.map(c => q(c[1])).join(';'), ...rows.map(r => columns.map(c => q(typeof c[0] === 'function' ? c[0](r) : r[c[0]])).join(';'))].join('\n');
}
