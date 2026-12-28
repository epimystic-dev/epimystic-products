/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/* Three small tables to try Naught with. They are made up: no such club, farm or shop exists. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.NaughtExamples = make(); })(typeof self !== 'undefined' ? self : this, () => [
['A club', 'club.csv', `Member,Joined,Status,Left on,Reason,Has children,Children,Age,Donation,Newsletter
1,2012-02-27,active,,,yes,1,38,40,x
2,2018-11-02,active,,,no,,73,25,
3,2019-08-02,active,,,no,,50,40,
4,2015-09-17,active,,,no,,45,,x
5,2013-11-18,active,,,no,,53,0,x
6,2010-05-11,active,,,no,,76,25,x
7,2017-11-18,active,,,yes,1,59,10,
8,2013-12-26,active,,,no,,35,60,x
9,2022-08-14,left,2024-01-12,moved,no,,999,60,x
10,2019-12-05,active,,,yes,2,53,60,x
11,2020-03-19,left,2025-06-05,moved,yes,2,65,150,
12,2019-12-18,left,2020-08-03,cost,no,,74,15,
13,2022-04-13,active,,,no,,53,,x
14,2018-07-16,left,2020-04-11,cost,yes,4,68,20,x
15,2012-07-12,active,,,no,,64,75,
16,2019-02-18,active,,,no,,30,60,
17,2019-06-29,left,2020-09-13,cost,yes,4,25,0,x
18,2009-09-14,active,,,yes,2,26,120,
19,2020-02-12,active,,,yes,2,41,150,
20,2019-10-08,left,2020-03-16,cost,yes,2,52,50,x
21,2021-08-27,active,,,yes,3,75,120,x
22,2017-06-03,active,,,no,,51,,x
23,2019-08-29,active,,,no,,32,75,
24,2014-03-09,active,,,yes,2,48,20,x
25,2018-02-25,active,,,yes,2,999,15,x
26,2010-03-06,active,,,yes,1,33,0,
27,2011-04-19,active,,,no,,72,50,x
28,2022-05-19,left,2024-12-27,moved,no,,33,120,
29,2021-08-23,active,,,no,,64,150,
30,2009-09-27,active,2025-03-14,,no,,81,150,x
31,2021-07-03,active,,,no,,34,75,
32,2011-09-29,active,,,no,2,35,50,x
33,2020-12-30,left,2025-07-31,moved,no,,49,10,
34,2021-05-29,active,,,yes,3,68,,
35,2020-07-24,active,,,yes,,43,30,x
36,2016-01-29,left,2020-09-25,cost,yes,4,39,75,x
37,2009-12-17,active,,,yes,4,87,10,
38,2012-11-15,left,2020-08-30,moved,no,,45,0,
39,2022-03-06,left,2025-08-03,,yes,4,62,40,
40,2022-11-18,active,,,no,,68,40,x
41,2020-08-19,active,,,yes,2,999,20,x
42,2020-05-15,left,2024-08-17,cost,yes,1,58,30,x
43,2019-06-07,active,,,no,,27,,x
44,2022-01-22,active,,,yes,2,61,150,
45,2014-08-20,active,,,yes,2,40,50,
46,2010-12-03,left,2020-11-04,cost,no,,82,20,x
47,2009-04-10,active,,,no,,61,0,
48,2010-08-21,left,2021-09-15,moved,no,,38,20,x
49,2009-02-03,left,2020-08-30,time,yes,2,25,50,
50,2020-09-25,active,,,no,,27,120,
51,2011-05-22,active,,,no,,56,120,
52,2014-02-02,left,2020-12-12,cost,no,,46,,x
53,2019-02-15,left,2020-04-03,time,yes,4,75,10,
54,2021-10-30,active,,,yes,4,48,10,
55,2012-06-20,active,,,no,,66,25,
56,2022-07-06,active,,,no,,63,80,x
57,2020-08-05,active,,,no,,999,80,
58,2015-12-01,left,2021-01-01,moved,no,,29,10,
59,2017-02-18,active,,,yes,2,33,0,x
60,2020-02-11,active,,,yes,1,79,50,
61,2011-05-09,left,2021-06-05,time,no,,67,,x
62,2019-06-14,active,,,yes,1,61,60,
63,2009-07-16,active,,,no,,35,15,x
64,2012-02-03,left,2021-04-13,cost,no,,76,20,`],
['A farm', 'fields.csv', `Place;Use;Sown on;Harvested on;Harvest t;Rain mm;Soil pH;Weighed by
Field 1;wheat;13.04.2025;14.09.2025;2,9;383;6,8;Ben
Place 2;pond;-;-;-;571;5,4;-
Field 3;barley;09.04.2025;02.09.2025;5,9;518;7,0;Ira
Field 4;barley;02.05.2025;12.08.2025;4,6;441;;Ben
Place 5;road;-;-;-;450;6,0;-
Field 6;wheat;15.04.2025;26.08.2025;3,7;518;6,1;Ada
Field 7;beans;09.10.2025;;;-99;6,6;
Field 8;wheat;16.03.2025;31.08.2025;4,2;418;6,1;Ben
Place 9;yard;-;-;-;398;6,9;-
Field 10;wheat;03.04.2025;23.07.2025;k. A.;380;5,4;
Field 11;barley;04.04.2025;31.07.2025;2,3;519;6,5;Ira
Field 12;barley;14.04.2025;05.09.2025;3,7;627;5,8;Ira
Field 13;beans;14.03.2025;04.08.2025;7,8;441;6,4;Ada
Field 14;barley;19.10.2025;;;411;;
Field 15;beans;07.05.2025;26.07.2025;4,8;513;5,8;Ira
Field 16;wheat;01.01.1900;24.08.2025;0;512;5,8;Ada
Place 17;pond;-;-;-;593;5,6;-
Field 18;barley;20.03.2025;31.08.2025;3,4;466;6,7;Ben
Field 19;barley;18.03.2025;24.08.2025;2,5;496;6,7;Ada
Field 20;beans;21.03.2025;01.08.2025;6,0;611;6,4;Ira
Field 21;wheat;07.10.2025;;;400;6,4;
Field 22;maize;19.04.2025;03.09.2025;8,0;398;5,4;Ben
Place 23;yard;-;-;-;-99;6,9;-
Field 24;wheat;29.03.2025;12.08.2025;k. A.;401;;
Field 25;maize;26.04.2025;25.08.2025;8,5;550;5,7;Ira
Field 26;maize;05.04.2025;08.08.2025;5,4;477;5,6;Ben
Field 27;beans;08.04.2025;31.08.2025;7,6;472;6,1;Ira
Field 28;wheat;06.10.2025;;;429;6,8;
Place 29;road;-;-;-;414;6,1;-
Field 30;maize;25.04.2025;18.08.2025;9,0;607;6,4;Ben
Field 31;maize;26.04.2025;29.08.2025;8,7;412;6,0;Ada
Place 32;pond;-;-;-;607;5,9;-
Field 33;beans;31.03.2025;16.09.2025;6,0;504;7,4;Ada
Field 34;barley;03.04.2025;02.08.2025;4,9;627;;Ben
Field 35;wheat;06.10.2025;;;401;6,2;
Field 36;beans;10.04.2025;09.09.2025;3,8;522;6,7;Ada
Place 37;yard;-;-;-;562;6,2;-
Field 38;beans;21.04.2025;28.08.2025;4,1;585;6,5;Ben
Field 39;barley;11.04.2025;15.08.2025;4,4;494;6,0;Ira
Field 40;beans;26.04.2025;03.08.2025;k. A.;468;6,4;
Place 41;road;-;-;-;612;;-
Field 42;maize;13.10.2025;;;539;6,9;
Field 43;wheat;15.03.2025;25.08.2025;3,9;-99;6,5;Ben
Field 44;wheat;13.03.2025;29.07.2025;2,4;469;6,0;Ben
Field 45;beans;30.03.2025;14.09.2025;2,1;584;7,2;Ada
Field 46;wheat;05.04.2025;09.09.2025;3,8;401;6,0;Ira
Place 47;pond;-;-;-;462;5,4;-
Field 48;wheat;01.01.1900;20.08.2025;0;486;7,2;Ben
Field 49;barley;08.10.2025;;;389;7,2;
Field 50;maize;15.03.2025;11.08.2025;10,5;476;6,3;Ada
Place 51;yard;-;-;-;625;;-
Field 52;barley;25.03.2025;09.09.2025;7,8;385;6,7;Ben
Place 53;road;-;-;-;404;6,4;-
Field 54;beans;31.03.2025;02.08.2025;2,9;544;5,8;Ben
Field 55;wheat;08.04.2025;15.08.2025;7,5;596;6,6;Ada
Field 56;barley;09.10.2025;;;380;6,7;
Field 57;beans;22.03.2025;10.09.2025;k. A.;-99;6,9;
Field 58;wheat;07.04.2025;25.08.2025;2,9;383;6,0;Ira
Field 59;maize;20.04.2025;02.09.2025;5,3;626;6,8;Ira
Field 60;maize;09.04.2025;14.09.2025;8,8;559;6,8;Ira
Field 61;wheat;09.04.2025;24.07.2025;4,6;634;;Ben
Place 62;pond;-;-;-;465;6,8;-
Field 63;barley;22.10.2025;;;595;6,4;
Field 64;maize;22.04.2025;01.09.2025;9,5;487;5,8;Ben`],
['A shop', 'shop.csv', `Article,Group,Status,In,Out,Net,Price,Weight g,Returned,Last sold,Reorder at
Puzzle 101,toys,on sale,8,3,5,7.16,1394,2,2025-11-06,10
Cookbook 102,books,on sale,73,4,69,35.93,1272,0,2025-11-27,25
Rye 103,bread,on sale,66,42,24,11.26,341,,2025-11-10,10
Chisel 104,tools,on sale,98,80,18,41.11,553,1,2025-10-08,5
Kite 105,toys,on sale,14,0,14,22.87,1331,2,1900-01-01,20
Cookbook 106,books,on sale,18,17,1,44.43,9999,0,2025-11-19,15
Spelt 107,bread,on sale,49,18,31,13.40,1178,,2025-10-08,25
Chisel 108,tools,discontinued,19,19,0,26.39,1397,1,2025-03-19,
Puzzle 109,toys,on sale,61,61,0,25.67,792,1,2025-09-19,20
Atlas 110,books,on sale,80,47,33,17.73,343,2,2025-10-07,5
Rye 111,bread,on sale,43,5,38,0,774,,2025-10-28,15
Chisel 112,tools,on sale,0,0,0,32.74,99,2,1900-01-01,30
Ball 113,toys,on sale,29,6,23,6.38,118,1,2025-11-01,10
Novel 114,books,on sale,5,1,4,14.78,922,0,2025-11-29,30
Flatbread 115,bread,on sale,98,16,82,20.15,934,,2025-11-13,25
Hammer 116,tools,on sale,17,0,17,24.40,1248,1,1900-01-01,30
Kite 117,toys,discontinued,30,30,0,5.56,365,2,2025-02-17,
Poems 118,books,on sale,52,17,35,12.66,542,1,2025-10-25,15
Brioche 119,bread,discontinued,49,49,0,15.46,838,,2025-04-15,
Saw 120,tools,on sale,24,0,24,34.47,428,0,1900-01-01,10
Puzzle 121,toys,on sale,85,85,0,4.72,1451,0,2025-09-27,10
Diary 122,books,on sale,24,20,4,11.83,725,0,2025-09-24,30
Rye 123,bread,on sale,4,0,4,26.11,9999,,1900-01-01,25
Clamp 124,tools,on sale,64,50,14,35.76,827,0,2025-09-02,25
Kite 125,toys,on sale,7,0,7,44.29,874,2,1900-01-01,30
Atlas 126,books,on sale,18,0,18,20.22,635,1,1900-01-01,5
Wheat loaf 127,bread,discontinued,73,73,0,11.23,1304,,2025-03-25,
Hammer 128,tools,on sale,31,11,20,33.43,539,2,2025-12-06,5
Blocks 129,toys,on sale,9,0,9,17.99,568,2,1900-01-01,30
Cookbook 130,books,discontinued,5,5,0,24.07,1178,0,2025-03-15,
Wheat loaf 131,bread,on sale,40,1,39,43.24,642,,2025-10-26,25
Hammer 132,tools,on sale,27,15,12,40.66,317,1,2025-10-20,30
Kite 133,toys,on sale,8,0,8,0,331,,1900-01-01,30
Poems 134,books,on sale,65,17,48,24.09,1166,2,2025-10-15,20
Rye 135,bread,on sale,62,21,41,32.71,450,,2025-09-08,25
Hammer 136,tools,on sale,16,5,11,39.82,289,0,2025-11-30,25
Puzzle 137,toys,discontinued,60,60,0,42.03,1166,1,2025-05-01,
Novel 138,books,on sale,76,60,16,36.25,440,1,2025-09-21,25
Brioche 139,bread,discontinued,54,54,0,15.94,9999,,2025-03-15,
Hammer 140,tools,on sale,17,3,14,38.12,272,1,2025-09-01,30
Ball 141,toys,on sale,43,12,31,37.52,90,0,2025-11-16,20
Diary 142,books,on sale,81,9,72,42.78,945,0,2025-09-14,30
Spelt 143,bread,on sale,41,25,16,13.38,564,,2025-11-28,30
Pliers 144,tools,on sale,25,0,25,44.27,1003,1,1900-01-01,15
Puzzle 145,toys,discontinued,46,46,0,12.56,371,0,2025-04-14,10
Poems 146,books,on sale,9,0,9,39.69,797,0,1900-01-01,5
Rye 147,bread,on sale,0,0,0,25.44,935,,1900-01-01,10
Rasp 148,tools,discontinued,60,60,0,16.28,1192,1,2025-05-09,
Train 149,toys,discontinued,43,43,0,5.64,1024,2,2025-02-22,
Poems 150,books,discontinued,85,85,0,25.99,719,2,2025-02-17,
Rye 151,bread,on sale,93,28,65,16.58,838,,2025-10-13,10
Clamp 152,tools,on sale,93,34,59,26.17,826,1,2025-09-03,20
Ball 153,toys,discontinued,33,33,0,26.81,9999,1,2025-02-06,
Diary 154,books,on sale,45,39,6,0,268,1,2025-12-08,25
Flatbread 155,bread,discontinued,7,7,0,41.15,841,,2025-04-23,
Hammer 156,tools,on sale,90,42,48,4.51,354,2,2025-10-20,30
Top 157,toys,on sale,83,42,41,32.28,544,2,2025-09-13,25
Poems 158,books,on sale,20,0,20,38.29,589,2,1900-01-01,20
Wheat loaf 159,bread,on sale,37,36,1,4.85,1170,,2025-09-16,30
Saw 160,tools,discontinued,80,80,0,28.40,1461,1,2025-02-06,
Ball 161,toys,on sale,36,20,16,21.01,1466,1,2025-12-09,25
Novel 162,books,discontinued,67,67,0,13.57,1368,1,2025-02-04,
Brioche 163,bread,on sale,23,1,22,35.77,526,,2025-11-08,20
Clamp 164,tools,on sale,29,25,4,11.13,970,0,2025-09-07,30`],
]);
