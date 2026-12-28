import { search, readDoctor, clean, now, hmac } from './lib.js';
import { TYPES, AREAS } from './data.js';
import { home, results, profile, addPage, privacy, message, listUrl, PROBLEMS } from './views.js';
import { admin, isAdmin, insertDoctor, allow, typed } from './admin.js';

const HEADERS = {
  'content-type': 'text/html; charset=utf-8',
  'content-security-policy': "default-src 'none'; style-src 'self'; script-src 'self'; font-src 'self'; img-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'cache-control': 'no-store',
};
const page = (view, status = 200) => new Response(view.s, { status, headers: HEADERS });
const has = (t, k) => Object.hasOwn(t, k);
const KINDS = new Set(['visit', 'search', 'profile', 'call', 'whatsapp', 'direction']);
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternal|curl|wget|python/i;

async function track(req, env, ip) {
  const ua = req.headers.get('user-agent') || '', none = new Response(null, { status: 204 });
  if (!env.ADMIN_PASSWORD || !ua || BOT.test(ua) || await isAdmin(req, env)) return none;
  let e;
  try { e = JSON.parse((await req.text()).slice(0, 1000)); } catch { return new Response('Bad request', { status: 400 }); }
  if (!e || !KINDS.has(e.kind)) return new Response('Bad request', { status: 400 });
  let id = 0, specialty = has(TYPES, e.specialty) ? e.specialty : '', area = has(AREAS, e.area) ? e.area : '';
  if (!['visit', 'search'].includes(e.kind)) {
    const d = await env.DB.prepare("SELECT id, specialty, area FROM doctors WHERE id = ? AND status = 'live'").bind(Number(e.doctor_id) || 0).first();
    if (!d) return new Response('Bad request', { status: 400 });
    ({ id, specialty, area } = d);
  }
  const day = now().day, visitor = (await hmac(env.ADMIN_PASSWORD, `visitor:${day}:${ip}:${ua}`)).slice(0, 20);
  await env.DB.prepare('INSERT OR IGNORE INTO events (day, kind, doctor_id, specialty, area, q, results, visitor) VALUES (?,?,?,?,?,?,?,?)')
    .bind(day, e.kind, id, specialty, area, e.kind === 'search' ? clean(e.q) : '', Math.max(0, Math.min(9999, Number(e.results) | 0)), visitor).run();
  return none;
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), path = url.pathname, post = req.method === 'POST', db = env.DB;
    if (!['GET', 'HEAD', 'POST'].includes(req.method)) return new Response('Not allowed', { status: 405 });
    // Forms and counters are accepted only from this site's own pages.
    if (post && req.headers.get('origin') !== url.origin) return new Response('Not allowed', { status: 403 });
    const ip = req.headers.get('cf-connecting-ip') || 'local';
    if (path === '/api/track' && post) return track(req, env, ip);

    const all = (await db.prepare("SELECT * FROM doctors WHERE status = 'live' ORDER BY is_sample, name").all()).results;
    const samples = all.filter((d) => d.is_sample).length;
    const ctx = { site: env.SITE_NAME, origin: url.origin, samples, live: all.length > samples, admin: await isAdmin(req, env) };
    const missing = () => page(message(ctx, 'Page not found', 'This page does not exist, or the profile was removed.'), 404);

    if (path === '/admin' || path.startsWith('/admin/')) {
      const r = await admin(req, env, ctx, url, ip);
      return r instanceof Response ? r : r ? page(r.body, r.status) : missing();
    }
    if (post) {
      if (path !== '/add' && path !== '/report') return missing();
      if (!env.ADMIN_PASSWORD || !await allow(db, `${path}|${await hmac(env.ADMIN_PASSWORD, 'ip:' + ip)}`, 10)) return page(message(ctx, 'Please try later', 'Too many forms were sent from this connection. Try again in one hour.'), 429);
      const f = await req.formData();
      if (path === '/add') {
        if (f.get('website')) return page(addPage(ctx, {}, [], true));
        const { d, errors } = readDoctor(f);
        if (!d.reg_no) errors.push('Write the medical registration number.');
        if (!f.get('consent')) errors.push('Confirm that the doctor allows this.');
        if (errors.length) return page(addPage(ctx, { ...d, ...typed(f) }, errors), 422);
        await insertDoctor(db, d, 'pending');
        return page(addPage(ctx, {}, [], true));
      }
      const d = all.find((x) => x.id === Number(f.get('doctor')));
      if (!d || !has(PROBLEMS, f.get('problem'))) return missing();
      await db.prepare('INSERT INTO reports (doctor_id, problem, note, day) VALUES (?,?,?,?)').bind(d.id, f.get('problem'), String(f.get('note') || '').trim().slice(0, 200), now().day).run();
      return new Response(null, { status: 303, headers: { location: `/doctor/${d.slug}?sent=1` } });
    }

    if (path === '/') return page(home(ctx, all));
    if (path === '/add') return page(addPage(ctx));
    if (path === '/privacy') return page(privacy(ctx));
    if (path === '/doctors') {
      const p = url.searchParams, f = { q: (p.get('q') || '').trim().slice(0, 60), type: has(TYPES, p.get('type')) ? p.get('type') : '', area: has(AREAS, p.get('area')) ? p.get('area') : '', open: p.get('open') === '1' };
      return page(results(ctx, f, search(all, f), !f.q && !f.open));
    }
    let m = path.match(/^\/doctors\/([a-z-]+)(?:\/([a-z-]+))?$/) || (path.startsWith('/area/') && [0, '', path.slice(6)]);
    if (m) {
      const f = { q: '', type: m[1], area: m[2] || '', open: false };
      if ((f.type && !has(TYPES, f.type)) || (f.area && !has(AREAS, f.area)) || (!f.type && !f.area)) return missing();
      return page(results(ctx, f, search(all, f), true));
    }
    m = path.match(/^\/doctor\/([a-z0-9-]+)$/);
    if (m) {
      const d = all.find((x) => x.slug === m[1]);
      return d ? page(profile(ctx, d, url.searchParams.has('sent'))) : missing();
    }
    if (path === '/robots.txt') return new Response(`User-agent: *\nDisallow: /admin\nSitemap: ${url.origin}/sitemap.xml\n`);
    if (path === '/sitemap.xml') {
      const urls = new Set(['/', '/add']);
      for (const d of all) if (!d.is_sample) [listUrl(d.specialty), listUrl('', d.area), listUrl(d.specialty, d.area), `/doctor/${d.slug}`].forEach((u) => urls.add(u));
      return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${[...urls].map((u) => `<url><loc>${url.origin}${u}</loc></url>`).join('')}</urlset>`, { headers: { 'content-type': 'application/xml' } });
    }
    return missing();
  },
};
