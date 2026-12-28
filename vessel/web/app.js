/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/* Vessel: the part that runs on a member's own device.

   Everything is sealed here before it leaves and opened here after it
   arrives.  The server only carries it, and this device does not take the
   server's word for anything that matters:

   - every key reaches this device sealed by a person, never by the server;
   - a conversation has its own key, made by one of its people for a stated
     set of people, and that set is what is shown;
   - every message carries, for each reader, a mark only its author and that
     reader could have made;
   - no message is taken in twice, and a hole in a conversation shows once a
     later message names what is missing;
   - the server cannot take this device back to a key with a lower number than
     the one it remembers.

   What the server can do all the same is told in README.md, under "What it
   cannot do". */
'use strict';

const F = Formation;
const $ = (id) => document.getElementById(id);
const enc = new TextEncoder();
const dec = new TextDecoder('utf-8', { fatal: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function el(tag, props, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (k === 'on') for (const [ev, fn] of Object.entries(v)) n.addEventListener(ev, fn);
    else if (k === 'text') n.textContent = v;
    else if (k === 'cls') n.className = v;
    else n.setAttribute(k, v);
  }
  n.append(...kids);
  return n;
}

const V = {
  hello: null,
  session: null,
  key: null,            // the key string, as held by this member
  id: null,
  origin: null,         // the origin, if this member began the vessel
  seed: null,           // this member's own seed
  own: null,            // opens what the one who began the vessel sealed for this member
  rev: 0,
  state: null,
  pairs: new Map(),     // another member -> the key the two of us share
  names: new Map(),
  convs: new Map(),
  pins: {},             // conversation -> the number of the newest key this device has accepted
  busy: new Set(),
  open: null,
  stale: true,          // the open conversation needs drawing again
};

/* ---- asking the server ------------------------------------------------ */

async function api(path, body, opts = {}) {
  const headers = {};
  if (V.session) headers['X-Vessel-Session'] = V.session;
  const init = { method: opts.method || (body === undefined ? 'GET' : 'POST'), headers, cache: 'no-store' };
  if (body instanceof Uint8Array) {
    headers['Content-Type'] = 'application/octet-stream';
    init.body = body;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  let r;
  try {
    r = await fetch(path, init);
  } catch (err) {
    throw Object.assign(new Error('The vessel cannot be reached.'), { code: 0 });
  }
  if (r.ok && opts.raw) return new Uint8Array(await r.arrayBuffer());
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(sentence(data.error || 'the vessel did not answer')), { code: r.status });
  return data;
}

const sentence = (s) => s.charAt(0).toUpperCase() + s.slice(1) + (/[.!?]$/.test(s) ? '' : '.');
const hostile = (text) => Object.assign(new Error(text), { hostile: true });

/* ---- keys: made from the origin, or made new by a person --------------- */

const memberSeed = (origin, id) => F.derive(origin, 'member:' + id);
const accessOf = (seed) => F.derive(seed, 'access');
const ownOf = (seed) => F.derive(seed, 'own');
const pairFrom = (origin, a, b) => F.derive(origin, 'pair:' + [a, b].sort().join(':'));
const keyString = (kind, id, secret) => `vessel.${kind}.${id}.${F.hex(secret)}`;
const isId = (v) => typeof v === 'string' && /^[0-9a-f]{16}$/.test(v);

function parseKey(str) {
  const m = /^vessel\.([om])\.([0-9a-f]{16})\.([0-9a-f]{112})$/.exec(String(str).replace(/\s+/g, '').toLowerCase());
  if (!m) return null;
  return { owner: m[1] === 'o', id: m[2], secret: F.unhex(m[3]) };
}

function pairWith(id) {
  const k = V.pairs.get(id);
  if (!k) throw new Error('This device was never introduced to that person.');
  return k;
}

/* An introduction: the key two members share, and the name of the one
   introduced.  Only the one who began the vessel can make one. */
function makeIntro(ownKey, to, about, pair, name) {
  const n = enc.encode(name), plain = new Uint8Array(56 + n.length);
  plain.set(pair);
  plain.set(n, 56);
  return F.hex(F.seal(ownKey, `i|${to}|${about}`, plain));
}

const scopeKey = (conv, gen, giver, to, set) => `c|${conv}|${gen}|${giver}|${to}|${set.join(',')}`;
const scopeOld = (conv, gen, giver, to) => `h|${conv}|${gen}|${giver}|${to}`;
const titleKey = (k) => F.derive(k, 'title');
const fileKey = (k, id) => F.derive(k, 'file:' + id);
function wordsKey(g) {
  if (!g.words) g.words = F.derive(g.key, 'messages');
  return g.words;
}

/* The mark an author makes for one reader: only the two of them hold the key. */
const witness = (pair, sealedHex) => F.derive(pair, 'witness:' + sealedHex.slice(0, 56) + sealedHex.slice(-56), 28);

const sealText = (key, scope, text) => F.hex(F.seal(key, scope, enc.encode(text)));
function openText(key, scope, hex) {
  try {
    return dec.decode(F.unseal(key, scope, F.unhex(hex)));
  } catch (err) {
    return null;
  }
}

/* ---- what this device remembers --------------------------------------- */

function note(id, text) { $(id).textContent = text || ''; }

function stored() {
  try { return sessionStorage.getItem('vessel.key') || localStorage.getItem('vessel.key'); } catch (e) { return null; }
}
function store(key, keep) {
  try {
    sessionStorage.setItem('vessel.key', key);
    if (keep) localStorage.setItem('vessel.key', key); else localStorage.removeItem('vessel.key');
  } catch (e) { /* the key then lives only in this page */ }
}
function forget() {
  try { sessionStorage.removeItem('vessel.key'); localStorage.removeItem('vessel.key'); } catch (e) { /* nothing kept */ }
}

/* The number of the newest key of each conversation that this device has
   accepted.  The server may not take it back to a lower one.  The key itself
   is not remembered, and applyState compares the newest key only with the one
   before it, as the server hands out both.  So another key with the same
   number is taken, and so are two new ones at once. */
function readPins() {
  let kept = {};
  try {
    const p = JSON.parse(sessionStorage.getItem('vessel.pins') || localStorage.getItem('vessel.pins') || '{}');
    if (p && p.id === V.id && p.gens && typeof p.gens === 'object') kept = p.gens;
  } catch (e) { /* then only what this page has seen */ }
  for (const [conv, gen] of Object.entries(kept)) if (Number.isInteger(gen) && !(V.pins[conv] >= gen)) V.pins[conv] = gen;
  return V.pins;
}
function writePins() {
  try {
    const s = JSON.stringify({ id: V.id, gens: V.pins });
    sessionStorage.setItem('vessel.pins', s);
    if (localStorage.getItem('vessel.key')) localStorage.setItem('vessel.pins', s);
  } catch (e) { /* then it is remembered only while this page is open */ }
}

/* ---- the gate --------------------------------------------------------- */

async function showGate(text) {
  V.session = null;
  $('space').hidden = true;
  $('gate').hidden = false;
  note('gate-note', text);
  try {
    V.hello = await api('/api/hello');
  } catch (err) {
    note('gate-note', err.message);
    return;
  }
  $('begin').hidden = V.hello.begun;
  $('enter').hidden = !V.hello.begun;
}

function clearHeld() {
  V.pairs.clear(); V.names.clear(); V.convs.clear(); V.busy.clear();
  V.pins = {};
}

async function enterWith(keyStr, keep) {
  const k = parseKey(keyStr);
  if (!k) throw new Error('That is not a key of this vessel.');
  const seed = k.owner ? memberSeed(k.secret, k.id) : k.secret;
  const r = await api('/api/enter', { id: k.id, access: F.hex(accessOf(seed)) });
  clearHeld();
  Object.assign(V, {
    session: r.session, key: keyStr.replace(/\s+/g, '').toLowerCase(), id: k.id,
    origin: k.owner ? k.secret : null, seed, own: ownOf(seed), rev: 0, state: null, open: null, stale: true,
  });
  store(V.key, keep);
  $('gate').hidden = true;
  $('space').hidden = false;
  $('enter-key').value = '';
  try {
    apply(await api('/api/sync?rev=0'));
  } catch (err) {
    if (err.hostile) return standDown(err.message);
    throw err;
  }
  loop(r.session);
}

function lockLocal(text) {
  forget();
  Object.assign(V, { session: null, key: null, id: null, origin: null, seed: null, own: null, state: null, open: null });
  clearHeld();
  for (const d of document.querySelectorAll('dialog[open]')) d.close();
  showGate(text);
}

/* The server handed over something it should not have.  Stop, keep the key,
   accept nothing. */
function standDown(text) {
  V.session = null;
  for (const d of document.querySelectorAll('dialog[open]')) d.close();
  showGate(text);
}

$('begin').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  note('gate-note', '');
  const name = $('begin-name').value.trim();
  if (!name) return;
  try {
    const origin = F.newKey();                  // made by chance; the keys of all members come from it
    const id = F.hex(F.randomBytes(8));
    const seed = memberSeed(origin, id);
    await api('/api/begin', {
      code: $('begin-code').value.trim(), id,
      verify: F.hex(F.form(accessOf(seed))),
      intro: makeIntro(ownOf(seed), id, id, pairFrom(origin, id, id), name),
    });
    const key = keyString('o', id, origin);
    $('begin-code').value = '';
    await showKey('The origin of this vessel',
      'This is the origin. The keys of all members are formed from it. Keep it yourself, somewhere that is yours. It is shown once, and it cannot be recovered.', key);
    await enterWith(key, false);
  } catch (err) {
    note('gate-note', err.message);
  }
});

