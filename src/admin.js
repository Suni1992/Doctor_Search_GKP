import { html, raw, readDoctor, slugify, now, daysAgo, hmac, same } from './lib.js';
import { layout, doctorFields, errorBox, PROBLEMS } from './views.js';
import { TYPES, AREAS } from './data.js';

const COOKIE = 'gd_admin', WEEK = 7 * 864e5;
export async function isAdmin(req, env) {
  const v = (req.headers.get('cookie') || '').match(/(?:^|; )gd_admin=(\d+)\.([0-9a-f]{64})/);
  return !!(env.ADMIN_PASSWORD && v && +v[1] > Date.now() && same(v[2], await hmac(env.ADMIN_PASSWORD, 'login:' + v[1])));
}
const setCookie = (url, value, age) => `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${url.protocol === 'https:' ? '; Secure' : ''}`;
const go = (to, headers = {}) => new Response(null, { status: 303, headers: { location: to, ...headers } });
const page = (ctx, title, body, status = 200) => ({ status, body: layout(ctx, { title, body, admin: true, noindex: true }) });

const COLS = ['name', 'specialty', 'qualification', 'reg_no', 'start_year', 'fee', 'clinic', 'area', 'address', 'phone', 'whatsapp', 'lat', 'lng', 'days', 'm_from', 'm_to', 'e_from', 'e_to'];
export async function insertDoctor(db, d, status, regChecked = 0) {
  const cols = [...COLS, 'slug', 'status', 'consent', 'reg_checked', 'updated_on'];
  const base = slugify(`${d.name} ${d.specialty} ${d.area}`), temp = crypto.randomUUID();
  const r = await db.prepare(`INSERT INTO doctors (${cols}) VALUES (${cols.map(() => '?')})`)
    .bind(...COLS.map((c) => d[c]), temp, status, 1, regChecked, now().day).run();
  const id = r.meta.last_row_id;
  const taken = await db.prepare('SELECT 1 FROM doctors WHERE slug = ?').bind(base).first();
  await db.prepare('UPDATE doctors SET slug = ? WHERE id = ?').bind(taken ? `${base}-${id}` : base, id).run();
  return id;
}

// Limits tries per hour. Returns false once the limit is passed.
export async function allow(db, key, max) {
  const slot = `${new Date().toISOString().slice(0, 13)}|${key}`;
  const r = await db.prepare('INSERT INTO limits (key, n) VALUES (?, 1) ON CONFLICT (key) DO UPDATE SET n = n + 1 RETURNING n').bind(slot).first();
  if (r.n === 1) await db.prepare('DELETE FROM limits WHERE key < ?').bind(new Date(Date.now() - 864e5).toISOString().slice(0, 13)).run();
  return r.n <= max;
}

const loginPage = (ctx, error) => ({ status: error ? 401 : 200, body: layout(ctx, { title: 'Admin login', noindex: true, body: html`<h1>Admin login</h1>${error && errorBox([error])}
  <form class="form" method="post" action="/admin/login"><label>Password<input type="password" name="password" required autocomplete="current-password"></label><button class="primary">Log in</button></form>` }) });

const RANGES = { 7: '7 days', 30: '30 days', 90: '3 months', 180: '6 months' };
async function report(db, days) {
  const since = daysAgo(days - 1);
  const q = (sql) => db.prepare(sql).bind(since);
  const [kinds, daily, docs, types, areas, words, missing] = (await db.batch([
    q('SELECT kind, COUNT(*) n FROM events WHERE day >= ? GROUP BY kind'),
    q('SELECT day, COUNT(DISTINCT visitor) n FROM events WHERE day >= ? GROUP BY day'),
    q(`SELECT d.id, d.name, d.slug, d.specialty, d.area, SUM(e.kind='profile') views, SUM(e.kind='call') calls, SUM(e.kind='whatsapp') wa, SUM(e.kind='direction') dirs
       FROM events e JOIN doctors d ON d.id = e.doctor_id WHERE e.day >= ? GROUP BY d.id ORDER BY calls + wa + dirs DESC, views DESC`),
    q("SELECT specialty k, COUNT(DISTINCT day || visitor) n FROM events WHERE day >= ? AND kind = 'search' AND specialty <> '' GROUP BY k ORDER BY n DESC"),
    q("SELECT area k, COUNT(DISTINCT day || visitor) n FROM events WHERE day >= ? AND kind = 'search' AND area <> '' GROUP BY k ORDER BY n DESC"),
    q("SELECT q k, COUNT(*) n FROM events WHERE day >= ? AND kind = 'search' AND q <> '' GROUP BY q ORDER BY n DESC LIMIT 15"),
    q("SELECT q k, specialty, area, COUNT(*) n FROM events WHERE day >= ? AND kind = 'search' AND results = 0 GROUP BY q, specialty, area ORDER BY n DESC LIMIT 15"),
  ])).map((r) => r.results);
  return { kinds: Object.fromEntries(kinds.map((r) => [r.kind, r.n])), daily, docs, types, areas, words, missing };
}

