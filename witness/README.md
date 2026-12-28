# Epimystic Witness™

Keeps a record of what was expected, what was done and what came back, and makes eight words from it. Give the words away, and nothing that was written until then can be changed in silence.

![A chain of ten rings. The second one stands open. Below it the page says that it opens at entry 2, and that the eight words hold entries 1 to 8, with entry 2 changed after they were given.](paper/shot.png)

Later nobody can say what was really expected, what was done and what came back: in an experiment, a repair, a handover, the work of an AI agent, the making of a text. Witness keeps a record of it in one plain text file that you can read in any editor. Every entry is closed to the one before it by a *mark*, a long number that is worked out from its text and from the mark before it. So the entries form a chain. If someone changes or exchanges an entry, takes one out of the middle or puts one in, the chain opens at that place.

Someone who knows how can change an entry and close everything after it anew, and anyone can cut off the end. The file alone cannot show that. This is what the eight words are for. They look like *kimuba dosovi lirana* and five more, and Witness works them out from everything that has been written so far. Give them to someone, and later the words show whether everything up to there still stands as it stood. In the picture someone changed Monday to Sunday in entry 2, after the words had been given away.

## Start

Download [`witness.html`](witness.html) and open it with a double click. *Look at an example*, and then *Change something in it and see*, shows in a minute what this is about. The page is one file. It writes records and checks them, on a computer or a phone, and needs no other program and no network. For commands, scripts and AI agents there is `witness.js`, which needs [Node.js](https://nodejs.org/) 22 or later. There is no local server: it would only have been one more door into the computer.

## What it is for

- A repair or an experiment: write what you expect, close it, give the words away, do it, write what came back. Nobody can say later that it was meant differently.
- A manuscript or a drawing: hold the file as it stands today and give the words away. Later you can show that this very text was there. Its content is never written into the record, only its name, its size and its mark, which is worked out from the whole file.
- A handover: what was given, in which state, and who was told.
- An AI agent or a script: every command with its expectation before it and its result after it.

## How it goes

1. **Begin a record.** Say what it is about.
2. **Before I do something**: what you are going to do, and what you expect. Close it. Then do it.
3. **Write what came back**: as expected, not as expected, or you cannot tell. Add a file that shows it.
4. **Give the eight words away.** They hold everything that was written until then, and nothing that comes after. Print them, send them to a friend, put them on a page that others see.
5. Later, drop the record on the page and type the words, row by row. Take them from the one who was given them: words that stand in the record itself show nothing. The page says up to where everything stands exactly as it stood.
6. **Show only this one** makes a message that shows a single entry to someone who has the words. Of the others it shows only how many there are. A message, or a whole record, can also be pasted from a mail.

## For commands, scripts and agents

```sh
node witness/witness.js do "The page is built anew" --expect-file witness/witness.html --expect-text "witness.html" -- node studio/build.mjs witness
```

That works at once in the main folder. The expectation is closed and on the disk before the command starts. When the command has ended, Witness writes down the number it ended with, the mark and the last lines of its output, which files are new, changed or gone (a change is seen by another size or time), and the result:

- **as expected**: everything came true that was expected in a way that can be checked. The words beside it are not checked. Whoever reads "All tests pass" has to look at what was checked.
- **not as expected**: something did not, or the command says itself that it failed.
- **not enough to tell**: only words were expected, or a file was there already and nothing touched it. That a command ends with 0 is its own word about itself.

For your own work, go to its folder, give the whole path of `witness.js`, and write after the two dashes what you would type there, such as `npm run build`. The record is `witness.txt` in the folder where you type this, or what `--in` or the variable `WITNESS` names. Several programs can write into one record. What can be checked: `--expect-exit 0`, `--expect-text`, `--expect-no-text`, `--expect-file`, `--expect-same`, `--expect-gone`. `do` ends with 0 when it came as expected, or when only words were expected and the command ended with 0. When the command failed and you had not expected that, `do` ends with the same number as the command. It ends with 1 when something else was not as expected, or when something that you asked to be checked cannot be told. It ends with 120 when nothing was run, and with 121 when the command has run but the record could not be written. A command that ends with one of these two itself gives 1. `node witness/witness.js help` names all commands.

```sh
node witness/witness.js look
```

`look` goes through the whole record a second time. It checks every link, and finds acts without expectation, expectations without an answer, claims that rest on nothing, clocks that went backwards, results that do not follow from their own lines, and files that were held or shown as evidence and do not stand any more as they stood. Files that a command formed or changed are written down and not asked for again. What it finds becomes a record of its own, beside the first. That one can be looked over too: a look that kept something back or made something up is found, except in what it says about files, which can have been so at that time.

## How sure are eight words?

- *Someone wants another record for words that were given away.* They would have to try about 2^144 times. No one can. Whoever may choose what stands in an entry of someone else gains nothing: Witness puts five words of chance after it.
- *The keeper of a record makes two, with the same words, before giving them away,* and later shows the one that suits. By the law of birthdays this takes about 2^72 tries. Eight words of four letters, the kind that [Sheaf](../sheaf/) uses, would need only 2^48: about 5 hours on one graphics card. So these words have six letters, and every try is made slow by 1,048,576 rounds. One such card would need about 2 × 10^10 years.
- *Only some of the words are compared.* Then the keeper's way is short: about 5 hours for three words, 100 days for four, 150 years for five. Compare all eight. The page and the program ask for all of them.
- *A slip of the ear:* one wrong word, a few wrong letters in two or three, or the right words in another order. Witness does not let that pass, and says where to look again. If you wave it through, a pair that differs only so little is enough for the keeper: about 3 million years on one card.
- We assumed 2 × 10^10 SHA-256 a second for such a card, from memory. One try took 0.21 seconds here, the best of nine, while the computer was busy with other work. The marks in the record itself have 256 bits.

## What it cannot do

- Whoever holds the file can write all of it anew from the beginning and close it again, cut off its end, or add an entry there. Only words that were given away before can show it. The page says so with every record. Check with your own copy of Witness, never with one from the person whose record you check.
- The words show that this record stood so. They do not show that it was the only one. Someone can keep ten records with ten forecasts, give away the words of each, and later show the one that suits.
- The clock of one's own computer proves nothing to others. What counts is the day on which someone else had the words.
- It sees what is written and in which order. It does not see what happened, and it says of no entry that it is true. If someone acts first and then writes down what they "expected", the record cannot know it. Only when Witness runs a command itself is the order sure, and only for the one who ran it: "compared by: Witness" can be typed by hand.
- It checks a command only by what it was told to check, and changed files by their size and time. Whoever wants to hide a change can put both back; `--expect-same` reads the file itself. It waits for a command as long as that takes.
- A mark shows that a file is the same. It does not show that it is true, or who made it. A name in an entry proves nothing. A lost file cannot be brought back from its mark, but whoever guesses what stands in a very short one can see that the guess is right.
- The words of a command and the last lines of its output stand in the record. Do not put a password there; `--lines 0` leaves the output out.
- It is made for thousands of entries, not for millions: with each new one the whole file is written again. With 10,000 entries that took 0.15 seconds here, on a busy computer.
- When the page and a program write into the same record in the same instant, an entry can still be lost. In some browsers every saving makes a new file. The page keeps a copy of what you write in the browser until you put it away, in a private window only as long as the window is open. Some browsers throw such copies away after some days. Save the record as a file.
- No one outside this project has examined or used it. Tried on Windows 11 with Chrome and Node.js 26 only, and not on a network drive, a real phone, or with a screen reader.

## How a record is closed

For whoever wants to check a record without this program. `check.py` was written from the first wording of this part alone, by another AI that had not seen the program. An examiner, an AI again, later added what is said here about line ends and numbers.

- A record is a file in UTF-8. Only the byte 10 ends a line. The first line is `EPIMYSTIC WITNESS 1`. What comes after its byte 10 is cut after every line that begins with the seven signs `closed ` (the last of them a blank). Each piece is one entry. Its *text* is every byte of the piece before that line. Its *mark* stands in that line, which is exactly `closed `, 64 hex digits with small letters, and the byte 10. After the last such line there is nothing.
- Git and some editors change line ends or put bytes before the first line. All three programs see through that and say so. Page and `witness.js` also see through what a mail does, quoting, wrapping and lost blanks, because the marks show whether it was put right, but not when all lines were run together into one. `check.py` does not.
- **Mark** = SHA-256(one byte 0, the 32 bytes of the mark before it, the text). Before the first entry stand 32 bytes of zero. An entry *holds* when the mark in its line is the one made from its text and from the mark written in the line before it. A line that is not exact has no mark, and one with a changed digit has a wrong one. By this rule the next entry does not hold either; Witness recognizes that and names only the first.
- **Top** of several marks: one mark is its own top. Of more, the left part takes as many as the greatest power of two that is smaller than their number, the right part the rest. Top = SHA-256(one byte 1, top of the left part, top of the right part).
- **Head** after n entries = SHA-256(one byte 2, n as 8 bytes with the highest first, top of the marks 1 to n).
- **Words** = PBKDF2-HMAC-SHA-256 with the 32 bytes of the head as password, `Epimystic Witness 1` as salt, 1,048,576 rounds, 18 bytes. Every six bits, from the front, are one syllable: the first four choose a letter of `bdfghjklmnprstvz`, the last two one of `aiou`. Three syllables are a word, eight words the whole. The number n is said before them.
- **The text of an entry** is an empty line, then `number  kind  time` with two blanks between, then lines that begin with three blanks. The number is the place of the entry, without a leading zero; a record in which it is another one does not hold. The kind is one word or two in small letters. A time looks like `2026-10-05 08:20:20 +02:00`. At the end Witness puts five words of chance, so that no one who sees one entry can guess the one beside it and prove the guess.
- **One entry shown alone** is exactly this, with the byte 10 at the end: the line `EPIMYSTIC WITNESS 1, ONE ENTRY`, the text of the entry, an empty line, the line `Entry 2 of 5, held in these words:`, the eight words with single blanks, an empty line, the line `before ` with the mark before the entry, and lines `beside ` with 64 hex digits each. These are the tops of the parts that lie beside the way from the entry up to the top of all, the lowest first. To go up from the mark of entry i among n, take the last `beside` away: if i lies in the left part, top = SHA-256(1, what the others give for i in the left part, the last one), else SHA-256(1, the last one, what the others give for it in the right part). One mark alone has no `beside`. It holds when the text has the form above and the number in it is i, when `before` is zero for i = 1, when there are exactly as many `beside` as the way needs, and when the words come out as they stand there.

## What was tried

| What | Result |
|---|---|
| Every bit of three records changed; in two of them every byte given other values; in two a byte taken out, doubled or put in at every place | 36,339 changed and 8,651 more, all found. What was changed is shown at that entry or at the next |
| In a record of twelve entries each one taken out, doubled at every place, exchanged with every other, moved, and a foreign one put in at every place | 380 cases, all found, and what is said about them is right 380 times. With another entry changed besides, 1,290 cases: both found out by words given away before |
| Records damaged in one to four ways by chance | 4,881, all found except 62 that were a true record without its end. Later words show those |
| One entry changed and all after it closed anew, by someone who knows how | closed in itself every time. Words given away before show it in all 144 cases |
| Every sentence said about 1,500 records that were changed in one to four of 13 ways, also by someone who knows how marks are made | 7,962 sentences held against the plain definition above, all true. So is what is said about words given away before, which still fitted 1,080 times |
| Every single entry of records with 1 to 33 entries, shown alone | all 561 hold for their words. 2,088 times other words, 351 messages made up from parts, 7,276 changed bits: refused. 28 changed bits were blanks and were put right |
| Messages and whole records of ordinary texts, quoted, wrapped, with lost blanks and other line ends | 900 and 900, all read as they were. When one word was changed besides, that was found every time. One entry of a thousand needs 975 signs |
| `check.py` on the same records and messages, whole, damaged, forged, or changed by an editor | the same result for 298 of 298 |
| The power cut after every step of writing, 21 times by killing the program. Four programs at once in one record; two of four killed in the middle of their turn | the record was as before or had the new entry whole. No command had run before its expectation was closed. All 48 entries there; the other two went on and lost none. Repeated on a busy computer, that was not so at first: in 9 of 84 rounds with two killed programs an entry was lost or stood twice. It is repaired, and 404 further rounds went well |
| 13 troubles while writing: a full disk, a record held open by another program, a lock left behind, bytes taken a few at a time, line ends changed by git | the record was whole each time |
| 99 faults of 33 kinds planted for the second look, and 9 ways of lying in a look | all found, and nothing else |
| Expected against what came back | 29,530 cases, each as a table of the plain rules says |
| A command that exchanges or answers its own expectation, takes the record away, colours its output, or ends when no one listens any more | each found and said, and what came back was not lost |
| 33 hard texts handed to programs and batch files (quotes, &, %cd%, line ends), also in folders with difficult names | arrived unchanged in 169 runs |
| The page in a real browser: looking, trying, writing, two windows at once, true files over a reload, losing nothing | 204 checks, all held |
| Witness broken on purpose, in one place at a time (by the examiner, not a part of the tests) | 69 ways. The tests missed six of them, were mended, and notice all of them now |

Another AI that had not made Witness tried to break it three times. It named 29 faults, then 15 in what had been repaired, then 6. Then the examiner, an AI as well, who had not seen how it was made, wrote a checker of its own from the part above and held 117 whole, bent and forged files against page, program and `check.py`. It named 49 more. The worst: two dialogs could not be closed by their buttons, a record with other line ends in which one word was changed was condemned at every entry, an entry shown alone was called true, words out of the record itself passed for a proof, an honest message was refused because a mail had wrapped it, colours in an output hid a failure, and seven entries were said to be taken out where only a number had been changed. All were repaired, or they stand above as limits, and the tests look for them. After that no one but the tests has looked.

All of it runs with this one line, and each file in `tests/` alone. It needs Node.js 22 or later, Python 3 under the name `python`, and Chrome or Edge, and takes a few minutes. On a very busy computer a check with a clock in it can fail; then run that file again alone.

```sh
node studio/check.mjs witness
```

## Files

| | |
|---|---|
| `witness.html` | the page. Copy this one file wherever you want to keep it |
| `witness.js` | the command line |
| `check.py` | the second program, in Python: `python witness/check.py record.txt 17 kimuba ...` |
| `lib/core.js` | the whole logic: marks, tree, words, proofs, the second look. The page has it inside |
| `lib/desk.js` | writing without loss, running a command, looking at files |
| `source/` | the page before it is put together by `node studio/build.mjs witness` |
| `tests/`, `results/` | the checks named above, and what they said last |
| `DESIGN.md` | how it was formed: the twelve steps, what was simply chosen, and where it meets existing work |
| `Witness - Epimystic.pdf`, `paper.mjs` | the paper of the product, and what makes it |
| `LICENSE` | the Apache License 2.0 |

Copyright 2026 Epimystic. Open source under the Apache License 2.0, see [LICENSE](LICENSE). The name was not checked against registered trade marks.
