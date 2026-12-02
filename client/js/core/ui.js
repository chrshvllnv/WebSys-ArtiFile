import { OCA_LOGO } from './constants.js';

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
  logo: '<path d="M4 20 12 4l8 16"/><path d="M7.5 14h9"/>'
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
  const item = document.createElement('div');
  item.className = `toast toast--${type}`;
  const iconName = type === 'error' ? 'alert' : type === 'warning' ? 'info' : 'checkCircle';
  item.innerHTML = `${icon(iconName, 18)}<span>${escapeHtml(message)}</span>`;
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
        <div class="admin-sidebar__role">${icon('shield', 16)} Administrative Aide VI</div>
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
            <span class="avatar avatar--sm">${escapeHtml(initials(displayName))}</span>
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
