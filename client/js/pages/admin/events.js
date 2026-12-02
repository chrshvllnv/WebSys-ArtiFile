import api from '../../core/api.js';
import {
  icon, escapeHtml, formatDate, adminShell, loadingState, emptyState, toast, modal, confirmModal
} from '../../core/ui.js';
import { getMe } from '../../core/store.js';

export function renderCalendar() {
  const me = getMe();
  return adminShell({
    title: 'Calendar of Activities',
    subtitle: 'Manage OCA events and activities',
    active: '/admin/events',
    unreadCount: me ? me.unreadCount || 0 : 0,
    user: me ? me.user : null,
    content: `<div id="admin-events-page">${loadingState('Loading calendar...')}</div>`
  });
}

export async function mountCalendar() {
  const container = document.getElementById('admin-events-page');
  if (!container) return;

  try {
    const response = await api.get('/admin/events');
    const events = Array.isArray(response.data) ? response.data : [];

    container.innerHTML = `
      <section class="card" id="events-section">
        <div class="card__header">
          <div><h2>Calendar of Activities</h2><p>${events.length} event(s)</p></div>
          <button class="btn btn--primary btn--sm" id="add-event" type="button">${icon('plus', 15)} Add event</button>
        </div>
        ${events.length === 0
          ? emptyState('No events', 'Add an event to populate the calendar.', 'calendar')
          : `<div class="admin-event-list">${events.map((event) => `
              <div class="admin-event">
                <div class="admin-event__date">${formatDate(event.startAt, true)}</div>
                <div><strong>${escapeHtml(event.title)}</strong><p>${escapeHtml(event.location || 'No location')}</p></div>
                <div class="table-actions">
                  <button class="icon-btn" data-edit-event="${event.id}" title="Edit" type="button">${icon('edit', 16)}</button>
                  <button class="icon-btn" data-delete-event="${event.id}" title="Remove" type="button">${icon('trash', 16)}</button>
                </div>
              </div>`).join('')}</div>`}
      </section>`;

    bindEventActions(events, container);
  } catch (error) {
    container.innerHTML = emptyState('Unable to load the calendar', error.message, 'alert');
    toast(error.message, 'error');
  }
}

export function renderForms() {
  const me = getMe();
  return adminShell({
    title: 'Forms, Manual & Certificates',
    subtitle: 'Upload and manage documents available to students',
    active: '/admin/forms',
    unreadCount: me ? me.unreadCount || 0 : 0,
    user: me ? me.user : null,
    content: `<div id="admin-forms-page">${loadingState('Loading resources...')}</div>`
  });
}

export async function mountForms() {
  const container = document.getElementById('admin-forms-page');
  if (!container) return;

  try {
    const response = await api.get('/admin/resources');
    const resources = Array.isArray(response.data) ? response.data : [];
    const sections = [
      { kind: 'FORM', title: 'Forms', note: 'Downloadable student forms', icon: 'forms' },
      { kind: 'MANUAL', title: 'Manual', note: 'Culture and Arts Manual', icon: 'book' },
      { kind: 'CERTIFICATE', title: 'Certificates', note: 'Membership certificate and template', icon: 'certificate' }
    ];

    container.innerHTML = `
      <div class="page-actions" style="display:flex;justify-content:flex-end">
        <button class="btn btn--primary btn--sm" id="add-resource" type="button">${icon('plus', 15)} Add resource</button>
      </div>
      ${sections.map((section) => {
        const items = resources.filter((item) => item.kind === section.kind);
        return `
          <section class="card" id="resources-${section.kind.toLowerCase()}">
            <div class="card__header">
              <div><h2>${icon(section.icon, 17)} ${section.title}</h2><p>${section.note} · ${items.length} item(s)</p></div>
            </div>
            ${items.length === 0
              ? emptyState(`No ${section.title.toLowerCase()} configured`, 'Add a resource or seed the database with the default documents.', section.icon)
              : `<div class="table-wrap"><table class="table">
                  <thead><tr><th>Title</th><th>File</th><th>Status</th><th>Action</th></tr></thead>
                  <tbody>${items.map((resource) => `
                    <tr>
                      <td><strong>${escapeHtml(resource.title)}</strong>${resource.description ? `<br /><small>${escapeHtml(resource.description)}</small>` : ''}</td>
                      <td>${resource.fileName ? escapeHtml(resource.fileName) : (resource.externalUrl ? escapeHtml(resource.externalUrl) : '<span class="muted">No file uploaded</span>')}</td>
                      <td>${resource.isActive ? '<span class="badge badge--success">Active</span>' : '<span class="badge badge--neutral">Inactive</span>'}</td>
                      <td><div class="table-actions">
                        <button class="icon-btn" data-upload-resource="${resource.id}" title="Upload file" type="button">${icon('upload', 16)}</button>
                        <button class="icon-btn" data-edit-resource="${resource.id}" title="Edit" type="button">${icon('edit', 16)}</button>
                        <button class="icon-btn" data-delete-resource="${resource.id}" title="Remove" type="button">${icon('trash', 16)}</button>
                      </div></td>
                    </tr>`).join('')}</tbody>
                </table></div>`}
          </section>`;
      }).join('')}`;

    bindResourceActions(resources, container);
  } catch (error) {
    container.innerHTML = emptyState('Unable to load resources', error.message, 'alert');
    toast(error.message, 'error');
  }
}

