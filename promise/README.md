# Epimystic Promise™

What have I promised, and can all of it be kept?

You write what you have promised, how many hours it still takes, and the day it is due. Promise says whether all of it fits into your days. If not, it says on which day it breaks, and which promises could move, or be released, so that all the rest can be kept. Before you promise something new, it gives you the earliest day you can honestly name.

![The page with a made-up life. It says that not all of it can be kept, names the day on which it breaks, how many hours are lacking, and three ways to mend it, each with a new day. Below, a line shows what this person can do by each day, and steps show what was promised by then. Where a step stands above the line, there is too much.](paper/shot.png)

Download [`promise.html`](promise.html) and open it with a double click. It is one file and needs no network. What you write stays on this device.

[DESIGN.md](DESIGN.md) tells how it was formed. [Promise - Epimystic.pdf](Promise%20-%20Epimystic.pdf) tells it on a few printed pages.

## How it goes

1. **My hours.** What you can really give on each weekday. Days that are different (a journey, a holiday) are set apart. Of today it counts no more than what is left until midnight; if you can give less, write it under *Still left of today*.
2. **What I have promised.** What, to whom, hours left, by when. If needed: not before a day, and part of something larger.
3. Read the first line. *All of it can be kept*, or not.
4. **Before you promise**, write how long the new thing takes and read the day.
5. When something is done, say how long it took and whether the other one has it. A promise is kept when it has arrived. If it comes back to you, *More is to be done* opens it again.

*Look at an example* shows a full life. Your own is not touched by it, and what you change in the example is not kept.

Every morning: write how many hours are still left of what you worked on, and read the first lines.

## What it says

| | |
|---|---|
| Can all of it be kept? | exactly, for the hours and days you wrote |
| Where it breaks | the first day, how much is lacking then and how much in all, and which promises stand in each other's way |
| What would mend it | every single promise that would, if it moved or was released, with the day it would have to move to. If there is none, two or three that together would. If more would have to move, it says so. A part can move alone up to the day of its whole. Beyond that day the whole moves with it |
| What is past its day | the earliest honest day for each, all of them together |
| Something new | the earliest honest day. What is late is counted too, because it still has to be done |
| Today | how much has to be done today at least and one way to divide it, or that you may rest, and until when |
| The black dot | the promise that can wait the least |
| Beside each promise | *could take 10 h more*: as long as all the others take what you wrote. *cannot wait*: some of it has to be done today |
| What has ended | kept, released, not kept, and how far your estimates lie from what things take |
| Money | until when your own money is enough, on whom you lean after that, and how late theirs may come |

In the picture the line is what you can do, added up from today, and the steps are what you have promised by each day. The steps have to stay below the line.

Hours can be written as 6, 1.5, 1,5, 1:30 or 90 min. Sums can be written as in India, Germany or America: 1,25,000 or 1.250,00 or 1,250.00. What could be read in two ways is asked again.

## Keeping it

The browser keeps what you write until its data are cleared. It is stored there unsealed. *Save to a file* and *Open a file* carry everything to another device.

- When you open a file, what was there before is put aside, and *Bring back what was here before* brings it back.
- Two windows of the page know what the other one writes.
- What cannot be read is put aside and never written over.
- When the browser keeps nothing, the page says so. A private window keeps everything only until it is closed, and the page cannot know that.

## What it cannot do

- It knows only the promises you wrote down.
- The hours are your own estimates.
- It treats work as something that can be divided over the days. What has to be done in one piece may need more room than it shows.
- It does not know that one thing has to be finished before another can begin, except by the day you give.
- A promise that cannot be begun before a certain day is counted exactly, but the picture does not show that. The page then says so below the picture.
- It says what fits, and not what matters.
- It is no financial advice.
- It was tried in Chrome on one computer, on a screen of the size of a phone, and not on a real phone or with a real screen reader.
- Another AI, which had not made it, tried to break it within this project, and it broke. What broke is repaired, and the tests look for it. No one outside this project has examined or used it yet.

## What was tried

| What | Result |
|---|---|
| 4,000 lives made up by chance, with 1 to 6 promises each, 1,923 of them with too many. What fits, the first day it breaks, the earliest honest day, the room, the rest, today and how to divide it, what mends it and what leads were counted a second time in another way, as the most that can flow from promises through days | the same in all |
| 1,136 other lives made up by chance, with something past its day or a part of something larger, 11,402 hours in them | every hour is counted in the day that is named |
| 150 lives made up by chance and shown by the page, 1,029 sentences read back from it and each checked by that flow, without the program that made them; the picture was read back as well | every sentence true |
| 3,000 cases of money made up by chance, against the plain definition | the same in all |
| 66 ways to write hours and sums, and 136 sums in the style of 17 languages and countries | read as they were meant, or asked again |
| 4,000 damaged files | 2,646 refused with a reason, 1,354 still right enough to be counted |
| In a real browser: a life written from nothing until its promises are kept, the evening, midnight, a week, other time zones, two windows, a full store, broken files, the keyboard alone, the size of a phone | 234 checks, all held |
| The tests themselves: the program was broken on purpose in 23 ways | each noticed, three of them only after the tests were mended |
| 120 promises over a year | 0.1 to 0.4 seconds for everything that is counted at one change: the best of three tries in several runs, depending on how busy the computer was with other work |

The checks need Node.js 22 or later, and the one in a browser needs Chrome or Edge. Type each command in the main folder.

```sh
node promise/tests/test.js
```

```sh
node promise/tests/page.mjs
```

After a change in `source/` this puts the page together again:

```sh
node studio/build.mjs promise
```

And this makes the paper:

```sh
node promise/paper.mjs
```

## Files

| | |
|---|---|
| `promise.html` | the product, one file |
| `Promise - Epimystic.pdf` | the paper, made by `paper.mjs` |
| `source/` | `promise.js` makes all sums, `page.*` shows them |
| `tests/` | `test.js` checks the sums, `page.mjs` the page. `flow.js` is the second way of counting, `words.js` reads the sentences |
| `results/` | the numbers of the last run |
| `DESIGN.md` | the twelve steps, what was simply chosen, and where it meets existing work |
| `LICENSE` | the Apache License 2.0 |

Copyright 2026 Epimystic. Open source under the Apache License 2.0, see [LICENSE](LICENSE). The name was not checked against registered trade marks.
