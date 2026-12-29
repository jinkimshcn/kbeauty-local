import './styles.css';
import { todayISO, isValidISODate, addMonthsClamped } from './lib/dates.js';
import {
  PAO_OPTIONS,
  computePao,
  describeDays,
  filterAndSortInventory,
  summarizeInventory,
} from './lib/pao.js';
import { analyzeInci } from './lib/inci.js';
import { GENERIC_SAMPLE_INCI } from './data/inciRuleset.js';
import { STEP_CATEGORIES, FREQUENCIES, GENERIC_SAMPLE_ROUTINE, GENERIC_SAMPLE_PAO } from './data/routinePresets.js';
import { loadState, saveState } from './lib/storage.js';
import {
  newId,
  parseBackupText,
  buildExport,
  exportFilename,
  MAX_IMPORT_BYTES,
} from './lib/schema.js';
const $ = (id) => document.getElementById(id);

const loaded = loadState();
let state = loaded.state;
let activeRoutine = 'am';
let editingStepId = null;
let editingPaoId = null;

function persist() {
  if (!saveState(state)) toast('Could not save to local storage (storage may be full or blocked).');
}

function setLiveText(id, msg) {
  const node = $(id);
  node.textContent = '';
  node.textContent = msg || '';
}
function announceStatus(msg) { setLiveText('status-live', msg); }
function announceAlert(msg) { setLiveText('alert-live', msg); }

function showFieldError(errEl, msg, field) {
  errEl.textContent = msg;
  errEl.hidden = false;
  if (field) field.setAttribute('aria-invalid', 'true');
  announceAlert(msg);
}
function clearFieldError(errEl, field) {
  errEl.hidden = true;
  errEl.textContent = '';
  if (field) field.removeAttribute('aria-invalid');
}

let toastTimer = null;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.hidden = false;
  announceStatus(msg);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 1800);
}

function revealResult(id) {
  const node = $(id);
  if (!node) return;
  node.scrollIntoView({ block: 'start', behavior: 'auto' });
}

async function copyText(text, okMsg) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      throw new Error('clipboard unavailable');
    }
    toast(okMsg);
  } catch {
    toast('Could not copy to the clipboard.');
  }
}

function addDaysISO(iso, days) {
  const [y, m, d] = iso.split('-').map(Number);
  return todayISO(new Date(y, m - 1, d + days));
}

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== null) node.setAttribute(k, v);
  }
  for (const c of [].concat(children)) if (c) node.append(c);
  return node;
}

function fillSelect(select, values) {
  select.replaceChildren(...values.map((v) => el('option', { value: v, text: v })));
}

/* ---------------- Tabs ---------------- */
const TABS = ['routine', 'pao', 'inci', 'backup'];
function activateTab(name, focus = false) {
  for (const t of TABS) {
    const btn = $('tab-' + t);
    const selected = t === name;
    btn.setAttribute('aria-selected', String(selected));
    btn.tabIndex = selected ? 0 : -1;
    $('panel-' + t).hidden = !selected;
    if (selected && focus) btn.focus();
  }
  if (name === 'pao') renderPao();
  if (name === 'backup') renderBackupSummary();
}
document.querySelectorAll('.tab').forEach((btn, idx, all) => {
  btn.addEventListener('click', () => activateTab(btn.dataset.tab));
  btn.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const next = (idx + (e.key === 'ArrowRight' ? 1 : -1) + all.length) % all.length;
    activateTab(all[next].dataset.tab, true);
  });
});

/* ---------------- Routine builder ---------------- */
function setRoutineTab(which) {
  activeRoutine = which;
  for (const k of ['am', 'pm']) $('subtab-' + k).setAttribute('aria-selected', String(k === which));
  cancelStepEdit();
  renderRoutine();
}
$('subtab-am').addEventListener('click', () => setRoutineTab('am'));
$('subtab-pm').addEventListener('click', () => setRoutineTab('pm'));

function routineLabel(k) {
  return k.toUpperCase() + ' routine';
}

