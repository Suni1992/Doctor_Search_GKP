const send = (data) => fetch('/api/track', { method: 'POST', body: JSON.stringify(data), keepalive: true }).catch(() => {});
if (document.body.dataset.track) send(JSON.parse(document.body.dataset.track));

const toast = document.getElementById('toast');
let timer;
function say(text) {
  toast.textContent = text;
  clearTimeout(timer);
  timer = setTimeout(() => { toast.textContent = ''; }, 5000);
}

document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-kind]');
  if (!a) return;
  send({ kind: a.dataset.kind, doctor_id: +a.dataset.id });
  if ('sample' in a.dataset) { e.preventDefault(); say('Sample profile. This button works on real profiles.'); }
});
document.addEventListener('submit', (e) => {
  if (e.target.dataset.confirm && !confirm(e.target.dataset.confirm)) e.preventDefault();
});

// The location is used only here, on the visitor's phone.
const near = document.getElementById('near');
function km(a, b, c, d) {
  const r = Math.PI / 180, x = (d - b) * r * Math.cos((a + c) / 2 * r), y = (c - a) * r;
  return Math.hypot(x, y) * 6371;
}
function findNear() {
  if (!navigator.geolocation) return say('This browser cannot share location. Choose an area instead.');
  near.disabled = true; near.textContent = 'Finding you…';
  navigator.geolocation.getCurrentPosition(({ coords }) => {
    const list = document.querySelector('.cards');
    const cards = list ? [...list.children] : [];
    for (const c of cards) {
      c.dist = c.dataset.lat ? km(coords.latitude, coords.longitude, +c.dataset.lat, +c.dataset.lng) : Infinity;
      if (c.dist < Infinity) c.querySelector('.km').textContent = c.dataset.exact ? `, ${c.dist.toFixed(1)} km` : `, about ${Math.max(1, Math.round(c.dist))} km`;
    }
    list?.append(...cards.sort((a, b) => a.dist - b.dist));
    near.textContent = 'Sorted by distance';
  }, () => {
    near.disabled = false; near.textContent = 'Nearest first';
    say('Location is off. Allow it in the browser, or choose an area.');
  }, { timeout: 10000, maximumAge: 300000 });
}
if (near) {
  near.addEventListener('click', findNear);
  if (new URLSearchParams(location.search).has('near')) findNear();
}
