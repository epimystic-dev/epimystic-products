# Epimystic Naught™

An empty cell is not always nothing.

In every table there are empty cells, zeros, dashes, *n/a*, 999 and 1900-01-01. They mean quite different things, and programs count them as the same or skip them. Naught finds them, asks a few plain questions about them, and then shows what each figure really is and how far it can be trusted.

![A field of dots with ten lines, one for each column of a made-up club. Full dots are values. In some lines stand long rows of hollow signs: cannot be here, not yet, not recorded, really nothing](paper/shot.png)

This is a made-up club of 64 members, after the questions were answered. Four of the ages in it are 999. An ordinary spreadsheet says that the mean age is 111.69. Naught says that it lies between 50.81 and 54.69, if these four are neither younger nor older than all the others.

Download `naught.html` and open it with a double click. It is one file and needs no network. Nothing leaves the page, and nothing is kept in it. [DESIGN.md](DESIGN.md) tells how it was formed, what was simply chosen, and what others did before. [Naught - Epimystic.pdf](Naught%20-%20Epimystic.pdf) tells about it on a few printed pages.

## What it is for

- A list of members, readings or orders, before someone takes an average of it.
- A table from someone else: what do 999, -1 and *k. A.* (German for *not stated*) stand for in it, and what follows from each answer?
- A survey in which some questions were not asked of everyone. A device that was off now and then.
- Finding mistakes: a rule that holds in 35 rows, and the one row that goes against it.
- A few honest sentences under a report: what is missing, why, and between which limits the figures lie.

## How it goes

1. Drop a table on the page (CSV, TSV or .xlsx), or copy cells in a spreadsheet and paste them. Three small tables are inside to try it with. They are made up, and the same three lie in `examples/`.
2. Read the few lines about how it was read. Where the table does not prove it (is 1.234 a little more than one, or more than a thousand?), the page says what it took for granted, and one press changes it.
3. Look at the field. Each line is a column, each dot a place in it. Full dots are values, hollow signs are nothings. Press one to see its question.
4. Answer the questions. They are about places that belong together, not about one cell after the other: *Children is empty where Has children is no (35 rows). What is it?* Every answer changes the field and the figures at once and can be taken back.
5. Read what the figures really are: count, sum, mean and middle of the number columns, as one number or as two exact limits, and beside them what an ordinary spreadsheet says, and how wrong its mean is at least and at most.
6. Take the table with you, as .xlsx, as CSV or by copying. It has the same cells, and beside every column with nothings a new one that names them. Dropped on the page again, it brings your answers with it.

## The kinds, and what a figure makes of them

| Kind | Means | In a figure |
|---|---|---|
| cannot be here | the question does not arise in this row | left out |
| not yet | it has not come, and it still can | left out, and the figure is called *so far* |
| not recorded | it is there, and nobody looked or wrote it down | anything between two bounds |
| really nothing | someone looked, and it is zero | zero |
| cancelled out | there was something on both sides, and together it is zero | zero |
| has ended | it was here, and it is over | left out |
| unsure | nobody has said | left out, zero, or anything between the bounds |

The bounds are the smallest and the largest known value of the column, unless you write others. A limit such as <0.05 has bounds of its own: anything from 0 to 0.05.

## What it finds by itself

- **Signs in disguise.** A value that looks like a sign (999, -1, 9999-12-31, *test*, *k. A.* and some 600 words and signs in about 40 languages) and also stands out: it lies far from all others, or stands there far too often. Naught says why it doubts such a value.
- **Doubtful zeros.** A zero that has no small values beside it, or stands there far more often than they do.
- **Rules.** *End date is empty exactly where Status is open.* One value, several values, a number or a date from which on, another column that is empty or filled, or the order of the rows. The rows that go against a rule are listed. A rule is told only if chance alone would bring one up in fewer than one of a hundred such tables. How that is counted stands in `source/naught.js` above `chance`.
- **Differences.** Where one column is *in* minus *out*, a zero from 25 in and 25 out is told apart from a zero where nothing moved, and from a zero that is a mistake.
- **Lines of totals** at the end, which would count everything twice, also when a remark stands below them.
- **Numbers that only name.** 01067 beside 10115 is a postal code. It gets no mean, and the zero in front does not make it a missing one. Naught may still ask about it if it comes at least three times as often as any other code.

What it only suspects, it does not decide. Until you have answered, a suspicion makes the limits wider and nothing else. What the table says by itself (*unknown*, a zero beside small numbers, <0.05) is taken at its word, and you can change that too.

## What it cannot do

- It cannot know why a place is empty. If you give a wrong answer, the figures follow you.
- The limits hold only if the unknown values really lie between the bounds. What was left out because it was very high or very low may lie outside.
- A zero in a rating from 1 to 5, or a single 99 among ages, can be real or not. No counting can tell, and it does not ask.
- Where zeros are honest and far more frequent than small values (rain, days ill, discounts), it does ask, although nothing is wrong. The same can happen with postal codes, when most members of a club live in one town.
- It does not find rules that need two columns at once, and it does not know the reason behind a rule. It looks for differences only in tables with up to 60 columns of numbers.
- Part totals between the rows are counted like rows. It says so only if a line of totals at the end shows it.
- Numbers with a unit in the same cell (12 kg) are taken as words. Old .xls files and files with a password have to be saved as .xlsx or CSV first.
- A cell that begins with = stays text in the .xlsx it writes. In a CSV or a copy it stands as it was, and a spreadsheet will calculate it. The page says so when it happens.
- The table given back holds your answers, but not the bounds you wrote, not how you told it to read the file, and not that it should count a number which it had taken for a name. If you write a value into it later, change or empty the word beside it as well. Otherwise the word counts and not the value.
- It gives no likely value for a missing one, no test and no forecast. It is no statistics program, and it gives no advice about people.
- No one outside this project has examined or used it.