function renderRoutine() {
  $('count-am').textContent = String(state.routines.am.length);
  $('count-pm').textContent = String(state.routines.pm.length);
  const list = state.routines[activeRoutine];
  $('routine-list-title').textContent = activeRoutine.toUpperCase() + ' Routine';
  if (!editingStepId) $('step-form-title').textContent = 'Add step to ' + routineLabel(activeRoutine);
  const ol = $('routine-list');
  ol.replaceChildren();
  $('routine-empty').hidden = list.length > 0;
  $('btn-copy-routine').hidden = state.routines.am.length + state.routines.pm.length === 0;
  const am = state.routines.am.length;
  const pm = state.routines.pm.length;
  const summary = $('routine-summary');
  if (am + pm === 0) {
    summary.hidden = true;
    summary.textContent = '';
  } else {
    summary.hidden = false;
    summary.textContent = am + ' AM step' + (am === 1 ? '' : 's') + ' · ' + pm + ' PM step' + (pm === 1 ? '' : 's') + '.';
  }
  list.forEach((step, i) => {
    const info = el('div', { class: 'step-info' }, [
      el('div', { class: 'step-title' }, [
        el('span', { class: 'step-name', text: step.name }),
        el('span', { class: 'badge badge-cat', text: step.category }),
      ]),
      el('div', { class: 'step-meta', text: step.frequency }),
      step.notes ? el('div', { class: 'step-notes', text: step.notes }) : null,
    ]);
    const actions = el('div', { class: 'step-actions' }, [
      el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Move ' + step.name + ' up', title: 'Move up', text: '↑', disabled: i === 0 ? '' : null, onclick: () => moveStep(i, -1) }),
      el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Move ' + step.name + ' down', title: 'Move down', text: '↓', disabled: i === list.length - 1 ? '' : null, onclick: () => moveStep(i, 1) }),
      el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Edit ' + step.name, title: 'Edit', text: 'Edit', onclick: () => startStepEdit(step.id) }),
      el('button', { type: 'button', class: 'icon-btn icon-danger', 'aria-label': 'Delete ' + step.name, title: 'Delete', text: 'Delete', onclick: () => deleteStep(step.id) }),
    ]);
    ol.append(el('li', { class: 'step-item' + (step.id === editingStepId ? ' is-editing' : ''), 'data-step-id': step.id }, [
      el('span', { class: 'step-index', text: String(i + 1) }),
      info,
      actions,
    ]));
  });
}

function moveStep(index, delta) {
  const list = state.routines[activeRoutine];
  const j = index + delta;
  if (j < 0 || j >= list.length) return;
  [list[index], list[j]] = [list[j], list[index]];
  persist();
  renderRoutine();
}

function deleteStep(id) {
  state.routines[activeRoutine] = state.routines[activeRoutine].filter((s) => s.id !== id);
  if (editingStepId === id) cancelStepEdit();
  persist();
  renderRoutine();
  toast('Step deleted.');
}

function startStepEdit(id) {
  const step = state.routines[activeRoutine].find((s) => s.id === id);
  if (!step) return;
  editingStepId = id;
  $('step-id').value = id;
  $('step-category').value = step.category;
  $('step-name').value = step.name;
  $('step-frequency').value = step.frequency;
  $('step-notes').value = step.notes;
  $('step-form-title').textContent = 'Edit step in ' + routineLabel(activeRoutine);
  $('step-submit').textContent = 'Save changes';
  $('step-cancel').hidden = false;
  clearFieldError($('step-error'), $('step-name'));
  renderRoutine();
  $('step-name').focus();
}

function cancelStepEdit() {
  editingStepId = null;
  $('step-form').reset();
  $('step-id').value = '';
  $('step-form-title').textContent = 'Add step to ' + routineLabel(activeRoutine);
  $('step-submit').textContent = 'Add step';
  $('step-cancel').hidden = true;
  clearFieldError($('step-error'), $('step-name'));
}
$('step-cancel').addEventListener('click', () => { cancelStepEdit(); renderRoutine(); });

