import api from '../../core/api.js';
import { adminShell, loadingState, emptyState, toast, modal, confirmModal, escapeHtml, formatDate, formatDateTime, icon, field } from '../../core/ui.js';
import { getMe } from '../../core/store.js';

let filters = { search: '', borrower: '', equipment: '', status: '', dateFrom: '', dateTo: '', page: 1, limit: 10 };
let searchDraft = '';
const CONDITIONS = ['EXCELLENT', 'GOOD', 'FAIR', 'POOR', 'DAMAGED'];
const STATUSES = ['RECORDED', 'RELEASED', 'RETURNED', 'OVERDUE'];

export function render({ query = {} } = {}) {
  filters = { ...filters, search: query.search || '', borrower: query.borrower || '', equipment: query.equipment || '', status: query.status || '', dateFrom: query.dateFrom || '', dateTo: query.dateTo || '', page: Number(query.page || 1) };
  searchDraft = filters.search;
  const me = getMe();
  return adminShell({
    title: 'Equipment Borrowing Transactions',
    subtitle: 'Record and monitor OCA equipment borrowing transactions',
    active: '/admin/borrowing',
    unreadCount: me ? me.unreadCount || 0 : 0,
    user: me ? me.user : null,
    actions: `<button class="btn btn--ghost btn--sm" id="export-borrowing" type="button">${icon('download', 15)} Export CSV</button><button class="btn btn--primary btn--sm" id="add-borrowing" type="button">${icon('plus', 15)} Add Borrowing Record</button>`,
    content: `<div id="borrowing-page">${loadingState('Loading borrowing transactions...')}</div>`
  });
}

let lastItems = [];
export async function mount() {
  const btn = document.getElementById('add-borrowing');
  if (btn) btn.addEventListener('click', () => openForm());
  const exp = document.getElementById('export-borrowing');
  if (exp) exp.addEventListener('click', exportCsv);
  await loadTransactions();
}

function fmtSeconds(seconds) { const s = Math.max(0, Number(seconds || 0)); return `${Math.floor(s / 60)}m ${s % 60}s`; }
function badge(status) { const map = { RECORDED: 'info', RELEASED: 'warning', RETURNED: 'success', OVERDUE: 'danger' }; return `<span class="badge badge--${map[status] || 'neutral'}">${escapeHtml(status.replace(/_/g, ' '))}</span>`; }
function targetBadge(achieved) { return achieved ? '<span class="badge badge--success">Within 5 minutes — Target Achieved</span>' : '<span class="badge badge--danger">More than 5 minutes — Target Not Achieved</span>'; }
function summaryCard(iconName, label, value, tone, raw = false) { const display = raw ? escapeHtml(String(value ?? '—')) : Number(value || 0); return `<article class="summary-card summary-card--${tone}"><span class="summary-card__icon">${icon(iconName, 20)}</span><div><strong>${display}</strong><span>${escapeHtml(label)}</span></div></article>`; }

async function loadTransactions() {
  const root = document.getElementById('borrowing-page');
  if (!root) return;
  root.innerHTML = loadingState('Loading borrowing transactions...');
  try {
    const res = await api.get('/borrowing', filters);
    lastItems = Array.isArray(res.data) ? res.data : []; renderPage(root, lastItems, res.meta || { page: 1, totalPages: 1, total: 0 }, res.summary || { cards: {}, performance: {} });
  } catch (error) {
    root.innerHTML = emptyState('Unable to load borrowing transactions', error.message, 'alert');
    toast(error.message, 'error');
  }
}

function performanceChart(p) {
  const within = Number(p.withinFiveMinutes || 0), over = Number(p.exceedingFiveMinutes || 0), max = Math.max(1, within, over);
  const row = (label, count) => `<div class="bar-row"><span class="bar-row__label">${label}</span><div class="bar-row__track"><div class="bar-row__fill" style="width:${Math.max(2, (count / max) * 100)}%"></div></div><span class="bar-row__value">${count}</span></div>`;
  return `<div class="bar-chart">${row('Within 5 minutes', within)}${row('Exceeding 5 minutes', over)}</div>`;
}

