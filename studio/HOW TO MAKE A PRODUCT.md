# How to make a product

This is how the products in this folder are made. Whoever makes a further one, a person or an AI, follows it. Read it fully, then `THE WHOLE.md`, then one finished product from top to bottom: `../sustain/` for a product that is a single page, `../womb/` for one that works with files on the computer.

## 1. What a product here is

- It answers **one real need of ordinary people**, said in one sentence. It is useful on the first day to someone who has never heard of us.
- It is formed from **all principles as one whole**, along the twelve steps of `THE WHOLE.md`, never from a single one. Each of the twelve steps must become something the product *does*. A principle that is only mentioned does not count.
- It has a **hard core that can be proven or counted**: an exact answer, a guarantee, a measured gain. Not a form to fill in, not a list of advice.
- It is **self-contained**: no network, no account, no package to install, no service. Pages are one HTML file. Programs need only Node.js.
- It is **honest**: what it cannot do stands in the page and in the README; what others did before stands in the DESIGN; nothing is called unique, secure, unbreakable or the best without proof.

## 2. The folder

```
<name>/
  <name>.html          the page, one file, made by: node studio/build.mjs <name>
  source/page.html, page.css, page.js, <name>.js     <name>.js holds all logic and no page code
  tests/test.js        the logic, checked in a second, independent way
  tests/page.mjs       the page in a real browser
  README.md            what it is, how to use it, what was tried, what it cannot do
  DESIGN.md            the twelve steps, what was simply chosen, existing work
  paper.mjs            the product paper (see studio/PAPER.md)
  LICENSE              a copy of the one in the main folder
```

Products that work with files on the computer have `<name>.js` (command line and server), `<NAME>.bat`, `lib/` instead of the logic in `source/`; the page is still made from `source/`. Copy the server of `../womb/womb.js`: it listens on 127.0.0.1 only, checks the host name, the origin and a token. Take a port that is free: 8795 to 8802 are taken.

Touch only your own folder. Never change `studio/` or another product for the sake of one. If something in `studio/` is wrong, say so.

## 3. The tools in studio/

- `build.mjs` puts a page together and writes the licence note into it. In `page.html`: `<link house>` brings the house look and the font, `<link rel="stylesheet" href="page.css">` and `<script src="x.js"></script>` are put in as text. A script must not contain the words that end a script.
- `house.css`: colours, type, buttons (`.go`, `.quiet`), fields, `.band`, `.soft`, `.small`, `.warn`, `.row`, `.dot`. Use its variables (`--field --paper --ink --soft --rule --wash --warn`), so that night view works by itself.
- `browser.mjs`: a real browser for tests and pictures: `open()`, `b.page(path, {width,height,dark,mobile})`, `p.run(fn, ...args)`, `p.until(fn)`, `p.shot(file, whole)`, `p.pdf(file)`, `p.faults`.
- `house.mjs <name>` holds a product against the rules of this guide that a program can check: files, words, contrast, names of buttons, narrow screens.
- `check.mjs <name>` runs everything a product has to pass, one after the other, and says what failed.
- `paper.mjs` makes the paper (see `PAPER.md`), `family.mjs` the page of all products.

## 4. The look

The house look is fixed: one light grey field with a fine grain, black ink, soft warm grey, the typeface Inter, one round black dot. No other colour but the dark red of a warning, no icons, no shadows, no gradients, no emoji.

- Layout as in the finished products: brand line `EPIMYSTIC`, the name with `<sup class="tm">&trade;</sup>`, one line under it that says what it does, then the work itself. At the bottom *An Epimystic product* and *What it cannot do* (a dialog).
- **One memorable figure** made of dots, lines and circles that shows the idea of the product and answers what the person does. In Sheaf a ring around an empty centre; in Innate the dust of possible laws; in Sustain rings of support; in Womb a circle above the line of the world. Everything else stays quiet.
- Headings in sentence case. No labels in capitals, no numbered markers unless it is a sequence, no arrows in buttons.
- Works on a phone 390 wide without sideways scrolling, by keyboard, in night view, and with reduced motion.
- A content security policy as in the other pages. Text from people is put in with `textContent`, never as HTML.

## 5. The words

Plain English for people who are not programmers and may not be native speakers.

- Say the exact thing. Short sentences. One thought each. Address the reader as *you*.
- No jargon in the page. No marketing words, no exclamation marks, no metaphors that need explaining, no em dashes.
- Buttons say what happens: *Make the cards*, *Let it be born*. The same thing always has the same name.
- Errors say what is wrong and what to do. Empty pages invite to the first step.
- Answers come as full sentences: *All of it can be kept. Nothing has to be done today.*

## 6. The code

- Written from scratch, no libraries. Compact but readable; comments say why, not what. The first comment of the logic file explains the whole idea to a newcomer.
- Work with whole numbers where exactness matters (minutes, cents, bytes).
- Nothing that a person wrote may be lost by an error, a full disk or a power cut. Write a new file beside the old one and rename it. Never delete or overwrite a person's file without a way back.

## 7. The tests

A test that repeats the program's own reasoning proves nothing.

