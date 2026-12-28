# How Mend was formed

Mend was led through the twelve steps of [`../studio/THE WHOLE.md`](../studio/THE%20WHOLE.md), all of them as one whole. Under each step stands the thought for this product in a few words, and after *So* what Mend does because of it.

## Read this first

- **The arithmetic is not ours, and it is not new.** Sums by which missing values are found again go back to Reed and Solomon, 1960. The fast way to calculate them that Mend uses was found by Lin, Chung and Han in 2014. The twelve steps gave the product its shape. They did not give it its mathematics.
- **The steps do not speak of files.** What each of them means for a file was our decision. Someone else could have decided otherwise.
- **That Mend agrees with the steps does not show that it is good.** The tests and the measurements have to show that. They stand in the README, with all limits.

## The need, in one sentence

Files that are kept for years rot without anyone noticing, a full copy costs double, and when two copies differ nobody knows which one is right.

A picture that does not open any more need not be gone. Often only a few of its bytes are wrong, and all the others are still there.

## The twelve steps

### 1. Nothing outside is needed

A file that should last for decades must not depend on a service or an account that may be closed by then.

So: no account, no network, no service, and nothing to install besides Node.js. What brings a file back is its own remaining blocks and the companion beside it.

### 2. One, and truly different within

A folder may hold a thousand files, but rot does not care where one ends and the next begins. Only one difference counts here: a block is whole, or it is not.

So: all files of a folder are read as one long row of blocks, and a file that is lost completely can come back from the others. To have something twice looks like waste, and here it is just what helps. It is not cut away but made small: beside a large file the companion takes little more than the share that may be lost.

### 3. Whatever begins also ends

Only someone who knows what was there can say what is gone. And when a part ends, the whole can go on.

So: the companion keeps a mark of every block. When a block is gone, its mark still says what it was, and by it the right one is known when it comes back. Damage is named: which file, in how many places, and between which bytes one of them lies. A block ends, and the file goes on.

### 4. What carries itself holds

If everything depends on one part, everything is lost with that part. So each should be carried by all the others.

So: the companion is made of sums that close, each of them taken over all blocks of the file and of the companion. In this way every block is held by all the others. The ring on the page shows it: damage opens the ring, and the other strokes close it. No block counts more than another, and none is kept in reserve for a certain place. Even the record of the companion lies in no single spot. Every leaf has a share of it, and a few leaves, whichever they are, bring back all of it.

### 5. A whole within a whole, and weight only where it belongs

A part need not be a fragment. It can hold something of everything, and still count only in its own place.

So: no piece for a place is a copy of another, and none was simply cut out of the file. Each is calculated from all of it, with a number of its own. The second way of Mend also works inside the first: a companion lays its own record into its leaves as a file is laid into places. A companion can have a companion, and a piece as well. And a piece says how many places have to come together, but alone it decides nothing.

### 6. First shelter, then the world

The new one should be ready and proven before it takes the place of the old one. Until then a failure must cost nothing.

So: a healed file grows beside the damaged one under another name. It is pressed to the disk, read again and compared, and only then does it take its place. If the power goes at any step, the old one is there or the new one, and beginning again finishes the work. What a person has written into such an unfinished file since then stays theirs. On the page, what a companion will cost and bear is said before anything is made. What is not understood, such as a mistyped option or an empty request, does nothing.

### 7. Only what is done reaches the world, and its result teaches

A companion that nobody asks finds nothing. And while Mend works, people go on working too.

So: *look* is half of the product. The page says when each thing was last looked at, and after a hundred days that it is time again. What was found earlier is remembered and changes what is said next, see step 12. Right before a healed file takes its place, before each try, Mend looks once more whether the place still holds what it saw. If someone has saved the file meanwhile, theirs stays. The same is asked wherever Mend gives a file its name, because on this system a new name silently ends whatever had it before. And what someone saves while Mend is looking is not called damaged: what was read by then says nothing any more.

### 8. Whoever checks can be checked

A check is made by a program, and a program can be wrong. So one check is not enough, and not all of them should come from the same hand.

So: the marks check the blocks, seals check the marks, and at the end the SHA-256 of each whole file checks all of it. While a companion is made, the fast arithmetic is held against its slow definition at places chosen by chance, and what has to be read twice is held against its first reading. After a healing the companion is calculated once more from the healed blocks and compared with every leaf that was whole.

Mend is also held against programs that were written apart from it. A second one, written by someone who had never seen Mend, reads the same companions. So does a third, written by whoever examined Mend first, before opening it. Another test knows of every content who made it, a person, rot or Mend, and says after each deed what may stand where. One more only presses the buttons of the page, mostly the largest one and often twice, and reads every sentence back. All of these were made within this project.

