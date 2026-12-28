# Epimystic Vessel™

A small private place for a few people to talk and to keep and share files.

![A conversation in Vessel. On the left the conversations, on the right three people who agree on a morning in the garden](paper/shot.png)

Everything is sealed on a member's own device before it leaves and opened only on the devices of those who hold a key. The server keeps the sealed forms and cannot read them. The devices check what it hands them. What a dishonest server can do all the same stands under [What it cannot do](#what-it-cannot-do).

The cipher, **Formation**, was written from scratch for this. [DESIGN.md](DESIGN.md) tells how the cipher and the keys were formed, step by step, and where they meet existing work.

**Formation is unproven, and nothing here is "unbreakable".** It has been attacked inside this project (below) and held, but no one outside this project has examined it, and no amount of testing can show that a better attack does not exist. Do not rely on it alone for anything whose exposure would do real harm until someone qualified has tried to break it.

## Run it

Typed in the main folder, the one that holds `vessel/`:

```sh
python vessel/server.py
```

It listens on `http://127.0.0.1:8795` and keeps its data in `vessel/data/`. A double click on `VESSEL.bat` does the same. Nothing but Python 3 and a browser is needed: no packages, no build. Python before 3.7 is too old for it. On some systems the command is called `python3`.

Stop it with Ctrl+C. It then closes its store and leaves nothing in `vessel/data/` but the store, the sealed files and, as long as nobody has begun, the setup code.

Another port, and another folder for the data:

```sh
python vessel/server.py --port 8850 --data D:/my-vessel
```

Started like this, it can be reached only from this computer. For people on other devices there are two ways. We have tried neither between two computers.

- Start it with `--host` and the address that this computer has in your network. That is plain http, and anyone on the way could change the page that does the sealing. So do this only in a network where you trust everyone.
- Put a program in front of it, on this computer, that speaks https and passes everything on. Vessel then sees the same address for everyone, so five wrong keys from anyone keep all from entering for fifteen minutes. If that program is a Cloudflare tunnel, start Vessel with `--behind-tunnel`: it then reads the address of each person from the header `CF-Connecting-IP`. This choice is for nothing else. Whoever runs the tunnel stands in between and could change the page too.

## Begin

One such place with its people is called a vessel. The first one to enter begins it.

1. Start the server. It prints a **setup code** (also written to `setup_code.txt` in the data folder).
2. Open the address, enter the setup code and your name.
3. You are shown the **origin** once. Keep it yourself. It is your key, the keys of all members are formed from it, and it cannot be recovered.

## People

- **Add:** People, type a name, "Make their key". Give them the key yourself, by a way you trust. They enter with it. Only the origin can add someone.
- **Key again:** the origin can form any member's key again ("Key").
- **Release:** their key stops opening the vessel, and every conversation they were in gets a new key that they are not given.
- **Leave:** any member can leave. The one who began the vessel ends it instead. That deletes everything from the server's store (see *What it cannot do*).

## What it does

- Conversations between chosen members. One with nobody else in it is kept for yourself.
- Text, and files up to 200 MB, in any conversation.
- Adding people to a conversation, and leaving it.
- Removing your own message or file. In a conversation they are in, the one who began the vessel can remove anyone's. A removal leaves a line saying something was removed.

That is all. There is nothing else in it.

## How the keys are held

- **The origin** is held only by the one who began the vessel.
- **Every two members share a key** that no one else in the vessel holds. The origin forms it and hands it to both.
- **Every conversation has its own key**, made new by one of its people and sealed for each person in it. The list of people is sealed with it, and that list is what the app shows.
- **When anyone is added, leaves or is released**, the people in the conversation make a new key with the next number. A device accepts it only from someone who holds the one before. There is a way around this, told under *What it cannot do*.
- **Every message carries a mark for each reader** that only its author and that reader could have made.

The one who holds the origin stands above all of this. See *What it cannot do*.

## What was tried

The cipher's core, run with fewer rounds than the cipher uses, to see how far each attack reaches (`tests/attack_core.js`):

| Attack | Still works at | The cipher uses |
|---|---|---|
| One bit changed: does every other bit change half the time? | 2 rounds | 21 |
| Sums over cubes of up to 22 bits (low degree), up to 20 at full strength | 2 rounds | 21 |
| Any one bit out following any one bit in | never worked | 21 |
| Turned in, turned out (rotation) | 1 round | 21 |
| Equal cells staying equal | 1 round | 21 |
| Ten statistical tests on long streams (512 MB at full strength) | 2 rounds | 21 |

A second attack, run separately inside this project with only the code in hand, reached the same figure (2 of 21 rounds) with zero-sums run from the inside outward, rotation, symmetry, slide and fixed-point searches. Its programs are not in this folder.

The sealing, as shipped (`tests/attack_mode.js`). Vessel has words of its own here: what cryptographers call a nonce is a *moment*, a tag is a *closure*, associated data is a *scope*, and a hash, with or without a key, is a *mark*.

- 45,760 single-bit changes, 10,101 cuts and lengthenings, 2,800 exchanged, repeated or missing blocks, 900 attempts to join two sealings of one moment, 6,000 moves to another scope or key or guessed closures: all refused.
- A million marks: no more repeats of a shortened mark than chance gives.
- 200,000 moments under one key with none repeated; none repeated in 50,000 even with the device's unpredictability stuck on one value.
- Five kinds of real output, 15 to 16 MB each, through the ten statistical tests: all as chance.

The app in the browser, against a server made hostile by editing its store. This was done by hand and with programs that are not in this folder: `tests/` holds no checks of the server and the page. What went wrong stands in bold.

