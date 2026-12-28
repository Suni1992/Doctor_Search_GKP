import test from 'node:test';
import assert from 'node:assert/strict';
import { search, openState, phoneOf, pinOf, clock, html, readDoctor, now } from '../src/lib.js';

const D = (o) => ({ name: 'Dr. A', specialty: 'dentist', area: 'golghar', clinic: '', qualification: '', address: '', days: '1111110', m_from: '10:00', m_to: '14:00', e_from: '17:00', e_to: '20:00', ...o });
const all = [D({ name: 'Dr. Anita Dental Rao', specialty: 'skin' }), D({}), D({ specialty: 'child', area: 'taramandal' }), D({ name: 'Dr. Hart', specialty: 'heart', clinic: 'City Care' })];
const find = (q, o = {}) => { const r = search(all, { q, ...o }); return [r.type, r.area, r.list.length]; };

test('search understands English, Hinglish and Hindi', () => {
  assert.deepEqual(find('dentist'), ['dentist', '', 1]);
  assert.deepEqual(find('daant ka doctor'), ['dentist', '', 1]);
  assert.deepEqual(find('दांत के डॉक्टर'), ['dentist', '', 1]);
  assert.deepEqual(find('बच्चों के डॉक्टर तारामंडल'), ['child', 'taramandal', 1]);
  assert.deepEqual(find('child specialist in taramandal'), ['child', 'taramandal', 1]);
  assert.deepEqual(find('cardiolog'), ['heart', '', 1]);
});
test('search by name, clinic, empty and unknown words', () => {
  assert.deepEqual(find('hart'), ['', '', 1]);
  assert.deepEqual(find('city care'), ['', '', 1]);
  assert.equal(find('')[2], 4);
  assert.equal(find('zzzz')[2], 0);
  assert.equal(find('best doctor in gorakhpur')[2], 4);
});
test('open state follows Gorakhpur time', () => {
  const at = (time, week = 0) => openState(D({}), { time, week });
  assert.equal(at('09:00').text, 'Opens today at 10 am');
  assert.equal(at('10:00').open, true);
  assert.equal(at('14:00').text, 'Opens today at 5 pm');
  assert.equal(at('20:00').text, 'Closed for today');
  assert.equal(at('11:00', 6).text, 'Closed today');
  assert.deepEqual(now(Date.UTC(2026, 11, 27, 20, 0)), { day: '2026-12-28', time: '01:30', week: 0, year: 2026 });
  assert.equal(clock('00:30'), '12:30 am'); assert.equal(clock('12:00'), '12 pm');
});
test('phone and map pin', () => {
  assert.equal(phoneOf('+91 98765 43210'), '9876543210');
  assert.equal(phoneOf('0551-2345678'), '5512345678');
  assert.equal(phoneOf('12345'), '');
  assert.deepEqual(pinOf('26.7606, 83.3732'), [26.7606, 83.3732]);
  assert.deepEqual(pinOf('https://www.google.com/maps/place/X/@26.70,83.30,17z/data=!3d26.7601!4d83.3701'), [26.7601, 83.3701]);
  assert.equal(pinOf('28.6, 77.2'), null);
});
test('pages escape typed text, forms reject mistakes', () => {
  assert.equal(html`<p>${'<script>"'}</p>`.s, '<p>&lt;script&gt;&quot;</p>');
  assert.ok(readDoctor(new FormData()).errors.length >= 6);
});