$('enter').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  note('gate-note', '');
  try {
    await enterWith($('enter-key').value, $('enter-keep').checked);
  } catch (err) {
    note('gate-note', err.message);
  }
});

$('lock').addEventListener('click', async () => {
  try { await api('/api/out', {}); } catch (e) { /* locked here all the same */ }
  lockLocal('');
});

/* ---- staying in step with the server ---------------------------------- */

async function loop(session) {
  let failed = 0;
  while (V.session === session) {
    try {
      const r = await api(`/api/sync?rev=${V.rev}&wait=1`);
      if (V.session !== session) return;
      apply(r);
      failed = 0;
    } catch (err) {
      if (V.session !== session) return;
      if (err.hostile) return standDown(err.message);
      if (err.code === 401) {
        // the server forgot the session (a restart, or this member was released)
        try {
          const r = await api('/api/enter', { id: V.id, access: F.hex(accessOf(V.seed)) });
          V.session = session = r.session;
          continue;
        } catch (again) {
          if (again.code === 403) return lockLocal('This key no longer opens the vessel.');
        }
      }
      failed += 1;
      await sleep(Math.min(30000, 500 * 2 ** failed));
    }
  }
}

async function pull() {
  try {
    apply(await api(`/api/sync?rev=${V.rev}`));
  } catch (err) {
    if (err.hostile) standDown(err.message);
    throw err;
  }
}

