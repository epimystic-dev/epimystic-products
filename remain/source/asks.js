/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/*
 * What Remain asks, with what a thing begins, and a made-up family to look at.
 *
 * There is one way of beginning. A home and an office are asked in the same page, one step after the other, because each is
 * only a whole within the whole: who dies leaves all of them, who leaves an office leaves that one. The questions differ,
 * the counting does not.
 *
 * A thing that is added with one press begins with what is usually so (a bank asks for a password and a code on the
 * telephone). It is marked as not yet looked at until the person has said that it is right.
 */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('./remain.js')); else root.Asks = make(root.Remain);
})(typeof self !== 'undefined' ? self : this, function (R) {
  'use strict';

  const STEPS = {
    home: [
      { id: 'people', title: 'Who is there?', says: 'Write down the people who could go on with something, and those who have to be told.' },
      { id: 'daily', title: 'Who or what needs someone every day?', says: 'People, animals, plants, medicine. They come first, because they cannot wait.', make: ['child', 'parent', 'medicine', 'dog', 'cat', 'plants'] },
      { id: 'open', title: 'What opens everything else?', says: 'Often it is one telephone. Say who knows its number code, and never the code itself.', make: ['phone', 'computer', 'mail', 'store', 'notebook'] },
      { id: 'house', title: 'Where do you live, and who can get in?', says: 'Say who has a key. A key under a stone is known to the whole street, so do not write such a place here.', make: ['house', 'safe', 'car'] },
      { id: 'money', title: 'Where is the money?', says: 'Write which bank it is and what has to be looked after. No card number and no PIN.', make: ['bank', 'joint', 'savings', 'cash'] },
      { id: 'papers', title: 'Where are the papers?', says: 'A will and a power of attorney need the form that the law of your country asks for. Here you only write where they are.', make: ['folder', 'will', 'attorney', 'care'] },
      { id: 'runs', title: 'What runs on and costs money?', says: 'These go on until someone ends them. Write what they cost, as well as you know it.', make: ['rent', 'power', 'internet', 'phonecontract', 'insurance', 'subscription'] },
      { id: 'beyond', title: 'What is there outside your home?', says: 'A club, an office or a business is a whole of its own. Other people lead there, and other people will read its pages.', make: ['website'], whole: true },
      { id: 'self', title: 'What do you do that nobody asks about?', says: 'Whoever writes a list like this easily leaves out their own work. What would not happen next week if you did not do it?', make: ['bills', 'dates', 'drive', 'visit', 'repairs'] },
      { id: 'rest', title: 'What is left, and what may end with you?', says: 'Pictures and letters are a record. And some habits are yours alone and may simply end.', make: ['photos', 'letters', 'habit'] },
    ],
    office: [
      { id: 'people', title: 'Who is there?', says: 'Those who could take something over, and those who have to know that you leave.' },
      { id: 'daily', title: 'What has to go on every week?', says: 'Whatever stops when you stop. It comes first.', make: ['meeting', 'requests', 'orders'] },
      { id: 'open', title: 'What opens everything else?', says: 'Many offices hang on a private telephone without anyone knowing it. If a code arrives on yours, add it here.', make: ['workcomputer', 'workmail', 'workstore', 'ownphone'] },
      { id: 'house', title: 'Which rooms and keys are there?', says: 'Say who has a key, and who knows how the alarm is turned off.', make: ['room', 'alarm', 'cupboard'] },
      { id: 'money', title: 'Where is the money?', says: 'Accounts and cash. No card number and no PIN.', make: ['workbank', 'cashbox', 'fees'] },
      { id: 'papers', title: 'Which papers and lists are there?', says: 'Say where they are and who else can open them.', make: ['members', 'minutes', 'contracts'] },
      { id: 'runs', title: 'What falls due, and what runs on?', says: 'These go on until someone ends them. Write what they cost, as well as you know it.', make: ['report', 'tax', 'workrent', 'workinsurance', 'software'] },
      { id: 'beyond', title: 'Where does your name stand?', says: 'Banks, registers and suppliers have your name until someone changes it.', make: ['register', 'signature', 'site', 'social'] },
      { id: 'self', title: 'What do you do that nobody asks about?', says: 'Whoever writes a list like this easily leaves out their own work. What would not happen next week if you did not do it?', make: ['knowhow', 'newcomers', 'smallthings'] },
      { id: 'rest', title: 'What is left, and what may end with you?', says: 'Some things were only yours. Nobody has to go on with them.', make: ['pictures', 'custom'] },
    ],
  };

  /* name, kind, does it run on, how soon it needs someone, what has to be done. code, key: what is added with it and known or
     had by you alone. with: other things it needs, when they are there. */
  const t = (name, kind, runs, due, todo = '', more = {}) => ({ name, kind, runs, due, todo, ...more });
  const MAKE = {
    child: t('My child', 'being', 'stops', 'day', 'Someone has to be there today.'), parent: t('My mother or my father', 'being', 'stops', 'day', 'Someone has to come today.'), medicine: t('Medicine for someone', 'duty', 'stops', 'day', 'Which tablets, and when.'),
    dog: t('The dog', 'being', 'stops', 'day', 'Out three times a day, food in the morning and in the evening.', { with: ['house'] }), cat: t('The cat', 'being', 'stops', 'day', 'Food and fresh water.', { with: ['house'] }), plants: t('Plants', 'plant', 'stops', 'week', 'Water them.', { with: ['house'] }),
    phone: t('My telephone', 'device', 'on', '', 'Keep it charged. Do not end its contract too early, because codes arrive on it.', { code: 'Number code of my telephone' }), computer: t('My computer', 'device', 'on', '', '', { code: 'Password of my computer', with: ['house'] }), mail: t('My e-mail', 'account', 'on', 'week', 'Look for bills and reminders.', { code: 'Password of my e-mail' }),
    store: t('Password store', 'account', 'on', '', '', { code: 'Main password of the store' }), notebook: t('Notebook with passwords', 'paper', 'on', ''),
    house: t('The house', 'place', 'on', '', '', { key: 'Key of the house' }), safe: t('Safe', 'place', 'on', '', '', { code: 'Code of the safe', with: ['house'] }), car: t('Car', 'other', 'stops', 'wait', '', { key: 'Key of the car' }),
    bank: t('Bank account', 'account', 'on', 'week', 'See what is paid from it, and that there is enough.', { code: 'Password of the bank', with: ['phone'] }), joint: t('Joint bank account', 'account', 'on', 'week', 'See what is paid from it, and that there is enough.'), savings: t('Savings', 'account', 'on', 'wait', '', { with: ['folder'] }), cash: t('Cash at home', 'other', 'on', ''),
    folder: t('Folder with the papers', 'paper', 'on', '', '', { with: ['house'] }), will: t('My will', 'paper', 'on', 'week', 'Bring it to the office that opens it.'), attorney: t('Power of attorney', 'paper', 'on', 'day', 'It is needed when I cannot speak for myself.'), care: t('My wishes for the doctors', 'paper', 'on', 'day', 'Give them to the doctors.'),
    rent: t('Rent', 'contract', 'on', 'months', 'Tell the landlord. Until then it has to be paid.', { with: ['folder'] }), power: t('Electricity and gas', 'contract', 'on', 'months', 'Tell them, or end it.', { with: ['folder'] }), internet: t('Internet at home', 'contract', 'on', 'months', 'Tell them, or end it.', { with: ['folder'] }),
    phonecontract: t('Contract of my telephone', 'contract', 'on', 'wait', 'End it last of all, when no account needs a code from it any more.', { with: ['folder'] }), insurance: t('Insurance', 'contract', 'on', 'months', 'Tell them, and ask what has to be paid.', { with: ['folder'], per: 'year' }), subscription: t('Films, music, newspapers', 'contract', 'on', 'wait', 'End them.', { with: ['mail'] }),
    website: t('My website', 'account', 'on', 'months', 'It goes on as long as its address is paid for.', { code: 'Password of my website', per: 'year' }),
    bills: t('Paying the bills', 'duty', 'stops', 'week'), dates: t('Remembering birthdays and dates', 'duty', 'stops', 'wait'), drive: t('Driving someone', 'duty', 'stops', 'week'), visit: t('Calling someone who is alone', 'duty', 'stops', 'week'), repairs: t('Repairs in the house', 'duty', 'stops', 'months'),
    photos: t('Photographs', 'record', 'on', 'wait', '', { with: ['computer'] }), letters: t('Letters and diaries', 'record', 'on', ''), habit: t('A habit of mine', 'duty', 'ends', ''),

    meeting: t('The weekly meeting', 'duty', 'stops', 'week'), requests: t('Answering questions and mail', 'duty', 'stops', 'week', '', { with: ['workmail'] }), orders: t('Orders and deliveries', 'duty', 'stops', 'week'),
    workcomputer: t('The computer in the office', 'device', 'on', '', '', { code: 'Password of the computer in the office' }), workmail: t('The e-mail of the office', 'account', 'on', 'day', 'Read it and answer.', { code: 'Password of the e-mail of the office' }), workstore: t('Password store of the office', 'account', 'on', '', '', { code: 'Main password of the office store' }), ownphone: t('My own telephone', 'device', 'on', '', '', { code: 'Number code of my own telephone', own: true }),
    room: t('The room', 'place', 'on', '', '', { key: 'Key of the room' }), alarm: t('Alarm', 'device', 'on', 'week', 'Turn it off when you come and on when you go.', { code: 'Code of the alarm' }), cupboard: t('Locked cupboard', 'place', 'on', '', '', { key: 'Key of the cupboard', with: ['room'] }),
    workbank: t('Bank account of the office', 'account', 'on', 'week', 'See what has to be paid.', { code: 'Password of the bank of the office', with: ['ownphone'] }), cashbox: t('Cash box', 'other', 'on', 'week', 'Count it together and write the sum down.', { key: 'Key of the cash box' }), fees: t('Fees of the members', 'duty', 'stops', 'months'),
    members: t('List of members', 'paper', 'on', 'week', 'Tell everyone who takes over.', { with: ['workcomputer'] }), minutes: t('Minutes of the meetings', 'paper', 'on', 'wait'), contracts: t('Folder with the contracts', 'paper', 'on', ''),
    report: t('Yearly report', 'duty', 'stops', 'months', 'By which day, and to whom.', { with: ['contracts'] }), tax: t('Tax return', 'duty', 'stops', 'months'), workrent: t('Rent of the room', 'contract', 'on', 'months', 'Tell the landlord the new name.', { with: ['contracts'] }), workinsurance: t('Insurance of the office', 'contract', 'on', 'months', 'Tell them the new name.', { with: ['contracts'], per: 'year' }), software: t('Programs that are paid for', 'contract', 'on', 'months', 'See which ones are still needed.', { with: ['workmail'] }),
    register: t('Entry in the register', 'contract', 'on', 'months', 'Enter the new name.', { with: ['contracts'] }), signature: t('Signature at the bank', 'contract', 'on', 'week', 'Give the bank the new name.'), site: t('The website', 'account', 'on', 'months', 'It goes on as long as its address is paid for.', { code: 'Password of the website', per: 'year' }), social: t('Pages in social networks', 'account', 'on', 'months', 'Change the name and the picture.', { code: 'Password of the pages in social networks' }),
    knowhow: t('What only I know how to do', 'duty', 'stops', 'week'), newcomers: t('Helping newcomers', 'duty', 'stops', 'months'), smallthings: t('Small repairs', 'duty', 'stops', 'months'), pictures: t('Old pictures and papers', 'record', 'on', ''), custom: t('A custom of mine', 'duty', 'ends', ''),
  };

  const fresh = (S, p = 't') => { for (let i = 1; ; i++) if (![...S.people, ...S.things, ...S.wholes].some((x) => x.id === p + i)) return p + i; };
  const way = (needs, days = 0) => ({ needs, of: 0, days, tried: '', failed: null });
  function thing(S, o, today) { const x = { name: '', kind: 'other', whole: S.wholes[0].id, runs: 'stops', todo: '', due: '', cost: 0, per: 'month', note: '', fixed: false, step: '', made: '', done: '', said: false, ways: [], ...o, id: fresh(S), seen: today }; S.things.push(x); return x; }

  /* Adds a thing, and with it the code or the key it needs. Gives the thing. */
  function add(S, name, wid, step, today) {
    const m = MAKE[name]; let w = wid; if (m.own) { let h = S.wholes.find((x) => x.sort === 'home'); if (!h) { h = { id: fresh(S, 'w'), name: 'My own things', in: null, lead: null, sort: 'home' }; S.wholes.push(h); } w = h.id; }
    const has = S.things.find((x) => x.made === name && x.whole === w); if (has) return has;
    const x = thing(S, { name: m.name, kind: m.kind, whole: w, runs: m.runs, due: m.due, todo: m.todo, per: m.per || 'month', step, made: name }, today), needs = [];
    if (m.code || m.key) needs.push(thing(S, { name: m.code || m.key, kind: m.code ? 'code' : 'key', whole: w, runs: 'on', step, made: name + '-in', ways: [way(['me'])] }, today).id);
    for (const k of m.with || []) { const y = S.things.find((z) => z.made === k && (z.whole === w || MAKE[k].own)); if (y) needs.push(y.id); }
    /* who gets into the house does not yet know how to look after the dog, or where the folder is */
    if (['being', 'plant', 'paper'].includes(m.kind) && !m.code) needs.unshift('me'); x.ways = [way(needs.length ? needs : ['me'])];
    /* what was there before and usually needs this: the dog is in the house, and the bank asks for the telephone */
    for (const y of S.things) if (y !== x && MAKE[y.made] && (MAKE[y.made].with || []).includes(name) && (y.whole === w || m.own)) for (const v of y.ways) if (!v.of && !v.needs.includes(R.ANY) && !v.needs.includes(R.OFFICE) && !v.needs.includes(x.id)) v.needs.push(x.id);
    return x;
  }

  /* Something the person names themselves. What it probably is follows from the question it answers. */
  const PROBABLY = { daily: ['being', 'stops', 'day'], open: ['account', 'on', ''], house: ['place', 'on', ''], money: ['account', 'on', 'week'], papers: ['paper', 'on', ''], runs: ['contract', 'on', 'months'], beyond: ['account', 'on', 'months'], self: ['duty', 'stops', 'week'], rest: ['record', 'on', ''] };
  const usual = (step, w) => (w.sort === 'office' && step === 'daily' ? ['duty', 'stops', 'week'] : PROBABLY[step] || ['other', 'stops', 'week']), kindOf = (step, w) => usual(step, w)[0];
  function own(S, name, step, w, today) {
    const [kind, runs, due] = usual(step, w), x = thing(S, { name, kind, runs, due, whole: w.id, step, made: '' }, today), means = { account: ['Password of ', 'code'], place: ['Key of ', 'key'] }[kind];
    x.ways = [way([means ? thing(S, { name: means[0] + name, kind: means[1], runs: 'on', whole: w.id, step, made: 'own-in', ways: [way(['me'])] }, today).id : 'me'])]; return x;
  }

  /* ---- a made-up family ------------------------------------------------------------------------------------------------- */

  /* Leela sings, keeps the accounts of a choir, and is the one who knows. Nobody in it is real; the telephone numbers are
     ones that are set aside for stories. */
  function example(today) {
    const S = R.empty(today), T = (id, name, kind, whole, runs, due, todo, ways, more = {}) => S.things.push({ id, name, kind, whole, runs, todo, due, cost: 0, per: 'month', note: '', fixed: false, step: '', made: '', seen: today, done: '', said: true, ways: ways.map((w) => (Array.isArray(w) ? way(w) : { ...way(w.needs), ...w })), ...more });
    S.unit = '\u20ac'; S.keeper = 'tomas'; S.wholes = [{ id: 'home', name: 'Home', in: null, lead: 'tomas', sort: 'home' }, { id: 'choir', name: 'Harbour Choir', in: null, lead: null, sort: 'office' }]; S.step = { home: 99, choir: 99 };
    S.people = [['me', 'Leela Brandt', '', '', ''], ['tomas', 'Tomas', 'my husband', '07700 900341', 'day'], ['nora', 'Nora', 'my sister, two hours away', '07700 900127', 'day'], ['idris', 'Idris', 'next door, sings in the choir', '07700 900468', 'day'], ['amara', 'Amara', 'sings in the choir', '07700 900733', 'week'], ['hale', 'Mr Hale', 'notary', '020 7946 0521', 'week']].map(([id, name, is, phone, tell]) => ({ id, name, is, phone, tell, seen: today }));
    T('edda', 'Edda, my mother', 'being', 'home', 'stops', 'day', 'Breakfast at 8, supper at 18, and the tablets with both. She lives downstairs.', [['tomas'], ['nora', 'house']], { note: 'The box with the tablets is filled on Sundays, from the list on her fridge.' });
    T('dog', 'Biscuit, the dog', 'being', 'home', 'stops', 'day', 'Out three times a day, food in the morning and in the evening.', [['tomas'], ['idris', 'house']]);
    T('tomatoes', 'Tomatoes in the greenhouse', 'plant', 'home', 'stops', 'week', 'Water them every second day.', [[R.ANY]]);
    T('house', 'The house', 'place', 'home', 'on', '', '', [['housekey']]); T('housekey', 'Key of the house', 'key', 'home', 'on', '', '', [['me'], ['tomas'], ['idris']]);
    T('phone', 'My telephone', 'device', 'home', 'on', '', 'Keep it charged. Do not end its contract too early, because codes arrive on it.', [['phonecode']]); T('phonecode', 'Number code of my telephone', 'code', 'home', 'on', '', '', [['me']]);
    T('notebook', 'Red notebook with my passwords', 'paper', 'home', 'on', '', '', [['me']]);
    T('mail', 'My e-mail', 'account', 'home', 'on', 'week', 'Look for bills and reminders.', [['phone'], ['computer']]);
    T('joint', 'Joint bank account', 'account', 'home', 'on', 'week', 'The loan for the house is paid from it on the 1st.', [['me'], ['tomas']]);
    T('bank', 'My bank account', 'account', 'home', 'on', 'week', 'Electricity and insurance are paid from it.', [['bankpw', 'phone'], { needs: [R.OFFICE], days: 42 }]); T('bankpw', 'Password of my bank', 'code', 'home', 'on', '', '', [['me'], ['notebook']]);
    T('folder', 'Grey folder with the papers', 'paper', 'home', 'on', '', '', [['house']], { note: 'In the desk, second drawer.' });
    T('power', 'Electricity and gas', 'contract', 'home', 'on', 'months', 'Tell them, and give them another account.', [['folder']], { cost: 14800 }); T('insurance', 'Insurance of the house', 'contract', 'home', 'on', 'months', 'Tell them within a month.', [['folder']], { cost: 41200, per: 'year' });
    T('phonecontract', 'Contract of my telephone', 'contract', 'home', 'on', 'wait', 'End it last of all, when no account needs a code from it any more.', [['mail']], { cost: 2990 }); T('music', 'Music subscription', 'contract', 'home', 'on', 'wait', 'End it.', [['mail']], { cost: 1099 });
    T('computer', 'My computer', 'device', 'home', 'on', '', '', [['house', 'computerpw']]); T('computerpw', 'Password of my computer', 'code', 'home', 'on', '', '', [['me'], ['notebook']]);
    T('photos', 'Photographs', 'record', 'home', 'on', 'wait', 'Nora would like to have them.', [['computer']]); T('car', 'Car', 'other', 'home', 'stops', 'wait', 'Sell it or go on using it.', [['carkey']]); T('carkey', 'Key of the car', 'key', 'home', 'on', '', '', [['me'], ['tomas']]);
    T('will', 'My will', 'paper', 'home', 'on', 'week', 'Call Mr Hale. He keeps it.', [['hale']]); T('ruth', 'Calling Aunt Ruth on Sundays', 'duty', 'home', 'stops', 'week', 'She is alone and waits for it.', [['me'], ['nora']]); T('chess', 'Chess with Idris', 'duty', 'home', 'ends', '', '', [['me']]);
    T('choirbank', 'Choir bank account', 'account', 'choir', 'on', 'week', 'Pay the hall on the 5th of each month.', [['choirpw', 'phone']]); T('choirpw', 'Password of the choir bank', 'code', 'choir', 'on', '', '', [['me'], ['choirfile']]);
    T('choirmail', 'E-mail of the choir', 'account', 'choir', 'on', 'week', 'Read it and answer.', [['me'], ['choirfile']]); T('choirfile', 'File with the passwords of the choir', 'paper', 'choir', 'on', '', '', [['choirmail']]);
    T('rehearsal', 'Rehearsal on Thursdays', 'duty', 'choir', 'stops', 'week', 'Unlock at 19:00, lock at 21:30.', [['amara', 'hallkey'], ['idris', 'hallkey']]); T('hallkey', 'Key of the hall', 'key', 'choir', 'on', '', '', [['me']]);
    T('members', 'List of members', 'paper', 'choir', 'on', 'week', 'Tell all 24 members.', [['computer']]); T('hallrent', 'Rent of the hall', 'contract', 'choir', 'on', 'months', 'Tell the landlord the new name.', [['amara']], { cost: 12000 });
    T('website', 'Choir website', 'account', 'choir', 'on', 'months', 'It goes on as long as its address is paid for.', [['webpw']], { cost: 8400, per: 'year' }); T('webpw', 'Password of the website', 'code', 'choir', 'on', '', '', [['me'], ['choirfile']]);
    T('report', 'Yearly report to the register', 'duty', 'choir', 'stops', 'months', 'By 31 March, with the names of the new board.', [['members', 'choirbank']]);
    return S;
  }

  return { STEPS, MAKE, add, own, kindOf, thing, way, fresh, example };
});
