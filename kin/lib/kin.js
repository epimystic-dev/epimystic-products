/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * Kin: finds what belongs together in your own files.
 *
 * It brings no knowledge with it: no word list, no rules of any language, no trained model. Which words belong together
 * it learns from the files in front of it, and forgets when it ends.
 *
 *   passage    a piece of a file, about a hundred words, cut where the text itself pauses
 *   stretch    about ten passages of one file; a short file is one stretch
 *   family     words with the same beginning that also keep the same company: promise, promises, promised. Which endings
 *              join such words is learned from the files as well
 *   kinship    a place for every word, passage and file, so that those which keep the same company stand close
 *   group      files that stand close together, and within them such groups again; one of them may lead
 *
 * DESIGN.md tells how it was formed and says which parts are old and known.
 */

/* Writings that put no spaces between words, or hang small words onto others, are taken in pairs of signs. */
const BOUND = ['Han', 'Hiragana', 'Katakana', 'Hangul', 'Thai', 'Lao', 'Khmer', 'Myanmar'].map((s) => `\\p{scx=${s}}`).join('');
const RUN = /[\p{L}\p{M}\p{N}\u200c\u200d]+(?:['’][\p{L}\p{M}\u200c\u200d]+)*/gu, DENSE = new RegExp(`[${BOUND}]`, 'u'), PIECE = new RegExp(`(?:[${BOUND}]\\p{M}*)+|[^${BOUND}]+`, 'gu');
const plain = (s) => s.replace(/[\u200c\u200d]/g, '').replace(/[^\u00b2\u00b3\u00b9\u2070-\u209f]+/g, (x) => x.normalize('NFKC')).toLowerCase();       // one form for what is one word: joined letters of a PDF, wide digits, hidden joiners. Small raised or lowered signs stay what they are
/* The words of a text, with the place where each one stands. The short side of an apostrophe (l'eau, Meera's, don't) is a joint and not a word. */
function words(text, each) {
  for (const m of text.matchAll(RUN)) {
    const s = m[0]; let at = m.index; if (/^[a-z0-9]+$/i.test(s)) { if (s.length <= 60) each(s.toLowerCase(), at, at + s.length); continue; }
    const l = s.split(/['’]/); l.forEach((p, i) => { if (!(p.length < 3 && (l[i - 1]?.length >= p.length || l[i + 1]?.length > p.length))) pieces(p, at, each); at += p.length + 1; });
  }
}
function pieces(s, at, each) {
  for (const m of s.matchAll(PIECE)) {
    const a = at + m.index, w = plain(m[0]); if (!w) continue; if (!DENSE.test(w)) { if (w.length <= 60) each(w, a, a + m[0].length); continue; }
    const c = [...m[0]]; if (c.length < 2) each(w, a, a + m[0].length); for (let i = 0, p = a; i + 1 < c.length; p += c[i++].length) each(plain(c[i] + c[i + 1]), p, p + c[i].length + c[i + 1].length);
  }
}
const wordsOf = (t) => { const l = []; words(t, (w) => l.push(w)); return l; };
/* In the writings of India the vowels are marks on the letters. A word changes there by its last vowel, and by what is hung on behind it. */
const INDIA = new RegExp(`[${['Devanagari', 'Bengali', 'Gurmukhi', 'Gujarati', 'Oriya', 'Tamil', 'Telugu', 'Kannada', 'Malayalam', 'Sinhala'].map((s) => `\\p{scx=${s}}`).join('')}]`, 'u'), letters = (s) => s.replace(/\p{M}/gu, '').length, head = (s) => s.slice(0, INDIA.test(s) ? 2 : 3);
/* The letters without their accents, so that cafe finds café; in Indian writings without the dot below, which many leave out. */
const OTHER = { ß: 'ss', ø: 'o', ł: 'l', đ: 'd', æ: 'ae', œ: 'oe', ı: 'i' }, ACCENT = /(?<=[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{Script=Hebrew}\p{Script=Arabic}]\p{Mn}*)\p{Mn}/gu;
const bare = (s) => (/^[a-z0-9]*$/.test(s) ? s : INDIA.test(s) ? s.replace(/[\u093c\u09bc\u0a3c\u0abc\u0b3c\u0cbc]/g, '').replace(/\u0901/g, '\u0902').replace(/\u0949/g, '\u093e') : s.replace(/[ßøłđæœı]/g, (c) => OTHER[c]).normalize('NFD').replace(ACCENT, '').normalize('NFC'));

const LONG = 130, SHORT = 45;                                           // words in a passage: at most, and at least where the text allows it
function passages(text) {
  const out = [], blocks = []; let n = 0, start = 0, lastEnd = 0, at = 0; for (const b of text.split(/(\n\s*\n|\n)/)) { if (b.trim()) blocks.push([at, at + b.length, /\n\s*\n/.test(text.slice(at - 3, at))]); at += b.length; }
  const close = (end) => { if (n) out.push([start, end, n]); n = 0; };
  for (const [a, b, gap] of blocks) {
    let c = 0; words(text.slice(a, b), () => c++); if (!c) continue; if (n && (n + c > LONG || (gap && n >= SHORT))) close(lastEnd); if (!n) start = a;
    if (c > LONG) { let from = a, k = 0, dot = -1, dotK = 0; const s = text.slice(a, b); let prev = 0; words(s, (w, i, j) => { if (/[.!?।]["'”’)\]]*\s|[。！？]/.test(s.slice(prev, i))) { dot = a + i; dotK = k; } if (k >= LONG) { const end = dot > from && dotK >= SHORT ? dot : a + i, kk = dot > from && dotK >= SHORT ? dotK : k; out.push([from, end, kk]); from = end; k -= kk; dot = -1; } k++; prev = j; }); start = from; n = k; lastEnd = b; continue; }
    n += c; lastEnd = b;
  } close(lastEnd); return out;
}

const K = 128;                                                          // how many directions there are to stand apart in
let SHARE = .15;                                                        // how much kinship counts beside the words themselves; tests/measure.mjs shows what other shares give
const LEAN = 1;                                                         // and how much once someone has said: more like this, or not this

class Kin {
  constructor() { this.files = []; this.names = new Map(); this.W = []; this.P = []; this.rows = []; this.state = 'reading'; }
  id(w) { let i = this.names.get(w); if (i === undefined) { i = this.W.length; this.names.set(w, i); this.W.push(w); } return i; }

  /* one file: { path, folder, text, name }. name: what it is called, with the folders it lies in; it is looked through too */
  add(f) {
    const file = this.files.length, from = this.P.length, called = new Set(); words(f.name || '', (w) => called.add(this.id(w)));
    for (const [a, b, n] of passages(f.text)) { const m = new Map(); words(f.text.slice(a, b), (w) => { const i = this.id(w); m.set(i, (m.get(i) || 0) + 1); }); this.P.push({ file, a, b, n }); const r = new Int32Array(2 * m.size); let k = 0; for (const [w, c] of m) { r[k++] = w; r[k++] = c; } this.rows.push(r); }
    this.files.push({ path: f.path, folder: f.folder, text: f.text, called, from, to: this.P.length }); return this.P.length - from;
  }

  /* the same text lies in a second place under another name */
  also(f, name) { words(name, (w) => this.files[f].called.add(this.id(w))); }

  /* After this, words can be looked for. */
  weigh() {
    const N = this.P.length, V = this.W.length, F = this.files.length; this.N = N; const df = this.df = new Float64Array(V), sdf = new Float64Array(V), cf = new Float64Array(V), last = new Int32Array(V).fill(-1), long = this.long = new Float64Array(F), part = this.part = new Int32Array(N); let nnz = 0, D = 0; for (const { from, to } of this.files) { const n = Math.max(1, Math.round((to - from) / 10)); for (let i = from; i < to; i++) part[i] = D + Math.floor((i - from) * n / (to - from)); D += n; } this.D = D;
    this.rows.forEach((r, i) => { const { file: f, n } = this.P[i], d = part[i]; nnz += r.length / 2; long[f] += n; for (let k = 0; k < r.length; k += 2) { const w = r[k]; df[w]++; cf[w] += r[k + 1]; if (last[w] !== d) { last[w] = d; sdf[w]++; } } }); this.total = long.reduce((a, b) => a + b, 0); this.mean = this.total / Math.max(1, N);
    this.ptr = new Int32Array(N + 1); this.col = new Int32Array(nnz); this.cnt = new Uint16Array(nnz); let k = 0; this.rows.forEach((r, i) => { for (let j = 0; j < r.length; j += 2) { this.col[k] = r[j]; this.cnt[k++] = Math.min(r[j + 1], 65535); } this.ptr[i + 1] = k; }); this.rows = [];
    this.inv = new Int32Array(V + 1); for (let i = 0; i < nnz; i++) this.inv[this.col[i] + 1]++; for (let w = 0; w < V; w++) this.inv[w + 1] += this.inv[w]; const next = this.inv.slice(0, V); this.at = new Int32Array(nnz); this.many = new Uint16Array(nnz); for (let i = 0; i < N; i++) for (let p = this.ptr[i]; p < this.ptr[i + 1]; p++) { const w = this.col[p], q = next[w]++; this.at[q] = i; this.many[q] = this.cnt[p]; }
    /* A word weighs by how rare it is among the passages and among the stretches: weight in the narrower scope and in the wider one. The files themselves are no good measure for the second: in a few long books every word stands in every book. */
    this.rare = (n) => Math.log(1 + (N - n + .5) / (n + .5)); this.spread = Float64Array.from(sdf, (n) => (D < 8 ? 1 : Math.log(1 + (D - n + .5) / (n + .5)))); this.weight = (w) => (D < 8 ? this.rare(df[w]) : Math.sqrt(this.rare(df[w]) * Math.max(.05, this.spread[w])));
    /* Words that say something come in heaps. Small words, those of every language, lie scattered evenly: they stand in as many stretches as chance would put them. 1 for a heap, .5 for even scattering. */
    this.heap = (all, n) => Math.max(.5, Math.min(1, .5 + .7 * Math.log2((D * (1 - Math.exp(-all / D)) + 5) / (n + 3)))); this.heaps = Float64Array.from(cf, (x, w) => this.heap(x, sdf[w])); this.inName = new Map(); this.files.forEach((f, i) => { for (const w of f.called) (this.inName.get(w) || this.inName.set(w, []).get(w)).push(i); });
    this.bare = this.W.map(bare); this.heads = new Map(); this.bare.forEach((s, w) => { const h = head(s); if (h.length > 1 && (h.length > 2 || INDIA.test(s)) && !DENSE.test(s)) { const l = this.heads.get(h); if (l) l.push(w); else this.heads.set(h, [w]); } }); this.endings(); this.state = 'words';
  }

  /* Kinship: the directions in which the passages differ most, found by looking at everything together again and again. */
  async bind(tell = () => {}) {
    const N = this.N, V = this.W.length; if (N < 12) return; const k = Math.min(K, Math.floor(N / 3), Math.floor(V / 4)); this.k = k; const { ptr, col } = this, x = new Float32Array(col.length);
    for (let i = 0; i < N; i++) { let s = 0; for (let p = ptr[i]; p < ptr[i + 1]; p++) { const w = col[p]; if (this.df[w] > 1) { x[p] = (1 + Math.log(this.cnt[p])) * this.rare(this.df[w]); s += x[p] * x[p]; } } s = 1 / Math.sqrt(s || 1); for (let p = ptr[i]; p < ptr[i + 1]; p++) x[p] *= s; }
    const chance = dice(88172645); let B = new Float32Array(V * k); for (let i = 0; i < B.length; i++) B[i] = chance() + chance() + chance() - 1.5; const pause = () => new Promise((r) => setImmediate(r));
    const over = async (B, share) => { const O = new Float32Array(N * k); for (let i = 0; i < N; i++) { const o = i * k; for (let p = ptr[i]; p < ptr[i + 1]; p++) { const y = x[p]; if (!y) continue; const b = col[p] * k; for (let j = 0; j < k; j++) O[o + j] += y * B[b + j]; } if (i % 2000 === 1999) { tell(share(i / N)); await pause(); } } return O; };
    const rounds = 3; for (let r = 0; r < rounds; r++) { const Y = await over(B, (s) => (r + s * .4) / (rounds + .4)), O = new Float32Array(V * k); for (let i = 0; i < N; i++) { const b = i * k; for (let p = ptr[i]; p < ptr[i + 1]; p++) { const y = x[p]; if (!y) continue; const o = col[p] * k; for (let j = 0; j < k; j++) O[o + j] += y * Y[b + j]; } if (i % 2000 === 1999) { tell((r + .4 + .4 * i / N) / (rounds + .4)); await pause(); } } B = await apart(O, V, k, pause); tell((r + 1) / (rounds + .4)); await pause(); }
    this.B = B; this.PV = await over(B, (s) => (rounds + s * .4) / (rounds + .4)); const far = new Float64Array(k); for (let i = 0; i < N; i++) for (let j = 0; j < k; j++) far[j] += this.PV[i * k + j] ** 2; this.WV = Float32Array.from(B); for (let w = 0; w < V; w++) for (let j = 0; j < k; j++) this.WV[w * k + j] *= Math.sqrt(far[j]);   // a direction counts among words as much as the passages really differ in it
    unit(this.PV, N, k); unit(this.WV, V, k); this.FV = new Float32Array(this.files.length * k); for (let i = 0; i < N; i++) { const f = this.P[i].file * k; for (let j = 0; j < k; j++) this.FV[f + j] += this.PV[i * k + j]; } unit(this.FV, this.files.length, k); this.endings(); this.state = 'kin';
  }
  close(M, i, O, j) { const k = this.k; let d = 0; for (let a = 0, p = i * k, q = j * k; a < k; a++) d += M[p + a] * O[q + a]; return d; }

  /* Which endings join words of one family? For every ending: how many words of these files stand both with it and without, and how close such pairs keep. */
  endings() {
    this.ends = new Map(); this.memo = new Map(); for (let w = 0; w < this.W.length; w++) { const s = this.bare[w]; if (!/^[\p{L}\p{M}]{4,}$/u.test(s) || DENSE.test(s)) continue; for (let n = 1; n <= 6 && s.length - n >= 3; n++) { const v = this.names.get(s.slice(0, -n)); if (v === undefined) continue; const e = s.slice(-n), x = this.ends.get(e) || { pairs: 0, sure: 0, near: 0 }; x.pairs++; if (this.WV && this.df[v] > 2 && this.df[w] > 2) { x.sure++; x.near += this.close(this.WV, v, this.WV, w); } this.ends.set(e, x); } }
    let most = 0; for (const x of this.ends.values()) most = Math.max(most, x.pairs); for (const x of this.ends.values()) { x.near /= x.sure + 4; x.common = this.WV ? x.pairs >= 50 && x.near >= .25 : x.pairs > 1 && x.pairs * 2 >= most; } this.young = !this.WV && most < 2;      // so few words that no ending can be known
  }
  /* How surely two words with the same beginning are of one family; 0 if they are not. The company they keep decides, and where a pair is too rare to judge, the company
     that their endings keep elsewhere. w is left out for a word that stands in no file; then, and before kinship is learned, only the form can be judged. */
  akin(s, t, w, v) {
    if (s === t) return .95; const m = Math.min(s.length, t.length), n = this.WV && w !== undefined ? Math.min(this.df[w], this.df[v]) : 0, near = n > 1 ? this.close(this.WV, w, this.WV, v) : 0, sure = (x) => Math.max(.5, Math.min(1, .4 + x)), judge = (e) => (10 * e + (n > 2 ? n * near : 0)) / (10 + (n > 2 ? n : 0)); let c = 0; while (c < m && s[c] === t[c]) c++; const [a, b] = s.length < t.length ? [s.slice(c), t.slice(c)] : [t.slice(c), s.slice(c)];
    if (INDIA.test(s)) { const stem = letters(s.slice(0, c)), x = letters(a), y = letters(b); if (stem < 2 || x > 4 || y > 4 || (stem < 3 && x)) return 0; return near >= .25 ? sure(near) : !x && y <= (stem > 2 || w === undefined ? 4 : 1) && (n < 3 || near > .05) ? .6 : 0; }
    if (m < 3 || b.length > 6) return 0; const e = a ? null : this.ends.get(b); if (c >= Math.max(Math.min(m, 4), .75 * m)) { if (near >= (m > 3 ? .25 : .3)) return sure(near); if (e && this.WV && w !== undefined && (e.common || judge(e.near) >= .15)) return sure(Math.max(near, judge(e.near))); if (!this.WV || w === undefined) { if (!a && (e?.common || (b.length <= 2 && (m > 3 || (this.young && b.length < 2))))) return .7; if (w === undefined && m > 3 && c >= .8 * m && b.length <= 4) return .7; } }
    if (a) for (let k = c; k >= Math.max(4, c - 2); k--) { const x = this.ends.get(s.slice(k)), y = this.ends.get(t.slice(k)); if (x && y && (this.WV ? judge(Math.min(x.near, y.near)) >= .15 : x.common && y.common)) return .5; } return 0;
  }
  family(w) {
    if (this.memo.has(w)) return this.memo.get(w); const s = this.bare[w], out = [[w, 1]]; if (DENSE.test(s)) { if ([...s].length < 2) this.W.forEach((t, v) => { if (v !== w && t.includes(s)) out.push([v, 1]); }); } else if (!/\d/.test(s)) for (const v of this.heads.get(head(s)) || []) { const x = v === w ? 0 : this.akin(s, this.bare[v], w, v); if (x) out.push([v, x]); } this.memo.set(w, out); return out;
  }
  /* A word that stands in no file as it is asked: its other forms, if there are any. */
  like(word) { const s = bare(word), out = []; if (DENSE.test(s)) { const l = [...s]; this.W.forEach((t, v) => { if (l.length < 2 ? t.includes(s) : DENSE.test(t) && l.some((c) => t.includes(c))) out.push([v, l.length < 2 ? 1 : .3]); }); } else if (!/\d/.test(s)) for (const v of this.heads.get(head(s)) || []) { const x = this.akin(s, this.bare[v]); if (x) out.push([v, x]); } return out; }
  /* A word that stands in no file, perhaps mistyped: what stands there and differs by one slip of the hand, or two in a long word. */
  meant(word) { const s = bare(word), most = s.length > 8 ? 2 : 1, out = []; if (s.length < 4 || /\d/.test(s) || DENSE.test(s)) return []; this.bare.forEach((t, v) => { if (Math.abs(t.length - s.length) > most || !this.df[v] || /\d/.test(t)) return; const d = slips(s, t, most); if (d <= most) out.push([v, d]); }); return out.sort((a, b) => a[1] - b[1] || this.df[b[0]] - this.df[a[0]]).slice(0, 2).map(([v]) => this.W[v]); }
  /* The words that keep the closest company with this one, outside its family. Small words keep company with everything and are nobody's kin, and words
     that were seen in two or three passages only may have met by chance. */
  kinWords(w, n = 6) { if (!this.WV || this.df[w] < 4) return []; const own = new Set(this.family(w).map((x) => x[0])), out = []; for (let v = 0; v < this.W.length; v++) { if (this.df[v] < 4 || own.has(v) || tiny(this.W[v]) || this.heaps[v] < .7) continue; const c = this.close(this.WV, w, this.WV, v); if (c > .42) out.push([v, c]); } return out.sort((a, b) => b[1] - a[1]).slice(0, n); }

  /* What is asked, as words and as a place. more, less: passages someone said belong to it, or do not. */
  ask(question, { more = [], less = [] } = {}) {
    const q = { parts: [], unknown: [], share: more.length || less.length ? LEAN : SHARE, exact: [...question.matchAll(/["“”„«»]([^"“”„«»]+)["“”„«»]/g)]
      .map((m) => Object.assign(wordsOf(m[1]), { signs: DENSE.test(m[1]) ? plain(m[1]).replace(/\s+/g, '') : null })).filter((l) => l.length) }, seen = new Set(); for (const s of wordsOf(question)) { if (seen.has(s)) continue; seen.add(s); const i = this.names.get(s), fam = i !== undefined ? this.family(i) : this.like(s); if (!fam.length) q.unknown.push([s, this.meant(s)]); else q.parts.push({ word: s, id: i ?? fam[0][0], fam }); }
    if (this.PV) { const k = this.k, v = new Float32Array(k); for (const p of q.parts) if (this.df[p.id] > 1 && p.fam[0][1] > .3) { const f = this.weight(p.id); for (let j = 0; j < k; j++) v[j] += f * this.B[p.id * k + j]; } unit(v, 1, k); for (const [set, f] of [[more, .7], [less, -.35]]) if (set.length) { const u = new Float32Array(k); for (const i of set) for (let j = 0; j < k; j++) u[j] += this.PV[i * k + j]; unit(u, 1, k); for (let j = 0; j < k; j++) v[j] += f * u[j]; } q.v = unit(v, 1, k); }
    return q;
  }
  /* How the words of the question stand in every passage, and in every file as a whole with its name. out: passages to leave aside. */
  byWords(q, out) {
    const N = this.N, F = this.files.length, s = new Float64Array(N), g = new Float64Array(F), here = new Float64Array(N), there = new Float64Array(F), mean = this.total / F; for (const p of q.parts) {
      const at = [], in_ = new Set(), called = new Set(), heaps = new Set(); let all = 0; for (const [w, share] of p.fam) { for (let a = this.inv[w]; a < this.inv[w + 1]; a++) { const i = this.at[a]; if (out && i >= out[0] && i < out[1]) continue; const x = share * this.many[a], f = this.P[i].file; if (!here[i]) { at.push(i); heaps.add(this.part[i]); } if (!there[f]) in_.add(f); here[i] += x; there[f] += x; all += x; } for (const f of this.inName.get(w) || []) { called.add(f); in_.add(f); } }
      const n = in_.size, r = this.rare(at.length), heap = p.heap = this.heap(all, heaps.size); p.weight = heap * (this.D < 8 ? r : Math.sqrt(r * Math.max(.05, this.spread[p.id]))); p.called = called;
      for (const i of at) { const x = here[i]; here[i] = 0; s[i] += p.weight * x * 2.2 / (x + 1.2 * (.25 + .75 * this.P[i].n / this.mean)); } for (const f of in_) { const x = there[f] * Math.log(1 + .5 * mean / (this.long[f] || 1)) + (called.has(f) ? 2 : 0); there[f] = 0; g[f] += heap * Math.log(1 + x * F / n); }
    } return [s, g];
  }
  byKin(q) { const s = new Float64Array(this.N); if (q.v) for (let i = 0; i < this.N; i++) s[i] = this.close(this.PV, i, q.v, 0); return s; }

  /* A file is judged by its best passage and by itself as a whole, in its words and in its kinship. */
  judge(q, { onlyWords = false, out = null } = {}) {
    const F = this.files.length, [w, g] = this.byWords(q, out), kin = onlyWords || !q.v ? null : this.byKin(q), bw = new Float64Array(F), bk = new Float64Array(F).fill(-1); for (let i = 0; i < this.N; i++) { if (out && i >= out[0] && i < out[1]) continue; const f = this.P[i].file; if (w[i] > bw[f]) bw[f] = w[i]; if (kin && kin[i] > bk[f]) bk[f] = kin[i]; }
    const zw = even(bw), zg = even(g), said = even(zw.map((x, f) => x + zg[f])); if (!kin) return { w, kin, said, score: said, found: (f) => g[f] > 0 }; const whole = Float64Array.from({ length: F }, (_, f) => this.close(this.FV, f, q.v, 0)); if (out) { const f = this.P[out[0]].file, k = this.k, v = new Float32Array(k); for (let i = this.files[f].from; i < this.files[f].to; i++) if (i < out[0] || i >= out[1]) for (let j = 0; j < k; j++) v[j] += this.PV[i * k + j]; whole[f] = this.close(unit(v, 1, k), 0, q.v, 0); }
    const zk = even(bk), zf = even(whole); return { w, kin, said, score: said.map((x, f) => x + q.share * (zk[f] + zf[f])), found: (f) => g[f] > 0 || zk[f] > (q.parts.length ? 1.5 : .3) };
  }
  /* The files that fit, each with its best passages, more of them where there are few files. Words in quotation marks have to stand there together as they were written. */
  find(question, { more = [], less = [], limit = 20, skip = 0, onlyWords = false, within = null } = {}) {
    const q = this.ask(question, { more, less }); if (!q.parts.length && !more.length) return { q, results: [], rest: false }; const { w, kin, score, found } = this.judge(q, { onlyWords }); if (q.unknown.length && !more.length && q.parts.every((p) => p.weight < this.low() && p.heap < .75)) return { q, scores: score, results: [], rest: false, vague: true };       // what was asked for is not there, and the rest are words that stand everywhere
    const pw = spread1(w), pk = kin ? spread1(kin) : null, out = new Set(less), results = []; let rest = false, n = 0;
    for (const f of [...score.keys()].filter((f) => found(f) && (!within || within.has(f))).sort((a, b) => score[b] - score[a] || a - b)) {
      const best = [], { from, to } = this.files[f]; for (let i = from; i < to; i++) if (!out.has(i)) best.push([i, pw(w[i]) + (kin ? q.share * pk(kin[i]) : 0)]); let l = best; if (q.exact.length) { const each = q.exact.map((s) => best.filter(([i]) => this.holds(s, i))); if (!each.every((x) => x.length)) continue; l = [...new Set(each.flat())]; } if (!l.length || n++ < skip) continue; if (results.length === limit) { rest = true; break; }
      l.sort((a, b) => b[1] - a[1]); results.push({ file: f, score: score[f], places: l.slice(0, Math.max(4, Math.round(20 / this.files.length))).filter((x, j) => !j || x[1] > l[0][1] * .6).map((x) => x[0]) });
    } return { q, scores: score, results, rest };
  }
  has(w, from, to) { let a = this.inv[w], b = this.inv[w + 1]; while (a < b) { const m = (a + b) >> 1; if (this.at[m] < from) a = m + 1; else b = m; } return a < this.inv[w + 1] && this.at[a] < to; }
  /* Do these words begin in this passage, one after the other? They may go on into the next. */
  holds(l, i) { if (l.signs) return plain(this.text(i)).replace(/\s+/g, '').includes(l.signs); const next = this.P[i + 1]?.file === this.P[i].file, w = l.map((s) => this.names.get(s)); if (w.some((x) => x === undefined || !this.has(x, i, i + 1 + next)) || !this.has(w[0], i, i + 1)) return false; const p = this.P[i], t = wordsOf(this.files[p.file].text.slice(p.a, next ? this.P[i + 1].b : p.b)); for (let a = 0; a < p.n && a + l.length <= t.length; a++) if (l.every((s, j) => t[a + j] === s)) return true; return false; }
  /* Passages of other files that stand closest to this one. */
  near(i, n = 8) { if (!this.PV) return []; const own = this.P[i].file, best = new Map(); for (let j = 0; j < this.N; j++) { const f = this.P[j].file; if (f === own) continue; const c = this.close(this.PV, i, this.PV, j), b = best.get(f); if (!b || c > b[1]) best.set(f, [j, c]); } return [...best.values()].sort((a, b) => b[1] - a[1]).slice(0, n).filter((x) => x[1] > .3); }
  text(i) { const p = this.P[i]; return this.files[p.file].text.slice(p.a, p.b); }

  /* below this a word weighs so little that it says nothing by itself */
  low() { return Math.min(1.2, .4 * this.rare(1)); }

  /* Why a passage was found: which words of the question stand in it, which stand elsewhere in its file or in its name, which are missing, and which kin of them are there.
     Small words are neither marked nor missed: those that weigh little beside the others and lie scattered evenly. marks: [from, to, 1 for a word of the question or 2 for its kin] in the text of the passage. */
  why(q, i) {
    const { file: f } = this.P[i], { from, to } = this.files[f], there = [], kin = [], missing = [], elsewhere = [], called = [], sign = new Map(), low = Math.min(this.low(), .5 * Math.max(...q.parts.map((p) => p.weight))), some = !this.WV && q.parts.some((p) => !tiny(p.word)); for (const part of q.parts) {
      const hit = part.fam.filter(([w]) => this.has(w, i, i + 1)), heavy = (part.weight >= low || part.heap >= .75) && !(some && tiny(part.word)); if (heavy && part.called?.has(f)) called.push(part.word); if (hit.length) { there.push(part.word); if (heavy) for (const [w] of hit) sign.set(w, 1); continue; } if (!heavy) continue;
      const near = part.called?.has(f) ? [] : (part.kin ||= part.heap < .7 ? [] : this.kinWords(part.id, 12)).filter(([w, c]) => c > .6 && this.has(w, i, i + 1)).slice(0, 2); for (const [w] of near) { kin.push([this.W[w], part.word]); if (!sign.has(w)) sign.set(w, 2); } if (part.fam.some(([w]) => this.has(w, from, to))) elsewhere.push(part.word); else if (!part.called?.has(f)) missing.push(part.word);
    } const marks = []; words(this.text(i), (w, a, b) => { const k = sign.get(this.names.get(w)), l = marks.at(-1); if (!k) return; if (l && a < l[1]) { l[1] = b; l[2] = Math.min(k, l[2]); } else marks.push([a, b, k]); }); return { there, kin, missing, elsewhere, called, marks };
  }

  /* ---- groups within groups ---------------------------------------------------------------------- */

  /* Files that stand close, grouped, and within each group again. Gives { files, name: [words], leads, close, inside: [...] }. */
  groups() {
    const F = this.files.length; if (!this.FV || F < 4) return null; const pick = F <= 1600 ? [...Array(F).keys()] : Array.from({ length: 1600 }, (_, i) => Math.floor(i * F / 1600)), n = pick.length, tree = this.chain(pick), root = tree[tree.length - 1];
    const leaves = (t) => { const out = [], st = [t]; while (st.length) { const x = st.pop(); if (x.i !== undefined) out.push(pick[x.i]); else st.push(x.b, x.a); } return out; };
    const build = (t, depth) => { const files = leaves(t); let kids = []; if (files.length > 7 && depth < 4) { kids = [t]; const want = Math.min(8, Math.max(2, Math.round(Math.sqrt(files.length) / (depth ? 1.3 : 1.6)))); while (kids.length < want) { let low = -1; kids.forEach((x, i) => { if (x.i === undefined && (low < 0 || x.s < kids[low].s)) low = i; }); if (low < 0) break; const x = kids[low]; kids.splice(low, 1, x.a, x.b); } } return { files, close: t.s ?? 1, inside: kids.length > 1 ? kids.map((x) => build(x, depth + 1)) : [] }; };
    const top = build(root, 0); if (F > n) { const flat = []; (function w(c) { if (!c.inside.length) flat.push(c); else c.inside.forEach(w); })(top); const mid = flat.map((c) => { const v = new Float32Array(this.k); for (const f of c.files) for (let j = 0; j < this.k; j++) v[j] += this.FV[f * this.k + j]; return unit(v, 1, this.k); }), has = new Set(pick); for (let f = 0; f < F; f++) if (!has.has(f)) { let b = 0, s = -2; mid.forEach((v, i) => { const c = this.close(this.FV, f, v, 0); if (c > s) { s = c; b = i; } }); flat[b].files.push(f); } (function g(c) { if (c.inside.length) { c.inside.forEach(g); c.files = c.inside.flatMap((x) => x.files); } })(top); }
    this.call(top); return top;
  }
  chain(pick) {                                                         // joins what stands closest, pair by pair, until all is one
    const n = pick.length, D = new Float32Array(n * n), size = new Float64Array(n).fill(1), node = pick.map((_, i) => ({ i })), alive = new Uint8Array(n).fill(1), out = []; for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) D[i * n + j] = D[j * n + i] = this.close(this.FV, pick[i], this.FV, pick[j]);
    const st = []; let left = n; while (left > 1) { if (!st.length) st.push(alive.indexOf(1)); for (;;) { const a = st[st.length - 1], prev = st.length > 1 ? st[st.length - 2] : -1; let b = -1, s = -Infinity; if (prev >= 0) { b = prev; s = D[a * n + prev]; } for (let j = 0; j < n; j++) if (alive[j] && j !== a && D[a * n + j] > s) { s = D[a * n + j]; b = j; } if (b === prev) { st.length -= 2; const t = { a: node[a], b: node[b], s }; out.push(t); node[a] = t; alive[b] = 0; left--; for (let j = 0; j < n; j++) if (alive[j] && j !== a) D[a * n + j] = D[j * n + a] = (size[a] * D[a * n + j] + size[b] * D[b * n + j]) / (size[a] + size[b]); size[a] += size[b]; break; } st.push(b); } }
    return out;
  }
  /* Names a group by what its files say more often than their neighbours, and finds the one that leads, if one does. */
  call(c) {
    if (!this.byFile) { this.byFile = this.files.map((x) => { const m = new Map(); let n = 0; for (let p = this.ptr[x.from]; p < this.ptr[x.to]; p++) { m.set(this.col[p], (m.get(this.col[p]) || 0) + this.cnt[p]); n += this.cnt[p]; } return { m, n }; }); }
    const V = this.W.length, sum = (files) => { const n = new Float64Array(V), inFiles = new Uint32Array(V); let all = 0; for (const f of files) { for (const [w, k] of this.byFile[f].m) { n[w] += k; inFiles[w]++; } all += this.byFile[f].n; } return { n, inFiles, all: all || 1 }; };
    if (c.inside.length) {
      const each = c.inside.map((x) => sum(x.files)), total = new Float64Array(V); let all = 0; for (const e of each) { for (let w = 0; w < V; w++) total[w] += e.n[w]; all += e.all; }
      c.inside.forEach((x, i) => { const e = each[i], score = []; for (let w = 0; w < V; w++) { if (e.n[w] < 2 || tiny(this.W[w]) || /^\d/.test(this.W[w])) continue; const here = e.n[w] / e.all, there = (total[w] - e.n[w] + .5) / (all - e.all + 1); if (here > there * 1.4) score.push([w, here * Math.log(here / there) * Math.sqrt(e.inFiles[w] / x.files.length) * this.spread[w]]); } score.sort((a, b) => b[1] - a[1]); const name = [], used = new Set(); for (const [w] of score) { if (used.has(w)) continue; name.push(this.W[w]); for (const [v] of this.family(w)) used.add(v); if (name.length === 3) break; } x.name = name; });
      c.inside.forEach((x) => this.call(x));
    }
    c.leads = null; if (c.files.length >= 3) { const k = this.k, v = new Float32Array(k); for (const f of c.files) for (let j = 0; j < k; j++) v[j] += this.FV[f * k + j]; unit(v, 1, k); const s = c.files.map((f) => [f, this.close(this.FV, f, v, 0)]).sort((a, b) => b[1] - a[1]), m = s.reduce((a, x) => a + x[1], 0) / s.length, d = Math.sqrt(s.reduce((a, x) => a + (x[1] - m) ** 2, 0) / s.length); if (m > .45 && s[0][1] - m > 1.1 * d && d > .004) c.leads = s[0][0]; }
  }

  /* ---- how well does it work here? ------------------------------------------------------------------- */

  /* Takes passages out of your own files, with what stands right beside them, and lays each before Kin as if it did not know from where. Does its file come
     first again, by the rest of it? Once by words alone and once with kinship, judged as every question is. No one has to judge anything for this. */
  async check(many = 200) {
    const can = []; for (const { from, to } of this.files) for (let i = from; i < to; i++) { const out = [Math.max(from, i - 1), Math.min(to, i + 2)]; if (this.P[i].n >= 40 && to - from > out[1] - out[0]) can.push([i, out]); } if (can.length < 20) return null; const chance = dice(2463534242); let words = 0, kin = 0, of = 0;
    while (of < many && can.length) { const j = Math.floor(chance() * can.length), [i, out] = can[j]; can[j] = can.at(-1); can.pop(); of++; const f = this.P[i].file, { said, score } = this.judge(this.ask(this.text(i).replace(/["“”„«»]/g, ' ')), { out }), first = (s) => { let b = 0; for (let x = 1; x < s.length; x++) if (s[x] > s[b]) b = x; return b === f; }; if (first(said)) words++; if (first(score)) kin++; if (of % 4 === 0) await new Promise((r) => setImmediate(r)); } return { of, words, kin: this.PV ? kin : null };
  }
}

/* ---- small arithmetic -------------------------------------------------------------------------------- */

const tiny = (w) => /^[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\d]{1,2}$/u.test(w) || !/\p{L}/u.test(w);      // too small for a name, or no word at all
function dice(a) { return () => { a ^= a << 13; a >>>= 0; a ^= a >>> 17; a ^= a << 5; a >>>= 0; return a / 4294967296; }; }
/* how many slips of the hand lie between two words: a letter wrong, missing, too many, or two in the wrong order. More than most is not counted out. */
function slips(s, t, most) { let a = [], b = Array.from({ length: t.length + 1 }, (_, j) => j), old = null; for (let i = 1; i <= s.length; i++) { a = [i]; let low = i; for (let j = 1; j <= t.length; j++) { let d = Math.min(b[j] + 1, a[j - 1] + 1, b[j - 1] + (s[i - 1] !== t[j - 1])); if (old && i > 1 && j > 1 && s[i - 1] === t[j - 2] && s[i - 2] === t[j - 1]) d = Math.min(d, old[j - 2] + 1); a[j] = d; if (d < low) low = d; } if (low > most) return most + 1; old = b; b = a; } return b[t.length]; }
function unit(M, n, k) { for (let i = 0; i < n; i++) { let s = 0; for (let j = 0, p = i * k; j < k; j++) s += M[p + j] * M[p + j]; s = s > 1e-20 ? 1 / Math.sqrt(s) : 0; for (let j = 0, p = i * k; j < k; j++) M[p + j] *= s; } return M; }
/* sets the columns at right angles to one another, twice, for exactness; pauses in between, so that questions are answered meanwhile */
async function apart(B, n, k, pause) { for (let t = 0; t < 2; t++) { const G = new Float64Array(k * k); for (let i = 0; i < n; i++) { if (i % 2000 === 1999) await pause(); const o = i * k; for (let a = 0; a < k; a++) { const x = B[o + a]; if (x) for (let b = 0; b <= a; b++) G[a * k + b] += x * B[o + b]; } } const L = new Float64Array(k * k); for (let i = 0; i < k; i++) for (let j = 0; j <= i; j++) { let s = G[i * k + j]; for (let a = 0; a < j; a++) s -= L[i * k + a] * L[j * k + a]; L[i * k + j] = i === j ? Math.sqrt(Math.max(s, 1e-12)) : s / L[j * k + j]; } for (let i = 0; i < n; i++) { if (i % 2000 === 1999) await pause(); const o = i * k; for (let a = 0; a < k; a++) { let s = B[o + a]; for (let b = 0; b < a; b++) s -= L[a * k + b] * B[o + b]; B[o + a] = s / L[a * k + a]; } } } return B; }
const even = (s) => { let m = 0; for (const x of s) m += x; m /= s.length || 1; let v = 0; for (const x of s) v += (x - m) ** 2; v = Math.sqrt(v / (s.length || 1)) || 1; return Float64Array.from(s, (x) => (x - m) / v); };
const spread1 = (s) => { let m = 0; for (const x of s) m += x; m /= s.length || 1; let v = 0; for (const x of s) v += (x - m) ** 2; v = Math.sqrt(v / (s.length || 1)) || 1; return (x) => (x - m) / v; };

module.exports = { Kin, words, wordsOf, passages, share: (s) => { SHARE = s; } };
