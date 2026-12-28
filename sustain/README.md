# Epimystic Sustain™

What holds itself, what has to be fed, and what must be lit once.

You write in plain lines what needs what. Sustain shows whether the thing can hold itself, what it lives on from outside, what must be lit, and what would end with each part, after how long, and until when it could come back. *Lit* means that someone has to carry a part once so that the thing starts.

![A made-up bakery in which the oven has ended. On the left a circle with nine parts: flour, street and power still stand on the outer circle, the others have faded. On the right the page says what ends at once, after two weeks and after 44 days, and that everything would stand again if the oven came back within 44 days.](paper/shot.png)

Download [`sustain.html`](sustain.html) and open it with a double click. It is one file and needs no network. It keeps what you write on this device only.

[DESIGN.md](DESIGN.md) tells how it was formed. [Sustain - Epimystic.pdf](Sustain%20-%20Epimystic.pdf) tells it on a few printed pages.

## What it is for

- A shop, a school, an association: what would really happen if the grant, the founder or the oven were gone?
- Something new that will not start: does something have to be carried once, and what is the least that is enough?
- A handover: what still needs me, how long may I be away, and when can I go?
- Teaching: ponds, power grids, money, families.

## How to write it

```text
bread needs flour, oven, baker
baker needs wage, bread or rice
flour comes from outside
customers last 2 weeks
shop is made of bread, oven, baker
when the oven stopped: bread ended, customers stayed
keys need me or Anna
```

- Commas and *and* mean all of them. *Or* means one of them is enough. Where it could be read in two ways, put brackets: `lunch needs (bread and butter) or cake`.
- *Lasts* says how long a part stays when something it needs has ended. Without it, it ends at once.
- *Is made of* names a whole within the whole.
- *When … stopped* is something you have really seen. It is held against your lines.
- *I* and *me* are your own work. It counts as always there, as long as no line says what you need.
- After `#` you can write remarks. A name with *and*, *or* or *needs* in it stands in quotation marks.
- Lists from Word, tables from Excel and several sentences in one line are understood. Names may be in any writing, the words between them are English.

A line that can be meant in two ways is read in one of them, and the page says in which. A line it does not understand it names, with a way to write it. It should never misread one without a word. If it does, that is a fault.

Seven examples are inside. Look at *A bakery* first, press *oven*, and read until when it could come back.

## What it says

| | |
|---|---|
| What must be lit once | what holds when it runs and cannot start, and the fewest parts someone has to carry once |
| What carries itself | the rings in which each part carries the next |
| What has to be fed | what comes from outside, and what most depends on |
| What starts by itself | what forms step by step from that |
| What cannot hold | what lacks a support, and which single support would change most |
| What carries most | the parts with which most would end, and what that is |
| Held against the world | where what you saw says something else than what you wrote |
| And you? | what needs only you, what would end without you and when, whether the one you named could really take over, and in the end that you can hand it over |

Press a part in the picture to see it end. Press several to see them end together. Printed, the page is the picture, what it says, and your lines below it.

What you wrote before you opened an example or a file stays under *Look at*.

## A handover

Write what needs you: `keys need me`. Read *And you?*. For each part it names, write who or what could do it instead: `keys need me or Anna`, and where that comes from: `Anna comes from outside`. When nothing would end without you, the page says so.

## What it cannot do

- It knows only what you wrote. A support you did not think of is missing here too.
- It counts whether something is there, not how much of it. It cannot say that two out of three are enough.
- The days are the ones you gave. What can come back comes back at once here. In the world that takes its time.
- With very many parts in one tangle it does not try every way to light it. Then it says that perhaps fewer would do.
- That a part carries much does not say what it is worth.
- A line about a person speaks of what they do in this thing, never of them.
- No one outside this project has examined or used it yet.

## What was tried

| What | Result |
|---|---|
| 2,500 things made up by chance, up to 9 parts each. Everything Sustain counts was counted a second time by looking at every possible group of parts | the same in all |
| 4,822 endings: what falls, when, and what stays. For each of them the return on every single day, 10,949 in all | the same as a clock that walks through the plain rule |
| The fewest parts to be lit, in 1,513 things that had something to light | none smaller exists |
| 2,500 other things made up by chance, written down as people write, then read. 21,889 sentences about them, taken apart again and counted a second time: names, numbers, times, one or several | every one true |
| 48 things described as people would describe them, from a clinic to a war economy, 490 sentences | every one true |
| 286 lines as people write and paste them, and 40,000 lines of rubbish | understood as meant, said back, or named as not understood |
| In a real browser: endings, a handover, 60 parts on one picture, the size of a phone, the keyboard, paper, files of other programs, what a person wrote before | 67 checks, all held |
| 150 parts: how long the page is busy after you stop typing | 0.1 to 0.5 seconds: the best of four tries in several runs, depending on how busy the computer was with other work |

Another AI, which had not made it, tried to break it, within this project, in December 2026. What was found wrong is repaired, and each fault has its check in `tests/`.

The checks need Node.js 22 or later, and the one in a browser needs Chrome or Edge. Type each command in the main folder.

```sh
node sustain/tests/test.js
```

```sh
node sustain/tests/says.js
```

```sh
node sustain/tests/page.mjs
```

After a change in `source/` this puts the page together again:

```sh
node studio/build.mjs sustain
```

And this makes the paper:

```sh
node sustain/paper.mjs
```

## Files

| | |
|---|---|
| `sustain.html` | the product, one file |
| `Sustain - Epimystic.pdf` | the paper, made by `paper.mjs` |
| `source/` | `sustain.js` reads and counts, `words.js` puts it into sentences, `page.*` draws and shows it |
| `tests/` | the checks named above. `lines.txt` shows how each kind of line is read, `things.txt` holds the descriptions |
| `results/` | the numbers of the last good run |
| `DESIGN.md` | the twelve steps, what was simply chosen, and where it meets existing work |
| `LICENSE` | the Apache License 2.0 |

Copyright 2026 Epimystic. Open source under the Apache License 2.0, see [LICENSE](LICENSE). The name was not checked against registered trade marks.