function apply(r) {
  if (r.state) applyState(r.state);
  for (const m of r.messages) takeMessage(m, true);
  V.rev = Math.max(V.rev, r.rev);
  draw();
}

const sortedIds = (set) => Array.isArray(set) && set.length > 0 && set.every(isId)
  && set.every((id, i) => i === 0 || set[i - 1] < id);

function applyState(st) {
  if (!st || st.me !== V.id || !Array.isArray(st.conversations) || !Array.isArray(st.intros) || !Array.isArray(st.members)) {
    throw hostile('The server handed over something that is not the state of this vessel.');
  }
  const pins = readPins();
  for (const c of st.conversations) {
    if (pins[c.id] > c.gen) throw hostile('The server presented an older key for a conversation than this device has already accepted. Nothing from it was accepted.');
  }
  V.state = st;

  // introductions: the key shared with each other member, and their name
  for (const i of st.intros) {
    if (V.pairs.has(i.about)) continue;
    try {
      const plain = F.unseal(V.own, `i|${V.id}|${i.about}`, F.unhex(i.sealed));
      if (plain.length < 56) continue;
      V.pairs.set(i.about, plain.slice(0, 56));
      V.names.set(i.about, dec.decode(plain.subarray(56)));
    } catch (err) { /* an introduction that does not close is not one */ }
  }

  const seen = new Set();
  for (const c of st.conversations) {
    seen.add(c.id);
    let rec = V.convs.get(c.id);
    if (!rec) {
      rec = { info: c, title: null, gens: new Map(), cur: -1, blocked: '', loaded: false, messages: new Map(), unread: false,
        moments: new Map(), lastId: 0, lastGen: 0, lastMoment: '' };
      V.convs.set(c.id, rec);
    }
    rec.info = c;
    const handed = new Set();
    for (const k of Array.isArray(c.keys) ? c.keys : []) {
      if (!Number.isInteger(k.gen) || typeof k.sealed !== 'string') continue;
      handed.add(k.gen);
      const had = rec.gens.get(k.gen);
      if (had && had.sealed === k.sealed) continue;          // already opened, unchanged
      rec.gens.delete(k.gen);
      const pair = V.pairs.get(k.giver);
      if (!pair) continue;
      try {
        if (k.kind === 'g') {
          // a key made for a stated set of people; the set is part of what is sealed
          if (!sortedIds(k.members) || !k.members.includes(V.id) || !k.members.includes(k.giver)) continue;
          const key = F.unseal(pair, scopeKey(c.id, k.gen, k.giver, V.id, k.members), F.unhex(k.sealed));
          if (key.length === 56) rec.gens.set(k.gen, { key, set: k.members, giver: k.giver, kind: 'g', sealed: k.sealed });
        } else {
          // an earlier key, handed on by whoever added this member, for reading back
          const key = F.unseal(pair, scopeOld(c.id, k.gen, k.giver, V.id), F.unhex(k.sealed));
          if (key.length === 56) rec.gens.set(k.gen, { key, set: null, giver: k.giver, kind: 'h', sealed: k.sealed });
        }
      } catch (err) { /* a key that does not close is not a key */ }
    }
    for (const gen of [...rec.gens.keys()]) if (!handed.has(gen)) rec.gens.delete(gen);
    // Was the newest key given to this device by someone who was in the conversation?
    const now = rec.gens.get(c.gen), before = rec.gens.get(c.gen - 1);
    let ok = !!now && now.kind === 'g';
    if (ok && c.gen > 0) ok = !!before && (before.kind === 'g' ? before.set.includes(now.giver) : before.giver === now.giver);
    rec.cur = ok ? c.gen : -1;
    rec.blocked = ok ? '' : 'The key of this conversation was not given to this device by anyone who was in it. Nothing can be written here.';
    if (ok) pins[c.id] = c.gen;
    const first = rec.gens.get(0);
    rec.title = first ? openText(titleKey(first.key), 't|' + c.id, c.title) : null;
  }
  for (const id of [...V.convs.keys()]) if (!seen.has(id)) V.convs.delete(id);
  if (V.open && !V.convs.has(V.open)) V.open = null;
  writePins();
  V.stale = true;

  // someone has gone out of a conversation: those who stay make a new key
  for (const [id, rec] of V.convs) {
    if (needsNewKey(rec)) setTimeout(() => { const r = V.convs.get(id); if (r && needsNewKey(r)) newKey(id).catch(() => {}); }, Math.random() * 600);
  }
  if ($('people').open) drawPeople();
}