| What was tried | What happened |
|---|---|
| A member outside a conversation, handed everything the server holds | Opened nothing: 0 of 966 tries with 138 keys |
| That member making a "new key" with the next number for the conversation and the server installing it | Refused by everyone in the conversation; nothing could be written under it |
| That member making two new keys at once, or another key with the number of the present one, and the server handing them out | **Accepted.** The member read what was written from then on. Their name under the title was the only sure sign |
| A member of a conversation writing as another, three ways | All three refused |
| The server showing a stored message again as new | Refused |
| The server leaving a message out of the middle | Shown: "Something before this is missing." |
| The server exchanging the order of messages | Shown the same way |
| The same two, with messages that two people had written at the same moment | **Not shown.** One of the two could be left out, or the two exchanged, without a word |
| The server presenting an older key for a conversation | The device stopped and accepted nothing |
| The same, after the page was closed and the key had not been kept on the device | **Accepted.** The older state was shown without a word |
| The server saying that someone has left a conversation | **Believed.** The devices of the others made a new key without them |
| The server exchanging a file's contents for others sealed under the right key | Refused |
| A released member's key | No longer enters; holds nothing sealed afterwards |
| Searching the server's store for any name, title, word or file name | None found |

What was found and changed because of these attacks: conversations used to share one vessel-wide key; the server used to say which key to use; an author's name used to be taken on trust; messages could be replayed, dropped or reordered unseen; a file's pieces were not tied to its message. What is in bold above was found on 28 December 2026 and is not repaired. It stands among the limits below.

## What it cannot do

- No one outside this project has examined or used Vessel. It was tried only on Windows 11, with Python 3.15, Node.js 26 and Chrome.
- The cipher is unproven (above).
- **The one who began the vessel can read everything and write as anyone**, because every key can be formed from the origin or opened with it. There is no step in this design by which two members could share a secret that the origin did not hand them.
- **The server hands out the page that does the sealing.** Whoever controls the server could hand out a changed page, and with it get the keys. Whoever controls a member's device, or holds their key, can read what that member can.
- The server sees who is a member, who is in which conversation, when something was sent and how large it is. It does not see names, titles, words or files.
- The server can refuse to deliver. It can also put someone out of a conversation: if it says that they have left, the devices of the others make a new key without them. And it can hold a device in the past by hiding what is new: a device that is never shown a new key goes on using the old one, and the people it shows are then the people who hold that old key.
- A device that has never seen a conversation before cannot tell if the server presents it as it was earlier. A device that has seen it cannot be taken back as long as the page is open. After that it can, unless the key is kept on the device.
- **Someone who is not in a conversation can get into it, if whoever controls the server helps** and they have a key of this vessel or once had one. A device checks the newest key only against the one before it, as the server hands out both, and it remembers only the number of the newest one. So it takes two new keys at once, or another key with the same number. Whoever made them then reads what is written from then on. What always shows is their name under the title, so look there before you write.
- Someone added to a conversation later cannot check who wrote what came before; it is shown as "author not confirmed".
- The newest messages can be withheld without a trace, until a later message arrives that names them. Each message names only the last one that its author had seen. So when two people write at the same moment, the later messages name only one of the two. The other can be left out, or the two exchanged, and it never shows.
- The server can remove the words of a message by itself. The readers then see that a message was removed, but not by whom.
- What was removed, and what an ended vessel held, is deleted from the store, but its sealed form can stay in the file `vessel.db` until it is written over. Whoever has that file and a key that fits can still open it. After the end, stop the server and delete the data folder too. A dishonest server can keep everything it was ever given.
- From one page about 225 MB can be sent or saved in a minute. Beyond that the app says "Too many requests; wait a minute.", and the file has to be sent or saved again. What had been sent of a file by then stays on the server, sealed, until the conversation or the vessel ends.
- "Keep the key on this device" stores the key in the browser, unsealed. Without it the key lies there too, until you press *Lock* or close the tab. *Lock* first waits for the server to answer, so see that the page really goes back to "Enter with your key." A browser that opens a closed tab again may bring the key back with it.
- If the origin is lost, the one who began the vessel cannot enter again, and no one can be added or released.
- Started as above, it can be reached only from this computer. *Run it* tells what other devices need. None of that has been tried between two computers.

## Keeping a copy

Stop the server and copy the data folder. No name, title, word or file can be read in the copy without a key. It does show what the server sees (above).

## Checks

These need Node.js 22 or later as well, and are typed in the main folder. All of them but the attacks on the core, in one or two minutes:

```sh
node studio/check.mjs vessel
```

Now one by one. The cipher reads back what it sealed, refuses any change, and is the same in Python and in the browser:

```sh
python vessel/tests/test_formation.py
```

How change spreads through the cells, and that nothing is lost:

```sh
python vessel/tests/measure.py
```

The attacks on the sealing as shipped:

```sh
node vessel/tests/attack_mode.js
```

The attacks on the core, with 1 to 6, with 8 and with all 21 rounds (a few minutes):

```sh
node vessel/tests/attack_core.js
```

## Files

| File | What it is |
|---|---|
| `server.py`, `VESSEL.bat` | the server, and its start by a double click on Windows |
| `formation.py`, `web/formation.js` | the cipher, twice, held to each other by the tests |
| `web/` | the page that runs on a member's device |
| `tests/` | the checks and the attacks |
| `DESIGN.md` | how the cipher and the keys were formed, what was simply chosen, and where it meets existing work |
| `overview/Vessel-overview.pdf` | the paper, three pages, and beside it the page it is printed from |
| `LICENSE` | the Apache License 2.0 |

Copyright 2026 Epimystic. Open source under the Apache License 2.0, see [LICENSE](LICENSE). The name was not checked against registered trade marks.