- Check every central claim **in a second, independent way**: brute force over all cases, another algorithm, the plain definition, or a second program in Python. Use thousands of cases made by chance from a fixed seed.
- Test what must not happen: damaged input, power cut after every step, two people at once, very large, empty, other writings (कथा, 漢字, emoji).
- `tests/page.mjs` does in the browser what a person would do, checks `p.faults`, and takes pictures into a folder given as argument. **Look at the pictures yourself** (day, night, phone) and repair what is ugly, crowded or unclear.
- Each test file ends within about a minute. When a test fails, find out whether the product or the test is wrong. Never weaken a test to make it pass.
- If the product claims to be better than something, measure it against the best setting of that something, report where it loses, and keep the numbers in `results/`.

## 8. The documents

**README.md** (90 to 130 lines): one line what it is; how to start; what it is for; how it goes; *What it cannot do*; *What was tried* as a table with the real numbers of your last run; the commands, each in its own fenced `sh` block, as they are typed in the main folder; files; last line: the copyright, the licence, and *The name was not checked against registered trade marks.*

**DESIGN.md** (80 to 130 lines), in the form of the finished ones: *Read this first* (honest warnings), *The need, in one sentence*, the twelve steps (each with the thought in one or two plain sentences, and "So:" what the product does because of it), *What was simply chosen* (what does not follow from any step), *Where this meets existing work* (name the people and years as far as you are sure of them; say that you did not search exhaustively).

Never claim that agreement with the principles shows that the product is good.

**What is handed to other people**, the page, the help of a program and the paper, does not explain the principles. There it says *Epimystic's own principles*, or nothing.

## 9. Before you are done

1. `node studio/check.mjs <name>` without a fault. It builds nothing: run `node studio/build.mjs <name>` first.
2. The pictures looked at, in day, night and phone.
3. Every number in the README is from your last run.
4. A stranger could start it by a double click.
5. Your report: what it does, what you proved and how, what is weak or missing, in at most 25 lines.

## 10. Things that went wrong before

- A background tab of the test browser does not draw. `browser.mjs` brings a page to the front before a picture.
- On Windows a new file may be held for a moment by the virus scanner. Try a renaming again a few times (see `move` in `../womb/lib/womb.js`).
- File work can be slow, about 5 milliseconds for each file on an ordinary Windows computer with a virus scanner. Keep file tests small.
- Do not run many heavy programs at once. Tests with a clock in them fail then. Give every command a time limit.
- Temporary folders: make them with `fs.mkdtempSync` and remove them at the end, by their full path.
- Do not start servers on fixed ports in tests; use port 0 and read the port from the output.

## 11. What examiners found again and again

Every product but the two oldest was given to someone who had not made it, with the task to break it (see `HOW TO EXAMINE A PRODUCT.md`). All of them broke, mostly in the same places. Look there first, before the examiner does.

- **A person's work is lost in silence.** A reload after an example, a second window, a damaged or full store, a store of another version, a file opened over typed text, *Escape*, a program that mends after a power cut while the person has gone on working. Put aside what was there, never write over it, say so, and offer the way back.
- **Something is read wrongly in silence.** `1,200` and `1.250`, *90 min*, *50k*, the year in a heading, *does not need*, old encodings, text copied from mail and PDF. Where there are two readings, ask or say which one was taken.
- **A sentence is not true.** Ties that are hidden, lists cut without a word, *one* and *several*, rounded promises, *all are whole*, *nothing in it is new*. Let a test read back every sentence the product says and count it a second time. A sentence the test does not know is a fault.
- **The picture says something else than the text,** or names lie on each other when there are many.
- **The one who acts last knows everything.** In anything between people play a dishonest one, who sees all that is sent, waits, forges, and sends private messages.
- **The border of a promise.** If it can bear N, try N and N + 1 at the worst place.
- **A real person at the same time.** Editors save by writing a new file and renaming it. Files are held, renamed, deleted while the program works. A second copy of the program runs.
- **The server.** The page is given out only for a new key in the address. Host and Origin are checked. An empty or broken-off question does nothing and ends nothing. A double press counts once. An old tab is refused. A name with `&` or `%` dropped on the `.bat` file must not be cut or run (`abide/ABIDE.bat`, `cease/CEASE.bat`).
- **The command line.** What is not understood stops everything. A slip must never make an act larger.
- **The comparison.** Give the other side its best settings, use texts or files that were not used for tuning, say how large a difference chance alone would make, and say where it loses.
- **The hand and the keyboard.** Where is the cursor after every act? Long names on a phone, dialogs that open at their end, the first screen on a small window. Every size of letters stands in `rem`, so that they grow with the letters a person has set in the browser. Try it with twice the size (`p.send('Page.setFontSizes', ...)`, as in `novel/tests/page.mjs`).
- **People in need.** Someone may write that they are ill or want to end their life. Stop calmly, name people and numbers, keep nothing of it, lock no one out, and say honestly that many such sentences are missed.
- **The tests themselves.** Break the program on purpose in about twenty ways. Every break that no test notices is a hole in the tests. And where a page draws by chance, a check may fail once in six runs: let the test count what must be said, and run it several times.
- **A mending is new work.** It holds new faults. Where files of people are touched, let a second examiner look at the mending alone.

