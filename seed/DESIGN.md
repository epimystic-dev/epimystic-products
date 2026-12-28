# How Seed was formed

Seed makes a file smaller and gives it back exactly. This file tells what was decided at each step of making it, and why. Seed is older than the twelve steps of [`../studio/THE WHOLE.md`](../studio/THE%20WHOLE.md). It was formed from the same principles, in an order of its own, and that order is kept here. Under each step stands first the thought, and after *So* what the program does because of it. How to use Seed and what was measured stands in the [README](README.md).

## Read this first

- **No program can make every file smaller, and Seed does not claim to.** There are more files of any one length than there are shorter files. A program that makes some files shorter must leave others as long as they were, or make them longer. What Seed does with real files was measured, and the README names the losses with the gains.
- **This kind of program is known.** We knew the field of data compression when we made Seed. An expert who reads `seed.js` would see at once what it is. The last part of this file says which piece corresponds to what.
- **The principles know nothing of files.** What each of them means for a row of bytes is our own reading.
- **That the steps fit together says nothing about how well Seed compresses.** Only the measurements say something about that.
- No one outside this project has examined or used it.

## The need, in one sentence

Files that are kept for years and hardly ever opened take up more room than they have to.

## The words

| Word | What it means here |
|---|---|
| seed | the small form of a file |
| condense, unfold | to make a seed from a file; to make the file again from its seed |
| model | everything in the program that learns from the file and expects something of it |
| expectation | how likely the model takes a 1 to be as the next bit |
| context | what stands before the next bit, looked at in one certain way, for example *the last three bytes* |
| record | one byte of memory that says which bits came the last times after the same context |
| mixing | making one expectation out of many, and trusting those more that were right before |

## What is only arithmetic

A computer can add, multiply, shift and compare numbers. No principle gives these operations, and none gives a size or a rate. The steps below decide what is done, in which order, with what, and why. How it is reckoned is plain arithmetic:

- An expectation is a whole number, so many parts of 65,536. The last one of all is finer: so many parts of 2,097,152.
- The model also holds an expectation as the logarithm of its odds. When two signs each say nine to one, their odds multiply, so the logarithms can be added. Such numbers can be weighed against one another, and plain likelihoods cannot.
- There are only whole numbers and operations that give the same result everywhere. The two sides have to expect the same at every single bit of the file. If they differed once, everything after it would be lost.

## The steps

### 1. Nothing is lost

A file can be written down in another way and still be the same file, as long as the rule for reading it is known.

So: a seed unfolds to exactly the bytes from which it was made. There is no setting that leaves out or rounds anything.

### 2. It brings nothing along

What a program knows beforehand is a guess about files that it has not seen yet. It helps with some of them and is useless for the rest.

So: Seed has no dictionary and no list of common words. It knows no kind of file and reads no file header. In the beginning it takes a 0 and a 1 to be equally likely everywhere. All that it knows later it has from the one file in hand. This has a price, and the price was measured: Brotli carries a dictionary, and it makes very small text files smaller than Seed does.

### 3. Learning is not storing

Someone who has read a lot does not carry the pages along. The reading has changed how the next page is understood.

So: nothing is copied out of what has passed, and nothing in a seed points back to an earlier place. Each byte only changes the numbers in the model. This one decision chooses the kind of program. It rules out those that keep a window of the last bytes and write down what to copy from it, for example forty bytes from three thousand bytes ago. gzip, Zstandard, Brotli, xz and the LZMA of 7-Zip all work in that way.

### 4. It expects, and writes only the difference

Whoever has learned something expects something. What comes as expected tells nothing new.

So: before every bit the model says what it expects. Only the difference between that and what really came goes into the seed. Where the two agree, almost nothing has to be written. The side that unfolds has the same model with the same expectations, so the difference is all it needs.

### 5. One bit at a time

The smallest question that can be asked of a file has two answers.

So: a byte is taken as eight bits, one after the other, and each is expected in the light of those that came before it in the same byte. The model never has to choose among 256 possibilities, only between two.

### 6. One interval, made narrower and narrower

A whole file can be written as one number, if every bit says in which part of what is left this number lies.

