import api from '../../core/api.js';
import {
  icon, escapeHtml, statusBadge, formatDate, formatBytes, toast, loadingState, emptyState, confirmModal, rpagIcon
} from '../../core/ui.js';
import { getCulturalGroupName } from '../../core/constants.js';

export function render() {
  return `
  <div class="student-sub-page">
    <div class="subpage-header">
      <a class="btn btn--ghost btn--sm" href="/student" data-link>${icon('chevronLeft', 16)} Back to dashboard</a>
      <h1>Requirements</h1>
      <p>Upload, replace, and monitor each submitted document.</p>
    </div>
    <div id="requirements-panel">${loadingState('Loading requirements...')}</div>
  </div>`;
}

export async function mount({ query = {} } = {}) {
  const container = document.getElementById('requirements-panel');
  if (!container) return;
  await renderPanel(container, { category: query.category || null });
}

export async function renderPanel(container, options = {}) {
  container.innerHTML = loadingState('Loading requirements...');

  let requirements;
  try {
    const response = await api.get('/student/requirements');
    requirements = Array.isArray(response.data) ? response.data : [];
    requirements.forEach((item) => { requirementsCache[item.key] = item; });
  } catch (error) {
    container.innerHTML = emptyState('Unable to load requirements', error.message, 'alert');
    return;
  }

  let studentProfile = {};
  let profileData = null;
  try {
    const profileResponse = await api.get('/student/profile');
    studentProfile = profileResponse.data || {};
  } catch {
    studentProfile = {};
  }
  try {
    const savedProfile = await api.get('/documents/profile/data');
    profileData = savedProfile.data || null;
  } catch {
    profileData = null;
  }

  let visible = requirements;
  if (options.category) {
    visible = requirements.filter((item) => item.category === options.category);
  }

  if (visible.length === 0) {
    container.innerHTML = emptyState('No requirements found', 'No active requirements are configured for this category.', 'file');
    return;
  }

  const sections = [
    { key: 'PRE_AUDITION', title: 'Pre-Audition Requirements', note: 'Available to all student applicants.' },
    { key: 'POST_AUDITION', title: 'Post-Audition Requirements', note: 'Available only when your application status is ACCEPTED.' }
  ];

  container.innerHTML = sections.map((section) => {
    const items = visible.filter((item) => item.category === section.key);
    if (items.length === 0) return '';
    return `
      <section class="req-section">
        <div class="req-section__head">
          <h2>${section.title}</h2>
          <p>${section.note}</p>
        </div>
        <div class="req-grid">${items.map((item) => cardHtml(item, studentProfile, profileData)).join('')}</div>
      </section>`;
  }).join('');

  bindCards(container, options);
}

function cardHtml(item, studentProfile = {}, profileData = null) {
  const doc = item.document || {};
  const hasFile = Boolean(doc.id && doc.fileName);
  const locked = Boolean(item.locked);
  const needsRevision = doc.status === 'REVISION_REQUIRED' || doc.status === 'REJECTED';

  if (!locked && item.key === 'performer_profile') {
    return performerProfileCardHtml(item, studentProfile, profileData);
  }

  if (locked) {
    return `
    <article class="req-card req-card--locked">
      <div class="req-card__icon">${icon('lock', 22)}</div>
      <h3>${escapeHtml(item.title)}</h3>
      <p>${escapeHtml(item.description || "Performer's Profile form")}</p>
      <div class="req-card__locked">${icon('lock', 15)} ${escapeHtml(item.lockReason || 'Locked until accepted')}</div>
    </article>`;
  }

  const formats = (item.allowedExtensions || []).map((ext) => `.${ext}`).join(', ');

  return `
  <article class="req-card" data-card="${item.key}">
    <div class="req-card__top">
      <div class="req-card__icon">${icon(item.key === 'performer_profile' ? 'user' : 'file', 22)}</div>
      <div>${statusBadge(doc.status || 'NOT_SUBMITTED')}</div>
    </div>
    <h3>${escapeHtml(item.title)}</h3>
    <p>${escapeHtml(item.description || '')}</p>

    ${needsRevision && doc.feedback ? `<div class="feedback feedback--danger"><strong>${icon('alert', 15)} Reviewer feedback</strong><p>${escapeHtml(doc.feedback)}</p></div>` : ''}
    ${doc.status === 'ACCEPTED' ? `<div class="feedback feedback--success"><strong>${icon('checkCircle', 15)} Accepted</strong><p>This requirement has been approved by the Administrative Aide VI.</p></div>` : ''}

    <div class="req-card__file ${hasFile ? '' : 'is-empty'}">
      ${hasFile
        ? `${icon('file', 16)} <span><strong>${escapeHtml(doc.fileName)}</strong><small>${formatBytes(doc.fileSize)} · Uploaded ${formatDate(doc.submittedAt)} · Version ${doc.versionCount || 1}</small></span>`
        : `${icon('info', 16)} <span>No file submitted yet.</span>`}
    </div>

    <div class="req-card__meta">Accepted: ${escapeHtml(formats || 'PDF, JPG, PNG')} · Max ${item.maxFileSizeMb || 5} MB</div>

    <div class="req-card__actions">
      <label class="btn btn--primary btn--sm" for="file-${item.key}">
        ${icon(hasFile ? 'refresh' : 'upload', 16)} ${hasFile ? 'Replace document' : 'Upload document'}
      </label>
      <input type="file" id="file-${item.key}" data-input="${item.key}" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" hidden />
      ${hasFile ? `<button class="btn btn--ghost btn--sm" data-download="${doc.id}" type="button">${icon('download', 16)} Download</button>` : ''}
    </div>
    <div class="req-card__status" id="status-${item.key}"></div>
  </article>`;
}