/* The people a conversation's key was made for.  This, and not the server's
   list, is what is shown. */
function peopleOf(rec) {
  return rec.cur >= 0 ? rec.gens.get(rec.cur).set : [];
}

function needsNewKey(rec) {
  if (rec.cur < 0) return false;
  return rec.info.rekey_due || peopleOf(rec).some((id) => !rec.info.members.includes(id));
}

/* Make a new key for a conversation: for those of its people who are still in
   it, and for anyone being added.  Those added are also handed the earlier
   keys, so that they can read back. */
async function newKey(id, add = []) {
  const rec = V.convs.get(id);
  if (!rec || rec.cur < 0 || V.busy.has(id)) return;
  V.busy.add(id);
  try {
    const set = [...new Set([...peopleOf(rec).filter((m) => rec.info.members.includes(m)), ...add])].sort();
    if (!set.includes(V.id)) return;
    const gen = rec.cur + 1, key = F.newKey(), keys = {}, history = {};
    for (const m of set) keys[m] = F.hex(F.seal(pairWith(m), scopeKey(id, gen, V.id, m, set), key));
    for (const m of add) {
      history[m] = {};
      for (let g = 0; g < gen; g++) {
        const old = rec.gens.get(g);
        if (!old) throw new Error('This device does not hold every earlier key of this conversation, so it cannot add anyone.');
        history[m][g] = F.hex(F.seal(pairWith(m), scopeOld(id, g, V.id, m), old.key));
      }
    }
    await api('/api/conversations/rekey', { conv: id, gen, members: set, keys, history });
  } finally {
    V.busy.delete(id);
  }
}

/* Open one message, and say whether its author is who the server says. */
function readMessage(rec, m) {
  const g = rec.gens.get(m.gen);
  if (!g) return { body: null, author: '' };
  let body;
  try {
    body = JSON.parse(dec.decode(F.unseal(wordsKey(g), `m|${m.conv}|${m.gen}|${m.author}|${m.kind}`, F.unhex(m.sealed))));
  } catch (err) {
    return { body: null, author: '' };
  }
  if (!body || typeof body !== 'object') return { body: null, author: '' };
  if (g.set && !g.set.includes(m.author)) return { body: null, author: 'forged' };
  const pair = V.pairs.get(m.author), given = m.witness && m.witness[V.id];
  if (!pair || typeof given !== 'string') {
    // Someone this key was made for is always given a mark by a true author.
    // Only one who was added later, and is reading back, has none.
    return g.kind === 'g' ? { body: null, author: 'forged' } : { body, author: 'unconfirmed' };
  }
  let same = false;
  try { same = F.same(F.unhex(given), witness(pair, m.sealed)); } catch (err) { /* not a mark at all */ }
  return same ? { body, author: 'confirmed' } : { body: null, author: 'forged' };
}

/* Take one message into a conversation.  The server cannot read or make a
   sealed message, but it could show one twice, show them out of order, or
   leave one out.  So: no moment is taken in twice; nothing is taken in behind
   what is already here, or under an older key than what is already here; and
   every message names the one its author last saw, so a hole shows, unless no
   later message names what is missing. */
function admit(rec, m) {
  const have = rec.messages.get(m.id);
  if (have) {
    if (m.deleted && !have.deleted) { have.deleted = true; have.body = null; return true; }
    return false;
  }
  const moment = String(m.sealed || '').slice(0, 56);
  const one = { ...m, body: null, refused: null, gap: false, unconfirmed: false };
  if (moment.length !== 56) one.refused = 'unreadable';
  else if (m.id <= rec.lastId || m.gen < rec.lastGen) one.refused = 'order';
  else if (rec.moments.has(moment)) one.refused = 'repeat';
  else {
    if (!m.deleted) {
      const read = readMessage(rec, m);
      if (read.author === 'forged') one.refused = 'forged';
      one.body = read.body;
      one.unconfirmed = read.author === 'unconfirmed';
      if (one.body && one.body.p && !rec.moments.has(String(one.body.p))) one.gap = true;
    }
    if (m.deleted || one.body) {
      rec.moments.set(moment, m.id);
      rec.lastId = m.id; rec.lastGen = m.gen; rec.lastMoment = moment;
    }
  }
  rec.messages.set(m.id, one);
  return true;
}

