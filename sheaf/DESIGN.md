# How Sheaf was formed

Sheaf was led through the twelve steps of [`../studio/THE WHOLE.md`](../studio/THE%20WHOLE.md), all of them as one whole. They are Epimystic's own way of working. Each step below gives the thought for this product, and then what Sheaf does because of it.

## Read this first

- **The arithmetic is not ours, and it is not new.** Dividing a secret so that any few of many parts restore it, by a curve through points, was published by Adi Shamir in 1979. The mending of misread words follows Reed and Solomon, 1960. The twelve steps decided what the product is, what it does around the arithmetic, and what it refuses to do.
- **That too few cards tell nothing was counted.** For every possible secret there is exactly one way to have arrived at the cards in too few hands. `tests/secrecy.js` counts all 520,093,696 cases for two cards needed, and shows the same for every number up to sixteen by solving the equations.
- **It was examined by another AI, which had not made it, and it broke.** On 23 December 2026 the examiner tried to show that every sentence of the page is false, and gave the printed method alone to five readers who knew nothing else. A sixth read the text after it was repaired. The readers were AIs as well, not people.
  - A card forged by someone who had seen the secret brought back something false, and the honest cards were accused.
  - A card with four unreadable words was called whole, whatever else was wrong with it.
  - All five readers brought every set back, but one of them showed two places of the method that could be read so that a wrong password came out without a sign.
  - These and the smaller faults are repaired, and `tests/` looks for each of them.
- **It still leans on a few things.** It needs a device that gives true chance, a page that no one has changed, and people who keep their cards. What follows from that stands in the page under *What it cannot do*.
- **That Sheaf follows the twelve steps does not show that it is good.** Only use and measurement show that, and no one outside this project has examined or used it.

## The need, in one sentence

People who trust each other want to reach something important when the one who knew it can no longer be asked, and until then none of them should be able to reach it alone.

## The twelve steps

### 1. Nothing outside is needed

The day on which a secret is needed is a bad day to find out that a service has closed. Nothing that brings it back may belong to somebody else.

So: one page, no account, no network, no service, nobody to ask. The page forbids itself every connection. The one thing it takes from the device, the chance that goes into the cards, is named in its limits.

### 2. One, and truly different within

There is one secret, however many hands it lies in. The only difference between the cards that matters is which card it is.

So: no card is a copy of another, and none is a piece cut from the secret. Each is worked out from the whole secret, from chance that is drawn once for all cards of the set, and from its own number. And every card, printed or saved, carries the complete method with it.

### 3. Whatever begins also ends

A secret is not handed over as long as it stays where it was written. It has to go from there, and the cards alone must be enough for it to come back.

So: when the cards are made, the secret leaves the page. It is there again when enough cards come together, and gone when they part. The figure on the page shows exactly this and nothing else. A lost card can be made again from the others, word for word, and no one has to look at the secret for it.

### 4. What carries itself holds

An order that somebody has to guard falls with the guard. Here it has to lie in the cards themselves.

So: nobody stands in the middle. There is no main card, no reserve key and no recovery by us. That only enough cards bring the secret back is not a rule that someone keeps. It is how the cards are made. The secret also carries its own check, 48 bits long. Cards that do not belong together do not pass it, and then nothing is given out.

### 5. A whole within a whole, and weight only where it belongs

One card may matter so much that several people should keep it together. And whoever counts for more among these people need not count for more anywhere else.

So: a card can itself be held by further people. One branch of a family can stand for one card. This can go as deep as anyone likes; the tests go three deep. A person may keep more than one card, and then carries more weight in this set and in no other. With up to twelve people, and no more than twelve groups that are enough, the page says by name who is enough together. The cards say who keeps more than one, unless the names are left out.

### 6. First shelter, then the world

A fault in a card has to show while the card is still here. Once it has been given away, it is too late to look.

So: before a card is shown, it is read back, all cards are held against each other, and the ways of putting enough together are tried (all of them, or 3,000, or as many as two seconds allow). If one fails, no card is shown. If the device's source of chance is dead, no card is made. Anyone can practise with something harmless as often as they like. The page says where the shelter ends: *What is given cannot be called back.*

### 7. Only what is done reaches the world, and its result teaches

