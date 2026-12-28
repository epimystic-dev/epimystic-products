/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/*
 * A third program judges the first.   node tests/judge.mjs [rounds]
 *
 * Whoever examined Mend wrote this reader, healer and gatherer before opening the program, from the section "How a companion and a
 * piece are built" of the README and from nothing else. It is slow and plain on purpose. Below it, Mend and the judge are given the
 * same damaged files, and have to name the same blocks, heal the same and refuse the same.
 */
import crypto from 'node:crypto'; import { createRequire } from 'node:module';

// ---- the field: polynomials in z, bits as coefficients, reduced by z^16 + z^12 + z^3 + z + 1
const EXP = new Uint16Array(65535 * 2), LOG = new Int32Array(65536).fill(-1);
{
  let v = 1;
  for (let i = 0; i < 65535; i++) {
    if (LOG[v] !== -1) throw new Error('2 does not generate the field: the description would be wrong');
    EXP[i] = v; EXP[i + 65535] = v; LOG[v] = i;
    v <<= 1; if (v & 0x10000) v ^= 0x1100b;
  }
}
const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
const inv = a => { if (!a) throw new Error('division by zero'); return EXP[65535 - LOG[a]]; };
const slowmul = (a, b) => { let r = 0; for (let i = 0; i < 16; i++) if (b >> i & 1) r ^= a << i; for (let i = 31; i >= 16; i--) if (r >>> i & 1) r ^= 0x1100b << (i - 16); return r & 0xffff; };

// add c * row (from) to row (to). 32 bytes hold 16 values: byte j low, byte 16+j high
function addTimes(to, from, c) {
  if (!c) return;
  const lo = new Uint16Array(256), hi = new Uint16Array(256);
  for (let i = 0; i < 256; i++) { lo[i] = mul(i, c); hi[i] = mul(i << 8, c); }
  for (let g = 0; g < from.length; g += 32) for (let j = 0; j < 16; j++) {
    const v = lo[from[g + j]] ^ hi[from[g + 16 + j]];
    to[g + j] ^= v & 255; to[g + 16 + j] ^= v >> 8;
  }
}
const sha = b => crypto.createHash('sha256').update(b).digest();
const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = b => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const markOf = block => { const m = Buffer.alloc(16); m.writeUInt32LE(crc32(block), 0); sha(block).copy(m, 4, 0, 12); return m; };

// interpolation: what stands at places xs -> coefficients d0..d(k-1)
function unshare(xs, rows, size) {
  const k = xs.length, out = Array.from({ length: k }, () => Buffer.alloc(size));
  for (let a = 0; a < k; a++) {
    let poly = [1], below = 1;                                       // product of (X + y)
    for (let b = 0; b < k; b++) if (b !== a) {
      const next = new Array(poly.length + 1).fill(0);
      poly.forEach((c, i) => { next[i + 1] ^= c; next[i] ^= mul(c, xs[b]); });
      poly = next; below = mul(below, xs[a] ^ xs[b]);
    }
    const d = inv(below);
    for (let t = 0; t < k; t++) addTimes(out[t], rows[a], mul(poly[t], d));
  }
  return out;
}

// every place where a right leaf stands (also when bytes were lost or put in)
function leavesOf(buf, letters) {
  const found = [];
  const want = Buffer.from(letters, 'latin1');
  for (let at = buf.indexOf(want); at !== -1; at = buf.indexOf(want, at + 1)) {
    if (at + 96 > buf.length) break;
    const n = []; for (let i = 0; i < 9; i++) n.push(buf.readUInt32LE(at + 56 + 4 * i));
    const long = letters === 'MENDleaf' ? n[7] : 96 + n[5];
    if (long < 96 || at + long > buf.length) continue;
    if (!sha(buf.subarray(at + 40, at + long)).equals(buf.subarray(at + 8, at + 40))) continue;
    found.push({ at, id: buf.toString('hex', at + 40, at + 56), n, bytes: Buffer.from(buf.subarray(at, at + long)) });
  }
  return found;
}