So: a seed is one place in one interval. For each bit the interval is divided into two parts, as large as the two answers were expected, and the part of the answer that came is kept. A bit that was expected keeps nearly all of the interval and costs almost nothing. A surprise keeps little of it and costs more. A bit that was expected at 99 in 100 costs about a seventieth of a bit, and one that was expected at 1 in 100 costs nearly seven bits. The length of a seed is the sum of what all its bits have cost. This is called arithmetic coding, and others found it long ago.

### 7. The same situation, wherever it stood

Two places in a file belong together when the same stands before them, and not because they lie close to each other.

So: every expectation begins with a context. The content of a context is turned into a number, and this number is its place in one large table. Whatever came after the same context has left its mark in the same place, however far apart in the file it was. No distance and no position is ever written into a seed.

The one exception is a file that has rows (step 13).

### 8. What happened, and what it means

A note of what has happened is one thing, and what it says about the next time is another. Five dry days and then rain mean something else in a desert than on a coast.

So: the model keeps the two apart.

- The *record* is one byte that says what came. It holds the last six bits exactly. If the same bit has come seven times or more without a break, it holds how many times, up to 70.
- The *meaning* of a record is how likely a 1 is after it. Each of the contexts has its own table for this. It begins with simple counting, and from then on every bit corrects it. In the end, five ones and then a zero mean whatever they have turned out to mean in this file.

### 9. Repeating, being surprised, forgetting

What has held many times should not be given up at once. A surprise has to be noticed all the same, and whoever cannot forget cannot learn anything new.

So: the first bits move a meaning far, and later ones move it less. After it has been used *n* times, a bit moves it by 1/(*n* + 1.5) of the difference. The counting stops at 255, so that no meaning becomes too stiff to move. One bit that breaks a long row ends it, and the record then holds the last six bits again.

So: when the table is full and a new context needs room, three places are looked at, and the one that has seen the least gives way.

### 10. One bit, from beginning to end

Many expectations are better than one, if it is known how far each can be trusted. And whoever joins them should be looked at by someone else.

So: for each bit the same things happen, in the same order.

1. At hand are the last sixteen bytes, the runs of step 11, and those bits of the coming byte that are already known.
2. Twenty contexts are made from them. Seven are the last 0, 1, 2, 3, 4, 5 and 8 bytes. Seven take some of the last four bytes and not the others. Four are made of runs (step 11), and two of what followed before (step 12).
3. Three more contexts are the neighbours of the coming byte, if the file has rows (step 13).
4. Each context looks up its record and what such a record means. This gives 23 expectations, and the repeats of step 11 give up to four more.
5. Five *mixers* each make one expectation out of all these. A mixer has a weight for each of them, which says how far it can be trusted. It has other weights for other situations, and each of the five tells the situations apart in its own way. No expectation is picked out while the rest is thrown away.
6. A last mixer makes one out of the five in the same manner.
7. Four *correctors* look only at this result, each in situations of its own. They know from experience how often a 1 really came when the mixers said nine in ten. The mean of their four answers is the expectation that counts.

Then the bit comes, and the gap between it and what was expected corrects everything that took part: the weights, the meanings, the records and the correctors. We also tried the correctors in front of the last mixer. Behind it, the seeds were smaller.

### 11. Runs of one kind, and long repeats

Bytes make up larger things: a word, a number, a field in a table. And what stood together once often comes back together.

So: the kind of a byte is its first two bits, and a *run* is an unbroken row of bytes of one kind. In a text these turn out to be the words and what stands between them, but nothing in Seed knows what a word is. The run that is growing is a context, alone and together with the one or two runs before it.

So: there are four *repeats*. When the last 6, 16, 32 or 64 bytes have stood before, the byte that followed them then is expected again, all eight bits of it. The longer this goes well, the more it is believed, and how much more is learned from the file too. One wrong byte ends it. Of a stretch that stood before, a repeat keeps the one byte that followed, a check number and how often it was right. It keeps neither the stretch nor its place (step 3). When its room is full, the one of four neighbouring entries that was right least often gives way.