function filterHtml() {
  return `<div class="filter-bar">
    <div class="search-box">${icon('search', 17)}<input type="search" id="b-search" placeholder="Search transaction, borrower, equipment" value="${escapeHtml(searchDraft)}" /></div>
    <button class="btn btn--primary btn--sm" id="b-search-btn" type="button">${icon('search', 15)} Search</button>
    <input type="text" id="b-borrower" placeholder="Filter borrower" value="${escapeHtml(filters.borrower)}" style="max-width:170px" />
    <input type="text" id="b-equipment" placeholder="Filter equipment" value="${escapeHtml(filters.equipment)}" style="max-width:170px" />
    <select id="b-status"><option value="">All statuses</option>${STATUSES.map((s) => `<option value="${s}" ${filters.status === s ? 'selected' : ''}>${s.replace('_', ' ')}</option>`).join('')}</select>
    <input type="date" id="b-from" value="${escapeHtml(filters.dateFrom)}" />
    <input type="date" id="b-to" value="${escapeHtml(filters.dateTo)}" />
    <button class="btn btn--ghost btn--sm" id="b-reset" type="button">${icon('refresh', 15)} Reset</button>
  </div>`;
}

function renderPage(root, items, meta, summary) {
  const c = summary.cards || {}, p = summary.performance || {};
  root.innerHTML = `
    <div class="summary-grid">
      ${summaryCard('files', 'Total Borrowing Transactions', c.totalTransactions, 'maroon')}
      ${summaryCard('clock', 'Pending Record Entries', c.pendingRecordEntries, 'amber')}
      ${summaryCard('checkCircle', 'Successfully Recorded Transactions', c.successfullyRecordedTransactions, 'green')}
      ${summaryCard('box', 'Currently Borrowed Equipment', c.currentlyBorrowedEquipment, 'blue')}
      ${summaryCard('return', 'Returned Equipment', c.returnedEquipment, 'green')}
      ${summaryCard('overdue', 'Overdue Transactions', c.overdueTransactions, 'red')}
    </div>
    <section class="card"><div class="card__header"><div><h2>Five-Minute Performance Monitoring</h2><p>Based on valid approval and recording timestamps</p></div></div>
      <div class="summary-grid" style="padding:0 20px 20px;">
        ${summaryCard('files', 'Total Recorded Transactions', p.totalRecordedTransactions, 'maroon')}
        ${summaryCard('checkCircle', 'Completed Within 5 Minutes', p.withinFiveMinutes, 'green')}
        ${summaryCard('alert', 'Exceeding 5 Minutes', p.exceedingFiveMinutes, 'red')}
        ${summaryCard('clock', 'Average Recording Time', p.averageRecordingLabel || fmtSeconds(p.averageRecordingSeconds), 'blue', true)}
        ${summaryCard('chart', 'Target Achievement Rate', `${Number(p.targetAchievementRate || 0).toFixed(1)}%`, 'maroon', true)}
      </div>
      <div class="chart-block" style="padding:0 20px 20px;">${performanceChart(p)}</div>
    </section>
    <section class="card"><div class="card__header"><div><h2>Borrowing Records</h2><p>${meta.total} record(s)</p></div></div>
      <div style="padding:0 20px;">${filterHtml()}</div>
      <div class="table-wrap"><table class="table"><thead><tr><th>Transaction ID</th><th>Borrower</th><th>Equipment</th><th>Qty</th><th>Approval Date</th><th>Recording Date</th><th>Recording Time</th><th>Expected Return</th><th>Status</th><th>Action</th></tr></thead><tbody>
        ${items.length ? items.map((item) => `<tr>
          <td><strong>${escapeHtml(item.transactionCode)}</strong></td><td>${escapeHtml(item.borrowerName)}</td><td>${escapeHtml(item.equipmentName)}</td><td>${item.quantityBorrowed}</td><td>${formatDate(item.approvalAt)}</td><td>${formatDate(item.recordedAt)}</td><td>${fmtSeconds(item.recordingDurationSeconds)} ${targetBadge(item.targetAchieved)}</td><td>${formatDate(item.expectedReturnAt)}</td><td>${badge(item.status)}</td>
          <td><div class="table-actions"><button class="icon-btn" data-view="${item.id}" title="View" type="button">${icon('eye', 16)}</button><button class="icon-btn" data-edit="${item.id}" title="Edit" type="button" ${item.status === 'RETURNED' ? 'disabled' : ''}>${icon('edit', 16)}</button></div></td>
        </tr>`).join('') : '<tr><td colspan="10" class="table__empty">No borrowing records found.</td></tr>'}
      </tbody></table></div>
      <div class="pagination"><button class="btn btn--ghost btn--xs" id="b-prev" ${meta.page <= 1 ? 'disabled' : ''} type="button">${icon('chevronLeft', 14)} Previous</button><span>Page ${meta.page} of ${Math.max(1, meta.totalPages)}</span><button class="btn btn--ghost btn--xs" id="b-next" ${meta.page >= meta.totalPages ? 'disabled' : ''} type="button">Next ${icon('chevronRight', 14)}</button></div>
    </section>`;
  bindFilters(); bindTable(items);
}

