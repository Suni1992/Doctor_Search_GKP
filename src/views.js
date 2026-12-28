import { html, raw, openState, sessionText, dayList, sessions, clock, now } from './lib.js';
import { TYPES, AREAS, DAYS } from './data.js';

const icon = (d) => raw(`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`);
const ICONS = {
  call: icon('<path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"/>'),
  whatsapp: icon('<path d="M3 21l1.7-5A9 9 0 1 1 8 19.3z"/><path d="M8.5 11h7M8.5 14h4"/>'),
  direction: icon('<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>'),
};
const experience = (d) => d.start_year ? Math.max(0, now().year - d.start_year) : null;
const years = (n) => n === 1 ? '1 year' : `${n} years`;
const listUrl = (type, area) => type ? `/doctors/${type}${area ? '/' + area : ''}` : area ? `/area/${area}` : '/doctors';
export { listUrl };

export function layout(ctx, { title, description = '', body, track = null, noindex = false, canonical = '', ld = null, admin = false }) {
  return html`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
${description && html`<meta name="description" content="${description}">`}
${noindex && html`<meta name="robots" content="noindex">`}
${canonical && html`<link rel="canonical" href="${ctx.origin + canonical}">`}
<meta name="theme-color" content="#0b4f43">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/style.css">
<script src="/app.js" defer></script>
${ld && html`<script type="application/ld+json">${raw(JSON.stringify(ld).replace(/</g, '\\u003c'))}</script>`}
</head>
<body${track && html` data-track="${JSON.stringify(track)}"`}>
<a class="skip" href="#main">Skip to content</a>
<header class="top"><div class="wrap">
  <a class="brand" href="/">${ctx.site}</a>
  <nav>${admin
    ? html`<a href="/admin">Reports</a><a href="/admin/doctors">Doctors</a><form method="post" action="/admin/logout"><button class="link">Log out</button></form>`
    : html`<a href="/doctors">All doctors</a><a href="/add">Add your clinic</a>`}</nav>
</div></header>
${ctx.samples > 0 && !admin && html`<p class="notice">Test version: these profiles are made up, not real doctors.</p>`}
<main id="main" class="wrap">${body}</main>
<footer><div class="wrap">
  <p><strong>Emergency?</strong> Do not search here. Call <a href="tel:108">108</a> for an ambulance or <a href="tel:112">112</a>.</p>
  <p>Timings can change. Please call the clinic before you travel.</p>
  <p><a href="/add">Doctors: add your clinic free</a> · <a href="/privacy">Privacy</a></p>
</div></footer>
<div id="toast" role="status"></div>
</body></html>`;
}

const options = (table, chosen) => Object.entries(table).map(([k, v]) => html`<option value="${k}"${k === chosen && raw(' selected')}>${v.en}</option>`);

const searchForm = (f = {}) => html`<form class="search" action="/doctors" role="search">
  <label class="grow">Doctor, problem or clinic
    <input type="search" name="q" value="${f.q}" maxlength="60" placeholder="dentist, bukhar, दांत">
  </label>
  <label>Area<select name="area"><option value="">All Gorakhpur</option>${options(AREAS, f.area)}</select></label>
  ${f.type && html`<input type="hidden" name="type" value="${f.type}">`}
  <button class="primary">Search</button>
</form>`;