function chart(daily, days) {
  const by = Object.fromEntries(daily.map((r) => [r.day, r.n])), size = days > 30 ? 7 : 1, bars = [];
  for (let i = Math.ceil(days / size) - 1; i >= 0; i--) {
    let n = 0;
    for (let j = 0; j < size; j++) n += by[daysAgo(i * size + j)] || 0;
    bars.push([daysAgo(i * size + size - 1), n]);
  }
  const max = Math.max(1, ...bars.map((b) => b[1])), w = 700 / bars.length;
  const dm = (d) => d.slice(8) + '/' + d.slice(5, 7);
  return html`<figure><svg class="chart" viewBox="0 0 700 170" role="img" aria-label="Visitors, highest ${max}">
    <line x1="0" x2="700" y1="150" y2="150"/>
    ${bars.map(([d, n], i) => html`<rect x="${(i * w + w * 0.15).toFixed(1)}" width="${(w * 0.7).toFixed(1)}" y="${(150 - n / max * 130).toFixed(1)}" height="${(n / max * 130).toFixed(1)}"><title>${dm(d)}: ${n}</title></rect>`)}
  </svg><figcaption><span>${dm(bars[0][0])}</span><span>${size === 7 ? 'Visitors each week' : 'Visitors each day'}, highest ${max}</span><span>${dm(bars.at(-1)[0])}</span></figcaption></figure>`;
}

const table = (title, rows, name) => html`<section><h2>${title}</h2>${rows.length ? html`<table class="data">${rows.map((r) => html`<tr><td>${name(r)}</td><td class="num">${r.n}</td></tr>`)}</table>` : html`<p class="muted">Nothing yet.</p>`}</section>`;

function reportPage(ctx, r, days, pending, problems) {
  const visitors = r.daily.reduce((s, x) => s + x.n, 0), k = r.kinds;
  const tile = (label, n) => html`<div><dt>${label}</dt><dd>${n || 0}</dd></div>`;
  return page(ctx, 'Reports', html`<h1>Reports</h1>
  <p class="tabs">${Object.entries(RANGES).map(([d, l]) => html`<a href="/admin?days=${d}"${+d === days && raw(' aria-current="page"')}>${l}</a>`)}</p>
  ${pending > 0 && html`<p class="ok"><a href="/admin/doctors">${pending} new ${pending === 1 ? 'profile' : 'profiles'} to check</a></p>`}
  <dl class="tiles">${tile('Visitors', visitors)}${tile('Searches', k.search)}${tile('Profile views', k.profile)}${tile('Calls tapped', k.call)}${tile('WhatsApp tapped', k.whatsapp)}${tile('Directions tapped', k.direction)}</dl>
  ${chart(r.daily, days)}
  <p class="muted">A person is counted once per day, so someone who visits on 3 days counts as 3 visitors. A tap means the button was pressed; it does not prove the call was answered. Your own visits are not counted while you are logged in.</p>
  <section><h2>Doctors</h2><p><a href="/admin/report.csv?days=${days}">Download for Excel</a></p>
  ${r.docs.length ? html`<div class="scroll"><table class="data"><tr><th>Doctor</th><th>Type</th><th>Area</th><th class="num">Views</th><th class="num">Calls</th><th class="num">WhatsApp</th><th class="num">Directions</th></tr>
    ${r.docs.map((d) => html`<tr><td><a href="/doctor/${d.slug}">${d.name}</a></td><td>${TYPES[d.specialty].en}</td><td>${AREAS[d.area].en}</td><td class="num">${d.views}</td><td class="num">${d.calls}</td><td class="num">${d.wa}</td><td class="num">${d.dirs}</td></tr>`)}</table></div>` : html`<p class="muted">Nothing yet.</p>`}</section>
  <div class="cols">
    ${table('Doctor types people want', r.types, (x) => TYPES[x.k]?.en || x.k)}
    ${table('Areas people want', r.areas, (x) => AREAS[x.k]?.en || x.k)}
    ${table('Words people search', r.words, (x) => x.k)}
    ${table('Searches with no doctor found', r.missing, (x) => [x.k, TYPES[x.specialty]?.en, AREAS[x.area]?.en].filter(Boolean).join(' / ') || 'Open now')}
  </div>
  <section><h2>Mistakes reported by visitors</h2>${problems.length ? html`<ul class="plain">${problems.map((p) => html`<li><a href="/admin/doctors/${p.doctor_id}">${p.name}</a>: ${PROBLEMS[p.problem] || p.problem}${p.note && html`, “${p.note}”`} (${p.day}) <form method="post" action="/admin/reports/${p.id}/done"><button class="link">Done</button></form></li>`)}</ul>` : html`<p class="muted">Nothing yet.</p>`}</section>`);
}

