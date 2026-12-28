# Epimystic Novel™

Shows where a text says something new.

You put in a text. It then stands before you as it is, and the more of a sentence is new, the darker it stands. Dark: said here for the first time. Light: said before. On a computer or phone set to dark mode it is the other way round: what is new stands bright, what was said before stands dim. Press a light sentence, and a thin line leads to where it was said first.

![Two passages of a made-up report. The second is light, with single dark words, and a thin line leads from one of its sentences to where it was said first.](paper/text.png)

Download `novel.html` and open it with a double click. It is one file and needs no network. Nothing you put in leaves the page, and nothing is kept.

[`DESIGN.md`](DESIGN.md) tells how it was formed and what others did before. `Novel - Epimystic.pdf` is a paper of six pages that can be handed on.

## What it is for

- You have written something long: a book, a thesis, a report. Where do you say again what you said already?
- You have to read something long. What is left of it when everything already said is taken out?
- A second version, a tenth press release, this year's report: what does it say that the earlier ones did not?
- A contract that came back: which words are different, and what was taken out?

## How it goes

1. Paste a text, or open a file: .txt, .md, .html or .docx. You can also drop it onto the page. If a file or an example takes the place of your own text, you find yours again at the end of the list of examples, as long as the page is open.
2. If you like, lay earlier texts beside it. What they said then counts as said before.
3. Look at the line of dots. Each dot is a sentence. Large and dark ones are new. From the small light ones a thin arc leads back to the first time. In a long text a dot stands for many sentences; press it to see them alone. Of more than 260 arcs only the strongest are drawn, and the page says so.
4. Below it a line shows how much new each part brings, where the text stands still and where it moves again.
5. *The whole text* shows it in its shades. In a light sentence every word is dark that does not stand as it stood before: another one, one that was added, one in another form, one that has moved. A dark dot stands where words were left out. So no difference in the words, however small, stands light. *Only what is new* takes out what was said already, to read, print or save. *What was said before* lists the repetitions, the longest first.
6. If you laid earlier texts beside it, *What is no longer said* lists what they said and this one does not. With one earlier text the page also says which sentences stand in another order.

Four examples are inside: a report that says some things twice, a yearly report held against the one before, a contract in its second version, and a song with a refrain.

## What counts as new

Not a rare word. Two words that stand near each other in a sentence are a relation, in their order; its beginning and its end count as well. New is the share of a sentence's relations that no earlier place holds. So *The bridge needs the people* can be new although each word is old, and a strange word in an old sentence does not make it new.

Beside it stands a plain measure: how well could each word have been foreseen by someone who has read nothing but this text so far? Both are needed, because each sees what the other cannot. Two sentences were laid before each measure, and it had to say which is newer. 50% means it cannot tell. The sentences are from the manual of Git, 301 new ones and 400 of each other kind:

| A really new sentence of known words, against | New relations | Foreseen |
|---|---:|---:|
| an old sentence with 1 word in 10 exchanged for a rare one | 100% right | 57.9% |
| an old sentence with 2 words in 10 exchanged for rare ones | 99.9% | 1.4% |
| an old sentence with 3 words in 10 exchanged for rare ones | 99.4% | 0% |
| a sentence made only of turns of phrase that stand in other places | 56.1% | 98.5% |

Neither measure brings a list of words, rules of a language or a trained model. Everything comes from your text.

## What it cannot do

