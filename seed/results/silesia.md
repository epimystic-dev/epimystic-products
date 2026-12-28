# Silesia corpus

The 12 files of the Silesia corpus (211,938,580 bytes), each compressed on its own.

Measured on one computer on 2026-11-25. Seed at the level shown; each other compressor at its best of several settings for each file (which setting won is in the `-others.json` file). Negative means Seed is smaller.

| File | Bytes | Seed | Smallest of the others | Seed against it | Round trip |
|---|---:|---:|---|---:|---|
| dickens | 10,192,446 | 2,163,315 | 7z ppmd 2,272,548 | −4.8% | exact |
| mozilla | 51,220,480 | 11,576,343 | 7z lzma2 13,313,707 | −13.0% | exact |
| mr | 9,970,564 | 2,200,725 | 7z ppmd 2,301,163 | −4.4% | exact |
| nci | 33,553,445 | 1,032,299 | xz -9e 1,449,272 | −28.8% | exact |
| ooffice | 6,152,192 | 1,922,388 | 7z lzma2 2,081,627 | −7.6% | exact |
| osdb | 10,085,684 | 2,233,916 | 7z ppmd 2,372,803 | −5.9% | exact |
| reymont | 6,627,202 | 916,582 | 7z ppmd 1,020,224 | −10.2% | exact |
| samba | 21,606,400 | 2,957,742 | 7z lzma2 3,731,470 | −20.7% | exact |
| sao | 7,251,944 | 3,925,765 | 7z lzma2 4,413,950 | −11.1% | exact |
| webster | 41,458,703 | 5,795,087 | 7z ppmd 6,368,407 | −9.0% | exact |
| x-ray | 8,474,240 | 3,671,875 | 7z ppmd 3,850,924 | −4.6% | exact |
| xml | 5,345,280 | 304,430 | 7z ppmd 359,788 | −15.4% | exact |

Seed smaller than every other on 12 of 12 files, larger on 0.

| Compressor and setting | Total bytes for all files | Seed against it |
|---|---:|---:|
| **Seed** (level 7) | **38,700,467** | |
| 7z ppmd | 46,806,346 | −17.3% |
| 7z lzma2 | 48,017,556 | −19.4% |
| xz -9e | 48,111,988 | −19.6% |
| brotli 11 | 49,383,124 | −21.6% |
| zstd 22 | 52,375,585 | −26.1% |
| bzip2 -9 | 54,506,769 | −29.0% |
| gzip -9 | 68,172,704 | −43.2% |
| (each file's own best of the others) | 43,535,883 | −11.1% |
| (the files themselves) | 211,938,580 | −81.7% |

Seed time, summed over files (several files were running at once, so each was slower than alone): condense 1514 s, unfold 2108 s, for 211,938,580 bytes.
