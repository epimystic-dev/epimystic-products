# Epimystic Avail™

Find out whether it really helps you.

You take one small change: a walk before work, half the coffee, the phone left in the hall. Chance draws the days on which you do it. Each day you answer one question of your own. After two to six weeks Avail says how the days with it differ from the days without it, and how easily mere chance could have made that difference.

*To no avail* means: it did not help. Whether it does is the only question here.

![A made-up example. The question was: How long did I sleep? Above one thin line lie the days with a walk before work as full dots, below it the days without it as open dots. A thick piece of the line is the distance between the two middles, 7 h 17 min and 6 h 37 min. The page says: On the days with a walk before work, 40 minutes more. If it did nothing, chance alone would show as much in 3 of 100 cases.](paper/shot.png)

Download `avail.html` and open it with a double click. It is one file and needs no network. What you write stays on this device.

[DESIGN.md](DESIGN.md) tells how it was formed. [Avail - Epimystic.pdf](Avail%20-%20Epimystic.pdf) tells it on a few printed pages.

## Why not simply look?

People remember the good days. They do a thing more often on good days anyway. And they stop when it looks good, or when it becomes boring. Advice from others is about averages of other people. Avail takes this away: neither you nor the page decides which day is which, the result stays covered until the end, and only your own days are counted.

## How it goes

1. **What do you want to try?** One change, small enough for any day, safe, and in your own hands.
2. **What will you ask yourself every day?** You answer with a number, a time of day, a word of your own, or yes or no. A question about the night is answered the next morning, because the night comes after the day.
3. **Is it still at work on the next day?** Then blocks of days are drawn, and the first days of each block are not counted.
4. **How many days?** You say what ordinary days are like and from which difference on it would be worth it. Avail plays every plan through 2,000 times and says how often you would notice that difference. It also says when a plan can show nothing.
5. **What do you expect?** You say it now. At the end it stands beside what came.
6. **The draw.** The page seals its half, you write any word, and the days follow from both. So neither of you has chosen them. If you write down the code and the word, you can see at the end that no day was shifted.

Then every day takes one answer and one press: how it was, and whether the day was as drawn. Only then does Avail tell you what the next day will be.

At the end you read, for example: *On the days with a walk before work, 40 minutes more. If it did nothing, chance alone would show as much in 3 of 100 cases.* Or: *Nothing can be said yet. That is an answer too.* If you went on to the planned end, you also get a range: *What it really does probably lies between 5 minutes and 1 hour 14 minutes more.*

After that you can do the same once more, turn it round and leave it out on some days, or take something new. You can end a round at any time and need no reason. *Look at an example* shows two finished rounds and one that runs. Everything in it is made up.

## What keeps it from happening?

If you want to do something and it does not happen, Avail asks five short questions: is it forbidden or only unusual, could you do a piece of it, is everything there, have you settled on one way, does anything come back? The first gap becomes the change to be tried. Only a rule cannot be closed by trying, and then the page says so.

## Keeping it

The browser keeps your rounds until its data are cleared, and some browsers forget a page after a week without a visit. The rounds are stored there unsealed, twice in turn, so that one copy is whole if the power fails. *Save to a file* and *Open a file* carry them to another device. The page says when you last saved one. What a file holds is added to what is here, day by day, and nothing that is here goes. A copy that no longer fits its own draw changes nothing. The page can be printed; then everything on it is open.

## What it cannot do

- It is for everyday things that you do yourself. It is not for medicines, illnesses, pregnancy, addiction, fasting, eating disorders, self-harm or a crisis, and not for trying something on children or on anyone who has not agreed to it. The page knows many English words for all this and a few in German and Hindi, and stops when it meets one. It does not know them all: of 186 phrases written down only afterwards it knew 138 at first sight. The clear ones among the rest were added. 17 phrases at which it should stop and does not are listed in `tests/words.json`.
- What comes out is true of you and of these weeks. It says nothing about other people, and not that it will stay so.
- You know which day is which. Whoever hopes for something sees it more easily, above all in words and in yes or no.
- If a change does nothing, it will still look as if it did in up to 5 of 100 rounds. That holds for whoever goes on to the end, and also for whoever ends the round when it looks good to them. There are ways round it, see the second table.
- If days are left empty only on one side because they went badly, the answer deceives. When something was seen, the page says whether it would still have been seen if the empty days had gone as badly as the worst one.
- Small effects stay hidden. Six weeks notice a difference of about one usual spread of your days in 80 of 100 rounds, and half of that in 29. The usual spread is about a third of the distance between the two numbers between which nine of ten ordinary days lie.
- What is promised before the beginning takes it that your days have no rare, very bad ones. With one very bad night in fifteen, 78 of 100 were promised in made-up lives, and 46 came.
- What sinks in slowly over weeks helps the days without it as well. That part it cannot see.
- The range takes it that the change does about the same on every day. For words and for yes or no it held what the change did on average on these days in every setting that was tried; that is not proven. For numbers it held in only 92 of 100 rounds when the change worked on one day in eight, and then very strongly.
- A round that is ended early is counted more carefully, and then only very large differences are noticed.
- Whoever sets the clock of the device ahead can see days to come. Someone who can program could read them all, find a word that gives the days they like, or make a whole new draw that fits itself. Only the code and the word that were written down would show that. The answers are not sealed at all.
- It does not remind you.
- It was tried in Chrome on one computer, on a screen of the size of a phone, and not on a real phone or with a real screen reader.
- No one outside this project has examined or used it yet.