function takeMessage(m, live) {
  const rec = V.convs.get(m.conv);
  if (!rec) return;
  if (!rec.loaded) {
    if (live && !m.deleted && m.author !== V.id) rec.unread = true;
    return;
  }
  if (!admit(rec, m)) return;
  if (V.open === m.conv) V.stale = true;
  else if (live && !m.deleted && m.author !== V.id) rec.unread = true;
}

/* ---- drawing ---------------------------------------------------------- */

const nameOf = (id) => (id === V.id ? 'You' : V.names.get(id) || 'Someone');

function titleOf(rec) {
  if (rec.title) return rec.title;
  const others = peopleOf(rec).filter((id) => id !== V.id).map(nameOf);
  return others.length ? others.join(', ') : (rec.cur >= 0 ? 'Kept for myself' : 'A conversation');
}

function draw() {
  if (!V.state) return;
  $('me-name').textContent = V.names.get(V.id) || '';
  const list = $('convs');
  list.replaceChildren();
  for (const [id, rec] of V.convs) {
    const b = el('button', { type: 'button', on: { click: () => openConv(id) } }, el('span', { text: titleOf(rec) }));
    if (id === V.open) b.setAttribute('aria-current', 'true');
    if (rec.unread) b.append(el('span', { cls: 'dot', title: 'New' }));
    list.append(el('li', null, b));
  }
  if (!V.convs.size) list.append(el('li', { cls: 'none soft', text: 'No conversations yet.' }));
  if (V.stale) drawRoom();
}

function when(at) {
  return new Date(at * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
function dayOf(at) {
  return new Date(at * 1000).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}
function sizeOf(n) {
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
  return (n / 1024 / 1024).toFixed(1) + ' MB';
}
/* When a message was written, by its author's own clock, sealed inside it. */
const timeOf = (m) => (m.body && Number.isFinite(m.body.at) && m.body.at > 0 ? m.body.at : m.at);

const REFUSED = {
  repeat: 'A repeat of an earlier message. Refused.',
  order: 'This arrived out of its place. Refused.',
  forged: 'This does not come from the one it is put down to. Refused.',
};

function drawRoom() {
  V.stale = false;
  const rec = V.open && V.convs.get(V.open);
  $('space').classList.toggle('in-room', !!rec);
  for (const id of ['room-head', 'messages', 'composer']) $(id).hidden = !rec;
  $('empty').hidden = !!rec;
  if (!rec) return;
  $('room-title').textContent = titleOf(rec);
  $('room-members').textContent = peopleOf(rec).map(nameOf).join(', ');
  for (const id of ['text', 'attach', 'room-add']) $(id).disabled = rec.cur < 0;
  $('composer').querySelector('button.primary').disabled = rec.cur < 0;
  if (rec.blocked) note('room-note', rec.blocked);
  const box = $('messages');
  const atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
  box.replaceChildren();
  let day = '';
  const isOwner = V.state.members.some((m) => m.id === V.id && m.owner);
  for (const m of [...rec.messages.values()].sort((a, b) => a.id - b.id)) {
    const d = dayOf(timeOf(m));
    if (d !== day) { day = d; box.append(el('li', { cls: 'day', text: d })); }
    if (m.gap) box.append(el('li', { cls: 'day warn', text: 'Something before this is missing.' }));
    if (m.deleted) { box.append(el('li', { cls: 'day', text: 'A message was removed here.' })); continue; }
    const who = el('div', { cls: 'who' }, nameOf(m.author), el('span', { cls: 'when', text: when(timeOf(m)) }));
    if (m.unconfirmed) who.append(el('span', { cls: 'when', text: 'author not confirmed' }));
    if ((m.author === V.id || isOwner) && !m.refused) {
      who.append(el('button', { type: 'button', cls: 'link remove', text: 'Remove', on: { click: () => removeMessage(m.id) } }));
    }
    const li = el('li', null, who);
    if (REFUSED[m.refused]) li.append(el('div', { cls: 'body lost', text: REFUSED[m.refused] }));
    else if (!m.body) li.append(el('div', { cls: 'body lost', text: 'This could not be opened.' }));
    else if (m.kind === 'file') li.append(fileLine(m));
    else li.append(el('div', { cls: 'body', text: String(m.body.t || '') }));
    box.append(li);
  }
  if (!rec.messages.size) box.append(el('li', { cls: 'soft', text: 'Nothing here yet.' }));
  if (atEnd || V.jump) box.scrollTop = box.scrollHeight;
  V.jump = false;
}

function fileLine(m) {
  const b = m.body;
  const save = el('button', { type: 'button', cls: 'link', text: 'Save' });
  save.addEventListener('click', () => saveFile(m, save));
  return el('div', { cls: 'file' }, el('span', { text: String(b.name || 'file') }),
    el('span', { cls: 'soft', text: sizeOf(Number(b.size) || 0) }), save);
}

async function openConv(id) {
  const rec = V.convs.get(id);
  if (!rec) return;
  V.open = id;
  rec.unread = false;
  V.stale = V.jump = true;
  note('room-note', '');
  draw();
  if (!rec.loaded) {
    try {
      const r = await api('/api/messages?conv=' + id);
      for (const m of r.messages.sort((a, b) => a.id - b.id)) admit(rec, m);
      rec.loaded = true;
      V.stale = V.jump = true;
      draw();
    } catch (err) {
      note('room-note', err.message);
    }
  }
  if (matchMedia('(min-width: 721px)').matches && rec.cur >= 0) $('text').focus();
}

$('back').addEventListener('click', () => { V.open = null; V.stale = true; draw(); });

/* ---- writing ---------------------------------------------------------- */

async function sendSealed(id, kind, body, extra) {
  for (let tries = 0; tries < 4; tries++) {
    const rec = V.convs.get(id);
    if (!rec) throw new Error('This conversation is no longer here.');
    if (rec.cur < 0) throw new Error(rec.blocked);
    try {
      if (needsNewKey(rec)) {                    // someone has gone: a new key first
        await newKey(id);
        await pull();
        continue;
      }
      const gen = rec.cur, g = rec.gens.get(gen);
      const said = JSON.stringify({ ...body, p: rec.lastMoment, at: Math.floor(Date.now() / 1000) });
      const sealed = sealText(wordsKey(g), `m|${id}|${gen}|${V.id}|${kind}`, said), marks = {};
      for (const m of g.set) marks[m] = F.hex(witness(pairWith(m), sealed));
      return await api('/api/messages', { conv: id, gen, kind, sealed, witness: marks, ...extra });
    } catch (err) {
      if (err.code !== 409) throw err;
      await pull();                              // the conversation moved on
    }
  }
  throw new Error('The conversation kept changing. Try again.');
}

$('composer').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const box = $('text'), text = box.value;
  if (!text.trim() || !V.open) return;
  note('room-note', '');
  box.value = '';
  grow();
  V.jump = true;
  try {
    await sendSealed(V.open, 'text', { t: text });
  } catch (err) {
    box.value = text;
    note('room-note', err.message);
  }
});

