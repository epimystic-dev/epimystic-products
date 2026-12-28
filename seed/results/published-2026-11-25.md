# Published results read on 2026-11-25

These numbers were read from two public benchmark pages kept by Matt Mahoney. They were **not** made by us. They are the page authors' and the program authors' measurements, on their machines, with their settings, and are here only so that Seed's own measured numbers can be set beside them.

## enwik8 (the first 100,000,000 bytes of an English Wikipedia dump)

Source: Large Text Compression Benchmark, https://mattmahoney.net/dc/text.html. Time is the page's figure in nanoseconds per byte to compress; memory in megabytes.

| Program and options, as the page gives them | enwik8, bytes | ns per byte | MB |
|---|---:|---:|---:|
| cmix v21 | 14,623,723 | 622,949 | 30,950 |
| nncp v3.2 | 14,915,298 | 241,871 | 7,600 |
| phda9 1.8 | 15,010,414 | 86,182 | 6,319 |
| paq8px_v206fix1 -12L | 15,849,084 | 291,916 | 28,151 |
| durilca'kingsize -m13000 -o41 -t2 | 16,209,219 | 1,341 | 13,000 |
| paq8hp12any -8 | 16,230,028 | 37,660 | 1,850 |
| paq8o10t -8 | 17,772,821 | 144,250 | 1,591 |
| zpaq 6.42 -m s10.0.5fmax6 | 17,855,729 | 6,699 | 14,000 |
| drt + lpaq9m 9 | 17,964,751 | 868 | 1,542 |
| mcm 0.83 -x11 | 18,233,295 | 394 | 5,961 |
| paq8l -6 | 18,518,485 | 133,910 | 435 |
| ppmonstr J -m1700 -o16 | 19,055,092 | 3,574 | 1,700 |
| lpaq1 9 | 19,755,948 | 3,646 | 1,539 |
| paq9a -9 | 19,974,112 | 3,997 | 1,585 |
| 7zip 4.46a PPMd, mem=1630m, o=10 | 21,197,559 | 503 | 1,630 |
| ppmd J1 -m256 -o10 -r1 | 21,388,296 | 880 | 256 |
| xz 5.2.1, preset 9e, dict 1 GiB, lc=4, pb=0 | 24,703,772 | 5,876 | 6,000 |
| zstd 0.6.0 -22 --ultra | 25,405,601 | 701 | 792 |
| brotli (18 Feb 2016) -q 11 -w 24 | 25,764,698 | 3,400 | 437 |
| bzip2 1.0.2 -9 | 29,008,736 | 379 | 8 |
| gzip 1.3.5 -9 | 36,445,248 | 101 | 1.6 |

## Silesia corpus (12 files, 211,938,580 bytes), each file compressed on its own

Source: Silesia Open Source Compression Benchmark, https://mattmahoney.net/dc/silesia.html (the page says its list is current as of 10 October 2026). Totals in bytes.

| Program and options, as the page gives them | Total, bytes |
|---|---:|
| paq8px_v217 -12L | 27,682,006 |
| precomp v0.4.7 -cn, then cmix v21 | 28,261,094 |
| paq8pxd_v58 -15 | 30,088,099 |
| cmix v8 | 33,307,593 |
| paq8l -8 | 35,336,837 |
| precomp v0.4.4 -cn, then zpaq 7.05 -method 7 | 36,603,712 |
| tangelo 1.0 | 37,809,279 |
| fp8 -7 | 38,486,021 |
| zpaq 6.21 -method 7 | 38,995,519 |
| mcm 0.82 -9 -max | 40,068,926 |
| lpaq9m 9 | 41,492,486 |
| paq9a | 41,762,620 |
| lpaq1 -6 | 43,006,234 |
| bsc | 46,723,436 |
| ppmd -m256 -o16 -r1 | 47,021,495 |
| 7zip -mx=9 | 48,792,760 |
| brotli (18 Feb 2016) -q 11 -w 24 | 50,297,179 |
| zstd 0.6.0 -22 | 53,321,756 |
| bzip2 | 54,506,769 |
| gzip -9 | 67,631,990 |

The page listed 324 rows that day (many programs appear several times, with different versions or options). 59 of those rows had a total below 38,700,467, which is what Seed made of the same files at level 7. Those 59 rows belong to paq8px, paq8pxd, paq8l, cmix, gleipnir, fp8 and tangelo, and to zpaq when the precomp step is run before it.

On the enwik8 page, the main table gave an enwik8 size for 220 programs that day. 26 of them were below 19,072,717, which is what Seed made of enwik8 at level 9; the nearest on either side were ppmonstr J (19,055,092) and slim 23d (19,077,276).

Per file, the same page gives sizes in thousands of bytes (last three digits cut off), in this order: dickens, mozilla, mr, nci, ooffice, osdb, reymont, samba, sao, webster, x-ray, xml.

| Program | dickens | mozilla | mr | nci | ooffice | osdb | reymont | samba | sao | webster | x-ray | xml |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| paq8px_v217 -12L | 1856 | 6033 | 1748 | 769 | 1205 | 1955 | 697 | 1577 | 3719 | 4372 | 3502 | 244 |
| precomp, then cmix v21 | 1892 | 6634 | 1828 | 781 | 1221 | 1963 | 704 | 1588 | 3726 | 4271 | 3503 | 233 |
| paq8l -8 | 2009 | 10325 | 2094 | 964 | 1440 | 2084 | 812 | 2754 | 3774 | 5191 | 3609 | 275 |
| zpaq 6.21 -method 7 | 2079 | 12019 | 2176 | 1246 | 1754 | 2204 | 946 | 3043 | 3898 | 5646 | 3656 | 323 |
| lpaq9m 9 | 2157 | 13084 | 2155 | 1308 | 2238 | 2233 | 941 | 3106 | 4430 | 5825 | 3678 | 332 |
| lpaq1 -6 | 2193 | 13722 | 2206 | 1498 | 2256 | 2334 | 1047 | 3187 | 4434 | 6053 | 3731 | 340 |
| ppmd -m256 -o16 -r1 | 2271 | 15639 | 2312 | 1834 | 2490 | 2354 | 1015 | 3738 | 4757 | 6401 | 3829 | 377 |
| 7zip -mx=9 | 2830 | 13366 | 2749 | 1738 | 2426 | 2849 | 1317 | 3764 | 4423 | 8384 | 4486 | 454 |
| brotli -q 11 -w 24 | 2832 | 14218 | 2906 | 1527 | 2483 | 2839 | 1333 | 3773 | 4694 | 8437 | 4818 | 432 |
| zstd 0.6.0 -22 | 2858 | 15359 | 3106 | 1702 | 2618 | 3063 | 1353 | 3928 | 5034 | 8733 | 5108 | 456 |
| bzip2 | 2799 | 17914 | 2441 | 1812 | 2862 | 2802 | 1246 | 4549 | 4940 | 8644 | 4051 | 441 |
| gzip -9 | 3851 | 18994 | 3673 | 2987 | 3090 | 3716 | 1820 | 5408 | 5327 | 12061 | 6037 | 662 |