function findResource(resources, id) {
  return resources.find((item) => item.id === id);
}

// Backwards-compatible route handlers.
export const render = renderCalendar;
export const mount = mountCalendar;

function bindEventActions(events, container) {
  const addEvent = document.getElementById('add-event');
  if (addEvent) addEvent.addEventListener('click', () => eventModal(null, container));

  container.querySelectorAll('[data-edit-event]').forEach((button) => {
    button.addEventListener('click', () => {
      const found = events.find((item) => item.id === button.dataset.editEvent);
      if (found) eventModal(found, container);
    });
  });

  container.querySelectorAll('[data-delete-event]').forEach((button) => {
    button.addEventListener('click', async () => {
      const confirmed = await confirmModal({
        title: 'Remove event?',
        message: 'This event will no longer appear on the calendar.',
        confirmText: 'Remove',
        danger: true
      });
      if (!confirmed) return;
      try {
        await api.del(`/admin/events/${button.dataset.deleteEvent}`);
        toast('Event removed.');
        await mountCalendar();
      } catch (error) { toast(error.message, 'error'); }
    });
  });
}

function bindResourceActions(resources, container) {
  const addResource = document.getElementById('add-resource');
  if (addResource) addResource.addEventListener('click', () => resourceModal(null, container));

  container.querySelectorAll('[data-edit-resource]').forEach((button) => {
    button.addEventListener('click', () => {
      const found = findResource(resources, button.dataset.editResource);
      if (found) resourceModal(found, container);
    });
  });

  container.querySelectorAll('[data-upload-resource]').forEach((button) => {
    button.addEventListener('click', () => {
      const found = findResource(resources, button.dataset.uploadResource);
      if (found) uploadResourceModal(found, container);
    });
  });

  container.querySelectorAll('[data-delete-resource]').forEach((button) => {
    button.addEventListener('click', async () => {
      const confirmed = await confirmModal({
        title: 'Remove resource?',
        message: 'This resource will no longer be shown to students.',
        confirmText: 'Remove',
        danger: true
      });
      if (!confirmed) return;
      try {
        await api.del(`/admin/resources/${button.dataset.deleteResource}`);
        toast('Resource removed.');
        await mountForms();
      } catch (error) { toast(error.message, 'error'); }
    });
  });
}

