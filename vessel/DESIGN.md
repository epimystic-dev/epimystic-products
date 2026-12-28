# How Vessel and its cipher were formed

Vessel was made before the guides in `../studio/` were written. It comes from the same principles as the other products, but this file has an order of its own, in which each part rests on the ones before it: the cipher, the keys, what is said, the server. Each step begins with a thought. After *So* comes what the program does because of it.

## Read this first

- **Formation, the cipher, is unproven.** It is new. It has been attacked inside this project and held, but nobody outside this project has examined it. The tests show how far the attacks that were tried here reach. They cannot show that no better attack exists.
- **Not everything follows from a thought.** Turning a cell, combining two cells and adding two cells is what a computer can do. The thoughts below settle what is done, to what, in which order and why. They do not supply the arithmetic.
- **The shape is known to others.** Whoever shows one part, never shows the rest and never runs backwards arrives at a shape that cryptographers call a sponge. We came to it from the thoughts below, and the seven steps inside are our own, but the likeness is there and should not be hidden.
- **About quantum computers one thing can be said, and no more.** There is no public-key step at all: every key is a secret of 448 bits that someone hands over, by hand or sealed. The quantum attacks known today break the number problems behind public keys, which are absent here, and at most halve the effective length of a secret of this kind. That holds only if Formation itself holds, which is unproven.
- **One demand of ours is not met.** Nobody in a system should stand above all the others. Here the one who holds the origin can make or open every key, read everything and write as anyone. Without a public-key step we know of no way for two members to share a secret that no third person handed them, and to invent such a step was more than we could do honestly. This is the largest limit of the design.
- **The server hands out the page that does the sealing.** Whoever controls it could hand out a changed page and get the keys. What is said below about the server holds only for the page as it was written.
- **Two gaps in the checks are open.** With the help of the server, someone outside a conversation can get into it (step 14). And when two people write at the same moment, one of the two messages can disappear unseen (step 16). They were found after the rest was done, and they are not closed.

## The need, in one sentence

A few people want to talk and share files without anyone in between being able to read it, not even the computer that carries it.

## The cipher

### 1. Three parts, and only one is seen

What shows, what works and what decides are three different tasks, and only the first needs to be seen from outside. So: the cipher works on 21 cells of 32 bits in three parts of seven cells, called *shown*, *working* and *held*. What is to be sealed goes in through the shown part, and what is sealed comes out of it. A key of 56 bytes fills the two hidden parts.

### 2. Seven steps, each with one task

A change should reach everything, and it should be clear by which way: first inside one cell, then to its neighbours, then across the parts, then through the whole. So: every round is the same seven steps in the same order.

| Step | What happens to the cells | What it is for |
|---|---|---|
| 1 within | each cell is combined with two turned copies of itself | one changed bit becomes three |
| 2 beside | each cell takes up another cell of its own part, the next one in even rounds and the third one on in odd rounds | a change goes on from cell to cell |
| 3 moved | the cells of the hidden parts change places and are turned; no bit changes its value | the next step joins other cells than it would have joined |
| 4 joined | the shown cell goes into the working one, that into the held one, that into the shown one; the mark of the round goes in | the parts depend on each other, and no two rounds are alike |
| 5 mixed | the same three cells are added, "and"-ed and "or"-ed | the cells cannot be worked out like a set of simple equations |
| 6 gathered | all 21 cells are combined into one, and every hidden cell takes it up | a change in any one cell reaches all hidden ones |
| 7 turned | each working cell is turned as far as its held cell says; then the held part is shown next, the shown part works next, the working part is held next | what decides in one round is itself worked on in the next |

Steps 5 and 7 are the ones that are not linear. The other five only move, turn and combine.

### 3. The steps are complete, the rounds go on

Once a set of steps does all that is needed, one repeats it instead of adding to it. So: every round takes up the whole result of the round before. Step 2 changes its reach from round to round, and every round has a mark of its own. The cipher runs 21 rounds. No attack that was tried here reached further than 2.

### 4. Nothing gets lost