function bindFilters() {
  const set = (id, key) => { const el = document.getElementById(id); if (el) el.addEventListener('change', () => { filters[key] = el.value; filters.page = 1; loadTransactions(); }); };
  ['b-borrower:borrower', 'b-equipment:equipment', 'b-status:status', 'b-from:dateFrom', 'b-to:dateTo'].forEach((p) => { const [id, key] = p.split(':'); set(id, key); });
  const search = document.getElementById('b-search');
  if (search) { search.addEventListener('input', () => { searchDraft = search.value; }); search.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); filters.search = searchDraft.trim(); filters.page = 1; loadTransactions(); } }); }
  const sb = document.getElementById('b-search-btn'); if (sb) sb.addEventListener('click', () => { filters.search = searchDraft.trim(); filters.page = 1; loadTransactions(); });
  const reset = document.getElementById('b-reset'); if (reset) reset.addEventListener('click', () => { filters = { search: '', borrower: '', equipment: '', status: '', dateFrom: '', dateTo: '', page: 1, limit: 10 }; searchDraft = ''; loadTransactions(); });
}

function bindTable(items) {
  const prev = document.getElementById('b-prev'); if (prev) prev.addEventListener('click', () => { filters.page -= 1; loadTransactions(); });
  const next = document.getElementById('b-next'); if (next) next.addEventListener('click', () => { filters.page += 1; loadTransactions(); });
  document.querySelectorAll('[data-view]').forEach((btn) => btn.addEventListener('click', () => viewTransaction(btn.dataset.view)));
  document.querySelectorAll('[data-edit]').forEach((btn) => btn.addEventListener('click', () => { const item = items.find((i) => i.id === btn.dataset.edit); if (item) openForm(item); }));
}

function toLocalInput(value) {
  if (!value) return '';
  const d = new Date(value); if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2,'0');
  return d.getFullYear() + '-' + pad(d.getMonth()+1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
}

