# Epimystic Deed™

Every deed knows its undoing.

Move a website, put an archive in order, install and set up, send out a release: when step 7 fails, steps 1 to 6 have already happened, and nobody knows how to get back. In Deed you write the steps down in plain words. Before anything happens you see what each step would do, what is missing, and from which step on there is no way back. Then it is carried out. If something fails, or the power goes off, nothing stays half done: afterwards everything is as it was at the beginning or as it should be at the end. Only what cannot be taken back stays, and that was said before.

![The page of Deed before anything has happened. Five acts on a line, none of them done yet. Below the line a ring shows what takes an act back, and a bar shows that there is no way back. Under it each act is written in words, beside its undoing.](paper/shot.png)

[DESIGN.md](DESIGN.md) tells how it was formed, and [Deed - Epimystic.pdf](Deed%20-%20Epimystic.pdf) shows it on six pages.

## Run it

Double click `DEED.bat`, or drop a file that ends in `.deed` on it. A page opens in your browser. Everything happens on this computer. Deed needs Windows and [Node.js](https://nodejs.org/), 18.15 or newer, and nothing else.

1. **Write** on the left what shall be done, or look at an example. The examples work only in folders that they make themselves.
2. **Read** on the right what it would do. Nothing has happened yet.
3. **Carry it out.** Each dot above the line is an act that stands. The ring below it is its undoing.
4. **Take it apart**, now or in a week, as long as nobody has worked in its places since. Or **close it**: then it is over, and what was kept aside goes. What goes is named before.

## The language

```deed
deed Move the website
# The first line is its name. A line that begins with # is a remark and is not read.
needs folder "C:\site\public"
let next be "C:\next"

make folder "{next}"
copy "C:\site\public" to "{next}\public"
change in "{next}\public\index.html" "old address" to "new address"
run node build.js in "{next}"
  expect it ends well
  expect file "{next}\public\sitemap.xml"
  to undo it run node clean.js in "{next}"
ask "Does the page look right at http://localhost:8080?"
run upload.cmd in "C:\site"
  this cannot be taken back, because visitors see it at once
```

One act on each line. Lines that are set in (indented) belong to the act above. `needs` says what has to be there before it begins. `let` gives a value a name; after it, `{next}` stands for `C:\next`.

| What it does | How it is written |
|---|---|
| makes a folder, with those around it that are missing | `make folder "a"` |
| makes a file. For several lines end with `with` and write them below, each after a `\|` | `make file "a" with "text"` |
| copies or moves a file or a whole folder. `over` instead of `to` replaces what is there | `copy "a" to "b"`, `move "a" to "b"` |
| takes it away, and keeps it aside until the deed is closed | `remove "a"` |
| changes a text, which has to stand there exactly once | `change in "a" "old" to "new"` |
| runs a program; without `in`, in the folder of the deed. The folder stands in quotes. `at most 10 minutes` below it is a limit | `run program in "folder"` |
| waits. Also: until `folder "a" is there`, or until `"http://..." answers` | `wait at most 30 seconds until file "a" is there` |
| asks a person. No counts as a failure | `ask "question"` |
| does a whole deed as one act. Below it `let name be "value"` hands it a value | `do "other.deed"` |

**Every act knows its own undoing. Only a program has to be told**, with one of these lines below it: `to undo it run ...`, `to undo it put back "place"` (a copy of the place is made before), `there is nothing to undo, because ...`, or `this cannot be taken back, because ...`. Without one of them the deed is not accepted.

**What is expected** can stand below every act: `expect file "a"`, `expect folder "a"`, `expect nothing at "a"`, `expect "text" in "a"`; for programs also `expect it ends well`, `expect it ends with 3`, `expect it says "text"`. If it is not so, the act has failed. `needs` knows the first four.

Places without a drive are looked for beside the deed. `{here}` is the folder of the deed, `{home}` your own, `{temp}` the one for temporary files, `{today}` the date. A folder that is really called `{old}` is named by way of a value: `let folder be "{old}"`.

## From the command line, and for AI agents

Typed in the main folder, this says what a deed would do and changes nothing:

```sh
node deed/deed.js imagine "C:\my\move.deed"
```

This shows the same, asks, and carries it out:

```sh
node deed/deed.js do "C:\my\move.deed"
```

`goon` finds out after a power cut where it stands and goes on. `back` takes it apart as far as it can be taken back, and with `--rest` also what stands before that. `close` ends it. `list`, `show`, `way` (the way back in words) and `forget` do what they say, and `--help` tells all of it. What is not understood stops everything, and nothing is done.

An AI agent writes the deed and shows you what `imagine` says. That ends in a seal of 32 letters and digits. Only with this seal, given after `--seen`, is it carried out without asking you first, only once, and only if neither the deed nor anything it was looked at with has changed since. There is no way to say yes to everything. But an agent that may run programs here can also fetch the seal and give it by itself: that a person has read it, nobody can see from the seal.

## How it keeps its word

Everything new is laid ready beside the places, whole and compared, in a folder named `.deed`. Git is told to leave that folder alone. Then it takes its place by one single renaming. What has to make way goes the same way and is kept. Before each act its undoing is pressed to the disk, in a log for Deed and in `way back.txt` for you. That one lies in the folder `.deed` too, so if Deed itself is lost you can still go back by hand. (If a deed only runs programs and nothing has to be kept, it lies with Deed's notes.) After a power cut the log says which act was the last, and the world itself is asked how far it had come.

Before each act, and whenever a deed is taken up again, its places are compared with what they should be, and the files that a program's line names as well. If someone has worked there in the meantime, you are asked, also before a program runs that undoes an act, and also if another file of the same name would run now than the one you were shown. Their work is not replaced: it is laid aside and named, with the place where it lies, before the deed is closed. For this, what lies aside is itself held against what Deed knew of its place when it was taken away. So it does not matter in which moment someone worked there, but for the moments named in the next part. What a deed has waited for counts as the work of someone too.

Each program has a watcher that gives a sign of life every two seconds. So later it is known until when the program worked, and that what came after is from someone else. And right before the undoing that you wrote for a program is run, what someone has changed in its folder since is copied aside. What a program leaves behind after its undoing is said.

## What it cannot do

- It cannot look into a program. Your own undoing for it has to work also when the program came only part of the way, and must do no harm if it runs twice. Where more than 5,000 files and folders lie in the folder of a program, Deed does not look at what someone changes there.
- It cannot call back what has left the computer. There the way back ends: what came after is taken apart, and then you decide about the rest.
- It cannot know if a deed is good for you. The reasons in a deed are those of whoever wrote it.
- While a deed is being carried out, others can see it half done. A file that arrives at a place in the very instant in which the deed fills it is replaced. What someone does where a program works while it works, in the moment in which it begins or fails, or in the first seconds after it was cut off, can be taken for the work of the program.
- What another program holds open cannot be moved. Then the act fails, or the way back waits until you have closed that program.
- A program that a program has started and let go of completely can go on running without Deed seeing it.
- If a program runs in a folder in which Deed itself lies, Deed takes its own notes there for the work of the program, or of someone else, and says so. Let the programs of a deed run in other folders.
- It keeps files and folders, not databases, the registry or services. A changed file, and what is put back after a program, is a copy with the old rights. The day a thing was first made, its owner, and the dates and marks of folders are not carried over.
- What has to be able to come back needs room until you close the deed. One deed is carried out at a time.
- It works on drives with a letter, not on places such as `\\server\folder`. On sticks formatted as FAT or exFAT, and on drives in the network, a power cut can leave more disorder than Deed can foresee.
- A file whose name begins with a bracket and has `&` in it, such as `(a)&(b).deed`, cannot be dropped on `DEED.bat`: Windows refuses the line, and nothing runs. Open it on the page.
- Tried on Windows 11 only. No one outside this project has examined it or used it yet.

## What was tried

| What | Result |
|---|---|
| 400 deeds made up by chance, with 1,876 acts, on a disk made of memory: first imagined, then carried out | imagining changed nothing, and what came was what had been foretold and what a plain definition of a few lines says |
| Interrupted 69,612 times in 488 such deeds, once after every single step, 13,418 times also on the way back. Three times out of four the power went off, otherwise only Deed was stopped | 40,906 times as at the beginning, 13,608 times as it should be at the end, 1,680 times as after the act that cannot be taken back, never between |
| Gone back by hand from `way back.txt` alone, 59,530 times there, and 6 times on the real disk by a program in Python | each time as at the beginning |
| 20,981 times someone worked on in the same places after an interruption, before Deed came back | 10,278 times a person was asked, 2,329 times the work was laid aside and named, never lost |
| A second judge, a test program with a disk and a plain definition of its own: 4,154 deeds, 7,946 interruptions; 3,571 times someone wrote, renamed, took away or brought something old, also days later; 6,788 times a drive was full or pulled out or a file held; 5,406 deeds one after the other in the same places | the beginning or the end; 202 times the work was laid aside and named, never lost |
| A third judge, in which a person works in the same places while Deed works, at any single step: 25,464 runs with 43,858 things done, 7,958 of them cut off, 3,755 with a drive pulled out; and 14,064 deeds in the same places, taken apart, closed and cut off in any order | 2,699 times the work was laid aside and named, never lost; 309 times it fell into one of the moments named above |
| 29 deeds on the real disk with real programs, on two drives, and Deed killed 139 times in the middle, sometimes again on the way back | afterwards 78 times as at the beginning, 38 times as it should be at the end, never between |
| 68 single cases on the disks made of memory, such as a drive that is pulled out. And on the real disk: doors to other drives, names nearly alike, files that others hold open, programs that hang or leave something running, two people at once, someone who signs out in the middle, locked folders, very long places, difficult characters in a name, such as `&` and `%`, programs of a stranger beside the deed | all held; 103 checks on the real disk |
| The language, from every form of a line to texts of pure chance | 3,089 checks, all held |
| The page in a real browser, also by keyboard alone, and the command line | 92 checks, all held |

These are the numbers of the last long runs, kept in `results/`. The tests need Node.js 22 or later. The first of them takes a few minutes:

```sh
node deed/tests/test.js
```

`second.js`, `third.js` and `page.mjs` in the same folder are started in the same way. This runs all of them, one after the other. Like `page.mjs` it needs Chrome or Edge:

```sh
node studio/check.mjs deed
```

Run like this the tests are shorter and try less. Another `SEED` in the environment makes other deeds, a larger `TIME` more power cuts, and `KEEP=1` writes the numbers down. The disks made of memory forget after a cut what was not yet pressed onto them, each drive for itself. On the real disk Deed was killed, but the power itself was never cut, and no real drive was full or pulled out: that a real one forgets in the same way is an assumption.

Three AIs that had not made Deed were asked to look for holes, one after the other, and what they found is repaired. Each wrote a disk and definitions of its own before it read the judges that were there. The third examined only what the second had mended, and found more than twenty further faults: work of someone that went away without being named when it was done in just the wrong moment, programs that ran though someone had changed them, sentences that were not true. The 35 cases for them all fail on the version before. Then 30 faults were put into copies on purpose. The tests noticed 19 at once, and the others after a check was added for each.

## Files

| | |
|---|---|
| `DEED.bat`, `deed.js` | the way in: page and command line |
| `lib/` | `words.js` reads the language, `imagine.js` foretells, `deed.js` carries out and takes apart, `world.js` is all that touches the disk, `rights.js` gives new things the rights of their place, `programs.js` and `watcher.js` run programs |
| `examples/` | four deeds to try, and the small ones they use |
| `deed.html` | the page, made from `source/` by `node studio/build.mjs deed` |
| `Deed - Epimystic.pdf` | what it is and what was tried, on a few pages. `paper.mjs` makes it from `results/` |
| `data/` | what is written down about your deeds, with their texts. It is made with the first one, and whoever may read this folder can read it |
| `tests/` | the checks named above: three judges that know nothing of each other, and the page |
| `DESIGN.md` | the twelve steps, what was simply chosen, and where it meets existing work |
| `LICENSE` | the Apache License 2.0 |

Copyright 2026 Epimystic. Open source under the Apache License 2.0, see [LICENSE](LICENSE). The name was not checked against registered trade marks.