Measuring settled the four lengths. A short stretch comes back soon, but often something else follows it. A long one is hardly ever wrong, but it takes long to come back. In the first full run there were only the 6 and the 16, and a rule of ours threw good entries away without need. A text repeated four times then came out 36% larger than Brotli made it. With that rule corrected and the 32 and the 64 added, it comes out 30.7% smaller.

### 12. What followed the last two times

How a thing went on before is a sign as well, and not only what stands in front of it now.

So: two contexts are made of the two bytes that came the last two times after the same byte, and after the same pair of bytes.

### 13. Rows and cells

In a table or a picture the byte above is as close as the byte before.

So: the last 131,072 bytes are kept as they came. Every 4,096 bytes the model asks after how many bytes the same pairs come back most often. If the same distance of 9 or more wins twice in a row, it is taken as the length of a row. A strong distance of 2 to 8 is taken as the size of a cell. No header is read. In the test photograph this finds the row of 3,072 bytes and the cell of 3 from the bytes alone.

So: when there are rows, three contexts are made of the byte above, the one above that, the one a cell back, and the one above and a cell back. One of the three uses the value that the byte would have if this row went on just as the row above did.

Here a piece of the file is kept, although step 3 says that learning is not storing. We hold that this is something else. The side that unfolds has the same piece in its hands anyway, as the part of the file that is already done, and the model only looks at a few neighbours in it. It never copies from it. The piece serves for one thing more: when a byte leaves the last 32 or the last 64 of step 11, it is read from there. Whoever reads step 3 more strictly can take out the three contexts and the two longest repeats, and everything else still works. That would cost about a quarter on pictures and most of the gain on data that comes back, and little on ordinary text.

### 14. The same few things, up to the last bit

Order does not need more and more rules. It is enough to do the same few things again, each time on what the last time has left.

So: nothing is ever added to the list in step 10, for no kind of file and at no place in it. Every bit changes what the next one is expected from. The model is never finished. It goes on being corrected until the file ends.

### 15. Going back is going forward once more

What was done is not undone by running it backwards. To have the file again, it has to be made again.

So: nothing in Seed runs backwards. To unfold, the same model starts with nothing and goes forward from the first bit. It expects what the first one expected, and the seed says which bit came. For this reason unfolding takes as long as condensing and needs as much memory. That is a real price.

### 16. A check at the end

Something is given back only when it can be shown that it is the same.

So: every seed ends with four check bytes, made from all the data, its length and the head of the seed. After unfolding they are worked out again from what came out. If they do not agree, or if the seed does not end exactly where it ended when it was made, nothing is given out. The count of bytes may be written in one way only. A seed that is read past its own end is refused there, before the rest of what it claims is worked through.

`tests/changed.js` changes seeds in 3,796 ways, and none of them opens: every single bit of a small seed and of one that holds its data as it is, the head byte at every level, both ends of a larger seed, and 53 changes of more than one bit. On 27 November 2026 this test found two faults, which were mended the same day without changing how a seed is made. A seed whose count was written the long way still opened, with the right data. And a seed whose count claimed more bytes than it held was read to the end of that claim before it was refused. For one small seed this took twelve minutes.

The check bytes show that a seed is whole and was not changed by accident. They are no protection against someone who wants to deceive, and Seed keeps nothing secret.

### 17. The parts of a seed

Bytes say nothing without the rule by which they are read. So the rule has to be named in them.

So: a seed is a mark (2 bytes), a head (1 byte), the count of bytes in the file, the body, and the four check bytes. The head names the form, which stands for the whole rule, and the level. A seed of another form is not opened, because under another rule its bytes would mean something else.

### 18. What has no pattern is held as it is

All files lie between two ends. At the one, everything is always the same, and that costs next to nothing. At the other there is no pattern at all, and nobody can make that shorter.

So: when a seed would not come out shorter than its file, the file goes into it as it is, and the program says so. A seed is never more than 12 bytes longer than its file.

### 19. It says where it ends

People can rely on a tool that says itself what it cannot do.

So: a seed that is not whole, or is of another form, is refused, and the program gives the reason. A slip in a command it does not notice, and the README says so. The README also names the losses with the gains, and the published results of those that do better.