### 9. Put together, take down, finish

Work that ends with *probably* has not ended. And what is put aside needs an end as well, or it piles up.

So: a file is healed wholly or not at all, and there is no half-healed one. If more is lost than can come back exactly, nothing is touched. What was put aside goes when a person says so, never by itself, and the page lets go only what this person was shown. What is the only one left, because no file lies in its place any more, stays. And what someone has gone on working in no longer counts as put aside. It is theirs.

### 10. A word is not the fact

The name, the size and the date of a file can all be right while its content has rotted.

So: *look* reads every byte. The date serves to tell damage from change: when the content is different and the date is not, it is damage. But a date is a sign too, and it can mislead.

- A program can write to a file and put the date back. So Mend says what it goes by, and leaves the last word to the person.
- Two pictures of one second have the same date. When one of them now has the content of the other, someone has renamed them, and the content outweighs the date.
- A good copy that is laid where the rot was once taken for right brings its old date along and looks like damage. Then Mend asks the companions that were put aside, and what was known first is right.
- A companion belongs to what lies beside it under the same name. When that is gone, Mend says so, and does not answer for another file that happens to be there.

What a companion was made to bear and what it can still bear now are two numbers. Both are said, in blocks, and rounded down.

### 11. Nothing is undone; going back is a new step

What was damaged has been damaged. The old content can be made once more, but that is a new file, made today.

So: the healed file takes the place of the damaged one, and that one stays beside it with the day in its name. When the damage is small and the file still has its length, Mend says how many bytes had been wrong. The same holds for the companion that a new one replaces, and for a later version from which someone wanted to go back: its name then says *changed* and not *damaged*. Whoever goes back by the companion from before gets that one back as well. It lies beside the file again, and the later one is put aside with its day, because it would call damaged what came back. Only letting go cannot be taken back, and the page says so before it.

### 12. Complete for its purpose, free to grow, honest about limits

A promise is worth something when one can see where it ends.

So: Mend says "it bears 240 damaged blocks of 40 KB, wherever they lie, or one damage of up to 9.5 MB" and not "it is safe". When a disk shows damage on a second day, it says not to trust that disk any more, because healing mends a file and not a disk. It can then lay all of it, healed, on another disk without touching this one. Every companion and every piece begins with words that tell how it is built. Someone who can program needs nothing else, and this was tried. A companion knows one day. When the files go on, a new one is made. The limits stand in the page.

## What was simply chosen

Not everything follows from a step. This was decided:

- everything technical: the code, the field of 65,536 values, how many blocks a file is cut into, that at least six damaged blocks are always borne, the marks (CRC-32 and a part of SHA-256), the form of the files, the WebAssembly;
- that a date which has not moved shows damage, and that a shift by whole quarters of an hour is only another time zone when the companion's own date has shifted with it;
- that damage on two different days is enough not to trust a disk, and that after a hundred days it is time to look again. Both numbers are ours. Disks do not know them;
- that a file which someone may have changed on purpose is left alone until asked, and that a missing one may have been thrown away;
- that a companion of which nothing fits, and which was made for something of another name, belongs to something else;
- that of several companions which know different things of a file with an unchanged date, what was known first is right;
- the names: companion, leaf, place, piece, look, heal.

## Where this meets existing work

We name what we are sure of. We did not search exhaustively, and nothing of the following was run here.

- **PAR2** (2003, after PAR of 2001) does the first way: files beside files that repair them, by a Reed-Solomon code over the same field with up to 32,768 blocks. It has been in use for more than twenty years, many programs read it, and it is far better proven than Mend. It calculates every recovery block out of every block of the file, so the work grows with their number. Newer programs for it make up for much of that with better use of the processor. Whoever needs a form that others can read should use it. We know this from memory. PAR2 was not run beside Mend, and no number of ours is a comparison with it.
- **The fast transform** in fields of this kind: Cantor 1989, Gao and Mateer 2010, Lin, Chung and Han 2014. Leopard-RS by Christopher Taylor (2017) made it known as a program. Ours was written from the mathematics.
- **Laying data into n places of which k are enough**: Rabin 1989, close to Shamir's sharing of secrets of 1979. Storage systems of large companies, RAID 6 and Tahoe-LAFS live by it. [Sheaf](../sheaf/), another of our products, does it for secrets with cards, and there fewer than enough learn nothing. Pieces of Mend do not promise that.
- **File systems that look by themselves** (ZFS, Btrfs) find and heal rot below the files, for those who set them up with several disks. `dvdisaster` did it for discs, and RAR archives can carry a recovery record.

What Mend adds is the plain form: both ways in one, one sentence for how much can be borne, change told apart from damage, the damaged file kept, the disk named as the cause, and a companion that explains itself.