If two different beginnings could end alike, something would have disappeared on the way. So: different cells always give different cells after a round. `tests/measure.py` shows it by undoing rounds exactly. That undoing exists only in the test.

### 5. Never backwards

What has been done stays done. Whoever wants to have a thing again makes it again. So: the cipher never runs backwards. Whoever reads makes the same cells anew, forward, from the same key, scope and moment, and what was sealed shows through.

### 6. Every sealing is one moment, and no moment comes twice

Doing the same thing twice is still two acts. So: every sealing begins from a fresh moment of 28 bytes, and the same words sealed twice share nothing. The moment comes from the device's unpredictability and is then bound to the key, the time and a count, so that a device whose unpredictability has failed still does not give the same moment twice. In the browser the function that seals makes its own moment and cannot be given one. Only the tests use another one that can.

### 7. A thing means what it means in its place

The same words can say something else in another conversation. So: every sealing is bound to its scope: which conversation, which of its keys, which author, which file and which piece of it, which people. A sealed form that is moved to another place does not close. Whether a mark, a key or a sealing is being made goes into the cells first, so that no two kinds can begin alike.

### 8. It closes, or it is refused

A message of which a part is wrong is not a message. So: every sealed form ends in a closure of 28 bytes. A form that was changed, cut, lengthened, moved or made under another key does not close, and nothing of it is given out. The key goes into the cells once more before the closure is made.

## The keys

### 9. One origin

Something has to come first, and nobody should be able to work it out from anything else. So: a vessel has exactly one origin, 56 bytes from the unpredictability of the device on which the vessel begins. The one who began the vessel holds it, and it never reaches the server.

### 10. A member's keys come from the origin

A source can give without becoming less, and without giving itself away. So: from the origin comes a seed for each member, and from the seed come the key that enters the vessel and the key that opens what was sealed for that member. None of them is meant to lead back to the origin.

### 11. Two members share a key of their own

What passes between two people belongs to those two. So: every two members have one key in common. The one who began the vessel makes it from the origin and hands it to each of the two, sealed, together with the other's name. Nobody beyond these three has it. Only by this key can one member give anything to another.

### 12. The key of a conversation is new, and belongs to named people

When people come together, something begins that was not there before. So: the key of a conversation is not made from any other key. One of its people takes it from their device's unpredictability and seals it for each person, under the key those two share. The list of people is sealed with it, so everyone knows who was given the key, and this list, not the server's, is what the app shows. A member outside the conversation holds nothing from which its key could be made, even if the server hands over everything it has. With the help of the server, though, such a member can get keys of their own accepted in its place (step 14). The holder of the origin is the exception named at the top.

### 13. When the people change, the key is made anew

A group that someone has left or joined is another group. So: whenever someone leaves a conversation, is released or is added, one of those in it makes a new key for the people who are now in it. That someone has gone is taken on the word of the server, so it can also put someone out by itself. The old key is not adjusted. Someone who is added is also handed the earlier keys, to be able to read back. The keys of a conversation are numbered, and a device accepts the next one only from someone who holds the one before it.

### 14. A device never goes back

What a device has learned, it should not be talked out of. So: each device remembers the number of the newest key of each conversation that it has accepted, and refuses a server that presents a lower one. It remembers this as long as the page is open, and beyond that only if the key is kept on the device. It does not remember the key itself, and it checks the newest key only against the one before it, as the server hands out both. That is a gap. Someone outside the conversation who has a key of the vessel, or once had one, can make two new keys at once, or another key with the same number. If whoever controls the server hands them out, the devices take them, and what shows it is the name under the title.

## What is said

### 15. A mark shows who wrote it, a name does not

Anyone can write a name under something. So: the author's name on a message proves nothing. Every message carries a mark for each reader, made with the key that the author and this reader share. A reader for whom the mark is missing or wrong refuses the message. Only someone who was added later and reads back sees the older ones, as "author not confirmed".

### 16. Every message says what came before it