// a companion -> what it knows. Several families of leaves may lie in one file: all are returned
function readCompanion(buf) {
  const by = new Map();
  for (const l of leavesOf(buf, 'MENDleaf')) {
    const [i, M, K, B, k, S, Q, L, version] = l.n;
    if (!by.has(l.id)) by.set(l.id, { id: l.id, M, K, B, k, S, Q, L, version, leaf: new Map() });
    by.get(l.id).leaf.set(i, { block: l.bytes.subarray(96, 96 + B), share: l.bytes.subarray(96 + B, 96 + B + S), at: l.at });
  }
  const out = [];
  for (const c of by.values()) {
    if (c.leaf.size >= c.k) {
      const idx = [...c.leaf.keys()].slice(0, c.k);
      const parts = unshare(idx.map(i => i + 1), idx.map(i => c.leaf.get(i).share), c.S);
      const record = Buffer.concat(parts).subarray(0, c.Q);
      c.recordRight = sha(record).toString('hex', 0, 16) === c.id;
      if (c.recordRight) {
        const J = record.readUInt32LE(0);
        c.text = JSON.parse(record.toString('utf8', 4, 4 + J));
        c.marks = []; for (let b = 0; b < c.K; b++) c.marks.push(record.subarray(4 + J + 16 * b, 4 + J + 16 * b + 16));
        c.shas = c.text.files.map((_, f) => record.subarray(4 + J + 16 * c.K + 32 * f, 4 + J + 16 * c.K + 32 * f + 32));
        c.rest = record.length - (4 + J + 16 * c.K + 32 * c.text.files.length);
      }
    }
    out.push(c);
  }
  return out.sort((a, b) => b.leaf.size - a.leaf.size);
}

// contents: Map path -> Buffer or null (as they lie there now). The row of all files as listed; a file that is
// shorter leaves holes, one that is longer is cut (its end is damage of its own)
function rowOf(c, contents) {
  const total = c.text.files.reduce((s, f) => s + f[1], 0);
  const row = Buffer.alloc(c.K * c.B), there = Buffer.alloc(c.K * c.B, 1);
  let at = 0;
  for (const [p, size] of c.text.files) {
    const b = contents.get(p);
    const n = b ? Math.min(b.length, size) : 0;
    if (b) b.copy(row, at, 0, n);
    if (n < size) there.fill(0, at + n, at + size);
    at += size;
  }
  return { row, there, total };
}
function look(c, contents) {
  const { row } = rowOf(c, contents);
  const bad = [];
  for (let b = 0; b < c.K; b++) if (!markOf(row.subarray(b * c.B, b * c.B + c.B)).equals(c.marks[b])) bad.push(b);
  const lost = []; for (let i = 0; i < c.M; i++) if (!c.leaf.has(i)) lost.push(i);
  const wrongFiles = c.text.files.filter(([p, size], f) => { const b = contents.get(p); return !b || b.length !== size || !sha(b).equals(c.shas[f]); }).map(f => f[0]);
  return { bad, lost, wrongFiles, healable: bad.length + lost.length <= c.M && c.leaf.size >= c.k, whole: !bad.length && !lost.length && !wrongFiles.length };
}
function heal(c, contents) {
  const { row } = rowOf(c, contents), l = look(c, contents);
  if (!l.healable) return null;
  const missing = [...l.lost, ...l.bad.map(b => c.M + b)], gone = new Set(missing);
  if (l.bad.length) {
    const out = missing.map(() => Buffer.alloc(c.B));
    const below = missing.map(e => missing.reduce((p, m) => (m === e ? p : mul(p, e ^ m)), 1));
    for (let n = 0; n < c.M + c.K; n++) if (!gone.has(n)) {
      const v = n < c.M ? c.leaf.get(n).block : row.subarray((n - c.M) * c.B, (n - c.M + 1) * c.B);
      missing.forEach((e, z) => {
        if (e < c.M) return;                                            // a lost leaf: not asked for here
        const over = missing.reduce((p, m) => (m === e ? p : mul(p, n ^ m)), 1);
        addTimes(out[z], v, mul(over, inv(below[z])));
      });
    }
    missing.forEach((e, z) => { if (e >= c.M) out[z].copy(row, (e - c.M) * c.B); });
  }
  const back = new Map(); let at = 0;
  c.text.files.forEach(([p, size], f) => {
    const b = Buffer.from(row.subarray(at, at + size)); at += size;
    if (!sha(b).equals(c.shas[f])) throw new Error('judge: the sum of the whole file does not fit after healing: ' + p);
    back.set(p, b);
  });
  return back;
}
// is the companion exactly what the description says? Every sum closes, every share fits
function sumsClose(c, contents, tries = c.M) {
  if (c.leaf.size !== c.M) return 'leaves are missing';
  const { row } = rowOf(c, contents);
  const pow = new Uint16Array(c.M + c.K).fill(1);
  for (let t = 0; t < tries; t++) {
    const s = Buffer.alloc(c.B);
    for (let n = 0; n < c.M + c.K; n++) {
      addTimes(s, n < c.M ? c.leaf.get(n).block : row.subarray((n - c.M) * c.B, (n - c.M + 1) * c.B), pow[n]);
      pow[n] = mul(pow[n], n);
    }
    if (s.some(x => x)) return 'sum ' + t + ' does not close';
  }
  return '';
}

