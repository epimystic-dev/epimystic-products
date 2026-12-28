# Extreme cases

Always the same byte, and data that comes back after a long distance.

Measured on one computer on 2026-11-25. Seed at the level shown; each other compressor at its best of several settings for each file (which setting won is in the `-others.json` file). Negative means Seed is smaller.

| File | Bytes | Seed | Smallest of the others | Seed against it | Round trip |
|---|---:|---:|---|---:|---|
| noise4m_four_times.bin | 16,777,216 | 4,201,855 | brotli 11 4,194,353 | +0.18% | exact |
| text_four_times.txt | 6,221,312 | 203,888 | brotli 11 294,090 | −30.7% | exact |
| zeros_16m.bin | 16,777,216 | 23 | brotli 11 14 | +64.3% (+9 bytes) | exact |

Seed smaller than every other on 1 of 3 files, larger on 2.

| Compressor and setting | Total bytes for all files | Seed against it |
|---|---:|---:|
| **Seed** (level 7) | **4,405,766** | |
| brotli 11 | 4,488,457 | −1.8% |
| xz -9e | 4,495,992 | −2.0% |
| 7z lzma2 | 4,496,225 | −2.0% |
| zstd 22 | 4,496,329 | −2.0% |
| 7z ppmd | 4,645,449 | −5.2% |
| bzip2 -9 | 17,876,450 | −75.4% |
| gzip -9 | 18,334,258 | −76.0% |
| (each file's own best of the others) | 4,488,457 | −1.8% |
| (the files themselves) | 39,775,744 | −88.9% |

Seed time, summed over files (several files were running at once, so each was slower than alone): condense 277 s, unfold 350 s, for 39,775,744 bytes.
