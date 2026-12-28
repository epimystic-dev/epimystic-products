# How to write the paper of a product

Every product has a paper: four to six printed pages that a person can be handed. It is made by `studio/paper.mjs` (Seed and Vessel are older, and their papers were made in another way). Look at the paper of a finished product first, for example `../sustain/Sustain - Epimystic.pdf`.

You write `<product>/paper.mjs`, which only holds the words and the numbers, and run it:

```sh
node <product>/paper.mjs
```

It makes `<Name> - Epimystic.pdf` in the product's folder and a picture of every page in `<product>/paper/`, only for looking at. It stops with a clear message when a page is too full or a word is not allowed.

## The form

```js
import { paper } from '../studio/paper.mjs';
await paper({
  name: 'Kin',
  deck: 'Finds what belongs together in your own files.',       // the line under the name: what it is, in one sentence
  says: ['...', '...', '...', '...'],                            // three to five short lines on the cover, small letters at the start
  pages: [
    [ { label: 'What it is', big: 'One large sentence.' },
      { text: ['A paragraph.', 'Another one.'] },
      { label: 'How it goes', steps: ['First ...', 'Then ...'] },
      { one: 'one short closing line' } ],                       // stands at the bottom, followed by a dot; exactly one page has it
    [ ... ],
  ],
}, import.meta.url);
```

The pieces: `big` (with `under`), `text` (with `soft: true`), `list`, `steps` (numbered, only for a real order), `pairs` (`[[left, right], ...]`, `left: 44` is the width of the left side), `table` (first row is the head, with `note`), `bars` (`[[name, value, 'what is written', true], ...]`, `true` marks the product's own; with `note`), `figure` (an SVG as text, with `note`; use only black, `#6e6a61` and `#b9b6ad`), `shot` (a PNG beside `paper.mjs`, with `alt` and `note`), `code`, `legal` (made by itself). Each piece can have a `label` for the left column. In all texts `*strong*` and `` `code` `` work. `{ tight: true }` among the pieces of a page makes it closer.

## The pages

1. **Cover** (made for you).
2. **What it is and how it goes.** For someone who has never heard of it. What need it answers, what one does, what comes out. If a picture of the page explains it better than words, use one (`shot`, taken with `studio/browser.mjs`, only of made-up examples).
3. **Where it comes from.** That it was worked out from Epimystic's own principles, all of them together, as one whole. Take six to eight of the twelve steps, each as a pair: the thought in your own plain words, and what the product does because of it. Say plainly what is known elsewhere and what is its own.
4. **Measured** or **Proven.** What was shown, and how. Every number is read by `paper.mjs` from `results/` or from the last run of the tests that you have just seen, never from memory. Name what others do better.
5. **Where it fits, what it asks, what it cannot do, use.** The limits stand here in full, not in small print. At the end how to start it.

## The words

As in `HOW TO MAKE A PRODUCT.md`, part 5. Read the paper aloud before you are done. A sentence that you would not say to a neighbour is wrong. Some words are refused by the program because a paper like this could never show them: unique, unbreakable, revolutionary, guaranteed, seamless, world's first; also exclamation marks and em dashes.

- **A paper is for people outside.** It says *Epimystic's own principles* and gives each thought in plain words. It does not lecture about them.
- It must not say that the principles prove the product, or the product the principles.
- No one outside has examined the products. The last lines say so. Do not remove them.
- Nothing about this computer, its user or their files goes into a paper.

## Before you are done

Open every picture in `<product>/paper/` and look at it: does something touch, stand alone at the top, look crowded or empty? The program tells how much room is left under each page; more than 400 means a page is thin. Then add the paper to the table of files in the README.
