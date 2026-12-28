# How Novel was formed

Novel was led through the twelve steps of [`../studio/THE WHOLE.md`](../studio/THE%20WHOLE.md), all of them as one whole. Each step asks a question, and the answer has to be something the program does.

## Read this first

- **The twelve steps do not speak of texts.** They ask how any thing can be formed. To apply them to the sentences of a text is a choice made for this product.
- **One decision carries all the others:** what is new in a text is not a rare word. It is that words stand together which did not stand together before. Many programs that look for what is new in a text count rare or unexpected words. Novel counts relations: which words stand together, how near and in which order.
- **The formulas follow from no step.** No step says how near two words must stand, or how much of a relation is left when its order is turned. See *What was simply chosen*.
- **The other view stands in the page too.** A plain measure, how well each word could have been foreseen, is shown beside the relations. Each sees something the other cannot. See *Why two measures*.
- That Novel agrees with the twelve steps does not show that it is good. Only measuring and use can show that, and no one outside this project has examined or used it.

## The need, in one sentence

Whoever writes something long says things again without noticing, and whoever reads something long cannot see where the new thing stands.

## The twelve steps

### 1. Nothing outside is needed

A program that brings along a list of words or a trained model has already decided what is unusual, and nobody who uses it can see how.

- So: Novel brings no list of words, no rules of a language and no trained model, and asks nothing of a network. What a word weighs, which short forms end no sentence, what was to be expected: all of it comes from the text in front of it. That is why it works for English, German, Hindi, Kannada and Chinese alike.
- So: a sentence is held against what stands before it in the same text. Other texts count only when you lay them beside it, and then the page names them.

### 2. One, and truly different within

A sentence is one thing made of many words, and most of these words are old. The difference that matters is how they stand together.

- So: every two words of a sentence that stand near each other are one relation, in their order. Each relation is looked for in the places read before. What no place holds is new. After *The dog bites the man* the sentence *The man bites the dog* is about half new, although every word of it is old.
- So: a rare word gets nothing extra. A word that stands in many of the sentences counts less, all others count the same.
- So: a text does not go forward by becoming longer. The page draws how much new each part brings, and one sees where the text stands still and where it moves again.

### 3. Whatever begins also ends

What is new can only be told from what was there before. And when something takes the place of something else, the reader should see both.

- So: for each sentence that was said already the page leads back to where it was said first and tells both sides of the change, what came and what went for it: *“214” instead of “198”*. Every word that does not stand as it stood there is dark, whether it is another one, has another form or has moved. What only went is seen as well: a dark dot stands where words were left out. No difference in the words passes unmarked, however small; a test holds this fast.
- So: what has ended stays to be seen. When earlier texts are laid beside it, *What is no longer said* names each of their sentences that stands nowhere here and to which nothing here leads back. With one earlier text the page also says which sentences have changed their places, for whoever moves a condition behind another clause can turn both around.

### 4. What carries itself holds

A text has an order of its own. Some sentences come back because the rest leans on them.

- So: the measure is the text's own, and no rule for good writing is laid on it. In the picture arcs lead from the repetitions back to the first time; of a long text only the 260 strongest are drawn, and the page says so. A refrain, a law or a definition is said again on purpose, and the page never calls that a fault.

### 5. A whole within a whole, and weight only where it belongs

A sentence stands in a passage, the passage in a chapter, the chapter in a book. What is new in one of them can be old in the next larger one.

- So: word, sentence, passage, chapter and the whole text have each their own measure, and a pressed sentence tells them. In a long text a dot stands for many sentences and opens as a line of its own.
- So: a sentence can be new in its chapter and old in the book, or new in this report and old against the last one. You choose what it is held against. What is new against everything read before is at least as new in this text alone and in its chapter alone; a test holds this fast.

### 6. First shelter, then the world

A draft that nobody has seen yet should be tried where nothing can happen to it.

- So: it can be put in without risk. Nothing leaves the page, nothing in the text is changed and nothing is kept. The shelter ends only where you choose: when you save the shorter version as a file, or print it.

### 7. Only what is done reaches the world, and its result teaches

Whoever reads expects something before each word. Then the word comes, and the next guess is a little better.

- So: the second measure reads in this way, like a person who knows nothing but this text. Each word that came changes what it expects next. How well could each word have been foreseen? That is counted beside the relations.

### 8. Whoever checks can be checked

A program that says what is new in a text can be wrong. The reader should be able to find out how often, and in the text that matters to them.

- So: the line of dots shows the whole text at one glance, from outside. And Novel can be tried itself. It says sentences of your own text again with some words exchanged, makes others up of the same words by chance, and counts how many of each it takes for what they are.

### 9. Put together, take down, finish

A text grows easily. To take away what is said twice, and to leave the rest unharmed, is a skill of its own.

- So: *Only what is new* takes out what was said already word for word, or if you like also what was said nearly the same, and leaves the rest in its order. Small dots stand for the sentences taken out. Press them, and they are there again. Where nothing new is left, under a heading or in the whole text, the page says so.

### 10. A word is not the fact

A number beside a sentence is soon taken for a mark. This one only counts words that stand together.

- So: the number says how much of a sentence is new here, and nothing about whether it is good, true or needed. New is not better, and said before is not worse. A text gets no mark. Words are not thoughts, and the page says so.

### 11. Nothing is undone; going back is a new step