function isoLocal(dateValue) {
  if (!dateValue) return '';
  const date = new Date(dateValue);
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function eventModal(event) {
  const instance = modal({
    title: event ? 'Edit event' : 'Add event',
    body: `
      <label class="field"><span class="field__label">Title</span><input id="ev-title" value="${escapeAttr(event ? event.title : '')}" /></label>
      <label class="field"><span class="field__label">Description</span><textarea id="ev-desc" rows="3">${escapeHtml(event ? event.description || '' : '')}</textarea></label>
      <label class="field"><span class="field__label">Location</span><input id="ev-location" value="${escapeAttr(event ? event.location || '' : '')}" /></label>
      <label class="field"><span class="field__label">Start Date & Time</span><input type="datetime-local" id="ev-start" value="${event ? isoLocal(event.startAt) : ''}" /></label>`,
    footer: `<button class="btn btn--ghost" data-modal-close type="button">Cancel</button><button class="btn btn--primary" id="ev-save" type="button">Save event</button>`
  });

  instance.element.querySelector('#ev-save').addEventListener('click', async () => {
    const payload = {
      title: instance.element.querySelector('#ev-title').value.trim(),
      description: instance.element.querySelector('#ev-desc').value.trim(),
      location: instance.element.querySelector('#ev-location').value.trim(),
      startAt: instance.element.querySelector('#ev-start').value
    };
    try {
      if (event) await api.put(`/admin/events/${event.id}`, payload);
      else await api.post('/admin/events', payload);
      instance.close();
      toast(event ? 'Event updated.' : 'Event created.');
      await mountCalendar();
    } catch (error) { toast(error.message, 'error'); }
  });
}

function resourceModal(resource) {
  const instance = modal({
    title: resource ? `Edit ${resource.title}` : 'Add resource',
    body: `
      <label class="field"><span class="field__label">Title</span><input id="rs-title" value="${escapeAttr(resource ? resource.title : '')}" /></label>
      <label class="field"><span class="field__label">Key (unique identifier)</span><input id="rs-key" value="${escapeAttr(resource ? resource.key : '')}" placeholder="e.g. new_form" ${resource ? 'disabled' : ''} /></label>
      <label class="field"><span class="field__label">Kind</span><select id="rs-kind">
        <option value="FORM" ${resource && resource.kind === 'FORM' ? 'selected' : ''}>Form</option>
        <option value="MANUAL" ${resource && resource.kind === 'MANUAL' ? 'selected' : ''}>Manual</option>
        <option value="CERTIFICATE" ${resource && resource.kind === 'CERTIFICATE' ? 'selected' : ''}>Certificate</option>
      </select></label>
      <label class="field"><span class="field__label">Description</span><textarea id="rs-desc" rows="2">${escapeHtml(resource ? resource.description || '' : '')}</textarea></label>
      <label class="field"><span class="field__label">External URL (optional)</span><input id="rs-url" value="${escapeAttr(resource ? resource.externalUrl || '' : '')}" placeholder="/assets/forms/..." /></label>
      <label class="field"><span class="field__label">Sort order</span><input type="number" id="rs-order" value="${resource ? Number(resource.sortOrder || 0) : 0}" /></label>
      ${resource ? `<label class="field"><span class="field__label">Upload/replace file (PDF, DOC, DOCX, PNG, JPG)</span><input type="file" id="rs-file" accept=".pdf,.doc,.docx,.png,.jpg,.jpeg" /></label>` : ''}`,
    footer: `<button class="btn btn--ghost" data-modal-close type="button">Cancel</button><button class="btn btn--primary" id="rs-save" type="button">Save resource</button>`
  });

  instance.element.querySelector('#rs-save').addEventListener('click', async () => {
    const payload = {
      title: instance.element.querySelector('#rs-title').value.trim(),
      key: instance.element.querySelector('#rs-key').value.trim(),
      kind: instance.element.querySelector('#rs-kind').value,
      description: instance.element.querySelector('#rs-desc').value.trim(),
      externalUrl: instance.element.querySelector('#rs-url').value.trim(),
      sortOrder: Number(instance.element.querySelector('#rs-order').value || 0)
    };

    try {
      const result = resource ? await api.put(`/admin/resources/${resource.id}`, payload)
        : await api.post('/admin/resources', payload);

      const fileInput = instance.element.querySelector('#rs-file');
      const file = fileInput && fileInput.files && fileInput.files[0];
      if (file) {
        const formData = new FormData();
        formData.append('file', file);
        await api.upload(`/admin/resources/${result.data.id}/file`, formData);
      }

      instance.close();
      toast(resource ? 'Resource updated.' : 'Resource created.');
      await mountForms();
    } catch (error) { toast(error.message, 'error'); }
  });
}

function uploadResourceModal(resource) {
  const instance = modal({
    title: `Upload file for ${resource.title}`,
    body: `
      <div class="alert alert--info">${icon('info', 17)} <span>Current file: ${resource.fileName ? escapeHtml(resource.fileName) : 'none'}</span></div>
      <label class="field"><span class="field__label">Choose file</span><input type="file" id="up-file" accept=".pdf,.doc,.docx,.png,.jpg,.jpeg" /></label>`,
    footer: `<button class="btn btn--ghost" data-modal-close type="button">Cancel</button><button class="btn btn--primary" id="up-save" type="button">Upload file</button>`
  });

  instance.element.querySelector('#up-save').addEventListener('click', async () => {
    const input = instance.element.querySelector('#up-file');
    const file = input && input.files && input.files[0];
    if (!file) {
      toast('Choose a file first.', 'error');
      return;
    }

    const formData = new FormData();
    formData.append('file', file);

    try {
      await api.upload(`/admin/resources/${resource.id}/file`, formData);
      instance.close();
      toast('Resource file uploaded.');
      await mountForms();
    } catch (error) { toast(error.message, 'error'); }
  });
}

function escapeAttr(value) {
  return String(value || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function renderAccounts() {
  const me = getMe();
  return adminShell({
    title: 'Account Management',
    subtitle: 'Student accounts and administrative access',
    active: '/admin/account-management',
    unreadCount: me ? me.unreadCount || 0 : 0,
    user: me ? me.user : null,
    content: `
      <div class="alert alert--info">${icon('shield', 17)} <span>Administrator accounts are created only through the secured database seed process. Public registration always assigns the Student role.</span></div>
      <div class="card">
        <div class="card__header"><div><h2>Registered Accounts</h2><p>Manage student applicant access</p></div>
          <a class="btn btn--primary btn--sm" href="/admin/applicants" data-link>${icon('users', 15)} View applicants</a>
        </div>
        <div class="state state--empty">${icon('info', 28)}<h3>Manage accounts from the Applicants page</h3><p>Open an applicant record to update status, archive, or restore access.</p><a class="btn btn--ghost" href="/admin/applicants" data-link>Go to applicants</a></div>
      </div>`
  });
}