function escapeAttr(value) {
  return String(value === undefined || value === null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function displayValue(value) {
  if (value === undefined || value === null) return '';
  const text = String(value);
  return /^(n\/?a|none|not applicable)$/i.test(text.trim()) ? '' : text;
}

function inputField(label, name, value, type = 'text') {
  return `
    <label class="field">
      <span class="field__label">${escapeHtml(label)}</span>
      <input type="${type}" name="${name}" value="${escapeAttr(value)}" placeholder="N/A" />
    </label>`;
}

function checkField(name, label, checked = false) {
  return `
    <label class="checkbox-field">
      <input type="checkbox" name="${name}" ${checked ? 'checked' : ''} />
      <span>${escapeHtml(label)}</span>
    </label>`;
}

function profileImageField(name, label, dataUrl) {
  const preview = typeof dataUrl === 'string' && /^data:image\/(?:jpeg|png);base64,/i.test(dataUrl)
    ? dataUrl
    : '';
  return `
    <div class="profile-image-field">
      <label class="field">
        <span class="field__label">${escapeHtml(label)}</span>
        <input type="file" accept="image/jpeg,image/png,.jpg,.jpeg,.png" data-profile-image="${name}" />
      </label>
      <img class="profile-image-preview profile-image-preview--${name}" data-image-preview="${name}" src="${escapeAttr(preview)}" alt="${escapeAttr(`${label} preview`)}" ${preview ? '' : 'hidden'} />
      <input type="hidden" name="${name}" value="${escapeAttr(preview)}" />
      <small class="muted" data-image-status="${name}">JPEG or PNG, up to 220 KB after optimization.</small>
    </div>`;
}

function detailRow(group, index, columns, row = {}) {
  return `
    <tr data-row="${group}" data-index="${index}">
      ${columns.map(([key, label]) => `
        <td><input aria-label="${escapeAttr(label)}" data-field="${key}" value="${escapeAttr(displayValue(row[key]))}" placeholder="N/A" /></td>`).join('')}
    </tr>`;
}

function performerProfileCardHtml(item, studentProfile, profileData) {
  const doc = item.document || {};
  const hasFile = Boolean(doc.id && doc.fileName);
  const needsRevision = doc.status === 'REVISION_REQUIRED' || doc.status === 'REJECTED';
  const source = profileData && typeof profileData === 'object' ? profileData : {};
  const idPhotoDataUrl = source.idPhotoDataUrl || '';
  const signatureImageDataUrl = source.signatureImageDataUrl || '';
  const groupName = displayValue(
    getCulturalGroupName((studentProfile.culturalGroup && studentProfile.culturalGroup.name) || source.culturalGroup)
  );
  const fullName = displayValue(source.name || studentProfile.fullName);

  const performanceTypes = Array.isArray(source.performanceTypes) ? source.performanceTypes : [];
  const participation = Array.isArray(source.participation) ? source.participation : [];
  const affiliations = Array.isArray(source.affiliations) ? source.affiliations : [];

  const participationColumns = [['date', 'Date'], ['event', 'Event'], ['level', 'Level'], ['rank', 'Rank (Place)']];
  const affiliationColumns = [['position', 'Position'], ['organization', 'Name of Organization'], ['years', 'Inclusive Years']];

  const text = (key, fallback = '') => escapeAttr(displayValue(source[key] !== undefined ? source[key] : fallback));

  return `
  <article class="req-card req-card--wide" data-card="${item.key}">
    <div class="req-card__top">
      <div class="req-card__icon">${rpagIcon(groupName, 22)}</div>
      <div>${statusBadge(doc.status || 'NOT_SUBMITTED')}</div>
    </div>
    <h3>${escapeHtml(item.title)}</h3>
    <p>${escapeHtml(item.description || 'Complete the form below. Click Done to generate your profile PDF.')}</p>

    ${needsRevision && doc.feedback ? `<div class="feedback feedback--danger"><strong>${icon('alert', 15)} Reviewer feedback</strong><p>${escapeHtml(doc.feedback)}</p></div>` : ''}
    ${hasFile ? `
      <div class="feedback feedback--success">
        <strong>${icon('checkCircle', 15)} Generated profile submitted</strong>
        <p>${escapeHtml(doc.fileName)} · Uploaded ${formatDate(doc.submittedAt)}</p>
        <div class="table-actions" style="margin-top:8px">
          <a class="btn btn--ghost btn--xs" href="/api/documents/profile/file?format=pdf" target="_blank" rel="noopener">${icon('eye', 14)} Preview PDF</a>
          <a class="btn btn--ghost btn--xs" href="/api/documents/profile/file?format=pdf&download=1" download>${icon('download', 14)} Download PDF</a>
          <a class="btn btn--ghost btn--xs" href="/api/documents/profile/file?format=docx&download=1" download>${icon('download', 14)} Download DOCX</a>
        </div>
      </div>` : ''}

    <form class="post-audition-form" id="performer-profile-form" data-profile-form>
      <div class="form-grid">
        <div class="field field--full">
          <span class="field__label">Type of Performance</span>
          <div class="checkbox-row">
            ${['Music', 'Dance', 'Theater', 'Visual Arts', 'Literary Arts'].map((type) => `
              <label class="checkbox-field">
                <input type="checkbox" name="performanceTypes" value="${type}" ${performanceTypes.some((value) => String(value).toLowerCase() === type.toLowerCase()) ? 'checked' : ''} />
                <span>${type}</span>
              </label>`).join('')}
          </div>
        </div>
        ${inputField('Cultural Group', 'culturalGroup', groupName)}
        ${inputField('Name', 'name', fullName)}
        ${inputField('Address', 'address', text('address'))}
        ${inputField('Present Address', 'presentAddress', text('presentAddress'))}
        ${inputField('Date of Birth', 'dateOfBirth', text('dateOfBirth'))}
        ${inputField('Age', 'age', text('age'))}
        ${inputField('Place of Birth', 'placeOfBirth', text('placeOfBirth'))}
        ${inputField('Email Address', 'emailAddress', text('emailAddress', studentProfile.user && studentProfile.user.email ? studentProfile.user.email : ''), 'email')}
        ${inputField('Contact Number', 'contactNumber', text('contactNumber', studentProfile.phone))}
        ${inputField("Father's Name", 'fathersName', text('fathersName'))}
        ${inputField("Mother's Name", 'mothersName', text('mothersName'))}
        ${inputField('Guardian (if not living with Parents)', 'guardian', text('guardian'))}
        ${inputField('Contact Number (Parent/Guardian)', 'guardianContactNumber', text('guardianContactNumber'))}
        ${inputField('Campus', 'campus', text('campus', studentProfile.campus))}
        ${inputField('SR Code', 'srCode', text('srCode', studentProfile.srCode))}
        ${inputField('College', 'college', text('college'))}
        ${inputField('Program', 'program', text('program', studentProfile.program))}
        ${inputField('Number of Units', 'numberOfUnits', text('numberOfUnits'))}
      </div>

      <div class="checkbox-row" style="padding:0 20px;margin-top:10px">
        ${checkField('firstSemester', 'First Semester', Boolean(source.firstSemester))}
        ${checkField('secondSemester', 'Second Semester', Boolean(source.secondSemester))}
      </div>

      <div style="padding:0 20px;margin-top:16px">
        <h4>Participation in the Field of Interest / Achievements</h4>
        <table class="profile-input-table">
          <thead><tr>${participationColumns.map(([, label]) => `<th>${label}</th>`).join('')}</tr></thead>
          <tbody>${Array.from({ length: 8 }, (_, index) => detailRow('participation', index, participationColumns, participation[index] || {})).join('')}</tbody>
        </table>
      </div>

      <div style="padding:0 20px;margin-top:16px">
        <h4>Affiliation to Organizations</h4>
        <table class="profile-input-table">
          <thead><tr>${affiliationColumns.map(([, label]) => `<th>${label}</th>`).join('')}</tr></thead>
          <tbody>${Array.from({ length: 5 }, (_, index) => detailRow('affiliations', index, affiliationColumns, affiliations[index] || {})).join('')}</tbody>
        </table>
      </div>

      <div class="profile-image-grid">
      ${profileImageField('idPhotoDataUrl', '2x2 ID Picture', idPhotoDataUrl)}
      ${profileImageField('signatureImageDataUrl', 'Signature Image', signatureImageDataUrl)}
      </div>

      <div style="padding:16px 20px 0">
        ${checkField('certified', 'I certify that the information provided is true and correct.', Boolean(source.certified))}
        ${inputField('Signature over Printed Name of Performer/Member', 'signature', text('signature'))}
        ${inputField('Date Signed', 'dateSigned', text('dateSigned'))}
      </div>

      <div class="form-actions" style="padding:16px 20px 20px">
        <button class="btn btn--primary btn--sm" data-profile-done type="submit">${icon('check', 16)} Done</button>
        <span class="muted">Blank fields are saved as N/A. Clicking Done generates the official two-page Performer’s Profile.</span>
      </div>
    </form>
    <div class="req-card__status" id="status-${item.key}"></div>
  </article>`;
}

function collectProfileForm(form) {
  const value = (name) => {
    const element = form.querySelector(`[name="${name}"]`);
    return element ? String(element.value || '').trim() : '';
  };
  const checked = (name) => {
    const element = form.querySelector(`[name="${name}"]`);
    return Boolean(element && element.checked);
  };
  const rows = (group, keys) => Array.from(form.querySelectorAll(`[data-row="${group}"]`)).map((row) => {
    return keys.reduce((result, key) => {
      const input = row.querySelector(`[data-field="${key}"]`);
      result[key] = input ? String(input.value || '').trim() : '';
      return result;
    }, {});
  });

  return {
    performanceTypes: Array.from(form.querySelectorAll('[name="performanceTypes"]:checked')).map((input) => input.value),
    culturalGroup: value('culturalGroup'),
    name: value('name'),
    address: value('address'),
    presentAddress: value('presentAddress'),
    dateOfBirth: value('dateOfBirth'),
    age: value('age'),
    placeOfBirth: value('placeOfBirth'),
    emailAddress: value('emailAddress'),
    contactNumber: value('contactNumber'),
    fathersName: value('fathersName'),
    mothersName: value('mothersName'),
    guardian: value('guardian'),
    guardianContactNumber: value('guardianContactNumber'),
    campus: value('campus'),
    srCode: value('srCode'),
    college: value('college'),
    program: value('program'),
    numberOfUnits: value('numberOfUnits'),
    firstSemester: checked('firstSemester'),
    secondSemester: checked('secondSemester'),
    participation: rows('participation', ['date', 'event', 'level', 'rank']),
    affiliations: rows('affiliations', ['position', 'organization', 'years']),
    certified: checked('certified'),
    signature: value('signature'),
    dateSigned: value('dateSigned'),
    idPhotoDataUrl: value('idPhotoDataUrl'),
    signatureImageDataUrl: value('signatureImageDataUrl')
  };
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('The selected image could not be read.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(dataUrl) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('The selected file is not a valid image.'));
    image.src = dataUrl;
  });
}

function canvasBlob(canvas, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('The selected image could not be optimized.'));
    }, 'image/jpeg', quality);
  });
}

