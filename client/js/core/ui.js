import { OCA_LOGO, getCulturalGroupName } from './constants.js';

export function escapeHtml(value) {
  if (value === undefined || value === null) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function formatDate(value, withTime = false) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const options = { year: 'numeric', month: 'short', day: 'numeric' };
  if (withTime) {
    options.hour = '2-digit';
    options.minute = '2-digit';
  }
  return date.toLocaleDateString('en-PH', options);
}

export function formatDateTime(value) {
  return formatDate(value, true);
}

export function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB'];
  let size = Number(bytes);
  let index = 0;
  while (size >= 1024 && index < units.length - 1) {
    size /= 1024;
    index += 1;
  }
  return `${size.toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

export function institutionStrip() {
  return `
  <div class="institution-strip" role="banner">
    <span class="institution-strip__office">Office of Culture and Arts</span>
  </div>`;
}

// Semantic icon names mapped to Flaticon UIcons (Regular Rounded) for system-wide consistency.
const UICON_MAP = {
  home: 'fi-rr-apps',
  dashboard: 'fi-rr-apps',
  users: 'fi-rr-users-alt',
  user: 'fi-rr-user',
  userAdd: 'fi-rr-user-add',
  file: 'fi-rr-document',
  files: 'fi-rr-folder-open',
  forms: 'fi-rr-form',
  calendar: 'fi-rr-calendar',
  settings: 'fi-rr-settings',
  bell: 'fi-rr-bell',
  logout: 'fi-rr-sign-out-alt',
  download: 'fi-rr-download',
  upload: 'fi-rr-cloud-upload-alt',
  eye: 'fi-rr-eye',
  eyeOff: 'fi-rr-eye-crossed',
  check: 'fi-rr-check',
  checkCircle: 'fi-rr-check-circle',
  crossCircle: 'fi-rr-cross-circle',
  x: 'fi-rr-cross-small',
  alert: 'fi-rr-triangle-warning',
  info: 'fi-rr-info',
  edit: 'fi-rr-edit',
  trash: 'fi-rr-trash',
  search: 'fi-rr-search',
  chevronLeft: 'fi-rr-angle-left',
  chevronRight: 'fi-rr-angle-right',
  menu: 'fi-rr-menu-burger',
  shield: 'fi-rr-shield-check',
  lock: 'fi-rr-lock',
  unlock: 'fi-rr-unlock',
  mail: 'fi-rr-envelope',
  phone: 'fi-rr-phone-call',
  book: 'fi-rr-book-alt',
  certificate: 'fi-rr-diploma',
  folder: 'fi-rr-folder',
  chart: 'fi-rr-chart-histogram',
  clock: 'fi-rr-clock-three',
  plus: 'fi-rr-plus',
  filter: 'fi-rr-filter',
  refresh: 'fi-rr-refresh',
  external: 'fi-rr-arrow-up-right-from-square',
  layer: 'fi-rr-layers',
  logo: 'fi-rr-masks-theater',
  theater: 'fi-rr-masks-theater',
  workflow: 'fi-rr-workflow-alt',
  box: 'fi-rr-box-open',
  handHolding: 'fi-rr-hand-holding-box',
  return: 'fi-rr-undo',
  overdue: 'fi-rr-time-fast'
};

const ICON_PATHS = {
  logo: '<path d="M4 20 12 4l8 16"/><path d="M7.5 14h9"/>',
  // Administrative Aide: clipboard with checklist, matching the 24px stroke icon style.
  clipboardList: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4M12 16h4M8 11h.01M8 16h.01"/>',
  // Resident Performing Arts Group identities, drawn to the same stroke proportions.
  rpagChorus: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  rpagTheater: '<path d="M4 4.5h7v6.6a3.5 3.5 0 0 1-7 0z"/><path d="M13 9.5h7v6.6a3.5 3.5 0 0 1-7 0z"/><path d="M6.5 7.4h.01M8.5 7.4h.01"/><path d="M6 9.9c1.4 1.1 3.2 1.1 4.6 0"/><path d="M15.5 12.4h.01M17.5 12.4h.01"/><path d="M15 17c1.4-1.1 3.2-1.1 4.6 0"/>',
  rpagBand: '<path d="M3 10h11v4H3z"/><path d="M3 11H1.5v2H3"/><path d="M14 9.2h2.6c2.6 0 4.4 1.2 4.4 2.8s-1.8 2.8-4.4 2.8H14z"/><path d="M7.5 10V7.4M11 10V7.4"/>',
  rpagDance: '<path d="M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0Z"/><path d="M20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0Z"/><path d="M16 17h4"/><path d="M4 13h4"/>',
  rpagRondalla: '<ellipse cx="9" cy="15" rx="4.4" ry="5.4" transform="rotate(-45 9 15)"/><circle cx="10.2" cy="13.8" r="1.5"/><path d="M13.2 10.8 20.4 3.6"/><path d="M18.9 2.1l3 3"/><path d="M9.8 14.6 17 7.4"/>',
  rpagFolk: '<path d="M2.5 18.5 21.5 9.5"/><path d="M2.5 9.5 21.5 18.5"/><path d="M12 10.5 15.5 14 12 17.5 8.5 14z"/><circle cx="12" cy="14" r="1"/>',
  rpagVisualArts: '<path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.6-.7 1.6-1.7 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1a1.6 1.6 0 0 1 1.6-1.6H16c3.3 0 6-2.7 6-6 0-5-4.5-9-10-9z"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor" stroke="none"/><circle cx="13.5" cy="6.5" r=".5" fill="currentColor" stroke="none"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor" stroke="none"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor" stroke="none"/>'
};

export function logoMark(modifier = '') {
  return `<span class="brand-mark brand-mark--image ${modifier}"><img src="${OCA_LOGO}" alt="Office of Culture and Arts logo" /></span>`;
}

export function uicon(name, size = 24, label = '') {
  const cls = UICON_MAP[name] || name || UICON_MAP.info;
  const accessible = label
    ? ` role="img" aria-label="${escapeHtml(label)}"`
    : ' aria-hidden="true"';
  return `<i class="fi ${escapeHtml(cls)} uicon"${accessible} style="font-size:${Number(size)}px;line-height:1;width:${Number(size)}px;height:${Number(size)}px;"></i>`;
}

export function icon(name, size = 18, label = '') {
  if (UICON_MAP[name]) return uicon(name, size, label);
  const path = ICON_PATHS[name] || ICON_PATHS.logo;
  const accessible = label
    ? ` role="img" aria-label="${escapeHtml(label)}"`
    : ' aria-hidden="true"';
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" focusable="false"${accessible}>${path}</svg>`;
}