A card that was handed over is not yet a card that can be read. That is known only when the person who keeps it has tried.

So: each person types their card once, and the page tells them whether it is whole, without showing anything. Misread words come back as corrections by row and word, and so do words that cannot be read. Where a card was mended so far that hardly anything is left to check it with, the page says so and does not call it whole.

### 8. Whoever checks can be checked

A card that looks whole can still be false, and a program that reads its own cards can be wrong about them. Neither of the two may have the last word.

So: a card is not believed because it is whole. With one card more than needed, a card that is not true shows itself. If someone who had seen the secret has forged it, the few cannot settle it: nothing is given out until more cards stand behind one answer than behind any other. The program is checked from outside as well. `restore.py` was written apart from it, in another language, and `tests/byhand.js` brings cards back by the printed words alone.

### 9. Put together, take down, finish

It is easy to say when a key was made, and hard to say when it stopped working. A set of cards needs an end that can be counted.

So: with `n` cards of which `k` are needed, a set is over when `n - k + 1` of its cards are destroyed, and not before. The page says the number beside each set, and that one card more raises it. Until then new cards do not end the old ones, and the page says that too.

### 10. A word is not the fact

A card stands for a secret, a name on it for a person, and the secret for whatever it opens. Each of them can stay the same while the thing behind it changes.

So: the page asks for a note of what the secret opens, and warns that cards bring back an old key when the lock has been changed. A name on a card says who should keep it. It proves nothing about who does.

### 11. Nothing is undone; going back is a new step

A card that was given has been given, and what someone has seen they have seen. No button can change that.

So: whoever once brought the secret back knows it from then on, and the page says so. New cards are a new set with a new mark, never a repair of the old one. Clearing the page cannot be taken back either, so the page asks once more, and says what clearing does not reach.

### 12. Complete for its purpose, free to grow, honest about limits

The work is finished when everyone has their card and the page is cleared. The day it was done for comes later, perhaps without the person who did it.

So: the cards need no one's memory. The method stands on every sheet, and so do the names of those who keep the other cards, unless whoever makes the cards leaves them out. From there it can begin again: a lost card, one card more, a new set, a card held further. What Sheaf cannot do stands in the page, in the README and in the paper.

## What was simply chosen

- That all this is about a secret. The twelve steps say nothing about passwords.
- The arithmetic, as said above, and the field of 4,096 values, so that one value is one word.
- The words: consonant, vowel, consonant, vowel, from sixteen consonants and four vowels. They were chosen so that they can be spoken in most languages. These letters, in this order, are those of the proquint, see the last part.
- Four words that mend a card and four values that check the secret; the kinds of writing that keep cards short; at most 31 cards, and at most 16 needed.
- That a person may add chance of their own.
- That a mended card is called whole only when fewer than one in a thousand such explanations would be an accident.
- That whoever makes the cards is asked to write down what the secret opens, and to give the page along with the card.
- That the page starts with three people and two cards needed. No step says how many are enough, or who may be trusted. No arithmetic can say that either.

## Where this meets existing work

- Secret sharing by polynomial: Shamir 1979, and in a different way Blakley 1979. Reed-Solomon codes: 1960. Finding a false share from spare ones is known since McEliece and Sarwate, 1981. That someone who knows the secret can forge a share was described by Tompa and Woll in the 1980s; their remedy needs longer shares, and Sheaf does not use it.
- SHA-256 is a public standard. Sheaf uses it to see whether cards belong together, and to spread the chance that a person adds over all the words.
- Writing numbers as short words that can be spoken, without a list of words, is known. Sheaf uses the letters of the proquint, which Daniel S. Wilkerson proposed in 2009: the same sixteen consonants and four vowels, in the same order. A word on a card is the first four letters of a proquint.
- Written shares in words, with a mending code and with groups inside groups, exist: SLIP-39, used by hardware wallets for cryptocurrency, is the closest. Sheaf is not compatible with it. Sheaf differs in taking any text and not only wallet keys, in needing no word list, in mending a word that was left out or written twice, in nesting without a fixed depth, in saying by name who is enough and when a set has ended, and in carrying its method on every card.
- That few cards tell nothing however long someone tries is a known property of this kind of sharing. It is called perfect or information-theoretic secrecy, and it is not our discovery.
- We did not search exhaustively.