async function optimizeProfileImage(file, imageField) {
  if (!['image/jpeg', 'image/png'].includes(file.type)) {
    throw new Error('Choose a JPEG or PNG image.');
  }
  if (!file.size || file.size > 12 * 1024 * 1024) {
    throw new Error('Choose an image smaller than 12 MB.');
  }

  const image = await loadImage(await readFileAsDataUrl(file));
  if (
    image.naturalWidth > 8000 ||
    image.naturalHeight > 8000 ||
    image.naturalWidth * image.naturalHeight > 20000000
  ) {
    throw new Error('Choose an image with dimensions no larger than 8000 by 8000 pixels.');
  }
  const maxWidth = imageField === 'idPhotoDataUrl' ? 800 : 1200;
  const maxHeight = imageField === 'idPhotoDataUrl' ? 800 : 320;
  const scale = Math.min(1, maxWidth / image.naturalWidth, maxHeight / image.naturalHeight);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));

  const context = canvas.getContext('2d');
  if (!context) throw new Error('Image processing is unavailable in this browser.');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);

  let blob;
  for (let attempt = 0; attempt < 7; attempt += 1) {
    blob = await canvasBlob(canvas, Math.max(0.48, 0.88 - attempt * 0.07));
    if (blob.size <= 220 * 1024) break;
    if (attempt === 6) throw new Error('This image is too detailed to optimize. Please choose another image.');
    canvas.width = Math.max(1, Math.round(canvas.width * 0.82));
    canvas.height = Math.max(1, Math.round(canvas.height * 0.82));
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
  }

  return readFileAsDataUrl(blob);
}

