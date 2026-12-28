/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/* part of the tests: the second way of counting, used by both of them. Work is taken as water that flows from promises through days. There is a pipe from a
   promise to every day on which it may be worked on, and as much gets through a day as it has minutes. What gets through at most
   is what can be kept in time. Nothing of promise.js is used here. */
'use strict';
function flow(caps, work) {
  const n = work.length, m = caps.length, use = Array.from({ length: n }, () => new Array(m).fill(0)), left = work.map((w) => w.left), room = caps.slice(); let total = 0;
  for (;;) {                                                           // one more way through, found step by step
    const from = new Array(n + m).fill(-2), q = []; for (let i = 0; i < n; i++) if (left[i] > 0) { from[i] = -1; q.push(i); } let end = -1;
    while (q.length && end < 0) { const v = q.shift(); if (v < n) { for (let d = Math.max(0, work[v].from); d < m && d <= work[v].by; d++) if (from[n + d] === -2) { from[n + d] = v; if (room[d] > 0) { end = n + d; break; } q.push(n + d); } } else for (let i = 0; i < n; i++) if (from[i] === -2 && use[i][v - n] > 0) { from[i] = v; q.push(i); } }
    if (end < 0) return total; let amount = room[end - n]; for (let v = end; from[v] >= 0; v = from[v]) if (v < n) amount = Math.min(amount, use[v][from[v] - n]); else if (from[from[v]] === -1) amount = Math.min(amount, left[from[v]]);
    for (let v = end; from[v] >= 0; v = from[v]) if (v >= n) use[from[v]][v - n] += amount; else use[v][from[v] - n] -= amount; let s = end; while (from[s] >= 0) s = from[s]; left[s] -= amount; room[end - n] -= amount; total += amount;
  }
}
module.exports = { flow };