## What was tried

| What | Result |
|---|---|
| 31,500 draws, with new halves of the page and with new words | each possible draw comes equally often, within what chance itself allows |
| 6,000 changes made after the beginning: to the page's half, the word, the days told, the plan, what was expected | all noticed |
| 500 rounds on small plans, counted again by going through all possible draws one by one | the same in all |
| 300 rounds counted by a second program in Python, by another method, with up to 3,676,531,250 possible draws | the same seal, days and counts in all, and the same ends of the range in the 226 that have one |
| 400 rounds of every kind, their 3,947 sentences read back by that second program | every number, every side and every singular or plural is right |
| 21 sets of answers, with every possible draw taken as the real one | never more than 5 of 100 false alarms. No chance is in this number |
| 16,500 made-up lives in which the change does nothing: numbers, words, yes and no, missing days, blocks, a trend | "5 of 100" or less is said in 3.6 of 100; by kind between 0.3 and 5.3 (each ±1.1) |
| 4,800 made-up lives in which it does something | the range holds it in 95 to 100 of 100, by kind (each ±1.8) |
| What is promised before the beginning, against other lives | for example said 88, came 88.6; said 87, came 85.2; for blocks said 80, came 81; for a difference that is too small said 36, came 37.6 (of 100, each ±4) |
| 80 rounds lived through day by day, with days away, empty days, corrections and early endings; 150 more with a clock that jumps forwards and back | nothing is told before the day before has its answer, and no side is named that was not told |
| 532 phrases that do not belong here, and 432 harmless ones | it stops at all of the first and at none of the others. They were known while the words were chosen |
| In a real browser: three weeks from the first word to the result, windows open twice, damaged, full and foreign stores, broken files, the keyboard alone, the size of a phone, large letters, paper | 123 checks, all held |

How far the promise about false alarms reaches. The change does nothing; of 100 rounds of three weeks the page would say all the same that something was seen (each ±1):

| Who | Of 100 |
|---|---|
| answers to the planned end | 5 |
| looks every day and ends the round when it looks good | 0.7 |
| looks every day and stops answering when it looks good | 1.8 |
| leaves bad days empty, on both sides | 4.9 |
| asks the page every day, on a copy, what it would say now, and ends when it says that something was seen | 7.3 |
| stops when it looks good, and answers only the last day again | 11.3 |
| leaves bad days empty, but only those with it | 10.4 |
| takes the better of two rounds | 9.6 |
| takes the best of three rounds | 14.2 |

Of those who were deceived by the bad days they had left empty, the page told 81 of 100 that what was seen hangs on the empty days. And when several rounds are over, it says how easily one of them deceives.

Drawing week by week with the free days apart was measured against drawing all days at once, in rounds of four weeks with a real difference of one usual spread. Of 100 rounds it was noticed in (each ±2):

| Days | All at once | Week by week | Free days apart (Avail) | The same draw, usual formula (Student's t) |
|---|---|---|---|---|
| every day by itself | 72.8 | 71.5 | 69.9 | 71.9 |
| free days higher | 55.7 | 54 | 71.6 | 57.5 |
| days like the day before | 74.4 | 81.7 | 86.1 | 79 |
| slowly rising | 59 | 70.3 | 69.2 | 61.5 |
| all three together | 49.5 | 52.4 | 79.2 | 46.1 |

Where no day resembles another, the draw of Avail finds slightly less. Where free days are different, or a day resembles the day before, it finds clearly more. These lives are made up; how days really are was not measured.

When it was finished, another AI, which had not seen how it was made, tried to break it within this project. What it found is repaired, and each fault has a check in `tests/`.

The checks need Node.js 22 or later. The first one also needs Python, and the second one needs Chrome or Edge. Type each command in the main folder.

```sh
node avail/tests/test.js
```

```sh
node avail/tests/page.mjs
```

With `--keep` after it, each of these two also writes its numbers into `results/`, if all checks held. The paper takes them from there.

The measurements in `results/` are made again with this one, and with `days`, `looking` and `ways` in place of `draw`, a minute or less each:

```sh
node avail/tests/measure.js draw
```

After a change in `source/` this puts the page together again:

```sh
node studio/build.mjs avail
```

And this makes the paper and the picture above:

```sh
node avail/paper.mjs
```

## Files

| | |
|---|---|
| `avail.html` | the product, one file |
| `Avail - Epimystic.pdf` | the paper, made by `paper.mjs` |
| `source/` | `avail.js` draws, seals, counts and says it; `page.*` asks and shows |
| `tests/` | the checks named above. `second.py` is the second program, `read.py` reads the sentences back, `words.json` holds the phrases, `measure.js` makes the measurements |
| `results/` | the numbers of the last runs with `--keep`, and of the measurements |
| `DESIGN.md` | the twelve steps, what was simply chosen, and where it meets existing work |
| `LICENSE` | the Apache License 2.0 |

Copyright 2026 Epimystic. Open source under the Apache License 2.0, see [LICENSE](LICENSE). The name was not checked against registered trade marks.