function actions(d) {
  const to = d.lat != null ? `${d.lat},${d.lng}` : [d.clinic, d.address, AREAS[d.area].en, 'Gorakhpur'].filter(Boolean).join(', ');
  const go = (kind, href, label, show = true) => show && html`<a class="act ${kind}" data-kind="${kind}" data-id="${d.id}" ${d.is_sample
    ? raw('data-sample href="#"') : html`href="${href}"${kind !== 'call' && raw(' target="_blank" rel="noopener"')}`}>${ICONS[kind]}${label}</a>`;
  return html`<div class="acts">
    ${go('call', `tel:+91${d.phone}`, 'Call', d.phone || d.is_sample)}
    ${go('whatsapp', `https://wa.me/91${d.whatsapp}`, 'WhatsApp', d.whatsapp || d.is_sample)}
    ${go('direction', `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(to)}`, 'Directions')}
  </div>`;
}

function card(d) {
  const s = openState(d), exp = experience(d), exact = d.lat != null, at = exact ? d : AREAS[d.area];
  return html`<li class="card"${at.lat != null && html` data-lat="${at.lat}" data-lng="${at.lng}" data-exact="${exact ? 1 : ''}"`}>
    <h3><a href="/doctor/${d.slug}">${d.name}</a></h3>
    <p class="type">${TYPES[d.specialty].en} <span lang="hi">${TYPES[d.specialty].hi}</span></p>
    <p class="muted">${d.qualification}</p>
    <dl class="facts">
      ${exp != null && html`<div><dt>Experience</dt><dd>${years(exp)}</dd></div>`}
      ${d.fee != null && html`<div><dt>Fee</dt><dd>₹${d.fee}</dd></div>`}
      <div><dt>Area</dt><dd>${AREAS[d.area].en}<span class="km"></span></dd></div>
    </dl>
    <p class="time"><span class="state${s.open && ' open'}">${s.text}</span>${sessionText(d)}</p>
    ${actions(d)}
  </li>`;
}

export function home(ctx, all) {
  // Clinics open now come first. The full list is on /doctors.
  const first = [...all].sort((a, b) => openState(b).open - openState(a).open).slice(0, 12);
  const count = (k, key) => all.filter((d) => d[key] === k).length;
  return layout(ctx, {
    title: `${ctx.site}: find a doctor near you with timing and phone number`,
    description: 'Find doctors in Gorakhpur by type and area. See experience, fee, consulting time, phone number and Google Maps directions.',
    canonical: '/', noindex: !ctx.live, track: { kind: 'visit' },
    body: html`<section class="hero">
      <h1>Find a doctor in Gorakhpur</h1>
      <p lang="hi">गोरखपुर में डॉक्टर खोजें</p>
      ${searchForm()}
      <a class="near" href="/doctors?near=1">${ICONS.direction}Show doctors near me</a>
    </section>
    <section><h2>Doctors in Gorakhpur</h2>
      ${first.length ? html`<ul class="cards">${first.map(card)}</ul>` : html`<p>Doctors will appear here soon.</p>`}
      ${all.length > first.length && html`<p class="more"><a class="button" href="/doctors">See all ${all.length} doctors</a></p>`}
    </section>
    <section><h2>Choose a doctor type</h2>
      <ul class="types">${Object.entries(TYPES).map(([k, t]) => html`<li><a href="/doctors/${k}"><b>${t.en}</b><span lang="hi">${t.hi}</span><i>${count(k, 'specialty')}</i></a></li>`)}</ul>
    </section>
    <section><h2>Choose an area</h2>
      <ul class="chips">${Object.entries(AREAS).filter(([k]) => count(k, 'area')).map(([k, a]) => html`<li><a href="/area/${k}">${a.en}</a></li>`)}</ul>
    </section>`,
  });
}

export function results(ctx, f, r, seo) {
  const type = r.type && TYPES[r.type], area = r.area && AREAS[r.area];
  const what = type ? type.en : 'Doctors', where = area ? `${area.en}, Gorakhpur` : 'Gorakhpur';
  const real = r.list.some((d) => !d.is_sample), n = r.list.length;
  const keep = new URLSearchParams(Object.entries({ q: f.q, type: f.type, area: f.area }).filter(([, v]) => v));
  if (!f.open) keep.set('open', '1');
  return layout(ctx, {
    title: `${what} in ${where}: timing, fee and phone number`,
    description: `${what} in ${where}. Compare experience, fee and consulting time, then call or get directions.`,
    canonical: listUrl(r.type, r.area), noindex: !seo || !real,
    track: { kind: r.type || r.area || f.q ? 'search' : 'visit', specialty: r.type, area: r.area, results: n },
    body: html`${searchForm(f)}
    <h1>${what} in ${where}</h1>
    <div class="bar"><p><b>${n}</b> ${n === 1 ? 'doctor' : 'doctors'} found</p>
      <button type="button" id="near">Nearest first</button>
      <a class="toggle${f.open && ' on'}" href="/doctors?${keep.toString()}">${f.open ? 'Open now ✕' : 'Open now'}</a></div>
    ${n ? html`<ul class="cards">${r.list.map(card)}</ul>`
      : html`<div class="empty"><p>No doctor found for this search yet.</p><p><a href="${listUrl(r.type)}">${type ? `See ${type.en.toLowerCase()} in all areas` : 'See all doctors'}</a></p></div>`}`,
  });
}

export function profile(ctx, d, sent) {
  const t = TYPES[d.specialty], a = AREAS[d.area], exp = experience(d), s = openState(d), today = now().week;
  const url = `/doctor/${d.slug}`;
  return layout(ctx, {
    title: `${d.name}, ${t.en} in ${a.en}, Gorakhpur: timing and phone number`,
    description: `${d.name}, ${t.en} at ${d.clinic || a.en}, Gorakhpur. Timing: ${sessionText(d)}.`,
    canonical: url, noindex: !!d.is_sample, track: { kind: 'profile', doctor_id: d.id, specialty: d.specialty, area: d.area },
    ld: d.is_sample ? null : {
      '@context': 'https://schema.org', '@type': 'Physician', name: d.name, url: ctx.origin + url, telephone: '+91' + d.phone,
      address: { '@type': 'PostalAddress', streetAddress: [d.clinic, d.address].filter(Boolean).join(', '), addressLocality: 'Gorakhpur', addressRegion: 'Uttar Pradesh', addressCountry: 'IN' },
      ...(d.lat != null && { geo: { '@type': 'GeoCoordinates', latitude: d.lat, longitude: d.lng } }),
      openingHoursSpecification: sessions(d).map(([o, c]) => ({ '@type': 'OpeningHoursSpecification', opens: o, closes: c, dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].filter((_, i) => d.days[i] === '1') })),
    },
    body: html`<p class="crumb"><a href="/doctors/${d.specialty}">${t.en}</a> / <a href="/doctors/${d.specialty}/${d.area}">${a.en}</a></p>
    <article class="profile">
      <div class="board">
        <h1>${d.name}</h1>
        <p class="type">${t.en} <span lang="hi">${t.hi}</span></p>
        <p>${d.qualification}</p>
        <dl class="facts">
          ${exp != null && html`<div><dt>Experience</dt><dd>${years(exp)}</dd></div>`}
          ${d.fee != null && html`<div><dt>Consultation fee</dt><dd>₹${d.fee}</dd></div>`}
          ${d.reg_no && html`<div><dt>Registration no.</dt><dd>${d.reg_no}${d.reg_checked ? ' (checked)' : ''}</dd></div>`}
        </dl>
        ${actions(d)}
      </div>
      <section><h2>Consulting time</h2>
        <p><span class="state${s.open && ' open'}">${s.text}</span></p>
        <table class="week">${DAYS.map((day, i) => html`<tr${i === today && raw(' class="today"')}><th scope="row">${day}</th><td>${d.days[i] === '1' ? sessionText(d) || 'Call to ask' : 'Closed'}</td></tr>`)}</table>
      </section>
      <section><h2>Clinic</h2>
        <p>${d.clinic && html`<b>${d.clinic}</b><br>`}${d.address}<br>${a.en}, Gorakhpur</p>
        ${d.phone && html`<p>Phone: <a class="tel" data-kind="call" data-id="${d.id}" href="tel:+91${d.phone}">+91 ${d.phone}</a></p>`}
        <p class="muted">Details last updated ${d.updated_on.split('-').reverse().join('/')}.</p>
      </section>
      <section>${sent ? html`<p class="ok" role="status">Thank you. We will check this profile.</p>` : html`<details><summary>Something wrong on this page?</summary>
        <form class="form" method="post" action="/report"><input type="hidden" name="doctor" value="${d.id}">
          <label>What is wrong?<select name="problem">${Object.entries(PROBLEMS).map(([k, v]) => html`<option value="${k}">${v}</option>`)}</select></label>
          <label>Correct detail (optional)<input name="note" maxlength="200"></label>
          <button class="primary">Send</button></form></details>`}</section>
    </article>`,
  });
}
export const PROBLEMS = { phone: 'Phone number', timing: 'Consulting time', address: 'Address or map', closed: 'Clinic closed or moved', remove: 'I am the doctor, remove or change my profile', other: 'Something else' };

export function doctorFields(d = {}, admin = false) {
  const t = (name, label, extra = '', value = d[name]) => html`<label>${label}<input name="${name}" value="${value}" ${raw(extra)}></label>`;
  return html`
  <fieldset><legend>Doctor</legend>
    ${t('name', 'Doctor’s name', 'required maxlength="80" placeholder="Dr."')}
    <label>Doctor type<select name="specialty" required><option value="">Choose</option>${options(TYPES, d.specialty)}</select></label>
    ${t('qualification', 'Degrees', 'maxlength="120" placeholder="MBBS, MD"')}
    ${t('reg_no', 'Medical registration number', 'maxlength="40"' + (admin ? '' : ' required'))}
    ${t('experience', 'Years of experience', 'type="number" min="0" max="70"', d.experience ?? experience(d))}
    ${t('fee', 'Consultation fee (₹)', 'type="number" min="0" max="20000"')}
  </fieldset>
  <fieldset><legend>Clinic</legend>
    ${t('clinic', 'Clinic name', 'maxlength="120"')}
    <label>Area<select name="area" required><option value="">Choose</option>${options(AREAS, d.area)}</select></label>
    ${t('address', 'Address', 'required maxlength="200"')}
    ${t('phone', 'Clinic phone number', 'required type="tel"')}
    ${t('whatsapp', 'WhatsApp number (optional)', 'type="tel"')}
    ${t('pin', 'Google Maps pin (optional)', 'placeholder="26.7606, 83.3732"', d.pin ?? (d.lat != null ? `${d.lat}, ${d.lng}` : ''))}
    <p class="hint">In Google Maps, press and hold on the clinic. Copy the two numbers that appear and paste them here.</p>
  </fieldset>
  <fieldset><legend>Consulting time</legend>
    <div class="days">${DAYS.map((day, i) => html`<label><input type="checkbox" name="day${i}" ${(d.days || '1111110')[i] === '1' && raw('checked')}>${day}</label>`)}</div>
    <div class="pair">${t('m_from', 'First time, from', 'type="time"')}${t('m_to', 'to', 'type="time"')}</div>
    <div class="pair">${t('e_from', 'Second time, from (optional)', 'type="time"')}${t('e_to', 'to', 'type="time"')}</div>
  </fieldset>`;
}
export const errorBox = (errors) => errors?.length > 0 && html`<div class="errors" role="alert"><b>Please fix this:</b><ul>${errors.map((e) => html`<li>${e}</li>`)}</ul></div>`;

export const addPage = (ctx, d, errors, done) => layout(ctx, {
  title: `Add your clinic free: ${ctx.site}`, canonical: '/add', description: 'Doctors in Gorakhpur can add their clinic, timing and phone number free.', track: { kind: 'visit' },
  body: done ? html`<h1>Profile received</h1><p>We will check the details before the profile appears on the site.</p><p><a href="/">Go to the home page</a></p>`
    : html`<h1>Add your clinic</h1><p>It is free. We check every profile before it appears.</p>${errorBox(errors)}
    <form class="form" method="post" action="/add">${doctorFields(d)}
      <label class="trap" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
      <label class="check"><input type="checkbox" name="consent" required>I am this doctor, or the doctor has allowed me to publish these details.</label>
      <button class="primary">Send for checking</button></form>`,
});

export const privacy = (ctx) => layout(ctx, {
  title: `Privacy: ${ctx.site}`, canonical: '/privacy', track: { kind: 'visit' },
  body: html`<h1>Privacy</h1>
  <h2>If you are looking for a doctor</h2>
  <p>You do not need an account. We count searches, profile views and taps on Call, WhatsApp and Directions, so we know what people need. For a search we save only the doctor type and area, such as “Dentist, Golghar”. We do not save the words you type.</p>
  <p>To avoid counting one person twice in a day, we make a code from your internet address and browser. The code changes every day, and we do not store the address itself.</p>
  <p>“Nearest first” uses your location only inside your phone. It is not sent to us. Google Maps and WhatsApp follow their own privacy rules when you open them.</p>
  <h2>If you are a doctor</h2>
  <p>We publish the details that you send or allow us to publish. To change or remove your profile, open it and use “Something wrong on this page?”.</p>`,
});

export const message = (ctx, title, text) => layout(ctx, { title: `${title}: ${ctx.site}`, noindex: true, body: html`<h1>${title}</h1><p>${text}</p><p><a href="/">Go to the home page</a></p>` });