async function viewTransaction(id) {
  try {
    const res = await api.get('/borrowing/' + id);
    const item = res.data;
    const logs = Array.isArray(item.auditLogs) ? item.auditLogs : [];
    modal({
      title: 'Borrowing Transaction ' + item.transactionCode,
      size: 'lg',
      body: '<div class="detail-grid">'
        + '<article class="detail-card"><div><small>Borrower</small><strong>' + escapeHtml(item.borrowerName) + '</strong></div></article>'
        + '<article class="detail-card"><div><small>ID / Organization</small><strong>' + escapeHtml(item.borrowerIdNumber) + ' · ' + escapeHtml(item.departmentOrganization) + '</strong></div></article>'
        + '<article class="detail-card"><div><small>Contact</small><strong>' + escapeHtml(item.contactInformation) + '</strong></div></article>'
        + '<article class="detail-card"><div><small>Equipment</small><strong>' + escapeHtml(item.equipmentName) + ' (' + escapeHtml(item.equipmentAssetNumber) + ')</strong></div></article>'
        + '<article class="detail-card"><div><small>Category / Qty</small><strong>' + escapeHtml(item.equipmentCategory) + ' · ' + item.quantityBorrowed + '</strong></div></article>'
        + '<article class="detail-card"><div><small>Condition Before Release</small><strong>' + escapeHtml(item.conditionBeforeRelease) + '</strong></div></article>'
        + '<article class="detail-card"><div><small>Approval</small><strong>' + formatDateTime(item.approvalAt) + '</strong></div></article>'
        + '<article class="detail-card"><div><small>Released</small><strong>' + formatDateTime(item.releasedAt) + '</strong></div></article>'
        + '<article class="detail-card"><div><small>Expected Return</small><strong>' + formatDateTime(item.expectedReturnAt) + '</strong></div></article>'
        + '<article class="detail-card"><div><small>Recorded</small><strong>' + formatDateTime(item.recordedAt) + ' by ' + escapeHtml((item.recordedBy && item.recordedBy.email) || '—') + '</strong></div></article>'
        + '<article class="detail-card"><div><small>Recording Time</small><strong>' + fmtSeconds(item.recordingDurationSeconds) + ' · ' + (item.targetAchieved ? 'Within 5 minutes — Target Achieved' : 'More than 5 minutes — Target Not Achieved') + '</strong></div></article>'
        + '<article class="detail-card"><div><small>Status</small><strong>' + escapeHtml(item.status) + '</strong></div></article>'
        + '</div>'
        + '<div class="feedback" style="margin-top:14px;"><strong>Purpose</strong><p>' + escapeHtml(item.purposeOfBorrowing) + '</p></div>'
        + (item.additionalRemarks ? '<div class="feedback"><strong>Additional Remarks</strong><p>' + escapeHtml(item.additionalRemarks) + '</p></div>' : '')
        + (item.status === 'RETURNED' ? '<div class="feedback feedback--success"><strong>Return Confirmation</strong><p>' + formatDateTime(item.actualReturnAt) + ' · ' + escapeHtml(item.conditionUponReturn || '—') + ' · ' + escapeHtml((item.returnConfirmedBy && item.returnConfirmedBy.email) || '—') + '<br />' + escapeHtml(item.returnRemarks || 'No remarks') + '</p></div>' : '')
        + '<div class="detail-toolbar" style="margin:14px 0 0;"><div></div><div>'
        + (item.status !== 'RETURNED' ? '<button class="btn btn--ghost btn--sm" id="v-status" type="button">' + icon('refresh',14) + ' Update Status</button> <button class="btn btn--primary btn--sm" id="v-return" type="button">' + icon('checkCircle',14) + ' Confirm Return</button>' : '')
        + '</div></div>'
        + '<h3 style="margin-top:16px;font-size:1rem;">Audit Trail</h3>'
        + '<div class="table-wrap"><table class="table"><thead><tr><th>Date & Time</th><th>Actor</th><th>Action</th><th>Details</th></tr></thead><tbody>'
        + (logs.length ? logs.map(function(l){ return '<tr><td>' + formatDateTime(l.createdAt) + '</td><td>' + escapeHtml((l.actor && l.actor.email) || '—') + '</td><td>' + escapeHtml(l.action.replace(/_/g,' ')) + '</td><td>' + escapeHtml(l.details || '—') + '</td></tr>'; }).join('') : '<tr><td colspan="4" class="table__empty">No audit records.</td></tr>')
        + '</tbody></table></div>',
      footer: '<button class="btn btn--ghost" data-modal-close type="button">Close</button>'
    });
    setTimeout(function(){
      var vs = document.getElementById('v-status'); if (vs) vs.addEventListener('click', function(){ var c=document.querySelector('[data-modal-close]'); if(c) c.click(); openStatusModal(item); });
      var vr = document.getElementById('v-return'); if (vr) vr.addEventListener('click', function(){ var c=document.querySelector('[data-modal-close]'); if(c) c.click(); openReturnModal(item); });
    }, 0);
  } catch (error) { toast(error.message, 'error'); }
}