$('step-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('step-name').value.trim();
  const err = $('step-error');
  if (!name) {
    showFieldError(err, 'Please enter a product name.', $('step-name'));
    $('step-name').focus();
    return;
  }
  clearFieldError(err, $('step-name'));
  const data = {
    category: $('step-category').value,
    name,
    frequency: $('step-frequency').value,
    notes: $('step-notes').value.trim(),
  };
  const list = state.routines[activeRoutine];
  if (editingStepId) {
    const idx = list.findIndex((s) => s.id === editingStepId);
    if (idx >= 0) list[idx] = { ...list[idx], ...data };
    toast('Step updated.');
  } else {
    list.push({ id: newId('step'), ...data });
    toast('Step added to ' + routineLabel(activeRoutine) + '.');
  }
  persist();
  cancelStepEdit();
  renderRoutine();
});

function loadSampleRoutine() {
  const hasSteps = state.routines.am.length + state.routines.pm.length > 0;
  if (hasSteps && !confirm('Replace the current AM and PM routines with the generic sample routine?')) return;
  for (const k of ['am', 'pm']) {
    state.routines[k] = GENERIC_SAMPLE_ROUTINE[k].map((s) => ({ id: newId('step'), ...s }));
  }
  persist();
  cancelStepEdit();
  renderRoutine();
  toast('Example routine loaded.');
  revealResult('routine-result');
}
$('btn-load-sample-routine').addEventListener('click', loadSampleRoutine);

$('btn-copy-routine').addEventListener('click', () => {
  const lines = [];
  for (const key of ['am', 'pm']) {
    lines.push(key.toUpperCase() + ' routine');
    state.routines[key].forEach((step, i) => {
      lines.push((i + 1) + '. ' + step.name + ' · ' + step.category + ' · ' + step.frequency + (step.notes ? ' · ' + step.notes : ''));
    });
    if (state.routines[key].length === 0) lines.push('(no steps)');
    lines.push('');
  }
  copyText(lines.join('\n').trim(), 'Routine copied.');
});

$('btn-clear-routine').addEventListener('click', () => {
  if (state.routines.am.length + state.routines.pm.length === 0) return;
  if (!confirm('Clear all AM and PM routine steps?')) return;
  state.routines = { am: [], pm: [] };
  persist();
  cancelStepEdit();
  renderRoutine();
  toast('Routine cleared.');
});

/* ---------------- PAO tracker ---------------- */
function renderPao() {
  const today = todayISO();
  const summary = summarizeInventory(state.inventory, today);
  $('stat-total').textContent = String(summary.total);
  $('stat-fresh').textContent = String(summary.fresh);
  $('stat-soon').textContent = String(summary.soon);
  $('stat-past').textContent = String(summary.past);

  const items = filterAndSortInventory(state.inventory, {
    filter: $('pao-filter').value,
    sort: $('pao-sort').value,
    today,
  });
  const ul = $('pao-list');
  ul.replaceChildren();
  const empty = $('pao-empty');
  empty.hidden = items.length > 0;
  const emptyMsg = $('pao-empty-msg');
  if (state.inventory.length > 0 && items.length === 0) {
    empty.querySelector('.empty-title').textContent = 'No matching products';
    emptyMsg.textContent = 'No products match this filter.';
  } else {
    empty.querySelector('.empty-title').textContent = 'No products tracked yet';
    emptyMsg.textContent = 'Use Try an example above to see Fresh, Expiring Soon, and Past PAO rows, or add a product.';
  }

  for (const item of items) {
    const badge = el('span', { class: 'badge badge-' + item.status, text: item.statusLabel });
    const details = el('div', { class: 'pao-info' }, [
      el('div', { class: 'step-title' }, [el('span', { class: 'step-name', text: item.name }), badge]),
      el('div', { class: 'pao-meta' }, [
        el('span', { text: 'Opened ' + item.openedOn }),
        el('span', { text: 'PAO ' + item.pao }),
        el('span', { text: 'PAO date ' + item.expiryDate }),
      ]),
      el('div', { class: 'pao-days pao-days-' + item.status, text: describeDays(item.daysRemaining) }),
      item.notes ? el('div', { class: 'step-notes', text: item.notes }) : null,
    ]);
    const actions = el('div', { class: 'step-actions' }, [
      el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Edit ' + item.name, text: 'Edit', onclick: () => startPaoEdit(item.id) }),
      el('button', { type: 'button', class: 'icon-btn icon-danger', 'aria-label': 'Delete ' + item.name, text: 'Delete', onclick: () => deletePao(item.id) }),
    ]);
    ul.append(el('li', { class: 'pao-item pao-item-' + item.status + (item.id === editingPaoId ? ' is-editing' : ''), 'data-pao-id': item.id, 'data-status': item.status }, [details, actions]));
  }
  $('pao-starter-cta').hidden = state.inventory.length === 0;
  $('btn-copy-pao').hidden = state.inventory.length === 0;
}
$('pao-filter').addEventListener('change', renderPao);
$('pao-sort').addEventListener('change', renderPao);

