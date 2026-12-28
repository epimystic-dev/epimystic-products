# enwik8

The first 100,000,000 bytes of an English Wikipedia dump.

Measured on one computer on 2026-11-25. Seed at the level shown; each other compressor at its best of several settings for each file (which setting won is in the `-others.json` file). Negative means Seed is smaller.

## Seed at level 7 (the default)

| File | Bytes | Seed | Smallest of the others | Seed against it | Round trip |
|---|---:|---:|---|---:|---|
| enwik8 | 100,000,000 | 19,555,442 | 7z ppmd 21,348,864 | −8.4% | exact |

Seed smaller than every other on 1 of 1 files, larger on 0.

| Compressor and setting | Total bytes for all files | Seed against it |
|---|---:|---:|
| **Seed** (level 7) | **19,555,442** | |
| 7z ppmd | 21,348,864 | −8.4% |
| 7z lzma2 | 24,755,823 | −21.0% |
| brotli 11 | 24,810,180 | −21.2% |
| xz -9e | 24,831,648 | −21.2% |
| zstd 22 | 25,273,899 | −22.6% |
| bzip2 -9 | 29,008,758 | −32.6% |
| gzip -9 | 36,470,486 | −46.4% |
| (each file's own best of the others) | 21,348,864 | −8.4% |
| (the files themselves) | 100,000,000 | −80.4% |

Seed time, summed over files (several files were running at once, so each was slower than alone): condense 684 s, unfold 1038 s, for 100,000,000 bytes.

## Seed at level 9 (the largest)

| File | Bytes | Seed | Smallest of the others | Seed against it | Round trip |
|---|---:|---:|---|---:|---|
| enwik8 | 100,000,000 | 19,072,717 | 7z ppmd 21,348,864 | −10.7% | exact |

Seed smaller than every other on 1 of 1 files, larger on 0.

| Compressor and setting | Total bytes for all files | Seed against it |
|---|---:|---:|
| **Seed** (level 9) | **19,072,717** | |
| 7z ppmd | 21,348,864 | −10.7% |
| 7z lzma2 | 24,755,823 | −23.0% |
| brotli 11 | 24,810,180 | −23.1% |
| xz -9e | 24,831,648 | −23.2% |
| zstd 22 | 25,273,899 | −24.5% |
| bzip2 -9 | 29,008,758 | −34.3% |
| gzip -9 | 36,470,486 | −47.7% |
| (each file's own best of the others) | 21,348,864 | −10.7% |
| (the files themselves) | 100,000,000 | −80.9% |

Seed time, summed over files (several files were running at once, so each was slower than alone): condense 754 s, unfold 1082 s, for 100,000,000 bytes.
