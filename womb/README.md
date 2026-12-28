# Epimystic Womb™

Try anything in shelter. Then let it be born whole, or let it go.

![On the left a circle, the shelter, with three dots in it, above a line, the real folder. On the right what a program said of its work, and what it really did: one file formed, one ended, one changed, with the lines that changed.](paper/shot.png)

A program, a script, an AI agent or your own hands work on a full copy of a folder. The real folder stays as it is. Afterwards you see what was really changed, file by file and line by line. If you let it be born, all of it passes into the real folder as one act. If anything goes wrong on the way, even the power, nothing of it has happened. Womb is for the moment before something is let loose on a folder that matters: an AI agent that tidies up a project, a script from a stranger that renames a thousand photographs, a tool that rewrites every document. It is a shelter and not a cage: what a program does outside the copy, it does for real.

## Run it

Double click `WOMB.bat`, or drop a folder on it. A page opens in your browser. The picture above shows parts of it side by side, with a made-up garden plan: the circle is the shelter, the line below it the real folder, and each dot a file that formed, changed or ended. Everything happens on your own computer. Womb needs Windows and [Node.js](https://nodejs.org/), 18.15 or newer, and nothing else.

1. **Shelter this folder.** The copy is made beside the folder, in a folder named `.womb`.
2. **Run something in the shelter**, or open a command window or the folder and work by hand.
3. Look at the list. Press a file to see its lines. Take the mark away from what should not be born.
4. **Let it be born**, or **Let it go**.

## From the command line

Type these five in the main folder, the one that holds `womb/`. They try something in a shelter, show what it changed, let it be born without logs and temporary files, take that birth back, and let the shelter go. Where the program itself writes `node womb.js`, type `node womb/womb.js`.

```sh
node womb/womb.js try "C:\my\project" -- npm run build
```

```sh
node womb/womb.js see
```

```sh
node womb/womb.js born --but "log,*.tmp"
```

```sh
node womb/womb.js back
```

```sh
node womb/womb.js release
```

`open` makes a shelter for work by hand, `list` shows all shelters, `see <file>` shows a file line by line, `see --json` tells another program what changed. `--only` and `--but` choose what is born; `--over plan.md` lets it be born although the real one was changed too, or although its copy may be damaged; `--leave node_modules` leaves something out of the copy, and it then stays untouched. A name after `--but` and `--leave` is meant wherever it stands, one after `--only` and `--over` only at its place, and `**/*.js` everywhere. Without a name the newest shelter is meant. `--help` shows all of it. What Womb does not understand stops it, and so does a name for which there is nothing, or an option of another command: a slip in `--but` never lets something be born.

An AI agent works in it like anything else. The command that starts it stands after the two dashes, here for one that is called `my-agent`: `try "C:\my\project" -- my-agent "tidy up the tests"`. What you write reaches it sign by sign; where Windows would cut a text of several lines, Womb refuses and says so. If the agent calls `born` for its own work from inside the shelter, it is refused too. That is your part.

## How a birth stays whole

First every new content is laid ready beside the folder and checked. Then the plan is written down and pressed to the disk. Only then do files change places, each by a single renaming, and what they replace is kept, in the shelter under `birth-1/before` and its own name. The birth has happened in the one moment in which the new record of the shelter takes the place of the old one. If a step fails before that, everything already moved goes home. If the computer goes dark in between, the plan is still there, and the next start of Womb moves everything home.

If a file has changed in the real folder in the meantime, nothing is born until you leave that file out, or look at it and mark it again. Then the one that is there is kept for the way back. Nothing is ever overwritten that you have not seen. What counts is the content of a file and not its date. And a file that a program still holds open is not moved, because the program would go on writing where no one looks.

If the computer was started anew since a copy was made, the copy is read once. A file whose times say that nothing was done to it, and whose content is not what was copied, stands in the list and is born only if you mark it once more, or name it after `--over`. A program may have left no trace, or the power went off before the copy was wholly on the disk.

If you go on working in the folder after a power cut, before you start Womb again, your work stays. What was there before the birth is then laid beside it, as `plan (before the birth).md`. A birth that went well has a way back too: *Take the last birth back* puts the earlier files in their places again, as long as the born ones are as they were born.

## What it cannot do

- It is a shelter and not a cage. A program that is told a full path to somewhere else, or that sends something over the network, does so for real. If it changed files or folders in the real folder, Womb says so, afterwards, unless it left no trace in their times. Elsewhere Womb does not look, and what you left out is not watched.
- A program that keeps full paths in its files may still work in the real folder: a Python environment, a build folder of CMake, or a git worktree, whose history lies elsewhere.
- What the folder needs beside itself, such as `../shared`, is not there in the shelter. What a program writes beside the copy is named, but never born.
- A tool that looks for its workspace in the folders above, as pnpm does, finds the real one and works there. And if the folder above is kept in step with a cloud, so is the shelter.
- It copies the whole folder. And because a program can change a file without a trace in its times, it reads the whole copy again when a program has ended, before a birth and before letting go. Large folders take time and room.
- It shelters files, not databases, the registry or other programs.
- A program that is run from the page cannot ask you anything. Use the command window for that.
- Files that another program holds open cannot be born until it lets them go. One in the shelter stands in the list, because no one can know whether it has changed. A shelter in which a window or a program is still open cannot be let go.
- Where you may change a file but put no new one beside it, its change cannot be born: what was taken out could not be put back. Then nothing is born until you leave it out.
- Who may read what is carried over, to the copy and to what is born. What replaces a file gets the rights of that file, unless it was only moved there. Where Windows lets no one set rights, as in many a network, a folder in which something is closed to others is refused.
- What you close in the folder later is not closed in its shelter, and what a program writes anew in the shelter has the rights of the folder it lies in until it is born. Whoever may read the folder can see in Womb's records the names of all files in it, also of closed ones, with their sizes and a fingerprint of each content, from which a very short one can be guessed.
- A file is more than its content. Its additional streams, its marks (hidden, read-only) and the time of its last change go with it, but a change in these alone is not seen. What was moved has a new time of creation, two names of one file (hard links) become two files, and what is born into a folder that Windows keeps compressed or encrypted may be neither.
- Links are not followed and not born. They stay as they are.
- If the folder lies in a git repository, git leaves the shelters alone, and git in a shelter cannot reach that repository. Only `git clean -x` takes them away, with everything else that git ignores.
- A drive as a whole cannot be sheltered, only a folder on it.
- The promise about the power rests on NTFS, the way Windows keeps its own drives. On a stick with another format, pulling it out may damage more than Womb can mend.
- If someone creates a file in the real folder at the very instant in which something new arrives under the same name, within a few thousandths of a second, theirs is replaced. In every other moment it is seen.
- Tried on Windows 11 with Node.js 26 only.

## What was tried

No one outside this project has examined or used Womb. Four AIs were asked, one after the other, to break it. Each found faults that the ones before had not seen, the last two also in the repairs. All of them were repaired, and each is now one of the checks.

| What | Result |
|---|---|
| 478 folders made up by chance, with work done in them by chance: files formed, changed, moved in chains, ended, turned into folders and back, names in several writings. Born whole or in part, taken back, born again, in any order | the real folder was exactly as the shelter, exactly as before, exactly as the shelter; and what Womb said had changed is what a second way of looking finds |
| The power cut at every single call to the disk in births and returns of 60 folders, in the middle of writing a file, and again on the way home: 10,285 times. What was not pressed to the disk was then lost | after the next start exactly as before or exactly as it should become, never between |
| A call that fails, two calls that fail, a full drive, a file that stays held: 10,799 times | the same, and what Womb said was what had happened |
| Someone works in the folder after such a cut, or saves a file in it during a birth or a return, while a failed one goes home and while Womb mends, often the very file that is about to be moved: 4,081 times | nothing of theirs was lost |
| The way home, held against a second description of what must be true after it: someone makes, saves, renames and deletes files and folders right there, a program holds one, a call fails, the power goes off once or several times: 12,828 times, with 10,845 things done by someone | each thing is where its owner left it, or beside it. Every file and folder that comes back is the same one, with its rights. Nothing else is left |
| Two Wombs at once, a program killed in the middle, a list that is lost, a folder that is renamed, moved or gone, names that Windows does not like or that differ only in large and small letters, a repository around the folder, rights of the folder and of things in it, a place where no one may set rights, as in many a network, a folder into which one may put nothing, a forged plan | nothing lost, nothing mixed up, nothing opened to others, also not while it was copied |
| A program that changes a file without a trace in its times, one that holds a file open and goes on writing, a new start of the computer, damaged records of Womb itself, a copy of the folder above | what was changed is seen, nothing is replaced without a question, and it is said where things lie |
| Command line, bat file and page, with an "agent" that says less than it does | 64 checks, all held |

The power was cut by a program and never at the plug. Most of these folders were made on a drive that exists only in memory (`tests/memory.js`), which is first compared with the real one, call by call. 14 were made on the real disk, and so were the checks on names, rights and open files.

```sh
node womb/tests/test.js whole
```

```sh
node womb/tests/test.js cut
```

```sh
node womb/tests/home.js
```

```sh
node womb/tests/page.mjs
```

These too are typed in the main folder. They need Node.js 22 or later, and the last one also Chrome or Edge. On a computer that was busy with other things they took between half a minute and two minutes each. Another `SEED` in the environment makes other folders; `SECONDS` gives the second and the third more time (it was 110 for the numbers in this table); `KEEP` writes the numbers to `results/`, from where they came into this table and into the paper. All of them, and the rules that every product here has to keep:

```sh
node studio/check.mjs womb
```

## Files

| | |
|---|---|
| `WOMB.bat`, `womb.js` | the way in: page and command line |
| `lib/womb.js` | shelter, changes, birth, return |
| `womb.html` | the page, made from `source/` by `node studio/build.mjs womb` |
| `tests/`, `results/` | the checks named above and their numbers; `home.js` is the second description, `memory.js` a drive in memory, `fault.js` lets calls fail |
| `DESIGN.md` | how it was formed in twelve steps, what was simply chosen, and where it meets existing work |
| `paper.mjs`, `Womb - Epimystic.pdf` | the product paper |
| `LICENSE` | the Apache License 2.0 |

The list of your shelters lies in `%LOCALAPPDATA%\Womb`, one small file for each. So every Womb you start finds them, also a newer one in another folder.

Copyright 2026 Epimystic. Open source under the Apache License 2.0, see [LICENSE](LICENSE). The name was not checked against registered trade marks.
