# Mixed files

23 files from the computer they were measured on: three long English texts (two of them are parts of the first), program code, JSON, a system log, program files, parts of a database, a sound, pictures, a PDF, four small files, and three made-up extremes.

Measured on one computer on 2026-11-25. Seed at the level shown; each other compressor at its best of several settings for each file (which setting won is in the `-others.json` file). Negative means Seed is smaller.

| File | Bytes | Seed | Smallest of the others | Seed against it | Round trip |
|---|---:|---:|---|---:|---|
| audio_ring05.wav | 1,132,740 | 641,370 | 7z lzma2 677,255 | −5.3% | exact |
| bin_kernel32.dll | 862,016 | 263,952 | 7z lzma2 307,369 | −14.1% | exact |
| bin_python315.dll | 7,910,624 | 1,880,454 | 7z lzma2 2,158,889 | −12.9% | exact |
| bin_sqlite3.dll | 1,683,680 | 606,861 | 7z lzma2 689,729 | −12.0% | exact |
| code_js2m.js | 2,000,000 | 250,543 | 7z ppmd 316,904 | −20.9% | exact |
| code_tool.js | 8,469,649 | 929,302 | 7z ppmd 1,195,988 | −22.3% | exact |
| db_sqlite2m.db | 2,097,152 | 249,822 | 7z ppmd 326,301 | −23.4% | exact |
| db_sqlite8m.db | 8,388,608 | 991,836 | 7z ppmd 1,440,241 | −31.1% | exact |
| doc_text.pdf | 503,856 | 486,960 | brotli 11 486,793 | +0.03% | exact |
| image_img0.jpg | 1,602,752 | 1,506,627 | 7z ppmd 1,541,792 | −2.3% | exact |
| image_photo.bmp | 1,966,134 | 292,878 | 7z lzma2 474,923 | −38.3% | exact |
| json_tokenizer.json | 2,331,640 | 176,156 | 7z ppmd 258,812 | −31.9% | exact |
| log_setupapi.log | 5,434,894 | 98,885 | 7z ppmd 167,985 | −41.1% | exact |
| small_300bytes.txt | 300 | 154 | brotli 11 122 | +26.2% (+32 bytes) | exact |
| small_hosts.txt | 824 | 426 | brotli 11 338 | +26.0% (+88 bytes) | exact |
| small_module.js | 3,610 | 1,051 | brotli 11 978 | +7.5% (+73 bytes) | exact |
| small_package.json | 1,324 | 483 | brotli 11 487 | −0.82% (−4 bytes) | exact |
| synth_random1m.bin | 1,048,576 | 1,048,586 (held) | brotli 11 1,048,581 | +0.00% (+5 bytes) | exact |
| synth_repeat1m.bin | 1,000,000 | 100,375 | brotli 11 100,022 | +0.35% | exact |
| synth_zeros1m.bin | 1,048,576 | 11 | brotli 11 14 | −21.4% (−3 bytes) | exact |
| text_long.txt | 18,170,504 | 2,069,170 | 7z ppmd 2,394,712 | −13.6% | exact |
| text_part1.txt | 1,555,328 | 200,736 | 7z ppmd 222,856 | −9.9% | exact |
| text_part2.txt | 712,286 | 115,327 | 7z ppmd 128,959 | −10.6% | exact |

Seed smaller than every other on 17 of 23 files, larger on 6.

| Compressor and setting | Total bytes for all files | Seed against it |
|---|---:|---:|
| **Seed** (level 7) | **11,911,965** | |
| 7z ppmd | 14,306,552 | −16.7% |
| 7z lzma2 | 15,515,997 | −23.2% |
| xz -9e | 15,766,120 | −24.4% |
| brotli 11 | 16,062,095 | −25.8% |
| zstd 22 | 16,801,057 | −29.1% |
| bzip2 -9 | 16,830,030 | −29.2% |
| gzip -9 | 21,509,408 | −44.6% |
| (each file's own best of the others) | 13,940,050 | −14.5% |
| (the files themselves) | 67,925,073 | −82.5% |

Seed time, summed over files (several files were running at once, so each was slower than alone): condense 522 s, unfold 707 s, for 67,925,073 bytes.
