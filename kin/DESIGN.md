# How Kin was formed

Kin was led through the twelve steps of `../studio/THE WHOLE.md`, all of them as one whole. Under each step stands first the thought for this product, and then what the program does because of it. What follows from no step has a part of its own near the end.

## Read this first

- **The parts are known to the field of search.** To weigh words by their rarity, and to learn a space in which words and texts that keep the same company stand close, was published in 1972 and in 1990. The steps led to these forms. The formulas come from others or from trying, see the last two parts.
- **What sets Kin apart is what it does without.** It has no word list, no rules of English or any other language, and no trained model. Everything it knows about words it has from your files. Where these are few, it knows little.
- **How well it finds is measured, and it does not win.** On two of three sets of texts it cannot be told apart from the best setting of BM25, and on the third it is worse. On none of the three does kinship find more than the words alone by an amount that can be told from chance. `README.md` gives the numbers.
- **It was examined by another AI, which had not made it.** What broke then was repaired, and the tests look for it. No one outside this project has examined or used it.
- That Kin agrees with the twelve steps does not show that it is good.

## The need, in one sentence

People know that they have written or kept something, and cannot find it because they remember it in other words than those that stand there.

## The twelve steps

### 1. Nothing outside is needed

What a tool brings along about words was learned from other people's texts. It may not fit yours, and it has to be fetched from somewhere.

So: Kin learns from the files in front of it and from nothing else, also which endings join the words of one family. It asks nothing of a network. A file that only a cloud keeps is left out and named, because to read it would be to fetch it. What Kin does bring along is how writings are made: that some put no spaces between words, that in the writings of India the vowels are marks on the letters, that many people leave out accents. It needs Node.js, and `KIN.bat` says so if it is missing.

### 2. One, and truly different within

All your papers together are one body of text. Of the many seams in it only a few help when you look for something.

So: all files are taken as one, with four distinctions that count: word, passage, file, folder. The same text lying in two places is counted once, and the second place is named.

### 3. Whatever begins also ends

What was found can only be judged beside what was not found. An answer that shows only what fits hides half of itself.

So: a result says which of your words stand in it, which stand elsewhere in the same file, and which do not stand in it at all. Small words that stand everywhere are passed over. A word that stands in none of your files is named as such, for Kin cannot know what it belongs to. A file that has gone since it was read is still shown, with the words *not there any more*.

### 4. What carries itself holds

What a word belongs to need not be kept in a list beside the text. The words of a text hold each other in place.

So: a word is known by the words it keeps company with, those by theirs, and so on around. No dictionary holds them. From the manual pages of Git, npm and Perl Kin learned without help that *password* is kin to *authentication* and *username*, and *month* to *year*, *day* and *hour*. Through this a place that has none of your words can come up too, after the places that have them. *Promise*, *promises* and *promised* become one family by the same beginning, the same company, and by endings that commonly join such words in your files. *Against* is not of the family of *again*, although it begins with it.

### 5. A whole within a whole, and weight only where it belongs

A passage is a whole in its file, a file in its group, and a group among the others. What counts for much in one of them may count for little in the next.

So: files that keep the same company form a group, and within it there are further ones. The page draws them as circles within circles. A file is judged by its best passage and by itself as a whole, in its words and in its kinship. A word weighs by how rare it is among the passages and among longer stretches of text, the near view and the wide one together. A word that lies scattered evenly over everything, as the small words of every language do, counts half. One file is named as leading only if the group is close enough and the file stands out from it, and it leads only there. Otherwise the page says that no single file leads.

### 6. First shelter, then the world

Nobody should have to fear for the papers of many years because of a search.

So: Kin only reads. No file is changed, moved or marked. The page can be reached from your computer alone, and only at an address that is made anew at every start and shown to you. The shelter ends where you press *Open*. Then the file itself opens in its own program, and what you do there is done.

### 7. Only what is done reaches the world, and its result teaches

A question is a first guess. What you say to the answers is worth more than the question.

So: *More like this* and *Not this* move the question itself, and everything is looked at again. If a word stands in none of your files and looks mistyped, Kin asks what you mean, and one press puts it right.

### 8. Whoever checks can be checked

A search nearly always shows something, and that alone says little. You should be able to see how good it is with your own papers.

So: Kin can be asked how well it finds in these very files. It takes passages out of them, lays them before itself as if it did not know from where, and counts how often their own file comes first, with kinship and without. It judges them there just as it judges your questions. If kinship does not help in your files, you see it.

### 9. Put together, take down, finish

What can be added has to be as easy to take away, and the end has to be a real end.

So: folders are added and taken away, and all is learned anew each time. When Kin ends, what it learned is gone. The list of folders is the only thing it writes down.

### 10. A word is not the fact

The same word can mean two things, and two words can mean the same.

So: Kin looks at the company that a word keeps and not only at its letters, and it still understands nothing. It shows places and answers no question. Words of your question are bold and their kin only have dots under them, so that nobody takes the one for the other.

### 11. Nothing is undone; going back is a new step

What Kin holds is not your files but what they were at one moment.

So: the page says when everything was read. If a file has changed since then, that stands beside it. *Look again* does not mend the old state. It begins anew, with a new time.

### 12. Complete for its purpose, free to grow, honest about limits

A search is finished when everything has been read, and one can rely on it when it says what it did not read.

So: the page says how many files and words it has read, what it left out, and why. What Kin cannot do stands in the page. Two of these limits are where it could grow: further kinds of files, and seeing by itself that a file has changed.

## What was simply chosen

- All arithmetic: the weighing of words, 128 directions, three rounds, passages of 45 to 130 words, how much kinship counts beside the words (three twentieths, and more once you have said *More like this*). These were chosen by trying them on texts, among them the first of the three sets on which Kin is measured. The other two were not looked at while choosing. `results/` shows what other shares give. On these three sets one twentieth would have done as well or a little better.
- What makes a family: at least the first three letters and three quarters of the shorter word alike, and a likeness of company of at least a quarter, or an ending that keeps such company elsewhere.
- When a file leads: the thresholds in `call`, in `lib/kin.js`.
- Reading PDF, Word and the other kinds of file.
- That the page shows circles.

## Where this meets existing work

- Rarity as weight: Karen Spärck Jones, 1972. The way of counting words in a passage: BM25, Robertson and others, 1994. For a file as a whole: the information based models of Clinchant and Gaussier, 2010. That words with something to say come in heaps: Church and Gale, 1995. Endings learned from bare texts: Goldsmith, 2001. Counting slips of the hand between two words: Damerau, 1964, and Levenshtein, 1966.
- The space of kinship: latent semantic analysis, Deerwester and others, 1990, computed by randomized subspace iteration (Halko, Martinsson and Tropp, 2011). *More like this*: Rocchio, 1971. Grouping by joining the closest: average linkage, 1958.
- Search engines that use large trained language models find by meaning far better than Kin can where there is little text to learn from. They bring the knowledge of the whole web with them. Kin brings none, and needs no graphics card, no download and no service.
- What we have not seen put together in this form: families of words judged by the company they and their endings keep, what is missing beside what is there, a search that measures itself on your own files, and groups that name a leader only where one leads. We did not search exhaustively.
