# Epimystic Seed™

Makes a file smaller and gives it back exactly.

![The 12 files of the Silesia corpus, 211.9 MB together, after each compressor: Seed 38.7 MB, 7-Zip PPMd 46.8, 7-Zip LZMA2 48.0, xz 48.1, Brotli 49.4, Zstandard 52.4, bzip2 54.5, gzip 68.2](paper/shot.png)

The small form of a file is called a **seed**. To **condense** is to make a seed from a file. To **unfold** is to make the file again from its seed, byte for byte.

Seed makes ordinary files smaller than the compressors in everyday use do, and it takes far more time, in both directions. So it fits what is kept for years and hardly ever opened: archives, records, logs, backups.

The part of the program that learns is called the *model*. It goes through the file once, bit by bit. Before each bit it says what it expects, out of everything the file has shown it so far. A bit that comes as expected takes almost no room in the seed, and a surprise takes more. To unfold, the same model begins again from nothing, and the seed tells it at every bit what came.

[`DESIGN.md`](DESIGN.md) tells how it was formed, step by step. This file says how to use it, what was measured, and where its limits are.

## Read this first

1. **No program can make every file smaller.** There are more files of any one length than there are shorter files, so whatever makes some files shorter must leave others no shorter than they were. Seed holds such a file as it is, and says so.
2. **Seed is not the smallest there is.** On the two public test sets the published results of the strongest research compressors are well ahead of it. cmix makes the text enwik8 23% smaller than Seed does, and paq8px makes the Silesia files 28% smaller. There are also programs that are both smaller and faster than Seed on text. The tables are below.
3. **It is smaller than every everyday compressor that was tried, on nearly every ordinary file.** That holds for all 14 ordinary local files over 100 KB, for all 12 Silesia files and for enwik8, with each of the others given its best of several settings. Not counted as ordinary are a JPEG and a PDF, which are compressed inside already, and three made-up files.
4. **The price is time and memory.** Seed is slow in both directions and takes much memory. See *Costs*.
5. **This kind of program is known.** See *Where this meets existing work* in [`DESIGN.md`](DESIGN.md).

No one outside this project has examined or used it.

## How to use it