// Centralized RPAG identity mapping so every screen uses the same icon per group.
const RPAG_ICON_KEYS = new Map([
  ['BatStateU Ad Libitum Chorus', 'rpagChorus'],
  ['BatStateU Dulaang Batangan', 'rpagTheater'],
  ['BatStateU-TNEU Band', 'rpagBand'],
  ['BatStateU-TNEU Indak Yaman Dance Varsity', 'rpagDance'],
  ['BatStateU-TNEU Rondalla', 'rpagRondalla'],
  ['Diwayanis Dance Theater', 'rpagFolk'],
  ['Sikha BatStateU-TNEU', 'rpagVisualArts']
]);

export function rpagIconKey(groupName) {
  return RPAG_ICON_KEYS.get(getCulturalGroupName(groupName)) || 'users';
}

export function rpagIcon(groupName, size = 18, label = '') {
  return icon(rpagIconKey(groupName), size, label);
}

export function rpagTag(groupName, size = 16) {
  const name = getCulturalGroupName(groupName);
  return `<span class="rpag-tag">${rpagIcon(name, size)}<span>${escapeHtml(name || '—')}</span></span>`;
}

export function toneForStatus(status) {
  const map = {
    NOT_SUBMITTED: 'neutral',
    SUBMITTED: 'info',
    UNDER_REVIEW: 'warning',
    ACCEPTED: 'success',
    REVISION_REQUIRED: 'danger',
    REJECTED: 'danger',
    PENDING: 'warning',
    READY: 'info',
    INCOMPLETE: 'warning'
  };
  return map[status] || 'neutral';
}

export function labelForStatus(status) {
  const map = {
    NOT_SUBMITTED: 'Not Submitted',
    SUBMITTED: 'Submitted',
    UNDER_REVIEW: 'Under Review',
    ACCEPTED: 'Accepted',
    REVISION_REQUIRED: 'Revision Required',
    REJECTED: 'Rejected',
    PENDING: 'Pending',
    UNDERREVIEW: 'Under Review',
    READY: 'Ready for Audition',
    INCOMPLETE: 'Pre-Audition Requirements Incomplete'
  };
  return map[status] || String(status || '').replace(/_/g, ' ');
}