function loadSamplePao() {
  if (state.inventory.length > 0 && !confirm('Replace the current PAO inventory with the generic sample products?')) return;
  const today = todayISO();
  state.inventory = GENERIC_SAMPLE_PAO.map((item) => {
    let openedOn;
    if (item.expiresInDays != null) {
      const expiry = addDaysISO(today, item.expiresInDays);
      openedOn = addMonthsClamped(expiry, -Number(item.pao.slice(0, -1)));
    } else {
      openedOn = addMonthsClamped(today, -item.openedMonthsAgo);
    }
    return { id: newId('pao'), name: item.name, openedOn, pao: item.pao, notes: item.notes };
  });
  persist();
  cancelPaoEdit();
  renderPao();
  toast('Example PAO inventory loaded.');
  revealResult('pao-result');
}
$('btn-load-sample-pao').addEventListener('click', loadSamplePao);
$('btn-copy-pao').addEventListener('click', () => {
  const today = todayISO();
  const lines = state.inventory.map((item) => {
    const r = computePao(item.openedOn, item.pao, today);
    return item.name + ' · opened ' + item.openedOn + ' · PAO ' + item.pao + ' · ' + r.expiryDate + ' · ' + r.statusLabel;
  });
  copyText(lines.join('\n'), 'PAO inventory copied.');
});

function deletePao(id) {
  state.inventory = state.inventory.filter((p) => p.id !== id);
  if (editingPaoId === id) cancelPaoEdit();
  persist();
  renderPao();
  toast('Product removed.');
}

function startPaoEdit(id) {
  const item = state.inventory.find((p) => p.id === id);
  if (!item) return;
  editingPaoId = id;
  $('pao-id').value = id;
  $('pao-name').value = item.name;
  $('pao-opened').value = item.openedOn;
  $('pao-duration').value = item.pao;
  $('pao-notes').value = item.notes;
  $('pao-form-title').textContent = 'Edit product';
  $('pao-submit').textContent = 'Save changes';
  $('pao-cancel').hidden = false;
  clearFieldError($('pao-error'), $('pao-name'));
  $('pao-opened').removeAttribute('aria-invalid');
  $('pao-duration').removeAttribute('aria-invalid');
  renderPao();
  $('pao-name').focus();
}

function cancelPaoEdit() {
  editingPaoId = null;
  $('pao-form').reset();
  $('pao-id').value = '';
  $('pao-duration').value = '12M';
  $('pao-opened').value = todayISO();
  $('pao-form-title').textContent = 'Add product';
  $('pao-submit').textContent = 'Add product';
  $('pao-cancel').hidden = true;
  clearFieldError($('pao-error'), $('pao-name'));
  $('pao-opened').removeAttribute('aria-invalid');
  $('pao-duration').removeAttribute('aria-invalid');
}
$('pao-cancel').addEventListener('click', () => { cancelPaoEdit(); renderPao(); });

