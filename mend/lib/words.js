/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
'use strict';
/*
 * The words that stand at the beginning of every companion and of every piece. Whoever opens one in a text editor, in
 * thirty years and without this program, can read there what it is and how to calculate with it. The README holds the same
 * text, and tests/test.js compares the two.
 *
 * heal.py was written from this text alone, by someone who had not seen the program. What was unclear to them then has been
 * made clear since.
 */
const SPACE = 4096;                                                  // bytes at the beginning of the file that are kept for the words

const VALUES = `VALUES. Blocks and shares are rows of values of 16 bits; B and S are multiples of 32. Every
32 bytes hold 16 values: byte j is the low half and byte 16+j the high half of value j. Two
values are added by exclusive or. They are multiplied like polynomials in z with their bits
as coefficients, reduced by z^16 + z^12 + z^3 + z + 1 (1100B in base 16). The powers of 2
are all values but 0, so one can divide by each of these. x^0 is 1 for every x, also for 0.
`;
/* how d0 to d(k-1) come back from k values of  d0 + d1*x + d2*x^2 + ... */
const BACK = (what) => `Any k ${what} give d0 to
d(k-1) back: what stands at x goes into dt with the factor of X^t in the product of
(X + y) over the k-1 other places y, divided by the product of (x + y) over them.
`;
const TEXT = `  4 bytes    J, the length of the text
  J bytes    a text in JSON and UTF-8. "kind" is file or folder, "name" its name, "files" a
             list of [path, size, time in milliseconds since 1970] in order, "folders" a
             list of paths. Paths begin within the folder and use /. The rest is for people
`;

const COMPANION = [`HOW A COMPANION IS BUILT

Numbers have 4 bytes, the lowest first. SHA-256 and CRC-32 (that of zip) are the common ones.
The file or folder lies beside its companion, under the same name without .mend.

LEAVES. After ${SPACE} bytes of words lie M leaves of L bytes, leaf i at ${SPACE} + i*L. If bytes
were lost or put in, look for the letters MENDleaf. Only a right SHA-256 makes a leaf:
  0 to 7     the letters MENDleaf
  8 to 39    the SHA-256 of the leaf from byte 40 to its end
  40 to 55   the first 16 bytes of the SHA-256 of the record, without filling zeros
  56 to 91   nine numbers: i, which leaf this is, from 0; M, how many leaves; K, how many
             blocks the file has; B, bytes of a block; k, how many leaves give the record
             back; S, bytes of a share; Q, bytes of the record; L; and 1, the version
  92 to 95   zeros
  from 96    a block of B bytes, a share of S bytes, then zeros

`, VALUES, `
THE RECORD has Q bytes. Filled up with zeros it is cut into k parts of S bytes, d0 to d(k-1).
Leaf i holds the share d0 + d1*x + d2*x^2 + ... with x = i+1. `, BACK('whole leaves'), `The record is
`, TEXT, `  16*K       for each block, the last with its zeros, the CRC-32 and then the first 12 bytes
             of the SHA-256
  32 each    for each file the SHA-256 of its content

BLOCKS. The contents of all files, one after the other as listed, are cut into K blocks of B
bytes, the last one filled up with zeros. If all files are empty, K is 0.

HEALING needs k whole leaves, and no more than M missing blocks. The block in leaf i has the
number i, and block j of the file (from 0) the number M+j, a common sum. A lost leaf is a
missing block as well. At every place of the rows, for every t from 0 to M-1, the sum of
value(n) * n^t over all M+K numbers n is 0. So, with the missing numbers m, the block of a
missing number e is the sum, over all numbers n that are there, of
  value(n) * product of (n + m) over all m but e / product of (e + m) over all m but e
`];

const PIECE = [`HOW A PIECE IS BUILT

Numbers have 4 bytes, the lowest first. SHA-256 is the common one.

LEAVES. After ${SPACE} bytes of words lie R leaves of 96+B bytes, leaf r at ${SPACE} + r*(96+B). If
bytes were lost or put in, look for the letters MENDpart. Only a right SHA-256 makes a leaf:
  0 to 7     the letters MENDpart
  8 to 39    the SHA-256 of the leaf from byte 40 to its end
  40 to 55   the first 16 bytes of the SHA-256 of the record
  56 to 91   nine numbers: r, which leaf this is, from 0; R, how many leaves; x, which place
             this is, from 1; n, how many places were made; k, how many are needed; B, bytes
             of a block; Q, bytes of the record; 0; and 1, the version
  92 to 95   zeros
  from 96    a block of B bytes

`, VALUES, `
THE WHOLE is one row of bytes: the Q bytes of the record, the contents of all files one after
the other, then zeros. It is cut into R rows of k blocks of B bytes. With d0 to d(k-1) for
the blocks of row r, leaf r of place x holds d0 + d1*x + d2*x^2 + ... `, BACK('places'), `Each row may take other places.

THE RECORD is
`, TEXT, `  32 each    for each file the SHA-256 of its content
`];

/* Blanks up to the end, and then a new line. A very long name is cut: it stands in full in the record. */
const fill = (text) => { const b = Buffer.alloc(SPACE, 32), t = Buffer.from(text); if (t.length > SPACE - 2) throw new Error('The words are too long.'); t.copy(b); b[SPACE - 1] = 10; return b; };
const short = (name) => { let s = ''; for (const c of name) { if (Buffer.byteLength(s + c) > 120) return s + '...'; s += c; } return s; }, day = (iso) => iso.slice(0, 10);

const companion = ({ name, made }, { P, B }) => fill(`EPIMYSTIC MEND

This is the companion of: ${short(name)}
It was made on ${day(made)}. As long as no more than ${P} blocks of ${B} bytes are damaged, in the
file and in this companion together, all of it can be made whole again. Epimystic Mend does
it. Without that program, someone who can program does it from this text.
What follows after the words is not text. Do not save this file from a text editor.

${COMPANION.join('')}`);

const piece = ({ name, made }, { x, n, k }, called = short(name)) => fill(`EPIMYSTIC MEND

This is place ${x} of: ${called}
${n} places were made on ${day(made)}. Any ${k} places bring all of it back. Epimystic Mend does it.
Without that program, someone who can program does it from this text. Keep this piece in a
place of its own. It holds its part and no more, but it is not locked.
What follows after the words is not text. Do not save this file from a text editor.

${PIECE.join('')}`);
/* what a piece says of itself, for when it is alone and its record cannot be read; and whether these words are still what they were */
const said = (b) => /^This is place \d+ of: (.{1,400})(?:\n\d+ places were made on (\d{4}-\d\d-\d\d)\.)?/m.exec(b.toString('utf8')) || [], nameOn = (b) => said(b)[1] || null;
const alone = (b, c) => { const [, name, made] = said(b); return !!made && b.equals(piece({ name, made }, c, name)); };

module.exports = { SPACE, VALUES, COMPANION, PIECE, companion, piece, nameOn, alone };
