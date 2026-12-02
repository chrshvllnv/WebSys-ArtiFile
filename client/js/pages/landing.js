import api from '../core/api.js';
import { icon, logoMark, escapeHtml } from '../core/ui.js';
import { CONTACT, APP_NAME, CULTURAL_GROUPS } from '../core/constants.js';

function scrollToHash(hash, smooth = true) {
  if (!hash) return;
  const id = hash.replace(/^#/, '');
  const target = document.getElementById(id);
  if (!target) return;
  const header = document.querySelector('.public-header');
  const offset = (header ? header.getBoundingClientRect().height : 0) + 14;
  const top = target.getBoundingClientRect().top + window.scrollY - offset;
  window.scrollTo({ top: Math.max(0, top), behavior: smooth ? 'smooth' : 'auto' });
}

function buildGroups() {
  return CULTURAL_GROUPS.map((group) => ({ ...group }));
}

const RPAG_PATTERNS = [
  ['ad libitum', '<path d="M37 78V28c0-11 13-13 13-3 0 8-12 8-12 0 0-8 12-9 12-1v40c0 11-16 13-16 4 0-6 8-9 16-9"/><path d="M63 40v31c0 8 13 8 13 1 0-6-8-8-13-5"/><path d="M20 45h78M20 55h78M20 65h78"/>'],
  ['dulaang batangan', '<path d="M13 18h94M20 18v65h80V18M20 18 10 82M100 18l10 64M10 82h100"/><path d="M34 38c0-9 25-9 25 0v19c0 9-25 9-25 0zM64 38c0-9 25-9 25 0v19c0 9-25 9-25 0z"/><path d="M39 47h5m8 0h3m-14 6 10 4 5-4m9-6h5m8 0h3m-14 4 5 4 10-4"/>'],
  ['tneu band', '<path d="M19 48h39l12-10v28L58 56H19zM19 48l-8-8v24l8-8M70 45l13-8v37L70 66M83 47h12m-12 10h12m-12 10h12"/><circle cx="42" cy="79" r="13"/><path d="M29 79h26M42 66v26M96 27c-8 0-11 7-7 12l-8 30c-2 8 8 12 12 4l10-29c8-4 9-17-7-17z"/>'],
  ['indak yaman', '<circle cx="59" cy="25" r="7"/><path d="m55 33-14 17 16 8 11-17M48 44 31 34M64 39l17-14M55 58 42 79M57 58l19 14M20 61c12-10 23-10 34-3m15-34c13-2 23 2 32 10M17 76c10 5 18 5 27 2"/>'],
  ['rondalla', '<path d="M15 49C8 47 7 58 10 66c2 6 8 8 11 2 5-8 2-19-6-19zM38 49c-8-1-10 9-6 16 3 6 10 7 13 1 4-8 1-16-7-17zM60 51c-7 0-9 8-6 14 3 5 9 5 12 0 3-6 1-14-6-14zM82 49c-8-1-10 9-7 16 3 6 10 7 13 1 4-8 1-16-6-17zM104 47c-9 0-12 10-8 18 4 7 12 8 16 1 4-8 1-19-8-19z"/><path d="M15 49V13h-4m27 36V12h-4m26 39V15h-4m26 34V12h-4m26 35V10h-4M12 19h6m13 0h6m13 3h6m13-3h6m13 1h6M10 58h11m11 1h13m9 0h12m10-1h12m7 0h16M15 53v12m23-12v11m22-10v9m22-11v11m22-14v17M15 58l2 2m21-2 2 2m20-2 2 2m20-2 2 2m20-2 2 2"/>'],
  ['diwayanis', '<circle cx="35" cy="25" r="6"/><circle cx="78" cy="25" r="6"/><path d="m35 32-10 14 10 8 12-13m31-9 10 14-10 8-12-13M25 51l-7 17 27 2 2-18m20 0-2 18 27-2-8-17M35 70 23 84m22-14 4 14m29-14 13 14M68 70l-4 14M10 63h100M15 70h90M19 77h82M48 36l-9-10m29 10 9-10M53 31l-8-8m19 8 8-8M16 43l-8-8m8 8 2-11m-2 11 9-6m60 6 8-8m-8 8-2-11m2 11-9-6M29 60l9 1m34-1 9 1"/>'],
  ['sikha', '<path d="m28 74 34-47 8 6-34 47-12 5zM58 31l7-10 10 7-7 10M48 63c11-10 22-10 35-2-12 1-19 6-25 16 0-6-4-11-10-14zM17 39c12-7 21-7 31-2-9 3-15 7-20 15-1-6-5-10-11-13zM79 67c9-7 17-8 26-5-6 4-10 9-12 16-3-5-7-9-14-11zM23 29c-3-7 3-13 9-10 5-8 14-4 13 3 8 5 4 14-4 14H29c-3 0-5-3-6-7z"/>']
];

function groupPattern(name) {
  const groupName = String(name || '').toLowerCase();
  const pattern = RPAG_PATTERNS.find(([key]) => groupName.includes(key));
  return pattern ? `<svg class="cultural-group-card__pattern" viewBox="0 0 120 100" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${pattern[1]}</svg>` : '';
}

function groupCard(group) {
  return `
    <article class="cultural-group-card">
      ${groupPattern(group.name)}
      ${group.logoUrl ? `<img src="${escapeHtml(group.logoUrl)}" alt="${escapeHtml(group.name)} logo" loading="lazy" />` : `<span class="resource-card__icon">${icon('logo', 26)}</span>`}
      <h3>${escapeHtml(group.name)}</h3>
      <p class="cultural-group-card__desc">${escapeHtml(group.description || 'A cultural group of the Office of Culture and Arts.')}</p>
      ${group.slogan ? `<p class="cultural-group-card__slogan">"${escapeHtml(group.slogan)}"</p>` : ''}
    </article>`;
}

export async function render() {
  let groups = buildGroups();
  try {
    const response = await api.get('/resources/cultural-groups');
    if (Array.isArray(response.data) && response.data.length > 0) {
      const byName = new Map(CULTURAL_GROUPS.map((g) => [g.name.toLowerCase(), g]));
      groups = response.data
        .map((group) => {
          const fallback = byName.get(String(group.name || '').toLowerCase()) || {};
          return {
            name: group.name || fallback.name,
            description: group.description || fallback.description || 'A cultural group of the Office of Culture and Arts.',
            slogan: group.slogan || fallback.slogan || '',
            logoUrl: group.logoUrl || fallback.logoUrl || ''
          };
        })
        .filter((g) => g.name)
        .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
      // Ensure exact 7 known groups appear if API returns incomplete names; merge with defaults.
      const merged = buildGroups().map((def) => {
        const found = groups.find((g) => g.name.toLowerCase() === def.name.toLowerCase());
        return found ? { ...def, ...found, logoUrl: found.logoUrl || def.logoUrl, slogan: found.slogan || def.slogan, description: found.description || def.description } : def;
      });
      groups = merged.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
    }
  } catch {
    // Use bundled group list when API unavailable.
  }

  groups = groups.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
  const row1 = groups.slice(0, 2).map(groupCard).join('');
  const row2 = groups.slice(2, 5).map(groupCard).join('');
  const row3 = groups.slice(5, 7).map(groupCard).join('');

  return `
  <div class="public-shell landing-page">
    <header class="public-header">
      <a class="public-brand" href="/" data-link>
        ${logoMark()}
        <span><strong>${APP_NAME}</strong><small>Office of Culture and Arts</small></span>
      </a>
      <nav class="public-nav" aria-label="Landing navigation">
        <a href="/#features" data-link data-nav-section="features">Features</a>
        <a href="/#cultural-groups" data-link data-nav-section="cultural-groups">RPAG</a>
        <a href="/#workflow" data-link data-nav-section="workflow">Workflow</a>
        <a href="/login" data-link>Sign in</a>
        <a class="btn btn--primary btn--sm public-nav__register" href="/register" data-link>Register</a>
      </nav>
    </header>

    <main>
      <section class="hero hero--landing">
        <div class="hero__content">
          <span class="hero__eyebrow">Office of Culture and Arts · BatStateU TNEU Alangilan</span>
          <h1 class="hero__title">
            <span class="hero__title-brand">ARTIFILE</span>
            <span class="hero__title-system">Office of Culture and Arts<br>Digital Filing and Record Management System</span>
          </h1>
          <p class="hero__lead">ArtiFile is a centralized digital filing and records management system designed for the Office of Culture and Arts. It streamlines student applications, performer requirements, document submissions, reviews, and records management through a secure and organized platform.</p>
          <div class="hero__actions">
            <a class="btn btn--primary" href="/register" data-link>Get Started ${icon('chevronRight', 16)}</a>
            <a class="btn btn--ghost" href="/login" data-link>Sign In</a>
          </div>
          <div class="hero__note">${icon('shield', 16)} <span>Sign in uses your BSU Google Workspace (GSuite) account.</span></div>
        </div>
      </section>

      <section class="public-section" id="features">
        <div class="section-heading">
          <span class="section-kicker">Built for OCA</span>
          <h2>Everything the office needs, in one place</h2>
          <p>From application to audition to membership records — ArtiFile keeps every document accounted for.</p>
        </div>
        <div class="feature-grid">
          <article class="feature-card">
            <span class="feature-card__icon">${icon('file', 26)}</span>
            <h3>Document Requirements</h3>
            <p>Organize pre-audition and post-audition requirements in one secure system, with clear submission stages for applicants.</p>
          </article>
          <article class="feature-card">
            <span class="feature-card__icon">${icon('shield', 26)}</span>
            <h3>Role-Based Access</h3>
            <p>Students access their own records, while authorized OCA personnel manage reviews, approvals, and administrative records.</p>
          </article>
          <article class="feature-card">
            <span class="feature-card__icon">${icon('chart', 26)}</span>
            <h3>Records and Reports</h3>
            <p>Dashboard statistics, charts, and reports are generated from stored records to support monitoring and decision-making.</p>
          </article>
          <article class="feature-card">
            <span class="feature-card__icon">${icon('bell', 26)}</span>
            <h3>Notifications</h3>
            <p>Students receive updates on document reviews and application progress, while administrators track important activities.</p>
          </article>
        </div>
      </section>

      <section class="public-section public-section--tint" id="cultural-groups">
        <div class="section-heading">
          <span class="section-kicker">Office of Culture and Arts</span>
          <h2>RESIDENT PERFORMING ARTS GROUP</h2>
          <p>Meet the seven resident performing arts groups under the Office of Culture and Arts of Batangas State University – The National Engineering University, Alangilan Campus.</p>
        </div>
        <div class="cultural-group-layout">
          <div class="cultural-group-row cultural-group-row--two">${row1}</div>
          <div class="cultural-group-row cultural-group-row--three">${row2}</div>
          <div class="cultural-group-row cultural-group-row--two">${row3}</div>
        </div>
      </section>

      <section class="public-section" id="workflow">
        <div class="section-heading">
          <span class="section-kicker">How It Works</span>
          <h2>A clear process from application to records management</h2>
          <p>ArtiFile guides students and OCA personnel through registration, submission, review, approval, and organized record keeping.</p>
        </div>
        <div class="workflow-grid">
          <article class="workflow-step">
            <div class="workflow-step__head"><span class="workflow-step__num">1</span><span class="workflow-step__icon">${icon('userAdd', 22)}</span></div>
            <h3>Student Registration and Account Access</h3>
            <p>Students register for an ArtiFile account using the required registration information. After signing in, they can access their personal dashboard to manage applications and submitted requirements. Access is intended for authorized university users.</p>
            <span class="workflow-step__tag">${icon('user', 14)} Student</span>
          </article>
          <article class="workflow-step">
            <div class="workflow-step__head"><span class="workflow-step__num">2</span><span class="workflow-step__icon">${icon('upload', 22)}</span></div>
            <h3>Application and Pre-Audition Requirements</h3>
            <p>Students complete their application and submit the required pre-audition documents. The system organizes these requirements and makes them accessible to authorized OCA administrators for review. Pre-audition requirements are available to applicants.</p>
            <span class="workflow-step__tag">${icon('user', 14)} Student</span>
          </article>
          <article class="workflow-step">
            <div class="workflow-step__head"><span class="workflow-step__num">3</span><span class="workflow-step__icon">${icon('checkCircle', 22)}</span></div>
            <h3>Document Review and Evaluation</h3>
            <p>The Administrative Aide VI reviews submitted applications and documents through the administrative dashboard. Administrators can examine submissions, monitor their status, and approve or manage applications according to the established process.</p>
            <span class="workflow-step__tag">${icon('shield', 14)} Administrator</span>
          </article>
          <article class="workflow-step">
            <div class="workflow-step__head"><span class="workflow-step__num">4</span><span class="workflow-step__icon">${icon('checkCircle', 22)}</span></div>
            <h3>Application Approval and Post-Audition Requirements</h3>
            <p>Once an application is accepted, the student gains access to the post-audition document submission stage. The system follows a two-stage requirement process: <strong>Pre-audition</strong> requirements are available to all applicants, while <strong>Post-audition</strong> requirements are accessible only after application acceptance.</p>
            <div class="workflow-stage">
              <span class="workflow-stage__item"><em>Pre-audition:</em> Available to all applicants</span>
              <span class="workflow-stage__item"><em>Post-audition:</em> Accessible only after acceptance</span>
            </div>
            <span class="workflow-step__tag">${icon('workflow', 14)} Student &amp; Administrator</span>
          </article>
          <article class="workflow-step">
            <div class="workflow-step__head"><span class="workflow-step__num">5</span><span class="workflow-step__icon">${icon('bell', 22)}</span></div>
            <h3>Notifications and Application Monitoring</h3>
            <p>Students can monitor their application and document review status. Notifications inform students about relevant updates and document reviews. Administrators can also monitor submissions and important application activities.</p>
            <span class="workflow-step__tag">${icon('workflow', 14)} Student &amp; Administrator</span>
          </article>
          <article class="workflow-step">
            <div class="workflow-step__head"><span class="workflow-step__num">6</span><span class="workflow-step__icon">${icon('folder', 22)}</span></div>
            <h3>Centralized Records Management and Reporting</h3>
            <p>All application documents and performer records are organized within the system. Authorized administrators can access and manage records, while the dashboard provides statistics, charts, and reports based on stored database information. The system also maintains an audit trail of important activities for accountability and monitoring.</p>
            <span class="workflow-step__tag">${icon('shield', 14)} Administrator</span>
          </article>
        </div>
      </section>

      <section class="public-cta">
        <h2>Ready to submit your requirements?</h2>
        <p>Use your BSU GSuite account to register or sign in.</p>
        <div class="hero__actions">
          <a class="btn btn--light" href="/register" data-link>Register Now</a>
          <a class="btn btn--outline-light" href="/login" data-link>I Already Have an Account</a>
        </div>
      </section>
    </main>

    <footer class="public-footer">
      <div><strong>${APP_NAME}</strong><p>${CONTACT.office}</p></div>
      <div>
        <p>${icon('mail', 14)} <a href="mailto:${CONTACT.email}">${CONTACT.email}</a></p>
        <p>${icon('phone', 14)} ${CONTACT.telephone}</p>
        <p>${icon('external', 14)} <a href="${CONTACT.facebook}" target="_blank" rel="noopener">Facebook page</a></p>
      </div>
    </footer>
  </div>`;
}

export async function mount({ query }) {
  const hash = query._hash ? `#${query._hash}` : window.location.hash;
  if (hash) {
    requestAnimationFrame(() => scrollToHash(hash, false));
  }

  const sections = ['features', 'cultural-groups', 'workflow']
    .map((id) => document.getElementById(id))
    .filter(Boolean);
  const navLinks = Array.from(document.querySelectorAll('.public-nav a[data-nav-section]'));
  const setActive = () => {
    const offset = (document.querySelector('.public-header')?.getBoundingClientRect().height || 0) + 60;
    let current = '';
    sections.forEach((section) => {
      const rect = section.getBoundingClientRect();
      if (rect.top <= offset && rect.bottom > offset) current = section.id;
    });
    navLinks.forEach((link) => {
      const active = link.dataset.navSection === current;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
  };
  setActive();
  window.addEventListener('scroll', setActive, { passive: true });
}