function grow() {
  const box = $('text');
  box.style.height = 'auto';
  box.style.height = Math.min(box.scrollHeight, 144) + 'px';
}
$('text').addEventListener('input', grow);
$('text').addEventListener('keydown', (ev) => {
  if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) {
    ev.preventDefault();
    $('composer').requestSubmit();
  }
});

async function removeMessage(id) {
  try { await api('/api/messages/delete', { id }); } catch (err) { note('room-note', err.message); }
}

/* ---- files ------------------------------------------------------------ */

$('attach').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', async () => {
  const file = $('file').files[0], conv = V.open, rec = V.convs.get(conv);
  $('file').value = '';
  if (!file || !rec || rec.cur < 0) return;
  if (file.size > V.hello.max_file) return note('room-note', `That file is larger than the vessel takes (${sizeOf(V.hello.max_file)}).`);
  const size = V.hello.chunk, chunks = Math.max(1, Math.ceil(file.size / size));
  $('attach').disabled = true;
  try {
    const gen = rec.cur;
    const { id } = await api('/api/files', { conv, size: file.size, chunks });
    const key = fileKey(rec.gens.get(gen).key, id), closures = new Uint8Array(28 * chunks);
    for (let i = 0; i < chunks; i++) {
      const plain = new Uint8Array(await file.slice(i * size, (i + 1) * size).arrayBuffer());
      const sealed = F.seal(key, `f|${id}|${i}|${chunks}`, plain);
      closures.set(sealed.subarray(sealed.length - 28), 28 * i);
      await api(`/api/files/${id}/${i}`, sealed, { method: 'PUT' });
      note('room-note', `Sealing ${file.name}: ${Math.round(((i + 1) / chunks) * 100)}%`);
    }
    V.jump = true;
    // the message names a mark of every piece, so the pieces cannot be exchanged for others
    await sendSealed(conv, 'file', { name: file.name, size: file.size, chunks, file: id, g: gen, m: F.hex(F.form(closures, 28)) }, { file: id });
    note('room-note', '');
  } catch (err) {
    note('room-note', err.message);
  } finally {
    $('attach').disabled = false;
  }
});

