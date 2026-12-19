import type { CV, Entry, Link, Section } from '../content/types.ts';
import { esc, inline, isFill } from './inline.ts';

/**
 * Renders the classic résumé (/cv) to static HTML at build time,
 * so the page needs no JavaScript to read, index or print.
 */

const linkList = (links: Link[] | undefined): string => {
  const live = (links ?? []).filter((l) => l.url && !isFill(l.url));
  if (!live.length) return '';
  return `<p class="cv-links">${live
    .map((l) => `<a href="${esc(l.url)}" rel="noopener" target="_blank">${esc(l.label)}<span aria-hidden="true">&nbsp;↗</span></a>`)
    .join('')}</p>`;
};

const entry = (e: Entry): string => {
  const sub = [e.meta, e.place].filter(Boolean);
  const bullets = e.bullets?.length
    ? `<ul class="cv-bullets">${e.bullets.map((b) => `<li>${inline(b)}</li>`).join('')}</ul>`
    : '';
  return `
  <article class="cv-entry" id="${esc(e.id)}">
    <div class="cv-entry-head">
      <h3><span class="cv-role">${inline(e.role)}</span><span class="cv-org">${inline(e.org)}</span></h3>
      ${e.dates ? `<p class="cv-dates">${inline(e.dates)}</p>` : ''}
    </div>
    ${sub.length ? `<p class="cv-meta">${sub.map(inline).join('<span class="cv-dot" aria-hidden="true"> · </span>')}</p>` : ''}
    ${bullets}
    ${linkList(e.links)}
  </article>`;
};

const section = (s: Section, i: number): string => {
  const entries = s.entries.filter((e) => e.cv !== false);
  if (!entries.length) return '';
  const compact = entries.every((e) => !e.bullets?.length);
  return `
<section class="cv-sec${compact ? ' is-compact' : ''}" id="${esc(s.id)}" aria-labelledby="h-${esc(s.id)}">
  <h2 id="h-${esc(s.id)}"><span class="cv-sec-n" aria-hidden="true">${String(i).padStart(2, '0')}</span>${esc(s.title)}</h2>
  <div class="cv-sec-body">${entries.map(entry).join('')}</div>
</section>`;
};

export function renderCV(cv: CV): string {
  const { identity, contact } = cv;
  const contacts = [
    `<li><a href="mailto:${esc(contact.email)}">${esc(contact.email)}</a></li>`,
    ...contact.links.map((l) =>
      l.url && !isFill(l.url)
        ? `<li><a href="${esc(l.url)}" rel="noopener" target="_blank"><span class="cv-contact-label">${esc(l.label)}</span> ${inline(l.handle ?? l.url)}</a></li>`
        : `<li><span class="cv-contact-label">${esc(l.label)}</span> ${inline(l.handle ?? '')}</li>`,
    ),
  ].join('');

  let n = 0;
  const intro = `
<section class="cv-sec" id="profile" aria-labelledby="h-profile">
  <h2 id="h-profile"><span class="cv-sec-n" aria-hidden="true">${String(++n).padStart(2, '0')}</span>Profile</h2>
  <div class="cv-sec-body">
    <p class="cv-profile">${inline(cv.profile)}</p>
    <p class="cv-interests"><span class="cv-contact-label">Interests</span> ${inline(cv.interests)}</p>
  </div>
</section>`;

  const sections = cv.sections.map((s) => section(s, ++n)).join('');

  const skills = `
<section class="cv-sec" id="skills" aria-labelledby="h-skills">
  <h2 id="h-skills"><span class="cv-sec-n" aria-hidden="true">${String(++n).padStart(2, '0')}</span>Skills</h2>
  <div class="cv-sec-body">
    <dl class="cv-skills">${cv.skills.map((s) => `<div><dt>${esc(s.label)}</dt><dd>${inline(s.value)}</dd></div>`).join('')}</dl>
  </div>
</section>`;

  return `
<header class="cv-head">
  <p class="wordmark">Curriculum Vitae</p>
  <h1 class="cv-name">${esc(identity.name)}</h1>
  <p class="cv-headline">${inline(identity.headline)}</p>
  <ul class="cv-contact">${contacts}</ul>
</header>
${intro}
${sections}
${skills}
<footer class="cv-foot">
  <p>Updated ${esc(cv.meta.updated)}</p>
  <p class="screen-only"><a href="../">Ten frames →</a></p>
</footer>`;
}
