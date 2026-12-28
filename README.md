# Epimystic products

Eighteen small tools, each for one need. They run on your own computer, without an account and without a network (only Vessel needs one, when people on other devices take part), and they are open source.

> Part of [Epimystic](https://www.epimystic.com/).

## The products

### With your files

| Product | What it does | How to start it |
|---|---|---|
| [Abide](abide/) | Every moment of a folder, kept whole. | double click `abide/ABIDE.bat` |
| [Seed](seed/) | A file made smaller and given back exactly. | drop a file on `seed/CONDENSE.bat` |
| [Mend](mend/) | A file or a folder that can heal when it is damaged. | double click `mend/MEND.bat` |
| [Kin](kin/) | Finds what belongs together in your own files. | double click `kin/KIN.bat` |
| [Womb](womb/) | Try anything in shelter. Then let it be born whole, or let it go. | double click `womb/WOMB.bat` |
| [Deed](deed/) | A row of steps that knows its way back. | double click `deed/DEED.bat` |
| [Cease](cease/) | Is it really over? What is left of a program on this computer. | double click `cease/CEASE.bat` |

### With other people

| Product | What it does | How to start it |
|---|---|---|
| [Sheaf](sheaf/) | A secret held by several, and by no one alone. | open `sheaf/sheaf.html` |
| [Moment](moment/) | Everyone answers the same question alone. All of it opens at once. | open `moment/moment.html` |
| [Vessel](vessel/) | A small private place to talk and to share files. | double click `vessel/VESSEL.bat` |
| [Promise](promise/) | What have I promised, and can all of it be kept? | open `promise/promise.html` |
| [Witness](witness/) | What was expected and what came back. Eight words that you give away show every later change to what was written before. | open `witness/witness.html` |
| [Remain](remain/) | What remains when you are gone, and who can go on with it. | open `remain/remain.html` |

### To see what is there

| Product | What it does | How to start it |
|---|---|---|
| [Sustain](sustain/) | What holds itself, what has to be fed, and what would end without you. | open `sustain/sustain.html` |
| [Naught](naught/) | What the empty cells of a table mean, and what they do to its sums. | open `naught/naught.html` |
| [Novel](novel/) | Shows where a text says something new. | open `novel/novel.html` |
| [Avail](avail/) | Find out whether a small change really helps you. | open `avail/avail.html` |
| [Innate](innate/) | A game of endless worlds, each with a law of its own. | open `innate/innate.html` |

## Get them

Press *Code*, then *Download ZIP*, unpack it and open `index.html`. It shows all products and opens those that are a single page.

| Kind | What it needs |
|---|---|
| Single pages (Sheaf, Moment, Promise, Witness, Remain, Sustain, Naught, Novel, Avail, Innate) | a browser |
| Programs (Abide, Seed, Mend, Kin, Womb, Deed, Cease) | [Node.js](https://nodejs.org/), in the version that the README of the program names. With version 22.15 or later all of them run, and so do the tests, some of which need Python 3 and Chrome or Edge as well. Womb, Deed and Cease need Windows. The others were tried on Windows only, and the `.bat` files are for Windows |
| Vessel | Python 3 |

Beyond that there is nothing to install and no package to fetch.

## How far they can be trusted

- Every product says itself what it cannot do, and its paper (the PDF in its folder) says how it was tried. **No one outside this project has examined any of them.**
- All but Seed and Vessel were given to another AI, which had not made them, with the task to break them. Every one of them broke, and what broke was repaired. Those that change your files (Womb, Mend, Abide and Deed) went through this several times. Such an examination finds much, but not everything. Keep a second copy of what matters to you.
- Vessel has a cipher of its own that is unproven. Read its notes before you put anything into it whose exposure would do harm.
- The names were not checked against registered trade marks.

## How one is made

The folder [`studio`](studio/) holds the twelve steps by which every product but the two oldest, Seed and Vessel, was formed ([THE WHOLE](studio/THE%20WHOLE.md)), the guide for making a further one ([HOW TO MAKE A PRODUCT](studio/HOW%20TO%20MAKE%20A%20PRODUCT.md)), the guide for breaking and mending it ([HOW TO EXAMINE A PRODUCT](studio/HOW%20TO%20EXAMINE%20A%20PRODUCT.md)), and the few tools that build and check everything. Each product has a `DESIGN.md` that tells what each step became in it (Seed and Vessel have steps of their own), what was simply chosen, and what others did before.

```sh
node studio/check.mjs sustain
```

runs all checks of one product. Some of them drive a real browser and need Chrome or Edge, and some need Python 3 under the name `python`. GitHub runs the checks of all products for every change, on Windows Server with Node.js 22. Where a README says that a product was tried on Windows 11 with Node.js 26 only, that is the computer on which it was made.

## Licence

Copyright 2026 Epimystic. Open source under the [Apache License 2.0](LICENSE): you may use it, change it and hand it on, also in your own products, as long as you keep the notices. The licence gives no right to the name Epimystic or to the product names.

The pages use the typeface Inter, Copyright 2016 The Inter Project Authors, under the [SIL Open Font License 1.1](studio/inter.LICENSE.txt). A few short, well-known functions for making or spreading numbers by chance are in the public domain and are used in some places, above all in tests: mulberry32 by Tommy Ettinger, sfc32 by Chris Doty-Humphrey, splitmix32, prospector32 by Chris Wellons, and FNV-1a by Glenn Fowler, Landon Curt Noll and Phong Vo. The generator xorshift32 was published by George Marsaglia in 2003, and some multipliers are known from MurmurHash3, xxHash and older generators. Parts of the arithmetic of Seed have the usual forms of the PAQ programs, and its papers quote published results of others; [its `DESIGN.md`](seed/DESIGN.md) and [`results`](seed/results/) name them. Apart from this no program in here uses code or data of others. What earlier work a product builds on stands in its `DESIGN.md`.

---

*Produced by Epimystic, a human-machine hybrid intelligence, under maker-checker.*