async function saveFile(m, button) {
  const b = m.body, rec = V.convs.get(m.conv);
  button.disabled = true;
  try {
    const g = rec && Number.isInteger(b.g) ? rec.gens.get(b.g) : null;
    if (!g || !isId(b.file) || !Number.isInteger(b.chunks) || b.chunks < 1) throw new Error('This could not be opened.');
    const key = fileKey(g.key, b.file), closures = new Uint8Array(28 * b.chunks);
    const parts = [];
    for (let i = 0; i < b.chunks; i++) {
      const sealed = await api(`/api/files/${b.file}/${i}`, undefined, { raw: true });
      parts.push(F.unseal(key, `f|${b.file}|${i}|${b.chunks}`, sealed));
      closures.set(sealed.subarray(sealed.length - 28), 28 * i);
      button.textContent = `Opening ${Math.round(((i + 1) / b.chunks) * 100)}%`;
    }
    let whole = false;
    try { whole = F.same(F.unhex(String(b.m)), F.form(closures, 28)); } catch (err) { /* no mark at all */ }
    if (!whole) throw new F.Unclosed('these are not the pieces its author sealed');
    const url = URL.createObjectURL(new Blob(parts, { type: 'application/octet-stream' }));
    const a = el('a', { href: url, download: String(b.name || 'file') });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    button.textContent = 'Save';
  } catch (err) {
    button.textContent = err instanceof F.Unclosed ? 'Does not close' : 'Failed';
    note('room-note', err instanceof F.Unclosed ? 'That file was changed or cut, and was refused.' : err.message);
  } finally {
    button.disabled = false;
  }
}

/* ---- conversations ---------------------------------------------------- */

let picking = null;

function pick(mode) {
  picking = mode;
  const rec = mode === 'add' ? V.convs.get(V.open) : null;
  const inIt = rec ? peopleOf(rec) : [];
  $('pick-title').textContent = mode === 'new' ? 'New conversation' : 'Add people';
  $('pick-go').textContent = mode === 'new' ? 'Begin' : 'Add';
  $('pick-name-row').hidden = mode !== 'new';
  $('pick-name').value = '';
  const list = $('pick-list');
  list.replaceChildren();
  const others = V.state.members.filter((m) => m.active && m.id !== V.id && V.pairs.has(m.id) && !inIt.includes(m.id));
  for (const m of others) {
    list.append(el('li', null, el('label', null, el('input', { type: 'checkbox', value: m.id }), V.names.get(m.id) || 'Someone')));
  }
  $('pick-hint').textContent = others.length
    ? (mode === 'new' ? 'Choose who is in it. With no one chosen, it is kept for yourself.' : 'They are given a new key, and the earlier ones so that they can read back.')
    : (mode === 'new' ? 'There is no one else here yet. This one will be kept for yourself.' : 'Everyone is already here.');
  $('pick').showModal();
}

$('new-conv').addEventListener('click', () => pick('new'));
$('room-add').addEventListener('click', () => pick('add'));

$('pick-form').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const chosen = [...$('pick-list').querySelectorAll('input:checked')].map((i) => i.value);
  try {
    if (picking === 'new') {
      const id = F.hex(F.randomBytes(8)), set = [V.id, ...chosen].sort(), key = F.newKey(), keys = {};
      for (const m of set) keys[m] = F.hex(F.seal(pairWith(m), scopeKey(id, 0, V.id, m, set), key));
      await api('/api/conversations', { id, members: set, keys, title: sealText(titleKey(key), 't|' + id, $('pick-name').value.trim()) });
      $('pick').close();
      await pull();
      openConv(id);
    } else {
      if (chosen.length) {
        for (let tries = 0; ; tries++) {
          try {
            await newKey(V.open, chosen);
            break;
          } catch (err) {
            if (err.code !== 409 || tries) throw err;
            await pull();
          }
        }
      }
      $('pick').close();
    }
  } catch (err) {
    $('pick-hint').textContent = err.message;
  }
});

$('room-leave').addEventListener('click', async () => {
  const rec = V.convs.get(V.open);
  if (!rec) return;
  const last = rec.info.members.length === 1;
  if (!confirm(last ? 'Leave this conversation? You are the last one in it, so it and everything in it will be removed.'
    : 'Leave this conversation? Those who stay will make a new key that you are not given.')) return;
  try { await api('/api/conversations/leave', { conv: V.open }); } catch (err) { note('room-note', err.message); }
});

/* ---- people ----------------------------------------------------------- */

let keyDone = null;

function showKey(title, text, key) {
  $('keyshow-title').textContent = title;
  $('keyshow-text').textContent = text;
  $('keyshow-key').value = key;
  $('keyshow-copy').textContent = 'Copy';
  $('keyshow').showModal();
  return new Promise((done) => { keyDone = done; });
}