function openForm(item) {
  var isEdit = !!item;
  var m = modal({
    title: isEdit ? 'Edit Borrowing Record' : 'Add Borrowing Record',
    size: 'lg',
    body: '<form id="borrow-form" class="form-grid" novalidate>'
      + '<div class="detail-grid detail-grid--tight" style="grid-column:1/-1;padding:0;margin-bottom:4px;">'
      + '<article class="detail-card"><div><small>Transaction ID</small><strong>' + escapeHtml((item && item.transactionCode) || 'Auto on save') + '</strong></div></article>'
      + '<article class="detail-card"><div><small>Recording Date & Time</small><strong>' + (item ? formatDateTime(item.recordedAt) : 'Auto on save') + '</strong></div></article>'
      + '<article class="detail-card"><div><small>Administrator</small><strong>' + escapeHtml((item && item.recordedBy && item.recordedBy.email) || (getMe() && getMe().user && getMe().user.email) || 'Current admin') + '</strong></div></article>'
      + '</div>'
      + '<h4 style="grid-column:1/-1;margin-bottom:0;">A. Borrower Information</h4>'
      + field("Borrower's Full Name *", '<input id="bf-name" required value="' + escapeHtml((item && item.borrowerName) || '') + '" />')
      + field('Student Number / Employee ID *', '<input id="bf-idno" required value="' + escapeHtml((item && item.borrowerIdNumber) || '') + '" />')
      + field('Department / Organization *', '<input id="bf-dept" required value="' + escapeHtml((item && item.departmentOrganization) || '') + '" />')
      + field('Contact Information *', '<input id="bf-contact" required value="' + escapeHtml((item && item.contactInformation) || '') + '" />')
      + '<h4 style="grid-column:1/-1;margin:8px 0 0;">B. Equipment Information</h4>'
      + field('Equipment Name *', '<input id="bf-eqname" required value="' + escapeHtml((item && item.equipmentName) || '') + '" />')
      + field('Equipment ID / Asset Number *', '<input id="bf-asset" required value="' + escapeHtml((item && item.equipmentAssetNumber) || '') + '" />')
      + field('Equipment Category *', '<input id="bf-cat" required value="' + escapeHtml((item && item.equipmentCategory) || '') + '" />')
      + field('Quantity Borrowed *', '<input id="bf-qty" type="number" min="1" required value="' + ((item && item.quantityBorrowed) || 1) + '" />')
      + field('Equipment Condition Before Release *', '<select id="bf-cond">' + CONDITIONS.map(function(c){ return '<option value="' + c + '" ' + (item && item.conditionBeforeRelease===c ? 'selected' : '') + '>' + c + '</option>'; }).join('') + '</select>')
      + '<h4 style="grid-column:1/-1;margin:8px 0 0;">C. Borrowing Transaction Information</h4>'
      + field('Approval Date *', '<input id="bf-approval" type="datetime-local" required value="' + toLocalInput(item && item.approvalAt) + '" />')
      + field('Date and Time of Equipment Release *', '<input id="bf-release" type="datetime-local" required value="' + toLocalInput(item && item.releasedAt) + '" />')
      + field('Expected Return Date *', '<input id="bf-expected" type="datetime-local" required value="' + toLocalInput(item && item.expectedReturnAt) + '" />')
      + field('Initial Status', '<select id="bf-status" ' + (isEdit ? 'disabled' : '') + '><option value="RECORDED" ' + ((item ? item.status : 'RECORDED')==='RECORDED'?'selected':'') + '>Recorded</option><option value="RELEASED" ' + (item && item.status==='RELEASED'?'selected':'') + '>Released</option></select>')
      + '<div style="grid-column:1/-1;">' + field('Purpose of Borrowing *', '<textarea id="bf-purpose" rows="2" required>' + escapeHtml((item && item.purposeOfBorrowing) || '') + '</textarea>') + '</div>'
      + '<div style="grid-column:1/-1;">' + field('Additional Remarks', '<textarea id="bf-remarks" rows="2">' + escapeHtml((item && item.additionalRemarks) || '') + '</textarea>') + '</div>'
      + '<div class="alert alert--info" style="grid-column:1/-1;margin:0;">' + icon('info',16) + ' <span>Transaction ID, recording date/time, recording duration, target result, and administrator account are captured automatically on save. Approval time should be the actual approval timestamp (actual measurement). Saving is allowed even if the 5-minute target is exceeded.</span></div>'
      + '<div id="bf-error" class="alert alert--error" style="grid-column:1/-1;margin:0;" hidden></div>'
      + '</form>',
    footer: '<button class="btn btn--ghost" data-modal-close type="button">Cancel</button><button class="btn btn--primary" id="bf-save" type="button">' + icon('check',15) + ' Save Transaction</button>'
  });
  m.element.querySelector('#bf-save').addEventListener('click', function(){ saveBorrowing(item, m); });
}