// ---- pieces
function readPiece(buf) {
  const by = new Map();
  for (const l of leavesOf(buf, 'MENDpart')) {
    const [r, R, x, n, k, B, Q, , version] = l.n, key = l.id + ':' + x;
    if (!by.has(key)) by.set(key, { id: l.id, R, x, n, k, B, Q, version, leaf: new Map() });
    by.get(key).leaf.set(r, l.bytes.subarray(96, 96 + B));
  }
  return [...by.values()].sort((a, b) => b.leaf.size - a.leaf.size);
}
function gather(pieces) {                                       // pieces of one id
  const { R, k, B, Q, id } = pieces[0], rows = [];
  for (let r = 0; r < R; r++) {
    const has = pieces.filter(p => p.leaf.has(r)).slice(0, k);
    if (has.length < k) return null;
    rows.push(...unshare(has.map(p => p.x), has.map(p => p.leaf.get(r)), B));
  }
  const whole = Buffer.concat(rows), record = whole.subarray(0, Q);
  if (sha(record).toString('hex', 0, 16) !== id) throw new Error('judge: record of the pieces is wrong');
  const J = record.readUInt32LE(0), text = JSON.parse(record.toString('utf8', 4, 4 + J)), back = new Map();
  let at = Q;
  text.files.forEach(([p, size], f) => {
    const b = Buffer.from(whole.subarray(at, at + size)); at += size;
    if (!sha(b).equals(record.subarray(4 + J + 32 * f, 4 + J + 32 * f + 32))) throw new Error('judge: content of the pieces is wrong: ' + p);
    back.set(p, b);
  });
  return { text, back };
}

/* ---- Mend before the judge --------------------------------------------------------------------------------------- */

const need = createRequire(import.meta.url), { Mend } = need('../lib/mend.js'), { Disk } = need('./disk.js'), T = 'Q:\\home\\thing', full = (n) => (n ? T + '\\' + n.replaceAll('/', '\\') : T);
let seed = 4711 + 1000 * (+process.env.SEED || 0); const rnd = (n) => { seed = (Math.imul(seed ^ (seed >>> 15), 2246822507) + 3266489909) >>> 0; return seed % n; }, noise = (n) => crypto.randomBytes(n);
const n = { companions: 0, named: 0, healed: 0, more: 0, refused: 0, gathered: 0, few: 0 }, bad = [], no = (what) => { bad.push(what); }, begun = Date.now(), ROUNDS = +process.argv[2] || 400;
for (let i = 0; i < 2000; i++) { const a = rnd(65536), b = rnd(65536); if (mul(a, b) !== slowmul(a, b)) no('the judge cannot multiply'); }
/* flipped bits, zeros, noise, an end cut off, something cut out or put in, two blocks exchanged, a part written over another */
const hurt = (b, unit, from) => { const len = b.length; if (!len) return Buffer.from('x'); const how = rnd(9), a = rnd(len), l = 1 + rnd(Math.min(len, (rnd(3) ? 4 : 60) * unit)); if (how < 2) { for (let q = 0; q < 1 + rnd(6); q++) b[rnd(len)] ^= 1 << rnd(8); return b; } if (how === 2) return b.fill(0, a, Math.min(len, a + l)); if (how === 3) { noise(Math.min(l, len - a)).copy(b, a); return b; } if (how === 4) return b.subarray(0, len - Math.min(len, l)); if (how === 5) return Buffer.concat([b.subarray(0, a), b.subarray(Math.min(len, a + l))]); if (how === 6) return Buffer.concat([b.subarray(0, a), noise(l), b.subarray(a)]);
  if (how === 7) { const m = Math.floor((len - from) / unit); if (m < 2) return b; const x = from + rnd(m) * unit, y = from + rnd(m) * unit, t = Buffer.from(b.subarray(x, x + unit)); b.copy(b, x, y, y + unit); t.copy(b, y); return b; } Buffer.from(b.subarray(a, Math.min(len, a + l))).copy(b, rnd(len)); return b; };
