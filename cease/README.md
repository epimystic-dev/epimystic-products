# Epimystic Cease™

Is it really over? See what of a program still runs, starts by itself, listens or lies there.

![A circle with three filled dots and an open one, a line below it with three dots at rest, and the answer Partly ended: one program and one service of it still run, and one port is open](paper/shot.png)

You remove a program, end a trial, stop an experiment, and its window is gone. But a service may still start with the computer, a task may still run at three in the morning, a port may still be open, two gigabytes may still lie there. Cease looks for all of it, says in plain words how things stand, and shows how you can end each thing yourself. It ends nothing, switches nothing off and deletes nothing.

The picture shows the first part of an answer, without the advice and the buttons, from the made-up example that comes with Cease. Filled dots are alive and move, the open one rests and will start again, and what has stopped lies on the line. [`DESIGN.md`](DESIGN.md) tells how Cease was formed.

## Run it

Double click `CEASE.bat`, or drop a folder on it. A page opens in your browser. Everything happens on this computer. Cease needs Windows and [Node.js](https://nodejs.org/) (18 or newer) and nothing else, no administrator rights either.

1. Write what should be over: a program, a word, a folder or a port. Press **Is it over?** If no program is called exactly so, Cease asks whether you mean one with a name like it.
2. Read the answer. It is one of these:
   - **Ended.** Nothing of it runs, listens or starts by itself any more. Living things (what runs or will start by itself) that belong to no program Cease knows, or that only come from the same maker, are named beside the answer. With an earlier picture it also says whether the computer has been started anew since.
   - **Partly ended.** Something of it is still alive, or the taking apart is not finished. If nothing of it has ended yet, it says **Not ended**.
   - **Only resting.** Nothing runs now, but something will start it again: when, and by what. A pause is not an end.
   - **Not enough to tell.** Something could not be seen or is not certain, or nothing of this name was ever there.
3. Press a line to see what it is, how it is known that it belongs here, and how you can end it. Then press **Look again**.

A part of Windows is meant to stay. Cease says so, and shows no way to end it. *Try it with an example first* opens a made-up computer on which everything can be tried.

## Before and after

**Take a picture** before you install or begin something, and another one later. A picture here is a list of what is alive on this computer or lies there. The first one shows it by kind, without the parts of Windows. The second one shows what came since, put together by program, folder, maker, or because one has started the other. What changes by itself all the time is left aside, and can be looked at with the reason for each. With more pictures Cease knows better what comes and goes. Whoever asks for the program later also gets what came together with it under a name that tells nothing, such as `qx81.exe`.

## The final record

One page to keep or print (a very long one takes two): what has ended, what still has to stop, what only rests, what remains and with whom, what is not known, and the verdict. *Write the final record* fills it in from an answer. For a contract, a project or a club you fill in the same questions by hand, and the same rule gives the verdict. It is for programs, projects and contracts, not for people.

## What it is for

- A trial is over, and you want to be sure that nothing of it stays behind.
- Something slows the computer down or opens a port, and its program was removed long ago.
- An AI tool or a script has set something up, and you want to see what came with it.
- A work computer is handed on, and someone asks what was closed and what was not.

## From the command line

As typed in the main folder, the one that holds `cease/`. The four ask whether something is over, take a picture, show what came since the last one, and give the answer as a final record.

```sh
node cease/cease.js over "Example Sync"
```

```sh
node cease/cease.js picture "before the trial"
```

```sh
node cease/cease.js between
```

```sh
node cease/cease.js record "Example Sync"
```

Cease itself names its commands as they are typed in its own folder `cease/`, such as `node cease.js between`. `list` shows the pictures and questions so far, `--help` what there is. `over --word "Example"` asks for the word itself and not for a program with a name like it. `between --all` also lists what was left aside. What Cease does not understand stops it before anything is done. `over` ends with 0 if it has ended, with 2 if it has to ask which program is meant, otherwise with 1.

## What it keeps, and what it leaves

Pictures, answers and records lie in the folder `cease/data` and nowhere else. So does a list of who made which program file, which makes later looks quicker. A picture holds names, places, makers and dates. Of a command line only the paths of programs and scripts are kept, the folder in which it begins its work, and files in the folders of programs. Of another file with an ending that Cease does not know, the folder and the ending are kept, and not the name. The rest may be a password or a letter and is thrown away. No document is opened; program files are only asked for the maker's name that stands in them. Of the pictures taken for questions the first and the last twelve stay. The ones you take stay until you delete them.

A picture also holds a mark of the computer. If the folder is carried to another one, or two people use it, the pictures of the one say nothing about the other. Only the page that Cease opens itself can ask it: its address holds a key that is new each time. Cease enters nothing into Windows; only PowerShell, which it asks, keeps its own start file as it always does. It ends when you close its window, with *End Cease*, or by itself ten minutes after its page was closed.

## What it cannot do

- It sees what the person sees who started it. Without administrator rights some programs hide where they lie, and planned tasks of the system or of other people can stay unseen. Each answer says so. To see them too, right-click `CEASE.bat` and choose *Run as administrator*. That way was tried on made-up computers only.
- It looks at running programs, services, drivers, planned tasks, what starts with you, ports, installed programs, the PATH and folders. It does not look at add-ons in a browser or in the Explorer, at firewall rules, printers, fonts and other settings, at the rarer places from which something can start, into virtual machines, or at other computers. Autoruns by Microsoft looks at far more places.
- Subscriptions and accounts on the internet cannot be seen from here. Write them into the final record by hand.
- Whose a thing is, it tells by the place, the name and the maker. That is mostly right, and not always. Each line says how it was known. What only comes from the same maker may be needed by another program or by a device. When two programs of one maker share a service and one of them goes, Cease cannot tell whose it was. It names it beside the answer.
- A thing with a name that tells nothing, in a place of its own and signed by nobody, can only be found with a picture from before and one from after.
- Of a running program Windows does not tell in which folder it was started. If it names no file there, it cannot be linked with that folder. If several programs share one UDP port, Windows names only one of them.
- It does not find what hides on purpose. That is the work of a virus scanner.
- It is a look at one moment. What runs only between two looks is not seen.
- *Ended* means that nothing of it is alive on this computer, not that everything about you was deleted.
- Tried on Windows 11 in English only, and with a Node.js of 64 bits.

## What was tried

| What | Result |
|---|---|
| 87 programs, nearly all of them real ones with their real names and habits, written down from memory by an examiner of our own who had not made Cease, most of them before our rules and tests were read, on two crowded computers. Each was removed once badly and once well, and asked for with an earlier picture and by its name | 340 of 348 answers right; 0 of 602 things taken from others; of 464 living leftovers 427 found, 2 named as uncertain, 33 listed as perhaps used by another program of the maker, 2 not found. *Ended* was said 5 times while something of it lived, each time with that said beside it |
| The same on the version before that examination | 298 of 348 right; 203 of 787 things taken from others |
| 96 programs and small tools of the same kind, each arriving beside all the others | all 628 things that came are shown |
| 2,000 made-up pairs of pictures with 59,353 known deeds between them: ended, begun anew with other numbers, moved, renamed, switched off | every deed found, and nothing else; 6,000 pairs also held against a plain slow comparison: the same |
| What came with a program, on 2,000 made-up computers | all 21,716 things shown; no change that means nothing was shown with them; 21,963 were set aside, each with a reason |
| What was left over there after a bad removal, with a picture from before the removal | 99.9 % of 3,673 found; 0 of 6,708 things taken wrongly; verdict right in 99.6 %, *ended* said wrongly in 0 of 1,871 |
| The same by the name alone, without any picture | 98.6 % of 3,673 found; 0 of 7,007 things taken wrongly; verdict right in 97.9 %, *ended* said wrongly in 0 of 1,871 |
| The same by what came between a picture before and one after the installation | 99.9 % of 3,673 found; 0 of 6,802 things taken wrongly; verdict right in 99.6 %, *ended* said wrongly in 0 of 1,871 |
| The same by the folder | all 2,894 found; 0 of 5,302 things taken wrongly |
| 129 more of these computers, on which something was alive somewhere else under a name that tells nothing | found on 35 with a picture from before the removal, on 25 by the name, on all by what came; *ended* was said wrongly on 28, 31 and 0, with that thing named in the answer on 28 and 29 |
| 35 well-known programs, written down from memory by ourselves | 196 of 196 things in the right group when it arrives; 154 of 157 leftovers found with a picture from before the removal, 152 by the name; nothing of others taken |
| 6,524 commands for names with dangerous signs; 120 pictures with damaged rows | each name stands as one piece in quotation marks, or no command is given; none broke it, and none was called ended where something could not be read |
| The page in a real browser: used once from the first picture to *End Cease*, requests from other programs and other pages, requests that are broken off, names of 200 letters, letters twice as large, by keyboard | 91 checks held |
| Folders with 17 difficult names dropped on `CEASE.bat`, and slips on the command line | no part of a name was run, and nothing was done after a slip |
| A real computer, held against `tasklist`, `sc query`, `schtasks` and `netstat` | nothing missing; the script that looks only reads; a small helper of our own on a port was seen, and after it had ended the answer was *Ended* |
| One look at a real computer, while other programs used 25 to 78 % of it | 2.9 seconds at best, 4.1 in the middle of 5, 4.5 the first time, when every program file is asked for its maker; when they used nearly all of it, 6.1 to 15.9 |

```sh
node cease/tests/test.js
```

```sh
node cease/tests/examined.js
```

Typed in the main folder like these two, `node cease/tests/page.mjs` tries the page, and `node cease/tests/real.mjs` looks at the computer on which you run it: it only reads, keeps no name of anything, and starts and ends one small helper of its own. The checks need Node.js 22 or later, and the one of the page also Chrome or Edge. Each takes a minute or two, on a busy computer longer. `test.js rates 2000` counts again on 2,000 made-up computers, `real.mjs time 5` measures five looks. Another `SEED` in the environment makes other computers.

No one outside this project has examined or used it.

## Files

| | |
|---|---|
| `CEASE.bat`, `cease.js` | the way in: page and command line |
| `lib/words.js` | what was asked on the command line or dropped on `CEASE.bat` |
| `lib/look.ps1`, `lib/look.js` | what is asked of Windows, and the picture that is made of it |
| `lib/cease.js` | difference, noise, whose is what, the verdict, how to end it, the record |
| `lib/example.js` | the made-up computer of the example |
| `cease.html` | the page, made from `source/` by `node studio/build.mjs cease` |
| `data/` | your pictures, answers and records. It is made when there is one |
| `tests/`, `results/` | the checks named above, and the numbers of the last runs |
| `Cease - Epimystic.pdf` | the paper, made by `paper.mjs` |
| `DESIGN.md` | the twelve steps, what was simply chosen, and where it meets existing work |
| `LICENSE` | the licence |

Copyright 2026 Epimystic. Open source under the Apache License 2.0, see [LICENSE](LICENSE). The name was not checked against registered trade marks.