async function saveBorrowing(item, m) {
  var err = m.element.querySelector('#bf-error'); err.hidden = true;
  function g(sel){ return m.element.querySelector(sel); }
  var payload = {
    borrowerName: g('#bf-name').value.trim(), borrowerIdNumber: g('#bf-idno').value.trim(), departmentOrganization: g('#bf-dept').value.trim(), contactInformation: g('#bf-contact').value.trim(),
    equipmentName: g('#bf-eqname').value.trim(), equipmentAssetNumber: g('#bf-asset').value.trim(), equipmentCategory: g('#bf-cat').value.trim(), quantityBorrowed: Number(g('#bf-qty').value),
    conditionBeforeRelease: g('#bf-cond').value,
    approvalAt: g('#bf-approval').value ? new Date(g('#bf-approval').value).toISOString() : '',
    releasedAt: g('#bf-release').value ? new Date(g('#bf-release').value).toISOString() : '',
    expectedReturnAt: g('#bf-expected').value ? new Date(g('#bf-expected').value).toISOString() : '',
    purposeOfBorrowing: g('#bf-purpose').value.trim(), additionalRemarks: g('#bf-remarks').value.trim(), status: g('#bf-status').value
  };
  var required = ['borrowerName','borrowerIdNumber','departmentOrganization','contactInformation','equipmentName','equipmentAssetNumber','equipmentCategory','approvalAt','releasedAt','expectedReturnAt','purposeOfBorrowing'];
  for (var i=0;i<required.length;i++){ if(!payload[required[i]]) { err.textContent='Please complete all required fields.'; err.hidden=false; return; } }
  if (!payload.quantityBorrowed || payload.quantityBorrowed < 1) { err.textContent='Quantity must be at least 1.'; err.hidden=false; return; }
  const ok = await confirmModal({ title: item ? 'Confirm Update' : 'Confirm Save Transaction', message: item ? 'Save changes to this borrowing transaction?' : 'Save this borrowing transaction? Recording date/time, duration, and administrator account will be captured automatically.', confirmLabel: item ? 'Save Changes' : 'Save Transaction' });
  if (!ok) return;
  var saveBtn = m.element.querySelector('#bf-save'); saveBtn.disabled = true; saveBtn.textContent = 'Saving...';
  try {
    if (item) await api.put('/borrowing/' + item.id, payload); else await api.post('/borrowing', payload);
    m.close(); toast(item ? 'Borrowing transaction updated.' : 'Borrowing transaction saved.'); await loadTransactions();
  } catch (error) { err.textContent = error.message; err.hidden = false; saveBtn.disabled = false; saveBtn.innerHTML = icon('check',15) + ' Save Transaction'; }
}

