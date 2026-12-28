# How to examine a product

A product is not finished when its maker says so. It is given to someone who has not seen how it was made: another person or a fresh AI. Their task is to break it, and then to repair what they have *proven* to be broken. They do not praise and do not guess.

Every product in this folder went through this, but for the two oldest, Seed and Vessel. Moment had a hole through which the last person could change an answer after reading the others. Womb could lose real files. Naught read some numbers a thousand times too small. Their makers had tested all three with great care.

## Before anything is touched

1. Read `HOW TO MAKE A PRODUCT.md`, above all part 11, then `THE WHOLE.md`, then the README, the DESIGN, the source and the tests of the product.
2. Copy the product's folder to another place. Every fault is shown there first, on the untouched copy, with a small script or with exact steps that anyone can repeat.

## The attack, in this order

1. **The claims.** Take every sentence in README, paper, DESIGN, help and *What it cannot do* that says what the product does or what was measured. Try to make it false.
2. **The core.** Write a second program by another method, and write it before you read theirs. Let both run over thousands of cases made by chance, also the strange ones. If there is a format, write a reader for it from the description alone.
3. **The input.** Everything people really type, paste, drop and open: other languages and writings, other encodings, copied from mail, chat, PDF and spreadsheets, empty, huge, damaged.
4. **What the person put in.** Can it be lost, replaced or mixed up without a word?
5. **The sentences.** Read back what it says in many random cases and check each one with your own program.
6. **The others.** A dishonest person, another program on the same computer, a web page, a second window, an old tab.
7. **Cuts and refusals,** if files are touched: the power goes at every step, a call fails, the disk is full, someone works in the same place meanwhile.
8. **The page.** 390 and 320 wide, the keyboard alone, where the cursor is after every act, names for screen readers, long names, HTML in names, night, no motion, large letters, paper.
9. **What is missing** that a person would really need. Add only that, small and quiet.

## The repair

- Change only the product's own folder. Prefer taking away code to adding it. Do not turn it into something else.
- For every repaired fault add a check that fails on the old version.
- Break the program on purpose in 15 to 20 ways and see whether the tests notice. Mend the tests where they do not.
- Rebuild the page, run everything, and bring README, DESIGN and paper into agreement with what is now true. The numbers come from the last run. Look at every page of the paper.

## The report

At most 30 lines: what was broken, what it caused and what was done; what held; what was added; what stays weak; what could not be tested; what still has to be decided.

## Once more, where files are touched

A mending is new work and holds new faults. If the product moves, changes or deletes files of people, a second examiner gets only one question: can the repaired version still lose, mix up or silently replace something, or say something untrue about it?

In Womb and Mend a third look still found serious faults. At the end somebody uses the product like an ordinary person on an ordinary day: `node studio/everyday.mjs womb` (or `abide`, `mend`, `deed`) does so on a made-up folder and compares it with plain copies.
