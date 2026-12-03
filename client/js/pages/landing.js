import api from '../core/api.js';
import { icon, logoMark, escapeHtml, rpagIcon } from '../core/ui.js';
import { CONTACT, APP_NAME, CULTURAL_GROUPS, getCulturalGroupName } from '../core/constants.js';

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

function groupCard(group) {
  const content = `
      ${group.logoUrl ? `<img src="${escapeHtml(group.logoUrl)}" alt="${escapeHtml(group.name)} logo" loading="lazy" />` : `<span class="resource-card__icon">${rpagIcon(group.name, 26, group.name)}</span>`}
      <h3>${escapeHtml(group.name)}</h3>
      <p class="cultural-group-card__desc">${escapeHtml(group.description || 'A cultural group of the Office of Culture and Arts.')}</p>
      ${group.slogan ? `<p class="cultural-group-card__slogan">"${escapeHtml(group.slogan)}"</p>` : ''}
      ${group.facebook ? `<span class="cultural-group-card__link">${icon('external', 14)} Facebook Page</span>` : ''}`;

  if (!group.facebook) return `<article class="cultural-group-card">${content}</article>`;

  return `
    <a class="cultural-group-card cultural-group-card--link" href="${escapeHtml(group.facebook)}" target="_blank" rel="noopener noreferrer" aria-label="Visit the official Facebook page of ${escapeHtml(group.name)} (opens in a new tab)" title="Open the official Facebook page of ${escapeHtml(group.name)}">${content}</a>`;
}

export async function render() {
  let groups = buildGroups();
  try {
    const response = await api.get('/resources/cultural-groups');
    if (Array.isArray(response.data) && response.data.length > 0) {
      const byName = new Map(CULTURAL_GROUPS.map((group) => [group.name, group]));
      groups = response.data
        .map((group) => {
          const name = getCulturalGroupName(group.name);
          const fallback = byName.get(name) || {};
          return {
            name: fallback.name || name,
            description: group.description || fallback.description || 'A cultural group of the Office of Culture and Arts.',
            slogan: group.slogan || fallback.slogan || '',
            logoUrl: group.logoUrl || fallback.logoUrl || '',
            facebook: fallback.facebook || group.facebook || ''
          };
        })
        .filter((g) => g.name)
        .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
      // Ensure exact 7 known groups appear if API returns incomplete names; merge with defaults.
      const merged = buildGroups().map((def) => {
        const found = groups.find((group) => getCulturalGroupName(group.name) === def.name);
        return found ? { ...def, ...found, logoUrl: found.logoUrl || def.logoUrl, slogan: found.slogan || def.slogan, description: found.description || def.description, facebook: found.facebook || def.facebook } : def;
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