- It sees words, not thoughts. The same thing said in other words counts as new. It passes over capitals, commas, stops, question marks, brackets, quotation marks, hyphens and dashes: where only these are different, it calls the sentence the same and says so above the text. If only hyphens, dashes or the shape of quotation marks (“ instead of ") are different, it says so only when you press the sentence. So *twenty-five dollar notes* and *twenty five-dollar notes* are the same to it. Signs such as %, €, + and < count as words.
- A small word can turn a sentence around. If *not* was added, a sum was changed or *with* became *without*, the page marks it and still calls the sentence nearly the same. Read what is dark in it.
- Sentences that only changed their places count as said before; only with one earlier text does the page say which they are. The numbers in front of the points of a list are not compared.
- New is not better, and said before is not worse. A refrain, a law or a definition is said again on purpose.
- In a short text nearly everything is new, because there is little to hold it against.
- Where sentences end it can only guess, for example after a short form or a number. A text copied from a PDF brings the head and the number of each page along, and a sentence that runs over the end of a page is taken as two.
- Lists, tables, program text and names in a row have few relations between their words. What it says about them is rough. A line of a poem is taken as a sentence.
- In writings without spaces, such as Chinese, every sign counts as a word.
- It knows only the texts you give it. It is no test for copying from elsewhere.
- It reads no PDF and no pictures, and of a Word file the running text only. It takes no more than 5 million letters at once, all texts together.
- Text files should be saved as UTF-8. Of the older ways to store letters it knows only the Western one of Windows. Greek, Russian or Chinese files of that kind it refuses and says what to do. Polish, Czech or Turkish ones it takes for Western and opens with some wrong letters; a note then says what to do.
- It was tried in Chrome and Edge on Windows, not in Safari or Firefox, and not on a real phone.
- No one outside this project has examined or used it.

## What was tried

Sentences were laid before it as if they came next in a text it had read. The five texts were made up for this; the other two are plain technical English by others. The borders between new and said before were set while looking at the manual of Git. Python's library was not looked at before it was measured. For the last line of the table this no longer holds: Python's library showed a fault there, which was then repaired.

| | English, German, Hindi, Kannada, Chinese | The manual of Git, 85,564 words | Python's library, 60,530 words |
|---|---:|---:|---:|
| Said again word for word: seen as said before | 100% | 100% | 100% |
| 1 word in 10 exchanged | 100% | 100% | 100% |
| 2 words in 10 exchanged | 100% | 100% | 100% |
| 3 words in 10 exchanged | 100% | 99.8% | 99.4% |
| 1 word added to every 5 | 100% | 100% | 100% |
| A part moved to another place in the sentence | 100% | 100% | 100% |
| Never said before: seen as new | 99.4% of 184 | 99.2% of 540 | 98.9% of 364 |
| Its words put together by chance: seen as new | 100% | 99.8% | 99.5% |
| One small change in every third sentence of a second version: marked | all 724 | all 1,273 | 1,622 of 1,624; the other two stand word for word elsewhere |

| What | Result |
|---|---|
| 4,000 small texts made up by chance: for every word the longest passage that stood before and its first place, and in 3,362 of them every place of one passage, against a plain slow search | the same in all |
| 300 texts through the whole program: the rows of words it lists are those that stood before, no more and no fewer | in all |
| 525 small texts: what is new in each sentence, against the definition written a second time. 175 larger ones: how much of each sentence the best earlier place holds | the same |
| What could be foreseen, counted anew for every word of 150 texts | the same |
| The same text put in twice, in five languages | nothing in the second half is new, and nothing in the first half changed |
| Paragraphs in another order | only which of two places was the first changes |
| 1,600 pairs of sentences, the second made from the first by changes: a sentence passes as said before word for word only if no word was changed, added, moved or left out | in all |
| In 1,169 of them something was changed and the page still led to the earlier sentence: the later one put together again from it and the list of differences | right in all |
| One to three words in a row taken out of 183 of the 184 sentences of the five texts, anywhere; one is too short for it | seen every time |
| 41 small changes that turn a sentence around, in ten languages (*with* and *without*, 1000 and 10000, A+ and A-, who pays whom, a condition taken away), and 5,913 sentences made up by chance that were said before in part | every difference is dark or has a dot |
| The same words with lines broken elsewhere, in an answered letter, as points of a list, with wide or joined letters, in seven languages | seen as the same in all |
| 160 pairs of texts: every sentence of the earlier one stands in the later one, or a sentence leads back to it, or it is named as no longer said | in all |
| 173 pairs of texts whose sentences were put in another order | the fewest that have changed their places are named |
| 250 damaged Word files | each ended in a text or in a reason |
| 300,000 words made up by chance, in a real browser | shown after 2.1 seconds, the best of several runs on a computer that was busy with other work; in that run the page never stood still longer than 0.06 seconds |
| 5 million letters of manuals and descriptions, the most it takes, in a real browser, once and outside these checks | shown after 43 seconds; the page never stood still longer than 0.3 seconds |
| 303,691 words of the manual of Git, without a browser. Natural text takes longer, because more places resemble each other | 10.9 seconds of the processor, the best of 3 |
| What a person does in the page, in light and in dark mode, and in the size of a phone | 96 checks, all held, in Chrome and in Edge |

The commands need [Node.js](https://nodejs.org/) 22 or later and are typed in the main folder, the one that holds `novel/`. This one checks the counting:

```sh
node novel/tests/test.js
```

This one does in Chrome or Edge what a person would do. It counts its runs in `results/page.json` and keeps the best time there:

```sh
node novel/tests/page.mjs
```

This one measures anew: the two measures against each other, the table of the three kinds of text, and the time for the manual of Git. It takes that manual and Python's library from your computer, if they are there. With other versions of them, or without them, the numbers can differ. It writes what it finds over the numbers in `results/`. What is not on your computer is then missing in the tables there, and the paper can no longer be made from them:

```sh
node novel/tests/measure.mjs
```

## Files

| | |
|---|---|
| `novel.html` | the product, one file |
| `source/` | `novel.js` counts, `page.*` draws and says it. `node studio/build.mjs novel` puts them together |
| `tests/` | the checks named above, and `samples.js`, the five texts |
| `results/` | the measurements |
| `Novel - Epimystic.pdf`, `paper.mjs`, `paper/` | the paper of the product, what makes it, and the picture above |
| `DESIGN.md` | the twelve steps, what was simply chosen, and where it meets existing work |
| `LICENSE` | the Apache License 2.0 |

Copyright 2026 Epimystic. Open source under the Apache License 2.0, see [LICENSE](LICENSE). The name was not checked against registered trade marks.
