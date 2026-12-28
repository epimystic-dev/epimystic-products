# Epimystic Sheaf™

A secret that no one holds. (A sheaf is a bundle of stalks: tied together they stand, one alone falls.)

![Five dots with the names Meera, Meera, Arun, Devi and Kiran around an empty centre, and beside them the first of five cards: eight rows of four short words](paper/shot.png)

Sheaf turns a password, a key or a few lines into cards for people you trust. Enough of them together bring it back. Fewer learn nothing about it but roughly its length, however long they try and whatever computer they have. No one stands in the middle, and nobody has to remember anything.

Download [`sheaf.html`](sheaf.html) and open it with a double click. It is one file, works without a network and stores nothing.

[DESIGN.md](DESIGN.md) tells how it was formed, what was simply chosen, and what others did before.

## What it is for

- The master key of a password store, so that a family can open it when one of them can no longer be asked.
- The origin of [Vessel](../vessel/), another product here: the key from which the keys of all its members are formed. Whoever loses it can add no one again. Held in cards, it can be brought back.
- The alarm code of an association, the key of an archive, the place where a will lies.

## Make cards

1. Write what should be held, and what it opens. For long texts, seal a file with a password and hold the password.
2. Name the people. Someone who should carry more weight keeps more than one card. Each card also says who keeps the others, unless you take the tick away.
3. Choose how many cards must come together. The page then says by name who is enough and who cannot be missed, and how many cards may be lost. With more than twelve people, or more than twelve groups that are enough, it says how many cards are enough instead of naming the groups.
4. Let the page make them. Before you see them, it reads each one back, looks whether all of them fit together, and tries the ways of putting enough together (all of them, or 3,000, or as many as two seconds allow).
5. Print them, or save them as files. Each holds one card and, below it, the complete method for someone who has no program.

Give each card by its own way, and a copy of `sheaf.html` with it. When everyone has theirs, clear the page, and delete the card files if you saved any.

## Bring it back

Type the words of the cards, paste them from a message, or open the files. Row numbers, capital letters and other words around a card do not matter. The page mends one or two misread words on a card, up to four words written as `?`, a word left out and a word written twice, and says what it mended. Where hardly anything is left to check a mended card with, it says that too. What cannot be read is named by row and word.

Bring one card more than needed if you can. Then a card that is not true shows itself, and is named. A card forged by someone who had already seen the secret is harder: one card more shows that something is wrong, and nothing is given out; two more show which card it is.

You can also type a single card, just to see whether it is whole. It shows nothing. Doing this once a year is a good habit.

From enough cards you can make a new set, make a lost card again, or make one card more for a new person. The last two go for every set that is open, also for one that only stands for a card.

## Cards held by further people

Under each card stands *Let further people hold this card*. The card is then held by a new set in its turn: one branch of a family, two of three people in an office. Its cards are typed in together with the others, in any order.

## When it is over

New cards do not end old ones. With `n` cards of which `k` are needed, a set has ended when `n - k + 1` of its cards are destroyed. The page tells you the number. A card made in addition raises it by one. A card held by further people counts as destroyed when their set has ended.

## What it cannot do

- Whoever makes the cards knows the secret at that moment, and so does the device. If the device is watched, the secret is seen before it is held.
- Whoever brings enough cards together knows the secret from then on, and can make a false card that brings back something else. Among exactly enough cards no one can notice it.
- A few cards tell about how long the secret is, and nothing else about it. A part of one card more, together with them, tells a part of the secret.
- A card with three misread words can look whole by accident: in the last run 14 of 400,000 did with 40 words, and 58 of 200,000 with 100 words. The cards then do not fit together, and nothing false is given out.
- If more cards are lost than can be missed, it is lost for good. No one can help.
- Cards do not know whether what they open still exists. After changing a password, make new cards and destroy the old ones.
- That few cards tell nothing is arithmetic. It rests on this device giving true chance, and on a page that no one has changed. The page refuses a source of chance that is dead or repeats itself; a weak one it cannot recognise. Keep your own copy of the file.
- *Clear this page* does not reach what was printed, saved as a file or copied.
- It was tried in Chrome and Edge on Windows, not in Safari or Firefox, and not on a real phone.
- On 23 December 2026 another AI, which had not made it, had the task to break it, and it broke. What broke is repaired, and the tests look for it. No one outside this project has examined or used it.

## What was tried

| What | Result |
|---|---|
| Too few cards, two needed: for every word that can stand on a card and every secret, how many ways lead there? | exactly 1 for each of the 4,096 secrets, in all 520,093,696 cases |
| The same code over a field of 16 values, up to four cards needed, every choice of cards | exactly 1, in all 1,352,704 cases |
| Two to sixteen needed: can the equations of someone with one card too few be solved for every secret? | in exactly 1 way, in all 7,991 choices of cards tried |
| 216 sets of 2 to 9 cards, every way of choosing enough | all 5,808 brought the secret back |
| Cards with one wrong word at every place, two wrong words, two neighbours exchanged, four unreadable words, two unreadable and one wrong, a word left out, a word written twice | all 9,496 mended |
| 6,000 cards with three to seven wrong words | none gave out a wrong secret |
| 4,000 cards spoiled beyond mending | none called whole; 347 could be filled in, and were said to be unchecked |
| One false card among one more than needed, 400 times | named each time |
| A card forged by someone who had seen the secret, 200 times | with one card more nothing was given out, with two more it was named, each time |
| A source of chance that is dead, stuck or repeats itself | no card is made |
| Sets three deep, 300 times, all cards mixed on one table | all brought back |
| `restore.py`, a second program in another language, on 300 sets | all read |
| `tests/byhand.js`, which knows nothing but the printed method, on 300 sets | all brought back |
| The printed method alone, given to six readers (AIs, not people) who knew nothing else | each brought back every set. The places at which they hesitated or could have gone wrong are written more clearly now |
| The page in a real browser: made, misread, nested, lost, forged, saved, printed, cleared | 43 checks, all held |
| The files of the browser after use, searched for the secret (Chrome and Edge, once, by hand) | not found |

Many of the cases are made by chance, so another run gives slightly other numbers. The commands, as typed in the main folder:

```sh
node sheaf/tests/test.js
```

```sh
node sheaf/tests/secrecy.js
```

```sh
node sheaf/tests/page.mjs
```

They need [Node.js](https://nodejs.org/) 22 or later. The first one also needs Python 3 under the name `python`, the third also needs Chrome or Edge. All three together take about a minute, on a busy computer up to three. Each writes the numbers of its last good run to `results/`.

## Files

| | |
|---|---|
| `sheaf.html` | the product. Copy this one file wherever you want to keep it |
| `restore.py` | the second program. It asks for exact words and mends nothing |
| `source/` | `sheaf.js` holds all arithmetic, `page.*` the page. `node studio/build.mjs sheaf` puts them together |
| `tests/` | the checks named above |
| `results/` | the numbers of the last good run |
| `Sheaf - Epimystic.pdf` | the paper, to be handed to people. `paper.mjs` makes it |
| `DESIGN.md` | the twelve steps, what was simply chosen, and where it meets existing work |
| `LICENSE` | the Apache License 2.0 |

Copyright 2026 Epimystic. Open source under the Apache License 2.0, see [LICENSE](LICENSE). The name was not checked against registered trade marks.