## What was tried

| What | Result |
|---|---|
| The limits of count, sum, mean and middle for 1,751 small columns and 699 written tables with random answers. 1,922,402 ways of filling the open places with values between the bounds were tried, one after the other | the smallest and the largest of all ways are the limits, every time |
| Rules of absence in 1,000 tables made by chance, searched a second time slowly by the plain definition, with chance as an exact fraction | the same 1,248 rules, none missing and none too many |
| 2,000 tables with holes anywhere, in which no rule is true | a rule was told in none. 20 would have been allowed |
| What the page says about 3,000 tables with rules and exceptions, and why it doubts a value in 6,000 columns with signs, read back by a second program and counted again in the raw cells | 17,992 sentences, all true |
| 1,500 columns of figures as nine countries write them | all read right, except 146 that can be read in two ways, and these say so |
| 2,000 tables written with four separators, two quotation marks, doubled or with a backslash, three line ends | all came back as they were |
| 1,500 texts of random letters, figures, marks and separators | 1,229 read, and what was given back is read as the same table; 271 refused in plain words, none hung |
| 300 workbooks with a few bytes changed | 50 read, 250 refused in plain words, none hung |
| A second program in Python: 160 text files by its csv module, 120 workbooks from hand-made XML, 60 long columns against fractions, and what Naught gives back | 598 checks, all held |
| Signs planted in 18,000 columns of 400 numbers, dates or texts, once or in 2, 5 or 20 of 100 rows | found in 91.0 %: once 82.6 %, in 2 of 100 rows 92.5 %, in 20 of 100 94.9 % |
| Words for nothing in many languages planted among numbers, names and remarks, 288 columns | found in 100.0 % |
| Honest values in 32,800 ordinary columns of 41 kinds, such as ages, prices, ratings, dates, rents, and postal codes spread over a whole country | doubted in 0.2 % |
| 3,200 columns with honest zeros far more frequent than small values (rain, days ill, discounts), or with a family called Null | asked about in 83.1 %, although nothing is wrong |
| The page in a real browser: dropping, pasting, answering, the field, only the keyboard, a phone, right-to-left names, paper, saving and dropping again | 89 checks, all held |
| 100,000 rows and 12 columns, from the drop to the picture | 2.2 seconds as CSV (6.3 MB), 5.0 as .xlsx; the best of 5 tries on a computer that was busy with other work. An answer then takes 29 milliseconds |
| By hand, once each: a file of 80 MB with 189,203 rows, and a table of 1,000 columns and 400 rows | 4 and 6 seconds |

With Excel itself (version 16, by hand): it opened four workbooks that Naught wrote without a complaint. Codes kept their zeros, days were days, and no cell became a formula. Its own count, sum, average and median of the 14 columns of numbers in the three examples are what Naught calls an ordinary spreadsheet. Two workbooks that Excel wrote, with joined cells, hidden rows, formulas and both of its calendars, were read with the same value in every cell. Not tried: browsers other than Chrome, and other spreadsheets.

On 24 December 2026 another AI, which had not made it, took it apart within this project with programs of its own. About fifty faults came out, among them postal codes with a zero in front reported as *not recorded*, a year above a column counted as a value, and 1.234 read a thousand times too small without a word. They are mended. Part 9 of `tests/test.js`, `tests/says.py` and the middle of `tests/page.mjs` hold the checks for them. Then the program was broken on purpose in 26 ways. The tests noticed 22 at once and the other four after checks had been added or made sharper.

The first four of these commands are the checks, the last two make the measurements again. They are typed in the main folder. The 5 at the end of the last one is the number of tries. All of them need Node.js 22.2 or later, the second and the third also Python 3, the fourth and the last also Chrome or Edge.

```sh
node naught/tests/test.js
```

```sh
python -B naught/tests/second.py
```

```sh
python -B naught/tests/says.py
```

```sh
node naught/tests/page.mjs
```

```sh
node naught/tests/measure.js
```

```sh
node naught/tests/speed.mjs 5
```

## Files

| | |
|---|---|
| `naught.html` | the product, one file |
| `Naught - Epimystic.pdf` | the paper, made by `paper.mjs` |
| `examples/` | three made-up tables: a club, a farm, a shop |
| `source/` | `naught.js` reads, finds, counts and gives back, `examples.js` holds the three tables, `page.*` draws and asks. `node studio/build.mjs naught` puts them together |
| `tests/` | the checks named above |
| `results/` | the numbers of the last good runs. The table above and the paper are made from them |
| `DESIGN.md` | how it was formed in twelve steps, what was simply chosen, and where it meets existing work |
| `LICENSE` | the Apache License 2.0 |

Copyright 2026 Epimystic. Open source under the Apache License 2.0, see [LICENSE](LICENSE). The name was not checked against registered trade marks.