It needs [Node.js](https://nodejs.org/) 22 or later and nothing else. It was tried with version 26.

**By dragging,** on Windows. Drag a file onto `CONDENSE.bat`: its seed is written beside it, with `.seed` added to the name. Drag a `.seed` file onto `UNFOLD.bat`: the file is made again beside it. Neither replaces a file that is already there, and neither removes the file it was given.

**By command,** typed in the main folder, the one that holds `seed/`:

```sh
node seed/seed.js condense report.pdf
```

```sh
node seed/seed.js unfold report.pdf.seed report-again.pdf
```

```sh
node seed/seed.js check report.pdf.seed
```

`check` unfolds in memory only and says whether the seed is whole. With `condense`, `--level 1` to `--level 9` sets how much memory the model may take. It is 7 unless said otherwise, and the seed remembers its level. `--over` allows an existing file to be replaced.

**From a program:**

```js
const { condense, unfold } = require('./seed/seed.js');
const seed = condense(bytes, { level: 7 });   // Uint8Array in, Uint8Array out
const same = unfold(seed);                     // throws if the seed is not whole
```

## What was tried

| What | What came of it |
|---|---|
| 39 files of many kinds, condensed, unfolded and compared with the original | all 39 came back exactly |
| 218 checks with made-up data: nothing at all, a single byte, noise, zeros, text, rows, every level, damaged seeds | all of them hold |
| seeds changed in 3,796 ways: every bit of two small ones, both ends of a larger one, bytes added and cut | none of them opened |
| sizes against gzip, bzip2, Zstandard, Brotli, xz and 7-Zip | in the tables below |

Everything marked *measured here* in this part was made on one computer on 25 November 2026 with `tests/measure.js`.

**How the others were run.** No one setting of these tools is best for every file. So each was given several of its strongest ordinary settings and credited with whichever came out smallest for that file:

- gzip: level 9. bzip2: level 9.
- Zstandard: level 22, with and without a 128 MB window and long-distance matching.
- Brotli: quality 11, with its 16 MB window and with a 128 MB large window.
- xz: `-9e`, with and without its x86 program-code filter.
- 7-Zip LZMA2: ultra with a 256 MB dictionary, with and without the x86 filter.
- 7-Zip PPMd: 1 GB of memory, at orders 6, 8, 12, 16, 24 and 32.

The versions: gzip, Zstandard 1.5.7 and Brotli 1.2.1 as they are built into Node.js 26.13.1; Brotli 1.2.0 for the large window, bzip2 1.0.8 and xz 5.8.2 from Git for Windows 2.53.0; 7-Zip 26.00.

The first runs gave PPMd only order 32, which undersold it by up to 17% on some files. The numbers below are from the corrected runs.

### Mixed files from one computer

Three long English texts (two of them are parts of the first), program code, JSON, a system log, program files, part of a SQLite store, a sound, a photograph as a bitmap, a JPEG, a PDF, four small files, and three made-up extremes (zeros, noise, a block of noise ten times). These files are not part of the project. Seed at level 7. Measured here.

| File | Bytes | Seed | Smallest of the others | Seed against it |
|---|---:|---:|---|---:|
| audio_ring05.wav | 1,132,740 | 641,370 | 7-Zip LZMA2 677,255 | −5.3% |
| bin_kernel32.dll | 862,016 | 263,952 | 7-Zip LZMA2 307,369 | −14.1% |
| bin_python315.dll | 7,910,624 | 1,880,454 | 7-Zip LZMA2 2,158,889 | −12.9% |
| bin_sqlite3.dll | 1,683,680 | 606,861 | 7-Zip LZMA2 689,729 | −12.0% |
| code_js2m.js | 2,000,000 | 250,543 | 7-Zip PPMd 316,904 | −20.9% |
| code_tool.js | 8,469,649 | 929,302 | 7-Zip PPMd 1,195,988 | −22.3% |
| db_sqlite2m.db | 2,097,152 | 249,822 | 7-Zip PPMd 326,301 | −23.4% |
| db_sqlite8m.db | 8,388,608 | 991,836 | 7-Zip PPMd 1,440,241 | −31.1% |
| doc_text.pdf | 503,856 | 486,960 | Brotli 486,793 | +0.03% (+167 bytes) |
| image_img0.jpg | 1,602,752 | 1,506,627 | 7-Zip PPMd 1,541,792 | −2.3% |
| image_photo.bmp | 1,966,134 | 292,878 | 7-Zip LZMA2 474,923 | −38.3% |
| json_tokenizer.json | 2,331,640 | 176,156 | 7-Zip PPMd 258,812 | −31.9% |
| log_setupapi.log | 5,434,894 | 98,885 | 7-Zip PPMd 167,985 | −41.1% |
| small_300bytes.txt | 300 | 154 | Brotli 122 | +26.2% (+32 bytes) |
| small_hosts.txt | 824 | 426 | Brotli 338 | +26.0% (+88 bytes) |
| small_module.js | 3,610 | 1,051 | Brotli 978 | +7.5% (+73 bytes) |
| small_package.json | 1,324 | 483 | Brotli 487 | −0.8% (−4 bytes) |
| synth_random1m.bin | 1,048,576 | 1,048,586 (held as it is) | Brotli 1,048,581 | +5 bytes |
| synth_repeat1m.bin | 1,000,000 | 100,375 | Brotli 100,022 | +0.35% (+353 bytes) |
| synth_zeros1m.bin | 1,048,576 | 11 | Brotli 14 | −3 bytes |
| text_long.txt | 18,170,504 | 2,069,170 | 7-Zip PPMd 2,394,712 | −13.6% |
| text_part1.txt | 1,555,328 | 200,736 | 7-Zip PPMd 222,856 | −9.9% |
| text_part2.txt | 712,286 | 115,327 | 7-Zip PPMd 128,959 | −10.6% |

Negative means that Seed is smaller. Seed was smaller than every other on 17 of the 23 files and larger on 6.

| Compressor | Total bytes for all 23 files | Seed against it |
|---|---:|---:|
| **Seed** (level 7) | **11,911,965** | |
| 7-Zip PPMd | 14,306,552 | −16.7% |
| 7-Zip LZMA2 | 15,515,997 | −23.2% |
| xz | 15,766,120 | −24.4% |
| Brotli | 16,062,095 | −25.8% |
| Zstandard | 16,801,057 | −29.1% |
| bzip2 | 16,830,030 | −29.2% |
| gzip | 21,509,408 | −44.6% |
| each file's own best of the others | 13,940,050 | −14.5% |
| the files themselves | 67,925,073 | −82.5% |

### Three harder cases

Compressors that copy from a window are at their best when every byte is the same, or when data comes back after a long distance. Measured here.

| File | Bytes | Seed | Smallest of the others | Seed against it |
|---|---:|---:|---|---:|
| zeros_16m.bin (16 MB of zeros) | 16,777,216 | 23 | Brotli 14 | +9 bytes |
| noise4m_four_times.bin (4 MB of noise, four times over) | 16,777,216 | 4,201,855 | Brotli 4,194,353 | +0.18% (+7,502 bytes) |
| text_four_times.txt (a 1.5 MB text, four times over) | 6,221,312 | 203,888 | Brotli 294,090 | −30.7% |

### The two public test sets

**enwik8** is the first 100,000,000 bytes of an English Wikipedia dump. The **Silesia corpus** is 12 files of many kinds, 211,938,580 bytes together. Both belong to others and are not in this folder. *Measure it yourself*, further down, says where to get them.

Each set has a public page of results that many people have reported over the years. Those published numbers were read on 25 November 2026 and stand in `results/published-2026-11-25.md`. They were **not** made here. They come from other people's computers, other years and other versions, and we could not run those programs.

**Silesia, 12 files, each compressed on its own.**

| Program | Total bytes | Where the number is from |
|---|---:|---|
| paq8px v217 | 27,682,006 | published |
| cmix v21, after the precomp step | 28,261,094 | published |
| paq8pxd v58 | 30,088,099 | published |
| paq8l | 35,336,837 | published |
| zpaq, strongest method, after the precomp step | 36,603,712 | published |
| fp8 | 38,486,021 | published |
| **Seed, level 7** | **38,700,467** | measured here |
| zpaq, strongest method | 38,995,519 | published |
| mcm 0.82 | 40,068,926 | published |
| lpaq9m | 41,492,486 | published |
| lpaq1 | 43,006,234 | published |
| 7-Zip PPMd | 46,806,346 | measured here |
| 7-Zip LZMA2 | 48,017,556 | measured here |
| xz | 48,111,988 | measured here |
| Brotli | 49,383,124 | measured here |
| Zstandard | 52,375,585 | measured here |
| bzip2 | 54,506,769 | measured here, and the same to the byte as published |
| gzip | 68,172,704 | measured here |

- Against the installed compressors, Seed was smaller on all 12 files, by 4.4% to 28.8%, and 11.1% smaller than each file's own best of them taken together.
- Against the published page: of its 324 listed results, 59 are smaller than Seed's. All 59 belong to the PAQ8 line (paq8px, paq8pxd, paq8l, fp8, tangelo, gleipnir), to cmix, or to zpaq when the precomp step is run before it. The total of paq8px is 28% smaller than Seed's.

Per file, in thousands of bytes as the published page gives them:

| File | Seed | paq8px | cmix + precomp | paq8l | zpaq | lpaq1 | Best installed |
|---|---:|---:|---:|---:|---:|---:|---:|
| dickens (English novels) | 2,163 | 1,856 | 1,892 | 2,009 | 2,079 | 2,193 | 2,272 |
| mozilla (programs, tar) | 11,576 | 6,033 | 6,634 | 10,325 | 12,019 | 13,722 | 13,313 |
| mr (medical image) | 2,200 | 1,748 | 1,828 | 2,094 | 2,176 | 2,206 | 2,301 |
| nci (chemical database, text) | 1,032 | 769 | 781 | 964 | 1,246 | 1,498 | 1,449 |
| ooffice (program file) | 1,922 | 1,205 | 1,221 | 1,440 | 1,754 | 2,256 | 2,081 |
| osdb (database) | 2,233 | 1,955 | 1,963 | 2,084 | 2,204 | 2,334 | 2,372 |
| reymont (Polish text, PDF) | 916 | 697 | 704 | 812 | 946 | 1,047 | 1,020 |
| samba (source and graphics, tar) | 2,957 | 1,577 | 1,588 | 2,754 | 3,043 | 3,187 | 3,731 |
| sao (star catalogue) | 3,925 | 3,719 | 3,726 | 3,774 | 3,898 | 4,434 | 4,413 |
| webster (dictionary, HTML) | 5,795 | 4,372 | 4,271 | 5,191 | 5,646 | 6,053 | 6,368 |
| x-ray (medical image) | 3,671 | 3,502 | 3,503 | 3,609 | 3,656 | 3,731 | 3,850 |
| xml | 304 | 244 | 233 | 275 | 323 | 340 | 359 |

Seed's widest gaps to paq8px are on the program files and the mixed archives (mozilla, ooffice, samba), where paq8px makes half to two thirds of what Seed makes. Those programs carry models for particular kinds of content: machine code, pictures and compressed streams inside an archive. Seed carries none, on purpose (`DESIGN.md`, step 2). On the other nine files Seed's result is 5% to 34% larger than that of paq8px: closest on the x-ray and the star catalogue, furthest on the chemical database and the dictionary.

**enwik8, 100,000,000 bytes of text.**

| Program | Bytes | Where the number is from |
|---|---:|---|
| cmix v21 | 14,623,723 | published |
| nncp v3.2 | 14,915,298 | published |
| paq8px v206 | 15,849,084 | published |
| paq8hp12any | 16,230,028 | published |
| zpaq, strongest method | 17,855,729 | published |
| lpaq9m, after a dictionary step | 17,964,751 | published |
| mcm 0.83 | 18,233,295 | published |
| paq8l | 18,518,485 | published |
| ppmonstr J | 19,055,092 | published |
| **Seed, level 9** | **19,072,717** | measured here |
| **Seed, level 7** | **19,555,442** | measured here |
| lpaq1 | 19,755,948 | published |
| paq9a | 19,974,112 | published |
| 7-Zip PPMd | 21,348,864 | measured here |
| 7-Zip LZMA2 | 24,755,823 | measured here |
| Brotli | 24,810,180 | measured here |
| xz | 24,831,648 | measured here |
| Zstandard | 25,273,899 | measured here |
| bzip2 | 29,008,758 | measured here |
| gzip | 36,470,486 | measured here |

- Against the installed compressors, Seed is 8.4% smaller than the best of them (7-Zip PPMd) at level 7 and 10.7% smaller at level 9.
- Against the published page: it gives an enwik8 size for 220 programs. 26 are smaller than Seed at level 9 and 29 are smaller than Seed at level 7. The result of cmix is 23% smaller than Seed's at level 9, and that of paq8px is 17% smaller.
- Time and memory, as the page gives them for its authors' computers: cmix v21 took about 17 hours and 31 GB for this file, and paq8px about 8 hours and 28 GB. Seed took 12.6 minutes and about 2 GB at level 9, and 11.4 minutes and 0.6 GB at level 7. But the page also lists programs that are both smaller and much faster than Seed on this file: mcm (under a minute) and lpaq9m with its dictionary step (about a minute and a half). zpaq is smaller in about the same time as Seed.

### What the measurements show

- **Against the compressors in everyday use**, Seed is smaller on ordinary data of some size, every time it was tried: by 5% to 41% on the 14 ordinary local files over 100 KB, by 4% to 29% on the Silesia files, and by 8% to 11% on enwik8.
- **Against the research compressors**, Seed is behind. It stands near the front of the field but not at it: after the PAQ8 line and cmix on both test sets, and after several others on text.
- **Where it lost to the installed compressors, and why.**
  - Three small text files (300 bytes to 3.6 KB): Brotli was 7% to 21% smaller, by 32 to 88 bytes. Counted from Brotli's size, as in the table, that makes Seed 7% to 26% larger. Brotli carries a dictionary of common words, and Seed carries nothing. On the fourth small file Seed was 4 bytes smaller.
  - A PDF, which is already compressed inside: Brotli was 167 bytes smaller (0.03%).
  - Noise: nothing can shorten it. Seed held it as it is, 10 bytes over; Brotli was 5 bytes over.
  - Noise that comes back (a block ten times, and 4 MB four times): Brotli was 0.2% to 0.35% smaller. Seed pays a little while it learns that the first passage has no pattern, and a compressor that copies does not.
  - 16 MB of zeros: 23 bytes against Brotli's 14.
- **Two things found and mended on the way.**
  - Seed looks whether the last bytes have stood in the file before, and if they have, it expects what followed them then. The first full run did this only with the last 6 and with the last 16 bytes, and a rule of ours overwrote good entries without need. A text repeated four times then came out 36% larger than Brotli made it. With the rule corrected, and the last 32 and the last 64 bytes added, it comes out 30.7% smaller.
  - The first comparison gave PPMd of 7-Zip only one of its settings. Giving every other compressor its best of several shrank Seed's lead over the best of them on the local files from 16.4% to 14.5%, and on the two database samples from 36.5% and 38.8% to 23.4% and 31.1%.

### What the measurements do not show

- The local files were chosen from what was at hand. Some kinds of file were not tried at all (video, large archives, scientific data).
- The sizes and rates inside Seed were settled by measuring on local files. So the two public test sets say more about it than the local files do.
- The published numbers were not made again here, and the programs behind them were not run.
- Everything was measured on one computer, by us.

## Costs

**Time.** Measured here on one core, on a 1.5 MB text and a 1.7 MB program file. These times are not in `results/`, and `tests/measure.js` does not take them: it times only Seed.

| | Making the small form | Opening it again |
|---|---:|---:|
| **Seed** | 0.11 to 0.15 MB a second | 0.11 to 0.13 MB a second |
| Brotli 11 | 0.45 to 0.79 | 175 to 430 |
| xz -9e | 3.0 to 3.3 | 39 to 52 |
| Zstandard 22 | 3.3 to 4.7 | 370 to 490 |
| gzip -9 | 28 to 30 | 300 to 400 |

So Seed takes about five times as long as Brotli to make the small form, about twenty-five times as long as xz, and several hundred to several thousand times as long as any of them to open it. A 10 MB file takes over a minute each way, and the 100 MB enwik8 took 11 to 13 minutes to condense and longer to unfold while other work was running. This follows from the design: every bit is weighed by the whole model, and unfolding does that work again.

**Memory.** What the model takes depends on the level and on the length of the file. Unfolding needs exactly as much as condensing did.

| Level | 100 KB file | 1 MB file | 10 MB file | The most it takes |
|---:|---:|---:|---:|---:|
| 1 | 50 MB | 52 MB | 52 MB | 52 MB |
| 3 | 54 MB | 76 MB | 76 MB | 76 MB |
| 5 | 54 MB | 124 MB | 172 MB | 172 MB |
| 7 | 54 MB | 124 MB | 556 MB | 556 MB |
| 8 | 54 MB | 124 MB | 812 MB | 1,068 MB |
| 9 | 54 MB | 124 MB | 1,324 MB | 2,092 MB |

A lower level makes larger seeds of large files and is otherwise the same. On enwik8, level 9 made a seed 2.5% smaller than level 7.

## What it cannot do

- **It is slow, and equally slow both ways.** Unfolding does the same work once more, so it costs what condensing cost. For anything that must be opened often or quickly, an ordinary compressor is the better tool.
- **Small files.** Under a few kilobytes of text, Brotli is smaller, because it carries a dictionary of common words and Seed brings nothing along.
- **Data that is already compressed** (JPEG, PDF, video, zip) gains little or nothing.
- **One file at a time.** Seed does not gather folders. Put several files into one uncompressed archive first if they must travel together. When several are dropped on a `.bat` file, it takes the first and says so.
- **The whole file is held in memory**, with the memory of the model on top. Files up to 100 MB were tried. Nothing above 2 GB can work.
- **Form 1.** A seed made by this version is opened by this version. If the model in `seed.js` is ever changed, the form number must be raised, and seeds of form 1 will need the program of form 1. Keep a copy of `seed.js` with anything you keep as a seed.
- **Tried on one computer only** (Node.js 26, Windows). The arithmetic was written to give the same result on any computer, with whole numbers and exact operations only, but that has not been tried elsewhere.
- **A slip in a command is not noticed.** A misspelled option is taken as the name of the file to write, or is passed over. A level that is not from 1 to 9 is replaced by one that is, without a word. The program names the file it has written, and `check` tells the level of a seed.
- **It protects nothing.** A seed is not secret. Its four check bytes show that it is whole and was not changed by accident. They are no seal against someone who means to deceive.
- **Not examined.** The tests show that Seed does what it says on what was tried. They are our own tests. No one outside this project has examined or used it.

## The files

| | |
|---|---|
| `seed.js` | the whole program: the model, the interval (arithmetic coding, which writes down what came), the form of a seed, the commands |
| `CONDENSE.bat`, `UNFOLD.bat` | drag a file onto them |
| `DESIGN.md` | how Seed was formed: each step and why, what was simply chosen, what others did before |
| `Seed - Epimystic.pdf` | the paper, five pages to hand on |
| `Epimystic Seed - White Paper.pdf` | the long paper, 18 pages: what Seed is, the principles, what happens at one bit, what the model is made of, the form of a seed, how it was measured, the results against the everyday and the research compressors, costs, what was known before and what is Seed's own, limits, every file measured, and the words used |
| `product/` | what the two papers are made from. `build.js` makes the paper and the picture above. The sizes and percentages on its page *Measured* and in the picture are read from `results/`. `whitepaper.js` makes the long paper from `results/`, from the speed table and the test counts of this file, and from `seed.js`. It stops when a sentence no longer matches the figures or a page does not hold its text. Both need Node.js 22.12 or later, and Chrome or Edge. `render-pages.ps1` turns the pages of a PDF into pictures for looking at |
| `paper/shot.png` | the picture above |
| `tests/roundtrip.js` | 218 checks that what is condensed unfolds exactly, that a seed is never more than a few bytes longer than its data, and that a changed seed is refused |
| `tests/changed.js` | changes seeds in 3,796 ways (every bit of two small seeds, the two ends of a larger one, the count written the long way, bytes added or cut) and shows that none of them opens |
| `tests/drop.js` | on Windows: drops files with difficult names on the two `.bat` files (with `&`, `^`, `!`, `%`, a comma, Hindi letters), 50 checks that the right file is taken and that no piece of a name is run as a command |
| `tests/measure.js` | runs Seed and every compressor installed on the computer over a folder of files, the others each at their best of several settings |
| `tests/report.js` | makes the tables from result files |
| `results/` | for each set of files the measurements of Seed, those of the others with the setting that won, and the joined table; and the published figures as read |
| `LICENSE` | the Apache License 2.0 |

## Check it yourself

All three tests, one after the other:

```sh
node studio/check.mjs seed
```

Or one of them. The first two take a few minutes at most, the last a few seconds:

```sh
node seed/tests/roundtrip.js
```

```sh
node seed/tests/changed.js
```

```sh
node seed/tests/drop.js
```

## Measure it yourself

The two public test sets belong to others, so they are not in this folder. You get them here:

- **enwik8** from the pages of the Large Text Compression Benchmark: https://mattmahoney.net/dc/text.html
- **the Silesia corpus** from its own page at the Silesian University of Technology. The Silesia Open Source Compression Benchmark names it: https://mattmahoney.net/dc/silesia.html

Unpack them into the folder `bench` of this product, which git leaves out, so that they lie like this:

```text
seed/bench/enwik8/enwik8
seed/bench/silesia/dickens
seed/bench/silesia/mozilla
... and the ten other files of the corpus beside them
```

```sh
node seed/tests/measure.js seed/bench/silesia --jobs 2
```

Any other folder of files will do as well. `measure.js` uses the `xz`, `bzip2` and `brotli` that come with Git, and 7-Zip, where they are installed, and leaves out the columns for any that are missing. On large files it wants several gigabytes of free memory; `--jobs 1` and `--only seed` or `--only others` spare it.

The product is called Epimystic Seed and not only Seed, because others have registered the bare word for software in at least one country. Whether the full name is registered was not looked up.

Copyright 2026 Epimystic. Open source under the Apache License 2.0, see [LICENSE](LICENSE). The name was not checked against registered trade marks.