If each thing points to the one before, a gap can be seen. So: sealed inside each message are the moment of the last message that its author had seen, and the time on the author's own clock. If the server leaves a message out or changes the order, the break shows as soon as a later message names what is missing. When two people write at the same moment, the later messages name only one of the two. If the other one is left out, or the two are exchanged, nothing shows it. A moment that was seen already is not taken in a second time.

### 17. A removal leaves the fact that something was removed

Taking away is also something that happened. So: when a message is removed, its words are deleted from the store, but its moment stays, and the readers see that something was removed there. In the file of the store the sealed words can remain until they are written over. The server could remove words by itself, and nobody would see who it was. If it takes the moment away too, step 16 says when that shows.

### 18. A file belongs to the message that announces it

A thing that is carried in pieces can be exchanged piece by piece. So: the pieces of a file are sealed one by one, and the message that announces the file carries a mark of all of them. If a piece is exchanged for another, the file is refused.

## The server

### 19. It carries, and nothing more

Whoever carries a letter does not have to be able to read it. So: sealing and opening happen only on the members' devices. The server cannot read names, titles, words or files, and the devices do not take its word: every key they use was sealed for them by a person, and what the server hands over is checked (12 to 18), with the two gaps named at the top. It has a check at the entrance, access for each conversation, limits on rate and size, and a store, and it deletes what an ended conversation leaves.

### 20. Leaving, release, ending

Nobody should be held fast by something they use. So: every member can leave a conversation, and everyone but the one who began the vessel can leave the vessel. The one who began the vessel can release a member. Then that key no longer opens the vessel, and every conversation the member was in gets a new key that they are not given. What they have already read, they have read. The one who began the vessel can also end it, which deletes everything from the server's store. Nothing is promised to last.

## What was simply chosen

- That a key fills the working and the held part, and that a message goes in through the shown one.
- Seven cells in a part, 32 bits in a cell, the exact arithmetic inside each step, 21 rounds, 28 bytes for a moment and for a closure. The amounts of the turns were checked by measurement and not taken from any table.
- That the cipher only ever builds up. All taking apart (leaving, release, a new key) happens in the system around it.
- The arrangement of the keys in 10 to 14 and of the marks in 15 to 18. The thoughts agree with it but do not demand it. It was designed to close the weaknesses that the attacks had found at that time.

## Where this meets existing work

We did not search exhaustively. What we know of:

- **The sponge** was described by Guido Bertoni, Joan Daemen, Michaël Peeters and Gilles Van Assche in 2007, and the form in which one seals with it, the duplex, in 2011. In their terms Formation has a state of 672 bits, a rate of 224 and a capacity of 448. The moment is the nonce, the closure is the tag.
- **The steps have relatives.** Ciphers made only of adding, turning and exclusive or are called ARX; the best known are Salsa20 (2005) and ChaCha (2008) by Daniel J. Bernstein. Formation also uses "and" and "or". Step 1, and the key put in once more, are also found in Ascon (Christoph Dobraunig, Maria Eichlseder, Florian Mendel and Martin Schläffer, 2014). Sums over several cells that go back into the cells, as in step 6, are found in Keccak (the authors of the sponge, 2008), and turning a cell as far as another one says in RC5 (Ron Rivest, 1994).
- **The attacks in `tests/` are known ones.** Among them are sums over cubes (Itai Dinur and Adi Shamir, 2009) and rotation (Dmitry Khovratovich and Ivica Nikolić, 2010). The quantum attacks meant above are those of Peter Shor (1994) and Lov Grover (1996).
- **Someone in the middle who hands two people a common key** is an old arrangement (Roger Needham and Michael Schroeder, 1978). Making many keys from one with labels is usual (HKDF, Hugo Krawczyk, 2010). A new key when a group changes is what the standard MLS does for large groups (RFC 9420, 2023).
- **A mark for each reader in place of a signature** was used by Miguel Castro and Barbara Liskov in 1999. Tying each record to the one before goes back to Stuart Haber and Scott Stornetta (1991). Storing things on a server that is not trusted, so that its lies show, is the subject of SUNDR (David Mazières and Dennis Shasha, 2002).
