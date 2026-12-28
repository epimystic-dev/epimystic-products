# Epimystic Kin™

Finds what belongs together in your own files.

![The question "deposit back from the landlord" and two places that were found for it, one in a list for moving out and one in a lease. Words of the question are bold.](paper/shot.png)

You say in your own words what you are looking for, and Kin shows the places. It learns from your files alone which words belong together. So a place that has none of your words can come up as well, mostly for a question of one or two words, and after the places that have them. It brings no dictionary, no rules of any language and no trained model, and asks nothing of a network.

It is for the papers of many years: for someone who writes, a family with letters, contracts and minutes, a small association, a researcher with a shelf of PDFs that may not leave the computer. `DESIGN.md` tells how it was formed.

## Run it

Double click `KIN.bat`, or drop a folder on it. A page opens in your browser. Everything happens on your computer. Kin needs [Node.js](https://nodejs.org/) 22 or later and nothing else. If you have closed the page, double click again and it comes back.

`KIN.bat` is for Windows, and Kin was tried on Windows only. On another system type this in the main folder, the one that holds `kin/`, and open the address that it prints:

```sh
node kin/kin.js
```

1. **Choose a folder.** Kin reads text, Markdown, web pages, PDF, Word (also the old `.doc`), OpenDocument, PowerPoint, Excel, EPUB and RTF. What it left out, and why, stands beside your folders. Links, hidden files and folders that programs keep for themselves (`node_modules` and the like) are passed over.
2. **Say what you are looking for**, as you would say it to a person. The names of your files are looked through too.
3. Words of your question that stand in a passage are bold, their kin have dots under them. Below it stands which of your words are elsewhere in the file and which are not in it. Small words that stand everywhere are passed over. For a PDF it names the page.
4. *More like this* and *Not this* move the question. *What stands close to it* shows passages of other files.
5. Words in quotation marks have to stand together as you wrote them. If a word stands in none of your files and looks mistyped, Kin asks what you mean.

Without a question the page shows your files as they stand together: circles within circles, each named by what its files say more often than the others. A black dot is a file that leads its group. Inside a circle you can look only among its files.

When you close the window that `KIN.bat` opened, everything Kin learned is gone. The only thing it writes down is the list of your folders, in `data/folders.json`.

## From the command line

This looks through ninety made-up notes that lie here for the tests. Each ends in a line of keywords. Without these lines, most of the notes would fall into one group on the page, for ninety short notes are little to learn from. Put your own folder in their place.

```sh
node kin/kin.js find "what can I do when I cannot sleep" in kin/tests/texts
```

```sh
node kin/kin.js check "C:/my/papers"
```

`check` tells how well Kin finds in these very files, with kinship and by words alone. No one has to judge anything for it.

## How well it finds

Three sets of texts, asked by 955, 717 and 163 questions of which the right text is known. The other side is BM25, the method most search engines rest on. It was run in 180 ways, on exact words and with an English stemmer and a list of small English words, which Kin does not have. For each set it is credited with the best of the 180, found by looking at the answers. In use nobody can know that one beforehand. Kin has one setting for everything.

| | The right text came first | among the first five | among the first ten | MRR |
|---|---:|---:|---:|---:|
| **955 descriptions of functions in Python's library**, 92,541 words, each asked for by its first sentence | | | | |
| BM25 as it is usually set, exact words | 45.5% | 70.9% | 78.1% | 0.571 |
| BM25 as it is usually set, with English stems and a list of small words | 48.2% | 73.5% | 80.7% | 0.598 |
| BM25, the best of 180 ways | 49.3% | 75.2% | 82.1% | 0.608 |
| Kin | 48.5% | 74.9% | 81.4% | 0.600 |
| **717 manual pages of Git, npm and Perl**, 1.1 million words, each asked for by its line of description | | | | |
| BM25 as it is usually set, exact words | 54.1% | 82.6% | 89.1% | 0.667 |
| BM25 as it is usually set, with English stems and a list of small words | 58.2% | 85.8% | 91.4% | 0.702 |
| BM25, the best of 180 ways | 58.7% | 86.6% | 92.7% | 0.711 |
| Kin | 57% | 86.3% | 92.6% | 0.703 |
| **163 questions and answers that come with Python**, 24,437 words, each answer asked for by its question | | | | |
| BM25 as it is usually set, exact words | 50.3% | 73% | 84% | 0.621 |
| BM25 as it is usually set, with English stems and a list of small words | 58.9% | 85.9% | 90.8% | 0.713 |
| BM25, the best of 180 ways | 63.2% | 87.1% | 90.8% | 0.737 |
| Kin | 55.8% | 82.8% | 88.3% | 0.684 |

MRR is the mean of one divided by the place at which the right text came: 1 if it always came first. Kin against the best of BM25, in MRR, with the bounds within which the difference lies in 95 of 100 cases:

| | Difference | Kin better | worse | A difference as large by chance alone |
|---|---|---:|---:|---|
| Python | -0.008 (-0.021 to +0.005) | 211 | 208 | 24.6% |
| Manuals | -0.008 (-0.026 to +0.009) | 137 | 134 | 35.4% |
| Answers | -0.053 (-0.094 to -0.013) | 25 | 40 | 1.1% |

- On Python and the manuals the two cannot be told apart. On the short answers Kin is worse.
- Kinship changes nothing on these sets that can be told from chance (+0.003, -0.004, -0.010 against the words alone). The texts are short, or people ask for them in the words that stand there. What kinship gives beside that, *More like this*, what stands close, and the circles, was not measured.
- Kin was made and changed while looking at the first set and at other texts. The last two sets were added by its examiner and measured only before the changes and after them.
- All questions were written by people for other purposes.
- Search programs with large trained language models were not measured here. Where there is little text to learn from they will find better by meaning. They bring the knowledge of the web with them.

## What it cannot do

- It learns from your files alone. In a few short files there is little to learn, and it then finds by words, as any search does.
- Your word, or a form of it, has to stand somewhere in your files or their names. If it stands in none of them, Kin cannot know what it belongs to. It says so and finds nothing by it.
- It knows which words keep the same company. It does not know what they mean, and it answers no question. What stands close may contradict.
- It cannot read scanned pages, sealed files, mail, pictures, sound and film. In a PDF, headings with wide gaps between their letters are read letter by letter.
- It does not see that a file has changed or come new until you press *Look again*. At every start it reads everything anew.
- It holds everything in memory. More than about 200 million letters are too much for it; it was tried with 60 million. 1.2 million words took 13 seconds to learn from, a thousand pages of PDF 3 to 13 seconds to read (the best of three runs; the computer was busy with other work).
- In a folder with only a few files, above all with several languages, it takes some small words for important ones, such as *from* in the picture above.
- No one outside this project has examined or used it. Inside the project another AI, which had not made it, tried to break it. What broke was repaired, and the tests look for it.

## What was tried

| What | Result |
|---|---|
| 564 checks of the reading: texts, web pages, office files and PDFs of many kinds, four files written by Word itself, 500 damaged files, 9 made to hold it up for ever | read, or left out with a reason; none stopped it |
| 400 texts cut into passages; words in Latin, Indian, Chinese, Japanese, Korean and Thai writing | no word lost, none twice |
| 2,696 results held against the bare text, 60 groups of words in quotation marks, 25 questions counted a second way | every bold word, every *not in it* and every *elsewhere* is true; the counts agree |
| 177 words that stand mostly in notes of one subject, each asked alone of the ninety notes, with the lines of keywords taken out | for 47 of them notes came up that do not hold the word, 59 in all, always after those that do. 26 of the 59 are of the same subject, by chance it would be 5 |
| The directions of kinship against an exact calculation | at least 98.5% of what the best possible ones hold |
| Folders with a link to themselves, a locked file, a closed folder, a path of more than 260 signs, files that go away meanwhile | read, or named as left out |
| The server: other hosts, other pages, other programs, wrong signs, paths, broken and cut off requests, too little memory | refused, or answered with a reason; it keeps running |
| 20,000 small files; 60 million letters in 60 files (tried once by hand) | read and learned |
| The page in a real browser, a folder with a dangerous name dropped on `KIN.bat`, and slips of the hand on the command line | 46 checks, all held |

```sh
node kin/tests/test.js
```

```sh
node kin/tests/page.mjs
```

```sh
node kin/tests/measure.mjs python
```

The other sets are `manuals` and `answers`. All three are read from what Python, Git and Node.js bring with them, so other versions of these give other numbers. All of it was tried on Windows 11 with Node.js 26.

## Files

| | |
|---|---|
| `KIN.bat`, `kin.js` | the way in: page and command line |
| `lib/read.js` | from a file to its words |
| `lib/kin.js` | passages, families, kinship, groups |
| `lib/worker.js` | holds all of it in memory while Kin runs |
| `kin.html` | the page, made from `source/` by `node studio/build.mjs kin` |
| `results/` | the measurements and what the tests counted |
| `tests/` | the checks named above, and in `tests/texts/` the ninety made-up notes that they read |
| `Kin - Epimystic.pdf` | the paper, made by `paper.mjs` |
| `DESIGN.md` | the twelve steps, what was simply chosen, and where it meets existing work |
| `LICENSE` | the Apache License 2.0 |

Copyright 2026 Epimystic. Open source under the Apache License 2.0, see [LICENSE](LICENSE). The name was not checked against registered trade marks.