export function statusBadge(status) {
  return `<span class="badge badge--${toneForStatus(status)}">${escapeHtml(labelForStatus(status))}</span>`;
}

export function toast(message, type = 'success') {
  const root = document.getElementById('toast-root');
  if (!root) return;

  const toastTypes = ['success', 'error', 'warning', 'info'];
  const safeType = toastTypes.includes(type) ? type : 'info';
  const text = typeof message === 'string' ? message.trim() : String(message || '').trim();
  const fallbackMessages = {
    success: 'Operation completed successfully.',
    error: 'Something went wrong. Please try again.',
    warning: 'Please review this notice.',
    info: 'ArtiFile has an update for you.'
  };
  const item = document.createElement('div');
  item.className = `toast toast--${safeType}`;
  item.setAttribute('role', safeType === 'error' ? 'alert' : 'status');
  item.setAttribute('aria-live', safeType === 'error' ? 'assertive' : 'polite');
  const iconName = safeType === 'error' ? 'alert'
    : safeType === 'warning' ? 'info'
      : safeType === 'info' ? 'info' : 'checkCircle';
  item.innerHTML = `${icon(iconName, 18)}<span></span>`;
  item.querySelector('span').textContent = text || fallbackMessages[safeType];
  root.appendChild(item);
  window.setTimeout(() => {
    item.classList.add('toast--out');
    window.setTimeout(() => item.remove(), 300);
  }, 4200);
}

export function modal({ title, body, footer = '', size = 'md' }) {
  const root = document.getElementById('modal-root');
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `
    <div class="modal modal--${size}" role="dialog" aria-modal="true">
      <div class="modal__header">
        <h3>${escapeHtml(title)}</h3>
        <button class="icon-btn" data-modal-close type="button" aria-label="Close">${icon('x', 18)}</button>
      </div>
      <div class="modal__body">${body}</div>
      ${footer ? `<div class="modal__footer">${footer}</div>` : ''}
    </div>`;
  root.appendChild(overlay);

  function close() {
    overlay.classList.add('modal-overlay--out');
    window.setTimeout(() => overlay.remove(), 200);
  }

  overlay.addEventListener('click', (event) => {
    if (event.target === overlay || event.target.closest('[data-modal-close]')) close();
  });

  return { close, element: overlay };
}

export function confirmModal({ title, message, confirmText = 'Confirm', danger = false }) {
  return new Promise((resolve) => {
    const instance = modal({
      title,
      body: `<p class="modal__message">${escapeHtml(message)}</p>`,
      footer: `
        <button class="btn btn--ghost" data-modal-close type="button">Cancel</button>
        <button class="btn ${danger ? 'btn--danger' : 'btn--primary'}" data-confirm type="button">${escapeHtml(confirmText)}</button>`
    });

    instance.element.querySelector('[data-confirm]').addEventListener('click', () => {
      instance.close();
      resolve(true);
    });
    instance.element.addEventListener('click', (event) => {
      if (event.target === instance.element || event.target.closest('[data-modal-close]')) {
        resolve(false);
      }
    });
  });
}

export function loadingState(label = 'Loading data...') {
  return `<div class="state state--loading"><span class="spinner"></span><p>${escapeHtml(label)}</p></div>`;
}

export function emptyState(title, message, iconName = 'folder') {
  return `<div class="state state--empty">${icon(iconName, 32)}<h3>${escapeHtml(title)}</h3><p>${escapeHtml(message)}</p></div>`;
}

const ADMIN_NAV = [
  {
    section: 'Records',
    items: [
      { path: '/admin', label: 'Dashboard', icon: 'home' },
      { path: '/admin/applicants', label: 'Applicants & RPAG', icon: 'users' },
      { path: '/admin/documents', label: 'All Documents', icon: 'files' },
      { path: '/admin/borrowing', label: 'Equipment Borrowing Transactions', icon: 'box' },
      { path: '/admin/reports', label: 'Reports', icon: 'chart' },
      { path: '/admin/activity-logs', label: 'Activity Logs', icon: 'clock' }
    ]
  },
  {
    section: 'Engagement',
    items: [
      { path: '/admin/events', label: 'Calendar of Activities', icon: 'calendar' },
      { path: '/admin/forms', label: 'Forms', icon: 'forms' }
    ]
  },
  {
    section: 'System',
    items: [
      { path: '/admin/account-management', label: 'Account Management', icon: 'settings' }
    ]
  }
];