function bindProfileForm(container, options) {
  const form = container.querySelector('[data-profile-form]');
  if (!form) return;

  form.querySelectorAll('[data-profile-image]').forEach((input) => {
    input.addEventListener('change', async () => {
      const file = input.files && input.files[0];
      if (!file) return;

      const field = input.dataset.profileImage;
      const status = form.querySelector(`[data-image-status="${field}"]`);
      const preview = form.querySelector(`[data-image-preview="${field}"]`);
      const hidden = form.querySelector(`[name="${field}"]`);
      if (status) status.textContent = 'Preparing image…';

      try {
        const dataUrl = await optimizeProfileImage(file, field);
        hidden.value = dataUrl;
        preview.src = dataUrl;
        preview.hidden = false;
        if (status) status.textContent = 'Image ready. It will be included in the generated profile.';
      } catch (error) {
        if (status) status.textContent = error.message;
        toast(error.message, 'error');
      } finally {
        input.value = '';
      }
    });
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const status = container.querySelector('#status-performer_profile');
    const button = form.querySelector('[data-profile-done]');
    if (button) button.disabled = true;
    if (status) status.innerHTML = `<span class="inline-loading">${icon('refresh', 14)} Generating PDF…</span>`;

    try {
      const result = await api.post('/documents/profile/generate', collectProfileForm(form));
      toast(result.message || "Performer's Profile generated successfully.");
      await renderPanel(container, options);
    } catch (error) {
      if (status) status.innerHTML = `<span class="inline-error">${escapeHtml(error.message)}</span>`;
      toast(error.message, 'error');
    } finally {
      if (button) button.disabled = false;
    }
  });
}