const STATUS = { live: 'On the site', pending: 'Waiting for check', hidden: 'Hidden' };
const doctorList = (ctx, rows) => page(ctx, 'Doctors', html`<h1>Doctors</h1>
  <p><a class="button" href="/admin/doctors/new">Add a doctor</a></p>
  ${rows.some((d) => d.is_sample) && html`<form method="post" action="/admin/samples/delete" data-confirm="Delete all sample profiles and the visitor counts linked to them?"><button>Delete all sample profiles</button></form>`}
  <div class="scroll"><table class="data"><tr><th>Doctor</th><th>Type</th><th>Area</th><th>Status</th><th>Updated</th></tr>
  ${rows.map((d) => html`<tr><td><a href="/admin/doctors/${d.id}">${d.name}</a></td><td>${TYPES[d.specialty].en}</td><td>${AREAS[d.area].en}</td><td>${STATUS[d.status]}</td><td>${d.updated_on}</td></tr>`)}</table></div>`);

const editPage = (ctx, d, id, errors) => page(ctx, id ? 'Edit doctor' : 'Add a doctor', html`<h1>${id ? 'Edit doctor' : 'Add a doctor'}</h1>${errorBox(errors)}
  <form class="form" method="post" action="/admin/doctors/${id || 'new'}">${doctorFields(d, true)}
    <fieldset><legend>Publishing</legend>
      <label>Status<select name="status">${Object.entries(STATUS).map(([k, v]) => html`<option value="${k}"${k === (d.status || 'live') && raw(' selected')}>${v}</option>`)}</select></label>
      <label class="check"><input type="checkbox" name="reg_checked" ${!!d.reg_checked && raw('checked')}>I checked the registration number in the official register</label>
      ${!id && html`<label class="check"><input type="checkbox" name="consent" required>The doctor has allowed me to publish these details</label>`}
    </fieldset><button class="primary">Save</button></form>
  ${id && html`<form method="post" action="/admin/doctors/${id}/delete" data-confirm="Delete this doctor for ever? Use Hidden if you may need it again."><button class="danger">Delete doctor</button></form>`}`, errors?.length ? 422 : 200);