$('pao-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('pao-name').value.trim();
  const openedOn = $('pao-opened').value;
  const pao = $('pao-duration').value;
  const err = $('pao-error');
  let msg = '';
  if (!name) msg = 'Please enter a product name.';
  else if (!isValidISODate(openedOn)) msg = 'Please choose a valid open date.';
  else if (!PAO_OPTIONS.includes(pao)) msg = 'Please choose a PAO duration.';
  if (msg) {
    const field = !name ? $('pao-name') : !isValidISODate(openedOn) ? $('pao-opened') : $('pao-duration');
    showFieldError(err, msg, field);
    return;
  }
  clearFieldError(err, $('pao-name'));
  $('pao-opened').removeAttribute('aria-invalid');
  $('pao-duration').removeAttribute('aria-invalid');
  const data = { name, openedOn, pao, notes: $('pao-notes').value.trim() };
  if (editingPaoId) {
    const idx = state.inventory.findIndex((p) => p.id === editingPaoId);
    if (idx >= 0) state.inventory[idx] = { ...state.inventory[idx], ...data };
    toast('Product updated.');
  } else {
    state.inventory.push({ id: newId('pao'), ...data });
    const r = computePao(openedOn, pao, todayISO());
    toast('Product added · PAO date ' + r.expiryDate + ' · ' + r.statusLabel);
  }
  persist();
  cancelPaoEdit();
  renderPao();
});

/* ---------------- INCI checker ---------------- */
function runInciCheck() {
  const text = $('inci-input').value;
  const result = analyzeInci(text);
  const empty = $('inci-empty');
  const output = $('inci-output');
  if (result.tokenCount === 0) {
    output.hidden = true;
    empty.hidden = false;
    $('inci-empty-msg').textContent = 'Paste an INCI list first, then select “Check ingredients”.';
    $('inci-starter-cta').hidden = true;
    $('btn-copy-inci').hidden = true;
    announceStatus($('inci-empty-msg').textContent);
    return;
  }
  empty.hidden = true;
  output.hidden = false;
  $('btn-copy-inci').hidden = false;
  $('inci-starter-cta').hidden = false;
  $('inci-summary').textContent =
    result.tokenCount + ' ingredient' + (result.tokenCount === 1 ? '' : 's') + ' parsed · ' +
    result.detected.length + ' reference group' + (result.detected.length === 1 ? '' : 's') + ' detected.';
  announceStatus($('inci-summary').textContent);

  const groups = $('inci-groups');
  groups.replaceChildren();
  if (result.detected.length === 0) {
    groups.append(el('li', { class: 'muted', text: 'No ingredient groups from the reference ruleset were detected.' }));
  }
  for (const g of result.detected) {
    groups.append(el('li', { class: 'group-item', 'data-group': g.id }, [
      el('div', { class: 'group-head' }, [
        el('span', { class: 'group-label', text: g.label }),
        el('span', { class: 'badge badge-pos', text: 'Listed #' + g.position }),
      ]),
      el('div', { class: 'muted small', text: g.description }),
      el('div', { class: 'group-matches', text: 'Matched: ' + g.matchedTokens.join(', ') }),
    ]));
  }

  const notes = $('inci-notes');
  notes.replaceChildren();
  if (result.notes.length === 0) {
    notes.append(el('li', { class: 'muted', text: 'No routine-pairing notes — no reference groups detected.' }));
  }
  for (const n of result.notes) {
    const tag = n.type === 'alternate' ? 'Commonly alternated' : n.type === 'layer' ? 'Commonly layered' : 'Reference';
    notes.append(el('li', { class: 'note-item note-' + n.type, 'data-rule': n.id }, [
      el('div', { class: 'note-head' }, [
        el('span', { class: 'badge badge-note-' + n.type, text: tag }),
        el('span', { class: 'note-title', text: n.title }),
      ]),
      el('p', { class: 'note-text', text: n.note }),
    ]));
  }

  $('inci-unmatched-count').textContent = String(result.unmatched.length);
  $('inci-unmatched').textContent = result.unmatched.length ? result.unmatched.join(', ') : 'None';
}