for (let round = 0; round < ROUNDS; round++) {
  const d = new Disk(), folder = rnd(2) === 1, files = new Map(), at = `round ${round}`; if (!folder) files.set('', noise(rnd(6) ? 1 + rnd(12000) : 1 + rnd(60000))); else for (let i = 0; i < 1 + rnd(12); i++) files.set((rnd(3) ? '' : 'sub/') + 'f' + i + '.bin', noise(rnd(5) ? rnd(4000) : 0)); for (const [f, b] of files) d.put(full(f), b); const M = new Mend({ fs: d }), same = (back) => [...files].every(([f, b]) => back.get(folder ? f : 'thing')?.equals(b));
  if (round % 4 === 3) { /* pieces */
    const k = 2 + rnd(4), m = k + rnd(4), r = M.spread(T, { need: k, places: m }), L = d.get(r.pieces[0]).readUInt32LE(4096 + 76) + 96, here = r.pieces.filter(() => rnd(7)); for (const p of here) if (rnd(3) === 0) d.hurt(p, (b) => hurt(b, L, 4096)); const all = here.flatMap((p) => readPiece(d.get(p))); let mine = null, his = null; if (all.length) { const by = Map.groupBy(all, (p) => p.x), one = [...by.values()].map((l) => l.reduce((a, b) => { for (const [q, x] of b.leaf) if (!a.leaf.has(q)) a.leaf.set(q, x); return a; })); mine = gather(one)?.back || null; } if (mine && !same(mine)) no(`${at}: the judge gathers wrongly`);
    try { his = M.gather(here.length ? here : [r.pieces[0] + ' is away'], { to: 'Q:\\back' }); } catch (e) { if (!['MORE', 'NOPIECE', 'NONE'].includes(e.code)) no(`${at}: ${e.stack}`); } if (!!his !== !!mine) no(`${at}: ${his ? 'only Mend' : 'only the judge'} gathers it`); if (his) { const top = his.path; if (![...files].every(([f, b]) => d.get(f ? top + '\\' + f.replaceAll('/', '\\') : top)?.equals(b))) no(`${at}: gathered wrongly`); n.gathered++; } else n.few++; continue;
  }
  const strength = [.01, .05, .1, .25, .5, 1, 2, 3][rnd(8)], r = M.protect(T, { strength }), plain = d.get(T + '.mend'), c = readCompanion(plain)[0], now = () => new Map(c.text.files.map(([p]) => [p, d.get(folder ? full(p) : T)])); n.companions++;
  if (!c.recordRight || c.version !== 1 || c.rest !== 0 || c.leaf.size !== c.M) { no(`${at}: the companion is not as it is described`); continue; } const open = sumsClose(c, now(), 12); if (open) no(`${at}: ${open}`); if (!look(c, now()).whole) no(`${at}: the judge does not call it whole`); if (r.places !== c.M - c.k || r.block !== c.B) no(`${at}: it promises something else`);
  for (let i = 0; i < 1 + rnd(rnd(3) ? 4 : 12); i++) { const inC = rnd(3) === 0, p = inC ? T + '.mend' : full([...files.keys()][rnd(files.size)]); if (d.get(p)) d.hurt(p, (b) => hurt(b, inC ? c.L : c.B, inC ? 4096 : 0)); }
  const left = readCompanion(d.get(T + '.mend')).find((x) => x.id === c.id), sees = left && left.recordRight ? look(left, now()) : null, mine = sees && sees.healable ? heal(left, now()) : null; if (mine && !same(mine)) no(`${at}: the judge heals wrongly`);
  const before = d.print('Q:\\home'); let l = null, h = null; try { l = M.look(T + '.mend'); } catch (e) { if (e.code !== 'UNREADABLE') no(`${at}: ${e.stack}`); } if (!!l !== !!sees) no(`${at}: only one of the two can read the companion`); if (l) { if (l.damaged.join() !== sees.bad.join()) no(`${at}: Mend names ${l.damaged}, the judge ${sees.bad}`); n.named += sees.bad.length; if (l.sound !== (sees.whole && d.get(T + '.mend').equals(plain))) no(`${at}: whole or not?`); }
  try { h = M.heal(T + '.mend', { changed: true }); } catch (e) { if (!['BEYOND', 'UNREADABLE'].includes(e.code)) no(`${at}: ${e.stack}`); } if (h && !(same(now()) && d.get(T + '.mend').equals(plain))) no(`${at}: HEALED WRONGLY`); if (!h && d.print('Q:\\home') !== before) no(`${at}: refused, and yet something is different`); if (!h && mine) no(`${at}: the judge can heal it, and Mend refuses`);
  if (h && mine) n.healed++; else if (h) n.more++; else n.refused++;
}
if (!bad.length && !process.argv[2]) { const fs = need('fs'), path = need('path'), f = path.join(import.meta.dirname, '..', 'results'); fs.mkdirSync(f, { recursive: true }); fs.writeFileSync(path.join(f, 'judge.json'), JSON.stringify(n)); }
console.log(bad.length ? `${bad.length} FAILED, for example:\n   ${bad.slice(0, 6).join('\n   ')}` : `${n.companions} companions are what the README says. ${n.named.toLocaleString('en')} damaged blocks named alike. ${n.healed} healed by both, ${n.more} by Mend alone, which searches for what has moved, ${n.refused} refused by both; ${n.gathered} gathered by both, ${n.few} by neither.\n${ROUNDS} rounds, all held, in ${Math.round((Date.now() - begun) / 1000)} s`); process.exit(bad.length ? 1 : 0);