function keyKept() {
  $('keyshow-key').value = '';
  const done = keyDone;
  keyDone = null;
  if (done) done();
}
$('keyshow').addEventListener('close', keyKept);

$('keyshow-copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText($('keyshow-key').value);
    $('keyshow-copy').textContent = 'Copied';
  } catch (err) {
    $('keyshow-key').select();
  }
});

function drawPeople() {
  const me = V.state.members.find((m) => m.id === V.id);
  const list = $('people-list');
  list.replaceChildren();
  for (const m of V.state.members) {
    if (!m.active) continue;
    const label = (V.names.get(m.id) || 'Someone') + (m.id === V.id ? ' (you)' : '') + (m.owner ? ', began the vessel' : '');
    const row = el('li', null, el('span', { text: label }));
    if (me.owner && !m.owner) {
      row.append(el('span', { cls: 'row' },
        el('button', { type: 'button', cls: 'link', text: 'Key', on: { click: () => memberKey(m) } }),
        el('button', { type: 'button', cls: 'link danger', text: 'Release', on: { click: () => release(m) } })));
    }
    list.append(row);
  }
  $('add-person').hidden = !me.owner || !V.origin;
  $('end-vessel').hidden = !me.owner;
  $('leave-vessel').hidden = me.owner;
}

$('open-people').addEventListener('click', () => { note('people-note', ''); drawPeople(); $('people').showModal(); });

const handOver = 'Give this key to them yourself, by a way you trust. Whoever holds it can enter as them.';

function memberKey(m) {
  showKey('Key for ' + V.names.get(m.id), handOver, keyString('m', m.id, memberSeed(V.origin, m.id)));
}

/* Only the one who holds the origin can bring someone in.  Their key is made
   from it, and they are introduced to everyone and everyone to them. */
async function addMember(name) {
  const id = F.hex(F.randomBytes(8)), seed = memberSeed(V.origin, id), ownNew = ownOf(seed);
  for (let tries = 0; ; tries++) {
    const intros = {}, own = {};
    for (const m of V.state.members) {
      if (!m.active) continue;
      if (!V.names.has(m.id)) throw new Error('This device cannot read the name of everyone here, so it cannot introduce anyone.');
      const pair = pairFrom(V.origin, m.id, id);
      intros[m.id] = makeIntro(ownOf(memberSeed(V.origin, m.id)), m.id, id, pair, name);
      own[m.id] = makeIntro(ownNew, id, m.id, pair, V.names.get(m.id));
    }
    own[id] = makeIntro(ownNew, id, id, pairFrom(V.origin, id, id), name);
    try {
      await api('/api/members', { id, verify: F.hex(F.form(accessOf(seed))), intros, own });
      return keyString('m', id, seed);
    } catch (err) {
      if (err.code !== 409 || tries) throw err;
      await pull();
    }
  }
}

$('add-person').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const name = $('add-name').value.trim();
  if (!name) return;
  note('people-note', '');
  try {
    const key = await addMember(name);
    $('add-name').value = '';
    showKey('Key for ' + name, handOver, key);
  } catch (err) {
    note('people-note', err.message);
  }
});

async function release(m) {
  if (!confirm(`Release ${V.names.get(m.id)}? Their key will stop opening the vessel, and every conversation they were in gets a new key that they are not given. What they have already read, they have read.`)) return;
  try { await api('/api/members/remove', { id: m.id }); } catch (err) { note('people-note', err.message); }
}

$('leave-vessel').addEventListener('click', async () => {
  if (!confirm('Leave the vessel? Your key will stop opening it.')) return;
  try {
    await api('/api/exit', {});
    lockLocal('You have left the vessel.');
  } catch (err) {
    note('people-note', err.message);
  }
});

$('end-vessel').addEventListener('click', async () => {
  if (prompt('End the vessel? Every conversation, file and member is deleted from the store of the server, and Vessel cannot bring them back. Type "end" to end it.') !== 'end') return;
  try {
    await api('/api/end', { confirm: 'end' });
    lockLocal('The vessel has ended.');
  } catch (err) {
    note('people-note', err.message);
  }
});

/* ---- dialogs, and the start ------------------------------------------- */

document.addEventListener('click', (ev) => {
  const t = ev.target.closest('[data-open],[data-close]');
  if (!t) return;
  if (t.dataset.open) return $(t.dataset.open).showModal();
  const d = t.closest('dialog');
  d.close();
  if (d.id === 'keyshow') keyKept();
});

(async () => {
  const key = stored();
  if (key) {
    try {
      let keep = false;
      try { keep = !!localStorage.getItem('vessel.key'); } catch (e) { /* not kept */ }
      V.hello = await api('/api/hello');
      if (V.hello.begun) return await enterWith(key, keep);
    } catch (err) {
      if (err.code === 403) forget();
      return showGate(err.code === 403 ? 'The key kept on this device no longer opens the vessel.' : err.message);
    }
  }
  showGate('');
})();
