# Contributing

Faults, questions and ideas are welcome as issues. For a change to a product:

1. Read [HOW TO MAKE A PRODUCT](studio/HOW%20TO%20MAKE%20A%20PRODUCT.md), above all the parts on words, code and tests.
2. Change the files in `source/` or `lib/`, never the built page. Then run `node studio/build.mjs <name>`. (Seed and Vessel are older and have no built page.)
3. Add a check that fails without your change.
4. Run `node studio/check.mjs <name>` until everything holds. Some checks drive a real browser and need Chrome or Edge, and some need Python 3 under the name `python`.
5. If a number in a README or a paper changes, take it from the last run, and make the paper again with `node <name>/paper.mjs` (for Seed with `node seed/product/build.js` and `node seed/product/whitepaper.js`; that of Vessel is printed from `vessel/overview/Vessel-overview.html`).

No packages, no network, no accounts: a change that needs one of them does not fit here.

What you send in is taken under the [Apache License 2.0](LICENSE), like the rest.
