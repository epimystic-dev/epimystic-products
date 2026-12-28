# Epimystic Moment™

Each writes alone. All of it opens at once.

![Five people on one line, just opened. They were asked how many days it will really take. Four answers lie between 5 and 7 days, and Kiran stands apart at 21](paper/shot.png)

When people answer one after another, the first voice bends the rest. With Moment everyone answers the same question alone. Nobody, not even the one who asked, sees anything until all have sealed their answer. Then everything opens at the same moment.

Download [`moment.html`](moment.html) and open it with a double click. It is one file and needs no network, no account and no server.

[DESIGN.md](DESIGN.md) tells how it was formed, what was simply chosen, and what others did before.

## What it is for

- How long will it take, what will it cost, what is it worth? Everyone's own number, before the discussion.
- What should happen with the house, the team, the money? In words, from everyone, also from those who speak last.
- Which of these? Without looking at what the others choose.
- Draw one, draw an order, or draw who gives to whom. Each has the same chance, and no one can choose the result.

## Together, with one device

Choose *Together*. The device goes from hand to hand, in any order; each presses their own name, writes and seals while the others look away. When all are sealed, press *Open*. If someone has gone, you can go on without them, and nobody has to write twice.

If the page is loaded again in the middle, everything that was sealed is still there. When the page is closed, what was sealed at the table goes with it.

## Apart, over any chat

1. Whoever asks chooses *Apart* and sends the question into the chat. The others need the file `moment.html` too.
2. Everyone opens it, presses *I was asked*, pastes the message, answers, and sends their **sealed answer**.
3. When all are there, everyone copies the chat, pastes it, and sends their **key**. The page gives out a key only when it has everyone's sealed answer.
4. The message with a key carries everything that has come so far. So in the end the last message is usually enough: paste it, and all of it opens.

The page finds the codes in any text, in any order, twice or once, also when an e-mail has broken them into lines or a chat has cut a message in two. It says what is still missing, what belongs to another question, and what was cut off.

The moment waits in your browser until it has opened, so you may close the page in between. Several questions can wait side by side. Whoever asks but does not answer presses *I only look on*.

If the file lies on a website, the question becomes a link. The question stands behind the `#` of the link, a part that browsers do not send to the server. For phones this is the better way: many of them show a web page that was sent as a file only as a preview, in which nothing works.

## What can follow

- **Ask once more**, now that all have seen the first answers. The page shows how each has moved.
- **Say back** what another one meant. Who says back whom is drawn.
- **Choose** among the answers that were given.
- **Take it into a wider moment**: the group answers with one voice in a larger one.
- **Keep a record.** It holds the codes as well, so anyone can paste it and see it open again.

For the first three nothing has to be sent: everyone who presses the same line has the same question.

## When something goes wrong

- **Someone does not answer, or has lost their key.** Open *Something is missing or went wrong* and begin it again, without them if you like. What you wrote is still there.
- **Someone sends a second sealed answer.** Before the first key is given, the later one counts, and everyone is told. After that it does not count any more, and everyone is told.
- **A number can be read in two ways.** 1,200 is one thousand two hundred for some and a little more than one for others. The page asks before it seals.

## What it cannot do

- Whoever gives out their key last could open the others first, with a changed program. They can no longer change their own answer. They can refuse to open it, and then everyone sees who did not.
- In a draw the last one could therefore see the result before the others and stay away. They cannot choose it. If it has to begin again, begin without them.
- It opens only when everyone in it has taken part.
- It shows that an answer belongs to a name, not that a person belongs to it. The chat says who sent what.
- Whoever copies only one message out of the chat sees only what its sender has put into it. The whole chat is the safer way, above all before you send your own key.
- A sealed answer shows roughly how long it is. When the keys are out, everyone who can read the chat can open it, also those who did not take part.
- On one device, whoever controls the device could look.
- The key is only in the browser in which the answer was written. If that is cleared, the key is lost.
- Answers given at the same moment are free of each other. They are not therefore right.
- The page speaks only English, and it always shows the names.
- It was tried in Chrome on one computer, with texts in the forms in which chats and mail programs are known to hand them over. It was not tried on real phones or inside those programs.
- Another AI, which had not made it, had the task to break it, and it broke. What broke is repaired, and the tests look for it. No one outside this project has examined or used it.

## What was tried

| What | Result |
|---|---|
| 500 moments of 2 to 8 people, each on their own device, with chatter between and some codes twice | all opened, the same for everyone, and none before the last seal and the last key. A second reader, written only from the description, sees the same |
| 160 moments with one dishonest person who knows everything that was sent, 2,131 dishonest moves in all: seals again after reading, writes the keys of others again, sends in private, repeats old codes | 107 opened with the honest answers and the same for all, 53 stayed shut. No answer made after reading the others was ever shown |
| 2,400 single bits changed anywhere in sealed answers and keys, the check set right again each time | nothing opened |
| 228 chats in 19 forms: WhatsApp, Slack, e-mail, SMS and others | every code found |
| 60,000 draws in which four of five keys stay the same and only the last changes | who is drawn, who comes first, who gives to whom, and the order in which answers are shown: all even |
| 6,000 numbers in seven ways of writing | all read rightly; for 688 the page asks |
| 13,478 sentences about numbers, each counted again in a plain way | all true |
| In a real browser: at a table, over a chat, as a link, in two tabs, with 40 people on a phone, with the keyboard alone, and with a dishonest person | 54 checks, all held |

Altogether 44,079 checks without the browser. The cases come from a fixed seed, so every run tries the same. The commands, as typed in the main folder:

```sh
node moment/tests/test.js
```

```sh
node moment/tests/page.mjs
```

Both need [Node.js](https://nodejs.org/) 22 or later, and the second one also needs Chrome or Edge. Each takes about half a minute, and writes the numbers of its last good run to `results/`.

## Files

| | |
|---|---|
| `moment.html` | the product, one file. Send it to everyone who takes part |
| `source/` | `moment.js` seals, opens and draws; `page.*` is the page. `node studio/build.mjs moment` puts them together |
| `tests/`, `results/` | the checks named above, and the numbers of the last run |
| `Moment - Epimystic.pdf`, `paper.mjs`, `paper/` | the paper of the product, five pages to be handed out; `node moment/paper.mjs` makes it again |
| `DESIGN.md` | the twelve steps, what was simply chosen, and where it meets existing work |
| `LICENSE` | the Apache License 2.0 |

Copyright 2026 Epimystic. Open source under the Apache License 2.0, see [LICENSE](LICENSE). The name was not checked against registered trade marks.