export async function admin(req, env, ctx, url, visitorIp) {
  const db = env.DB, path = url.pathname, post = req.method === 'POST';
  if (!env.ADMIN_PASSWORD) return page(ctx, 'Admin is off', html`<h1>Admin is off</h1><p>Set the ADMIN_PASSWORD secret first.</p>`, 503);
  if (path === '/admin/login' && post) {
    if (!await allow(db, 'login|' + await hmac(env.ADMIN_PASSWORD, 'ip:' + visitorIp), 10)) return loginPage(ctx, 'Too many tries. Wait one hour.');
    const f = await req.formData();
    const key = env.ADMIN_PASSWORD;
    if (!same(await hmac(key, String(f.get('password'))), await hmac(key, key))) return loginPage(ctx, 'Wrong password.');
    const end = Date.now() + WEEK;
    return go('/admin', { 'set-cookie': setCookie(url, `${end}.${await hmac(key, 'login:' + end)}`, WEEK / 1000) });
  }
  if (!ctx.admin) return post ? go('/admin') : loginPage(ctx);
  if (path === '/admin/logout' && post) return go('/', { 'set-cookie': setCookie(url, '', 0) });

  const days = RANGES[url.searchParams.get('days')] ? +url.searchParams.get('days') : 30;
  if (path === '/admin') {
    const [r, p, probs] = await Promise.all([report(db, days),
      db.prepare("SELECT COUNT(*) n FROM doctors WHERE status = 'pending'").first(),
      db.prepare('SELECT r.*, d.name FROM reports r JOIN doctors d ON d.id = r.doctor_id ORDER BY r.id DESC LIMIT 50').all()]);
    return reportPage(ctx, r, days, p.n, probs.results);
  }
  if (path === '/admin/report.csv') {
    const { docs } = await report(db, days);
    const cell = (v) => `"${String(v).replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`;
    const rows = [['Doctor', 'Type', 'Area', 'Profile views', 'Calls tapped', 'WhatsApp tapped', 'Directions tapped'], ...docs.map((d) => [d.name, TYPES[d.specialty].en, AREAS[d.area].en, d.views, d.calls, d.wa, d.dirs])];
    return new Response('\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n'), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="doctor-report-${days}-days.csv"` } });
  }
  if (path === '/admin/doctors') return doctorList(ctx, (await db.prepare("SELECT * FROM doctors ORDER BY status = 'pending' DESC, name").all()).results);
  if (path === '/admin/samples/delete' && post) {
    const samples = '(SELECT id FROM doctors WHERE is_sample = 1)';
    await db.batch([db.prepare(`DELETE FROM events WHERE doctor_id IN ${samples}`), db.prepare(`DELETE FROM reports WHERE doctor_id IN ${samples}`), db.prepare('DELETE FROM doctors WHERE is_sample = 1')]);
    return go('/admin/doctors');
  }
  let m = path.match(/^\/admin\/reports\/(\d+)\/done$/);
  if (m && post) { await db.prepare('DELETE FROM reports WHERE id = ?').bind(+m[1]).run(); return go('/admin'); }
  m = path.match(/^\/admin\/doctors\/(new|\d+)(\/delete)?$/);
  if (!m) return null;
  const id = m[1] === 'new' ? 0 : +m[1];
  const old = id ? await db.prepare('SELECT * FROM doctors WHERE id = ?').bind(id).first() : {};
  if (!old) return null;
  if (!post) return m[2] ? null : editPage(ctx, old, id);
  if (m[2]) {
    await db.batch(['events WHERE doctor_id', 'reports WHERE doctor_id', 'doctors WHERE id'].map((t) => db.prepare(`DELETE FROM ${t} = ?`).bind(id)));
    return go('/admin/doctors');
  }
  const f = await req.formData(), { d, errors } = readDoctor(f);
  const status = Object.hasOwn(STATUS, f.get('status')) ? f.get('status') : 'hidden', checked = f.get('reg_checked') && d.reg_no ? 1 : 0;
  if (!id && !f.get('consent')) errors.push('Get the doctor’s permission first.');
  if (errors.length) return editPage(ctx, { ...d, ...typed(f), status, reg_checked: checked }, id, errors);
  if (id) await db.prepare(`UPDATE doctors SET ${COLS.map((c) => c + ' = ?')}, status = ?, reg_checked = ?, updated_on = ? WHERE id = ?`).bind(...COLS.map((c) => d[c]), status, checked, now().day, id).run();
  else await insertDoctor(db, d, status, checked);
  return go('/admin/doctors');
}
// Keeps what the person typed when the form has a mistake.
export const typed = (f) => Object.fromEntries(['experience', 'fee', 'phone', 'whatsapp', 'pin'].map((k) => [k, String(f.get(k) || '').slice(0, 300)]));
