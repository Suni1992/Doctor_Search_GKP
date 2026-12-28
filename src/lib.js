import { TYPES, AREAS, DAYS } from './data.js';

/* ---------- safe HTML ---------- */
class Raw { constructor(s) { this.s = s; } }
export const raw = (s) => new Raw(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const put = (v) => v == null || v === false ? '' : v instanceof Raw ? v.s : Array.isArray(v) ? v.map(put).join('') : esc(v);
export const html = (parts, ...vals) => new Raw(parts.reduce((out, p, i) => out + put(vals[i - 1]) + p));

/* ---------- Gorakhpur time ---------- */
export function now(ms = Date.now()) {
  const iso = new Date(ms + 5.5 * 3600e3).toISOString();
  return { day: iso.slice(0, 10), time: iso.slice(11, 16), week: (new Date(iso).getUTCDay() + 6) % 7, year: +iso.slice(0, 4) };
}
export const daysAgo = (n) => now(Date.now() - n * 864e5).day;

export const clock = (t) => {
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''} ${h < 12 ? 'am' : 'pm'}`;
};
export const sessions = (d) => [[d.m_from, d.m_to], [d.e_from, d.e_to]].filter(([a, b]) => a && b);
export const sessionText = (d) => sessions(d).map(([a, b]) => `${clock(a)} – ${clock(b)}`).join(', ');
export const dayList = (days) => days === '1111111' ? 'Every day' : DAYS.filter((_, i) => days[i] === '1').join(', ');

export function openState(d, t = now()) {
  if (!sessions(d).length) return { open: false, text: 'Call to ask timing' };
  if (d.days[t.week] !== '1') return { open: false, text: 'Closed today' };
  for (const [a, b] of sessions(d)) {
    if (t.time >= a && t.time < b) return { open: true, text: `Open now, till ${clock(b)}` };
    if (t.time < a) return { open: false, text: `Opens today at ${clock(a)}` };
  }
  return { open: false, text: 'Closed for today' };
}

/* ---------- search ---------- */
const FILLER = new Set('dr doctor doctors in at near me best top good gorakhpur ka ke ki ko the for of and specialist clinic hospital number contact list road डॉक्टर के का की गोरखपुर में'.split(' '));
export const clean = (s) => String(s || '').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim().slice(0, 60);

function pick(text, table) {
  const words = Object.entries(table).flatMap(([k, v]) => v.words.map((w) => [k, w])).sort((a, b) => b[1].length - a[1].length);
  for (const [k, w] of words) if (` ${text} `.includes(` ${w} `)) return [k, ` ${text} `.replace(` ${w} `, ' ').trim()];
  // unfinished words, such as "denti" or "cardio"
  for (const tok of text.split(' ')) if (tok.length >= 4 && !FILLER.has(tok)) {
    const hit = words.find(([, w]) => w.startsWith(tok));
    if (hit) return [hit[0], text.replace(tok, '').trim()];
  }
  return ['', text];
}

export function search(all, { q = '', type = '', area = '', open = false }) {
  const text = clean(q);
  const match = (t, a, rest) => {
    const toks = rest.split(' ').filter((w) => w && !FILLER.has(w));
    return all.filter((d) => (!t || d.specialty === t) && (!a || d.area === a) && (!open || openState(d).open)
      && toks.every((w) => clean2(`${d.name} ${d.clinic} ${d.qualification} ${d.address}`).includes(w)));
  };
  // A doctor or clinic name comes first, so a name is never mistaken for a type.
  if (text.split(' ').some((w) => w && !FILLER.has(w))) {
    const byName = match(type, area, text);
    if (byName.length) return { type, area, list: byName };
  }
  let t = type, a = area, rest = text;
  if (!a) [a, rest] = pick(rest, AREAS);
  if (!t) [t, rest] = pick(rest, TYPES);
  return { type: t, area: a, list: match(t, a, rest) };
}
const clean2 = (s) => s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ');

/* ---------- reading the doctor form ---------- */
export function phoneOf(s) {
  let n = String(s || '').replace(/\D/g, '');
  if (n.length === 12 && n.startsWith('91')) n = n.slice(2);
  if (n.length === 11 && n.startsWith('0')) n = n.slice(1);
  return /^([6-9]\d{9}|551\d{7})$/.test(n) ? n : '';
}
export function pinOf(s) {
  const m = String(s || '').match(/!3d(-?[\d.]+)!4d(-?[\d.]+)/) || String(s || '').match(/(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/);
  const lat = m && +m[1], lng = m && +m[2];
  return m && lat > 26.2 && lat < 27.4 && lng > 82.8 && lng < 84 ? [lat, lng] : null;
}
export const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'doctor';

export function readDoctor(f) {
  const get = (k, max = 120) => String(f.get(k) || '').trim().slice(0, max);
  const errors = [], year = now().year;
  const num = (k, lo, hi, label) => {
    if (!get(k)) return null;
    const n = Number(get(k));
    if (!Number.isInteger(n) || n < lo || n > hi) { errors.push(`${label} must be between ${lo} and ${hi}.`); return null; }
    return n;
  };
  const d = {
    name: get('name', 80), specialty: get('specialty'), qualification: get('qualification'), reg_no: get('reg_no', 40),
    fee: num('fee', 0, 20000, 'Fee'), clinic: get('clinic'), area: get('area'), address: get('address', 200),
    phone: phoneOf(get('phone')), whatsapp: phoneOf(get('whatsapp')), lat: null, lng: null,
    days: DAYS.map((_, i) => (f.get('day' + i) ? '1' : '0')).join(''),
    m_from: get('m_from'), m_to: get('m_to'), e_from: get('e_from'), e_to: get('e_to'),
  };
  const exp = num('experience', 0, 70, 'Experience');
  d.start_year = exp == null ? null : year - exp;
  if (d.name.length < 3) errors.push('Write the doctor’s name.');
  if (!Object.hasOwn(TYPES, d.specialty)) errors.push('Choose a doctor type.');
  if (!Object.hasOwn(AREAS, d.area)) errors.push('Choose an area.');
  if (!d.address) errors.push('Write the clinic address.');
  if (!d.phone) errors.push('Write a 10-digit clinic number, or a Gorakhpur landline with 0551.');
  if (get('whatsapp') && !/^[6-9]/.test(d.whatsapp)) errors.push('WhatsApp must be a 10-digit mobile number.');
  if (get('pin')) {
    const p = pinOf(get('pin', 2000));
    if (p) [d.lat, d.lng] = p; else errors.push('Map pin not understood. Paste it like 26.7606, 83.3732 (it must be near Gorakhpur).');
  }
  for (const [a, b, label] of [['m_from', 'm_to', 'First'], ['e_from', 'e_to', 'Second']]) {
    if (!d[a] && !d[b]) continue;
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(d[a]) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(d[b]) || d[a] >= d[b]) errors.push(`${label} timing needs a start time and a later end time.`);
  }
  if (!sessions(d).length) errors.push('Write at least one consulting time.');
  if (!d.days.includes('1')) errors.push('Tick at least one day.');
  return { d, errors };
}

/* ---------- secrets ---------- */
export async function hmac(key, text) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const b = await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(text));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
export function same(a, b) {
  if (a.length !== b.length) return false;
  let x = 0;
  for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}