export function adminShell({ title, subtitle = '', active = '', content = '', actions = '', unreadCount = 0, user = null }) {
  const nav = ADMIN_NAV.map((group) => {
    const items = group.items.map((item) => {
      const isActive = active === item.path
        || (item.path === '/admin/applicants' && active.startsWith('/admin/applicants'))
        || (item.path === '/admin/documents' && active.startsWith('/admin/documents'))
        || (item.path === '/admin/borrowing' && active.startsWith('/admin/borrowing'))
        || (item.path === '/admin/events' && active.startsWith('/admin/events'))
        || (item.path === '/admin/forms' && active.startsWith('/admin/forms'));
      return `<a class="admin-nav__item ${isActive ? 'is-active' : ''}" href="${item.path}" ${isActive ? 'aria-current="page"' : ''} data-link>${icon(item.icon, 18)}<span>${escapeHtml(item.label)}</span></a>`;
    }).join('');
    return `<div class="admin-nav__group"><span class="admin-nav__label">${escapeHtml(group.section)}</span>${items}</div>`;
  }).join('');

  const displayName = user ? (user.fullName || user.email) : 'Administrative Aide VI';

  return `
  <div class="admin-layout">
    <aside class="admin-sidebar" id="admin-sidebar">
      <div class="admin-sidebar__brand">
        ${logoMark()}
        <div><strong>ArtiFile</strong><small>OCA Records System</small></div>
      </div>
      <nav class="admin-nav">${nav}</nav>
      <div class="admin-sidebar__footer">
        <div class="admin-sidebar__role">${icon('clipboardList', 16)} Administrative Aide VI</div>
        <button class="admin-nav__item" data-logout type="button">${icon('logout', 18)}<span>Log out</span></button>
      </div>
    </aside>
    <div class="admin-main">
      <header class="admin-topbar">
        <button class="icon-btn admin-menu-btn" data-admin-menu type="button" aria-label="Toggle menu">${icon('menu', 20)}</button>
        <div class="admin-topbar__titles">
          <h1>${escapeHtml(title)}</h1>
          ${subtitle ? `<p>${escapeHtml(subtitle)}</p>` : ''}
        </div>
        <div class="admin-topbar__actions">
          <a class="icon-btn notification-pill" href="/notifications" data-link aria-label="Notifications">
            ${icon('bell', 19)}
            ${unreadCount > 0 ? `<span class="notification-pill__count">${unreadCount}</span>` : ''}
          </a>
          <div class="admin-user">
            <span class="avatar avatar--sm avatar--role" title="Administrative Aide VI" role="img" aria-label="Administrative Aide VI">${icon('clipboardList', 18)}</span>
            <span class="admin-user__name">${escapeHtml(displayName)}</span>
          </div>
        </div>
      </header>
      <main class="admin-content">
        ${actions ? `<div class="page-actions">${actions}</div>` : ''}
        ${content}
      </main>
    </div>
  </div>`;
}

export function initials(name) {
  if (!name) return 'AF';
  return String(name)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

export function field(label, control, hint = '') {
  return `
    <label class="field">
      <span class="field__label">${escapeHtml(label)}</span>
      ${control}
      ${hint ? `<small class="field__hint">${escapeHtml(hint)}</small>` : ''}
    </label>`;
}

export function bindPasswordToggles(scope = document) {
  scope.querySelectorAll('[data-password-toggle]').forEach((button) => {
    if (button.dataset.bound === 'true') return;
    button.dataset.bound = 'true';
    button.addEventListener('click', () => {
      const id = button.getAttribute('data-password-toggle');
      const input = id ? scope.querySelector(`#${CSS.escape(id)}`) : button.closest('.input-with-icon')?.querySelector('input');
      if (!input) return;
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      button.innerHTML = icon(show ? 'eyeOff' : 'eye', 17);
      button.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      button.setAttribute('aria-pressed', show ? 'true' : 'false');
    });
  });
}
