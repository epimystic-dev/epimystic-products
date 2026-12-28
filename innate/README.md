# Epimystic Innate™

Every number is a world, and every world has a law of its own. No one will tell you what it is.

It is a game of finding out. You lay stones in a row and say whether the row will hold or fall. The world answers. From what holds and what falls you find its law.

![A made-up world after four rows. On the left the two rows that hold, on the right the two that fall, one of them unexpected. In the middle a loose cloud of dots, the laws that are still possible: 26 of 214. Under it the last row, what the world said about it, the two buttons It will hold and It will fall, and twelve kinds of stones. At the bottom stand two rows that differ by a single stone, of which one holds and the other falls.](paper/shot.png)

Download `innate.html` and open it with a double click. It is one file and needs no network. It keeps on this device in which worlds you have been and the rows you laid there, and nothing else.

[DESIGN.md](DESIGN.md) tells how it was formed. [Innate - Epimystic.pdf](Innate%20-%20Epimystic.pdf) tells it on a few printed pages.

## What it is for

- A quiet quarter of an hour in which nothing is asked of you except to think.
- Two people at one table: one lays the row, the other has to say what will happen, and why.
- A world made for someone: you choose the law, they get a code and have to find it.
- To practise what all learning rests on: to expect something, to try it, and to let the answer change what you thought. Whether it makes anyone better at anything else is not known.

## How it goes

- **Lay stones** by pressing them. Press a stone in the row to take it away. A press between two stones puts the next one there. *Clear the row* takes all away.
- **Say what you expect.** *It will hold* and *It will fall* are the only ways to try a row. The first time you can only guess.
- **The dust** above the row is every law a world like this could have. Each answer takes away those that no longer fit, and mostly names one of them. When one is left, you have seen enough to know it.
- When two rows differ by a single stone and one holds and the other falls, they are laid beside each other. Look at that stone.
- **Lay a telling row for me** gives you a row that takes away much whatever the answer, mostly about half of what is still possible, and says how much. When only one law is left and you do not see it, it gives you a row that is one stone away from one you know.
- **I know its law. Ask me**: the world shows you six rows you have not seen. If you are right about all six, it opens and says its law. If not, the six are laid with the others, and you go on.
- **Press the name of the world** to go to another one: by its number, by a word (your name is a world too), or by a code. *Where you have been* shows the laws you found and the worlds that still wait. A world that you leave keeps its rows.

There is no score and no clock, and nothing is lost by being wrong.

With a keyboard: arrows move the mark, Backspace takes a stone away, Delete takes all away, H and F say hold and fall.

## The worlds

| Worlds | Depth | What is new | Laws in the dust |
|---|---|---|---|
| 1 to 5 | 1 | dark and light, round and square | 103 |
| 6 to 12 | 2 | small stones | 170 |
| 13 to 24 | 3 | pointed stones | 214 |
| 25 to 50 | 4 | a law rules only among some of the stones | 487 |
| 51 to 100 | 5 | a law is made of two | 30,703 |
| 101 and up | 6 and more | laws within laws, one part more for every ten times as many worlds | about 32,000 of them |

World 7 is the same world for everyone. Each depth begins with what a single stone shows and ends with what needs the whole row. A world can stand in the address of the page: `innate.html#7`.

## What it cannot do

- Six right answers are good evidence that you found the law, not proof.
- From depth six on the possible laws are too many to count. The dust then shows all simpler ones and many deep ones, always with the true one among them.
- The numbers go as far as 999,999,999,999. Above a hundred it happens that a world has the law of an earlier one, in about one of 500.
- Whoever reads the program can find the law of any world. The code of a made world hides its law from the eye only. About one mistyped code in 70,000 leads to another world (25 of 1.7 million that were tried).
- How hard a world is was judged by a rule and by a player made of a program, not by people.
- It keeps the last 300 worlds in which you laid a row, and shows the last 60 of them.
- All checks were made in Chrome on one computer. The phone in them is a window of that size, not a real one.
- No one outside this project has examined or played it yet. Whether the way from world to world suits people is not known.

## What was tried

| What | Result |
|---|---|
| 1,214 laws on 72,840 rows: a second program, in another language, reads only the sentences and judges the same rows | the sentence and the law agree on all |
| The dust up to depth five, and the 67,245 laws a person can make of two, counted a second time in another way | the same laws, none twice, none missing |
| Worlds 1 to 20,000 and eight very large ones (`test.js 20000`) | always the same; no two of the first hundred alike; in each between 16 and 86 of 100 rows hold; none of the deep ones simpler than its depth says, and none of 14,826 parts of their laws could be left out |
| A player made of a program that always believes the simplest law that still fits (`way.js`) | needs 4 to 11 rows in worlds 1 to 24, 5 to 12 up to world 50, 4 to 13 up to 75, and 11 to 21 up to 100 |
| A player who asks for telling rows, in 48 worlds of depth 1 to 8 | 7 to 9 tries on average up to depth 4, 15 from depth 5 on, until one law is left |
| The same with rows laid by chance | from a fifth more up to three times as many tries; in one world two laws were still left after 80 rows |
| 431 telling rows | if the less welcome answer comes, mostly about half of the laws stay, and never more than 73 of 100. The page says the exact numbers before you answer |
| 5,479 other laws that still fitted after five rows | 6 of them would answer all six questions rightly |
| 79 laws that are right for 80 of 100 rows or more, asked when the dust was down to one | none of them would answer all six rightly |
| 64 times six questions | never about a case, such as a row with no dark stone, of which the world had shown no example |
| 845 worlds as one person makes them for another, 53,676 mistyped codes | all came back; 2 of the mistyped ones passed |
| In a real browser: a first minute in six sizes of window, worlds played, opened, left and taken up again, in two windows at once, the keyboard alone, the size of a phone, 19 kinds of damaged memory | 74 checks, all held |
| How long the page is busy before a new world appears, on a processor slowed down four times | about one second at most, mostly less than half: the best of several tries, while the computer was busy with other work. No script for this lies in `tests/` |

Another AI, which had not made it, played it and tried to break it, within this project, in December 2026. What was found wrong is repaired, and each fault has its check in `tests/`.

The checks need Node.js 22 or later. The first one also needs Python, and the second one needs Chrome or Edge. Type each command in the main folder.

```sh
node innate/tests/test.js
```

```sh
node innate/tests/page.mjs
```

This one looks at 20,000 worlds and takes some minutes:

```sh
node innate/tests/test.js 20000
```

This one is a measurement and no test. It lets the player made of a program play the first hundred worlds:

```sh
node innate/tests/way.js
```

After a change in `source/` this puts the page together again:

```sh
node studio/build.mjs innate
```

And this makes the paper and the picture above:

```sh
node innate/paper.mjs
```

## Files

| | |
|---|---|
| `innate.html` | the game, one file |
| `Innate - Epimystic.pdf` | the paper, made by `paper.mjs` |
| `source/` | `innate.js` holds the laws and the worlds, `page.*` the stage |
| `tests/` | the checks named above; `words.py` is the second program that reads the sentences, `way.js` measures how hard the worlds are |
| `results/` | the numbers of the last good run |
| `DESIGN.md` | the twelve steps, what was simply chosen, and where it meets existing work |
| `LICENSE` | the Apache License 2.0 |

Copyright 2026 Epimystic. Open source under the Apache License 2.0, see [LICENSE](LICENSE). The name was not checked against registered trade marks.