function openStatusModal(item) {
  var m = modal({
    title: 'Update Borrowing Status',
    body: '<div class="form-grid" style="grid-template-columns:1fr;">' + field('Status', '<select id="bs-status"><option value="RECORDED" ' + (item.status==='RECORDED'?'selected':'') + '>Recorded</option><option value="RELEASED" ' + (item.status==='RELEASED'?'selected':'') + '>Released</option><option value="OVERDUE" ' + (item.status==='OVERDUE'?'selected':'') + '>Overdue</option></select>') + '</div>',
    footer: '<button class="btn btn--ghost" data-modal-close type="button">Cancel</button><button class="btn btn--primary" id="bs-save" type="button">Update Status</button>'
  });
  m.element.querySelector('#bs-save').addEventListener('click', async function(){
    try { await api.put('/borrowing/' + item.id + '/status', { status: m.element.querySelector('#bs-status').value }); m.close(); toast('Borrowing status updated.'); loadTransactions(); } catch(e){ toast(e.message, 'error'); }
  });
}

function openReturnModal(item) {
  var m = modal({
    title: 'Confirm Equipment Return',
    body: '<div class="form-grid" style="grid-template-columns:1fr;">'
      + field('Actual Return Date and Time *', '<input id="br-date" type="datetime-local" required />')
      + field('Equipment Condition Upon Return *', '<select id="br-cond">' + CONDITIONS.map(function(c){ return '<option value="' + c + '">' + c + '</option>'; }).join('') + '</select>')
      + field('Return Remarks', '<textarea id="br-remarks" rows="3"></textarea>')
      + '<div id="br-error" class="alert alert--error" hidden></div></div>',
    footer: '<button class="btn btn--ghost" data-modal-close type="button">Cancel</button><button class="btn btn--primary" id="br-save" type="button">Confirm Return</button>'
  });
  m.element.querySelector('#br-save').addEventListener('click', async function(){
    var err = m.element.querySelector('#br-error'); err.hidden = true;
    var payload = { actualReturnAt: m.element.querySelector('#br-date').value ? new Date(m.element.querySelector('#br-date').value).toISOString() : '', conditionUponReturn: m.element.querySelector('#br-cond').value, returnRemarks: m.element.querySelector('#br-remarks').value.trim() };
    if (!payload.actualReturnAt) { err.textContent = 'Actual return date and time is required.'; err.hidden = false; return; }
    const ok = await confirmModal({ title: 'Confirm Equipment Return', message: 'Confirm that the equipment has been returned? This action records the return confirmation.', confirmLabel: 'Confirm Return' }); if(!ok) return;
    try { await api.post('/borrowing/' + item.id + '/return', payload); m.close(); toast('Equipment return confirmed.'); loadTransactions(); } catch(e){ err.textContent = e.message; err.hidden = false; }
  });
}

function exportCsv() {
  if (!lastItems.length) { toast('No records to export.', 'error'); return; }
  const cols = ['transactionCode','borrowerName','borrowerIdNumber','departmentOrganization','contactInformation','equipmentName','equipmentAssetNumber','equipmentCategory','quantityBorrowed','conditionBeforeRelease','approvalAt','releasedAt','expectedReturnAt','purposeOfBorrowing','additionalRemarks','status','recordedAt','recordingDurationSeconds','targetAchieved','actualReturnAt','conditionUponReturn','returnRemarks'];
  const esc = (v) => '"' + String(v == null ? '' : v).replace(/"/g,'""') + '"';
  const lines = [cols.join(',')].concat(lastItems.map((i) => cols.map((c) => esc(i[c])).join(',')));
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'equipment-borrowing-transactions.csv'; a.click(); URL.revokeObjectURL(a.href);
}