function syncInciActions() {
  const hasInput = $('inci-input').value.trim().length > 0;
  $('btn-inci-check').classList.toggle('btn-primary', hasInput);
  $('btn-inci-sample').classList.toggle('btn-primary', !hasInput);
}

function loadSampleInci() {
  $('inci-input').value = GENERIC_SAMPLE_INCI;
  syncInciActions();
  runInciCheck();
  revealResult('inci-results');
}
$('inci-input').addEventListener('input', syncInciActions);
$('btn-inci-check').addEventListener('click', () => {
  runInciCheck();
  if (!$('inci-output').hidden) revealResult('inci-results');
});
$('btn-inci-sample').addEventListener('click', loadSampleInci);
$('btn-inci-clear').addEventListener('click', () => {
  $('inci-input').value = '';
  syncInciActions();
  $('inci-output').hidden = true;
  $('inci-starter-cta').hidden = true;
  $('inci-empty').hidden = false;
  $('btn-copy-inci').hidden = true;
  $('inci-empty-msg').textContent = 'Paste an INCI list and select “Check ingredients”, or use Try an example.';
  announceStatus('INCI input cleared.');
});
syncInciActions();
$('btn-copy-inci').addEventListener('click', () => {
  const text = [
    $('inci-summary').textContent,
    $('inci-groups').innerText,
    $('inci-notes').innerText,
  ].filter(Boolean).join('\n\n');
  copyText(text, 'INCI results copied.');
});

/* ---------------- Backup ---------------- */
function renderBackupSummary() {
  const steps = state.routines.am.length + state.routines.pm.length;
  $('backup-summary').textContent =
    'Current data: ' + steps + ' routine step' + (steps === 1 ? '' : 's') +
    ' (AM ' + state.routines.am.length + ' · PM ' + state.routines.pm.length + '), ' +
    state.inventory.length + ' PAO product' + (state.inventory.length === 1 ? '' : 's') + '.';
}

$('btn-export').addEventListener('click', () => {
  const now = new Date();
  const payload = buildExport(state, now);
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const name = exportFilename(now);
  const a = el('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  $('export-status').textContent = 'Exported ' + name;
  announceStatus($('export-status').textContent);
});

$('import-file').addEventListener('change', async (e) => {
  const input = e.target;
  const file = input.files && input.files[0];
  const errEl = $('import-error');
  const okEl = $('import-status');
  errEl.hidden = true;
  okEl.textContent = '';
  announceAlert('');
  if (!file) return;
  const fail = (errors) => {
    errEl.replaceChildren(el('strong', { text: 'Import failed. Your current data was not changed.' }));
    errEl.append(el('ul', {}, errors.slice(0, 10).map((m) => el('li', { text: m }))));
    if (errors.length > 10) errEl.append(el('div', { text: '…and ' + (errors.length - 10) + ' more.' }));
    errEl.hidden = false;
    announceAlert('Import failed. Your current data was not changed.');
    input.value = '';
  };
  if (file.size > MAX_IMPORT_BYTES) {
    fail(['The file is too large (max 2 MB).']);
    return;
  }
  let text;
  try {
    text = await file.text();
  } catch {
    fail(['The file could not be read.']);
    return;
  }
  const result = parseBackupText(text);
  if (!result.ok) {
    fail(result.errors);
    return;
  }
  state = result.state;
  persist();
  cancelStepEdit();
  cancelPaoEdit();
  renderRoutine();
  renderPao();
  renderBackupSummary();
  const steps = state.routines.am.length + state.routines.pm.length;
  okEl.textContent = 'Imported ' + file.name + ': ' + steps + ' routine steps, ' + state.inventory.length + ' PAO products restored.';
  announceStatus(okEl.textContent);
  input.value = '';
});

/* ---------------- Init ---------------- */
fillSelect($('step-category'), STEP_CATEGORIES);
fillSelect($('step-frequency'), FREQUENCIES);
fillSelect($('pao-duration'), PAO_OPTIONS);
$('pao-duration').value = '12M';
$('pao-opened').value = todayISO();
renderRoutine();
renderPao();
renderBackupSummary();
if (loaded.warning) toast(loaded.warning);