function bindCards(container, options) {
  container.querySelectorAll('[data-input]').forEach((input) => {
    input.addEventListener('change', async () => {
      const file = input.files && input.files[0];
      if (!file) return;

      const key = input.dataset.input;
      const card = container.querySelector(`[data-card="${key}"]`);
      const status = card && card.querySelector('.req-card__status');
      const requirement = requirementsCache[key];

      if (requirement && requirement.document && requirement.document.id) {
        const confirmed = await confirmModal({
          title: 'Replace this document?',
          message: 'The previous version will be kept in the submission history, but the current file will be replaced. Continue?',
          confirmText: 'Replace document'
        });
        if (!confirmed) {
          input.value = '';
          return;
        }
      }

      const formData = new FormData();
      formData.append('requirementKey', key);
      formData.append('file', file);

      if (status) status.innerHTML = `<span class="inline-loading">${icon('refresh', 14)} Uploading…</span>`;

      try {
        const isPost = key === 'performer_profile';
        if (requirement && requirement.document && requirement.document.id) {
          await api.uploadPut(`/documents/${requirement.document.id}/replace`, formData);
        } else if (isPost) {
          await api.upload('/documents/post/upload', formData);
        } else {
          await api.upload('/documents/upload', formData);
        }
        toast('Document saved successfully.');
        await renderPanel(container, options);
      } catch (error) {
        if (status) status.innerHTML = `<span class="inline-error">${escapeHtml(error.message)}</span>`;
        toast(error.message, 'error');
      } finally {
        input.value = '';
      }
    });
  });

  container.querySelectorAll('[data-download]').forEach((button) => {
    button.addEventListener('click', () => {
      window.open(api.fileUrl(button.dataset.download, true), '_blank');
    });
  });

  bindProfileForm(container, options);
}

const requirementsCache = {};

export async function loadRequirementsIntoCache() {
  try {
    const response = await api.get('/student/requirements');
    (response.data || []).forEach((item) => {
      requirementsCache[item.key] = item;
    });
  } catch (error) {
    // Cache stays empty; upload still works.
  }
}