## What was simply chosen

None of this follows from a step. It could be otherwise.

- All arithmetic: the two tables for expectations, how a weight is corrected, an interval of 32 bits.
- All sizes and rates: six bits in a record, and up to 70 in a row; 23 contexts, and which ones; five mixers and four correctors, and how each tells the situations apart; 6, 16, 32 and 64 bytes for the repeats; every rate of learning; how much memory each level takes. Measuring on local files settled them.
- Which contexts stayed. Besides the three plainest (no byte, the last one, the last two) 29 were tried, and the 20 that were worth their time were kept.
- That the kind of a byte is its first two bits.
- How rows and cells are found, and our reading that the kept piece is not a store of copies (step 13).
- That the meaning of a record begins with simple counting.
- How far a repeat is believed before anything is learned about it: three times in four after 6 bytes, seven times in eight after 16 and more.
- That the correctors stand behind the last mixer.
- The four check bytes and how they are made. The function and the numbers that spread contexts over the table: they have no meaning, and others found them (see the end of this file). The one way to write the count, and that a seed is refused at the point where it is read past its end.
- The names.

## Where this meets existing work

We did not search exhaustively. What we are sure of:

- **The kind is known.** Many expectations, joined by learned weights and corrected by the difference, with the result written by narrowing one interval: the field calls this context mixing with arithmetic coding. It has been developed in public since about 2002, most visibly in the PAQ programs by Matt Mahoney and others. Our steps led there and we did not turn away from it. The likeness is complete.
- **Piece by piece:**

  | In Seed | In the field |
  |---|---|
  | writing only the difference (step 4) | predictive coding |
  | one interval, made narrower (step 6) | arithmetic coding, known since the 1970s |
  | records and their meaning (steps 8 and 9) | bit histories and adaptive state maps |
  | mixers | gated mixing of predictions in the logistic domain |
  | correctors | secondary estimation |
  | repeats | a match model |
  | what followed the last two times | an indirect model |
  | contexts of some bytes and not the others | sparse contexts |
  | above, plus beside, less above and beside | a predictor long used in lossless image coding |

- **What is Seed's own:** the record, six bits exactly and then a counted row, which was built from step 9 and taken from no table. That nothing is copied out of what has passed and no seed holds a pointer, so that a repeat remembers only the one byte that followed. Runs by kind, without knowing anything of text. Rows and cells found without a header. That no knowledge of any kind of file is built in. And the exact set of contexts, situations and rates.
- **What is not its own:** the program was written line by line for Seed, and no file was taken from another compressor. But parts of its plain arithmetic have forms that are common in that family, and we wrote them from knowing them: the interval with two bounds, the rule by which a meaning moves less the more it was used (with the same table of steps as in PAQ9A by Matt Mahoney, and the share and the count kept in one number as there), the weighted joining that is corrected by the gap, a corrector read between two of its points, of which the nearer one is moved, the two tables of what followed the last two times, the test whether an expected byte agrees with the bits that have come, and a check mark with three neighbouring places in the table. Short names such as `c0`, `c4` and `bpos` are the usual ones there. The PAQ programs are under the GNU General Public License. What is shared are known ways to reckon and not text. That is our own judgement; no lawyer has looked at it.
- **Small things found by others:** the function `spread` in `seed.js`, which spreads the contexts over the table, is prospector32 from the project hash-prospector by Chris Wellons (2018), which is in the public domain. The five other multipliers are known from the public hash functions MurmurHash3 and xxHash. The noise in the tests is made by xorshift32, published by George Marsaglia (2003).
- **What this means for its results:** Seed belongs to the strongest kind of compressor that is known, and it does without the models of file types and the dictionaries that the strongest of that kind carry. On nearly every ordinary file that was measured its seeds are smaller than what the compressors in everyday use make. The research programs of its own kind could not be run here. By their published results on the two public test sets they are well ahead: cmix makes the text enwik8 23% smaller than Seed does, and paq8px makes the Silesia files 28% smaller. Most of that gap lies in program files and mixed archives, for which those programs have models of their own. It is the measured price of step 2.