What is said a second time is said at another place, and often a little differently. It is not the first time come back.

- So: a sentence said again with one word changed is not taken for the same. It stays in the shorter version, light, with the changed word dark.
- So: what comes later in a text changes nothing in how much of a sentence before it is new. This is tested to the last digit. Only where sentences end and which lines are headings is judged from the whole text.
- So: when a file or an example takes the place of a text of your own, yours is not gone as long as the page is open. To take it again is one more step, and what you typed there in between is kept in the same way.

### 12. Complete for its purpose, free to grow, honest about limits

Novel is finished when every difference in the words can be seen. What two sentences mean is another task, and the page has to say so itself.

- So: what Novel cannot do stands in the page. It sees no thoughts, only words. And all counting stands in one file without any page code, `source/novel.js`, so that another program can build on it.

## Why two measures

Two sentences were laid before each measure, and it had to say which of them is newer. 50% means that it cannot tell them apart. The sentences are from the manual of Git, plain technical English by others; `tests/measure.mjs` does it again.

| A really new sentence, all of whose words stood in the text before, against | New relations | Foreseen |
|---|---:|---:|
| an old sentence with 1 word in 10 exchanged for a rare one | 100% right | 57.9% |
| an old sentence with 2 words in 10 exchanged for rare ones | 99.9% | 1.4% |
| an old sentence with 3 words in 10 exchanged for rare ones | 99.4% | 0% |
| a sentence made only of turns of phrase that stand in other places | 56.1% | 98.5% |

- **The first three lines are what the plain measure cannot see.** For it a rare word outweighs everything else: with two of them in ten words it takes the old sentence for the newer one about 99 times in 100. In the first example inside the page, *The bridge needs the people.* has only words that stood there before, and all its relations are new. *The boards are sound, but the iron below them has commenced to rust.* has a word nobody used before, and says what was said: 16% new. The plain measure finds the two about equally surprising, 6.8 and 5.4 bits for each word, where other new sentences of this text have about 17.
- **The last line is what relations cannot see.** A sentence put together from turns of phrase that each stand somewhere else is new as a whole, and yet every step of it was to be expected. Only the plain measure notices. So the page shades by new relations and tells the other measure beside it, and where the two part, it says so in a sentence.

## What was simply chosen

- All arithmetic of the relations: that two words are related when they stand at most 14 words apart, and the closer the fewer weighty words stand between them; that beginning and end of a sentence count as half a word each; that a turned order keeps three tenths of a relation, another form of the word eight tenths, and two sentences taken together half.
- That a place counts when it holds a fifth of the relations, and that a sentence can be put together from up to four places. At most a hundred places are looked at closely for each sentence, those that share most with it, and of a word that stands in more than 3,000 sentences only the first and the last 1,500 are gone through. When an earlier text is laid beside it, the way leads there if a place in it holds nearly as much as one in the text itself: a reader of a second version wants to see what became of the first.
- The borders between *nearly the same* (up to 40% new), *new in part* and *new* (from 70%). They were set, like the shares above, while looking at the manual of Git with words exchanged and at single sentences in the five languages. Python's library, on which it was measured as well, was not looked at before. Later it showed a fault in what is marked, which was repaired; the borders stayed as they were.
- That *promise* and *promised* count as nearly one word because they begin alike, where the rest of the sentence agrees. This only makes the share that is new smaller. Such a word is marked all the same, for *without* begins like *with*. Numbers have no other forms. Which signs count as words (%, €, +, < and others, for a grade A+ is not A-), and that commas, stops, quotation marks, brackets, hyphens and dashes do not.
- How it is seen that lines were only broken because the page was full: one width explains the breaks, and now and then a sentence ends in the middle of a line. That the numbers of a list, going up from 1, are no part of what is said. That a sentence of more than 90 words is cut where it pauses.
- The plain measure, which looks at the three words before each word and at nothing else. How sentences, headings and chapters are found, the picture, the shades (what is new stands dark, and bright in dark mode), the wording and the four examples.

## Where this meets existing work

- That the new lies in new combinations of what is there has been said by others for other fields, for example by Joseph Schumpeter for the economy (1911).
- Abraham Lempel and Jacob Ziv (1976) described a row of signs by what of it stood earlier. Sorted lists of all endings: Udi Manber and Gene Myers (1990); the way used here to sort them: Ge Nong, Sen Zhang and Wai Hong Chan (2009); the longest earlier match of every place: Maxime Crochemore and Lucian Ilie (2008).
- The plain measure goes back to C. E. Shannon (1948, 1951). The way of falling back to shorter memory is that of Ian Witten and Timothy Bell (1991).
- Finding new sentences in a row of documents was a task of the TREC conferences from 2002 to 2004. Finding near copies in large collections: Andrei Broder (1997). Programs that compare two versions of a file have existed since the 1970s; they compare line with line in order, and do not look for what was said elsewhere.
- Arcs between repeated passages were drawn by Martin Wattenberg (2002). Here an arc leads from a sentence that was said before to the first time.
- Programs with large trained language models can tell that two sentences mean the same in other words. Novel cannot. They bring the knowledge of the web with them, and mostly do not run in a single page.
- What we have not seen put together in this form: a measure of new relations that needs nothing but the text and holds for any writing with letters, the plain measure beside it, the line to the first place with both sides of the change, and a reading version of only what is new. We did not search exhaustively.
