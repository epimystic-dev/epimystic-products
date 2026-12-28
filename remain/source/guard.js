/* Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0 */
/*
 * What must not stand in Remain: passwords, number codes, card numbers, recovery words, keys.
 *
 * What is written in Remain is printed and passed on, so it must be free of secrets. This is the line that is drawn:
 *
 *   1. What has the form of a secret is refused wherever it stands: a card number whose check digit fits, a private key or
 *      a token, twelve single words in a row, the words of a card of Sheaf, a password made of mixed signs.
 *   2. A number stays when a word near it says what it is, and that word is not the word of a secret or of a lock.
 *      "customer number 4711" stays. "PIN 4711", "safe 4711" and a line with nothing but "4711" do not. A number that
 *      stands alone tells the others nothing anyway.
 *   3. What follows "the password is" is refused, unless it says where the password is or who knows it. The word may also stand
 *      on the line above, or in the name of the thing: in the note of "Password of the bank" a lone "rosebud" is refused as well.
 *   4. A code that is told in other words ("the PIN is our wedding day") is a code.
 *
 * It knows forms and not meanings. A password that is an ordinary word, and stands there without being called a password,
 * is not recognised, and neither is one that somebody hides on purpose. tests/guard.js tries many forms of both kinds.
 *
 * The second half looks for one thing only: whether someone writes that they want to end their life. Then the page stops.
 */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(); else root.Guard = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---- one way of writing for all: other digits, wide letters, hidden signs, long dashes ------------------------- */

  const isDigit = (c) => /^\p{Nd}$/u.test(c);
  function digit(d) {                                                    // ४ and ٤ and ４ are all 4: how far is it from the zero of its row?
    const c = d.codePointAt(0); if (c < 58) return d;
    let zero = c; while (c - zero < 9 && isDigit(String.fromCodePoint(zero - 1))) zero--;
    return String(c - zero);
  }
  const plain = (s) => String(s ?? '').normalize('NFKC').replace(/[\u0085\u2028\u2029]/g, '\n').replace(/[\u00ad\u034f\u061c\u115f\u1160\u180b-\u180e\u200b-\u200f\u202a-\u202e\u2060-\u206f\u20e3\u3164\ufe00-\ufe0f\ufeff]/g, '').replace(/\p{Nd}/gu, digit)
    .replace(/[\u2010-\u2015\u2212]/g, '-').replace(/[\u2018\u2019\u201b\u02bc\u00b4`]/g, "'").replace(/[\u201c-\u201f\u00ab\u00bb\u2039\u203a]/g, '"').replace(/\u00a0/g, ' ');

  /* ---- the words that decide -------------------------------------------------------------------------------------- */

  /* Whole words only. In writings without spaces the word may stand inside others, so those are looked for as they are. */
  const word = (list, flags = 'iu') => new RegExp('(^|[^\\p{L}\\p{M}])(' + list + ')(?![\\p{L}\\p{M}])', flags);

  const SECRET = 'pass ?words?|pass ?codes?|pass ?phrases?|pass ?keys?|passwd|passw|p\\/w|pswd|psw|pasword|passwort|pwd|pw|(?:wi-?fi|wlan) pass|[metu]?-?pins?|puks?|m?tans?|cvv2?|cvc2?|cv2|otp|secrets?|code ?words?|codes?|combinations?|pin ?(?:number|nummer|nr)'
    + '|(?:security|secret) answer|answer to the (?:security|secret) question|seed (?:phrase|words?)|recovery (?:key|phrase|words?)|(?:private|api|recovery|encryption|product|licen[cs]e|wi-?fi|wlan|network|access) keys?|unlock(?:ing)? pattern'
    + '|passw[oö]rte?r?s?|kennw[oö]rte?r?s?|losungswort|geheim(?:zahl|nummer|code|wort)|(?:zahlen|zugangs?|tür|pin|entsperr|sicherheits|safe)-?codes?|(?:handy|karten|sim|telefon|ec)-?pin|(?:wlan|netzwerk|sicherheits)-?schlüssel|(?:zahlen)?kombination|digicode'
    + "|mots? de passe|mdp|codes? (?:secret|confidentiel|d'accès)|combinaison|contraseñas?|claves?|códigos?|combinación|senhas?|palavras?-passe|parola d'ordine|parola chiave|codice|combinazione|wachtwoord(?:en)?|(?:toegangs|cijfer)code"
    + '|lösenord|kod|adgangskode|passord|kode|salasana|hasło|hasła|heslo|jelszó|şifre|parola|kata sandi|sandi|mật khẩu|nenosiri|пароль|пароля|пин|пин-код|код|кодовое слово|κωδικός'
    + '|पासवर्ड|पिन|कोड|गुप्त|পাসওয়ার্ড|পিন|கடவுச்சொல்|பின்|పాస్‌?వర్డ్|పిన్|ಪಾಸ್‌?ವರ್ಡ್|ಪಿನ್|പാസ്‌?വേഡ്|പിൻ|પાસવર્ડ|પિન|كلمة السر|كلمة المرور|الرقم السري|رمز|סיסמה|סיסמא|קוד|پاس ورڈ';
  const SECRET_TIGHT = /密码|密碼|口令|暗証番号|暗証|暗号|パスワード|비밀번호|암호|รหัสผ่าน|รหัส/;

  /* what is locked by a code: a number beside it is probably that code */
  const PHONE = 'phones?|telephones?|mobiles?|mobile phone|cell(?: ?phone)?s?|smartphones?|i-?phone|android|telefon|handy|téléphone|portable|teléfono|móvil|celular|telefone|telemóvel|telefono|cellulare|telefoon|फोन|फ़ोन|मोबाइल';
  const DEVICE = PHONE + '|i-?pad|tablet|computer|laptop|pc|mac|macbook|router|rechner|ordinateur|ordenador';
  const LOCK = PHONE + '|safes?|strong ?box|vault|lockers?|padlock|locks?|alarms?|alarm system|keypad|key ?(?:box|safe)|doors?|gates?|garage|barrier|letter ?box|suitcase|sims?|sim ?card|(?:bank|debit|credit|cash|payment)[ -]?cards?|cards?|visa|mastercard|wi-?fi|wlan|router|i-?pad|tablet|computer|laptop|pc|mac|macbook'
    + '|briefcase|tresor|(?:zahlen|vorhänge|fahrrad)?schloss|alarmanlage|tür|haustür|(?:ec|giro|kredit|bank)-?karte|karte|rechner|coffre|coffre-fort|alarme|porte|carte|ordinateur|caja fuerte|alarma|puerta|tarjeta|ordenador|cofre|porta|cartão|cassaforte|carta|kluis|deur|kaart|तिजोरी|ताला|कार्ड';

  /* what an ordinary number is the number of */
  const ORDINARY = 'customers?|clients?|contracts?|polic(?:y|ies)|insurance|insured|members?|membership|accounts?|a\\/c|acct|ref|refs|references?|invoices?|bills?|orders?|bookings?|reservations?|tickets?|files?|cases?|claims?|meters?|serial|models?|articles?|items?|parts?|registration|registr(?:y|ation|er)|(?:licen[cs]e|number) ?plates?|plate|passport|identity|id|tax|vat|social security|national insurance|pension|patient'
    + '|swift|bic|iban|ifsc|branch|post ?code|postal|zip|extension|ext|fax|tel|calls?|ring|dial|hotline|rooms?|flat|apartment|apt|house|floor|street|st|road|rd|avenue|ave|lane|square|box|p\\.?o\\.?|shelf|page|row|seat|bus|tram|train|line|route|platform|channel|frequency|version|ending(?: in| with)?|ends (?:in|with)|last (?:four|three|two)(?: digits)?|last digits|user ?names?|user|login|loans?|mortgage|overdraft|limit|balance|points?|miles|sum|amount|fees?|rent|price|costs?|salary|credit|debt|interest|deposit|premium|about|around|roughly|rund|etwa|environ|parcel|plot|grave|register|volume|isbn|barcode|employee|staff|personnel|student|library|loyalty|bonus|vehicle|chassis|vin|imei|iccid'
    + '|kunden?(?:-?(?:nummer|nr|konto))?|vertrag|vertrags?-?(?:nummer|nr)|police|policennummer|versicherung(?:s-?(?:nummer|nr|schein))?|mitglied(?:s-?(?:nummer|nr))?|konto(?:-?(?:nummer|nr))?|rechnung(?:s-?(?:nummer|nr))?|bestell(?:ung|-?nummer)|zähler(?:-?(?:nummer|nr|stand))?|aktenzeichen|az|steuer-?(?:nummer|nr|id)|(?:renten|personal|ausweis|serien|telefon|handy|fax|haus|zimmer)-?(?:nummer|nr)|kennzeichen|zimmer|wohnung|haus|straße|strasse|str|postfach|plz|durchwahl|vorwahl|blz|seite'
    + '|client|contrat|assurance|adhérent|compte|facture|dossier|compteur|tél|poste|chambre|appartement|étage|rue|immatriculation|cliente|contrato|póliza|seguro|socio|cuenta|factura|expediente|contador|habitación|piso|calle|página|matrícula|contratto|polizza|assicurazione|conto|fattura|pratica|contatore|camera|via|targa|apólice|sócio|conta|fatura|processo|quarto|rua|klant(?:-?nummer)?|polis(?:-?nummer)?|lidnummer|rekening(?:-?nummer)?|factuur(?:-?nummer)?|kamer|kenteken|\\p{L}+(?:straße|strasse|str|gasse|allee|platz|weg|straat|laan|plein)'
    + '|ग्राहक|खाता|खाते|बीमा|पॉलिसी|सदस्य|बिल|मीटर|कमरा|मकान';
  const ORDINARY_TIGHT = /客户|客戶|合同|账号|账户|帳號|发票|会员|會員|保单|电话|電話|顧客|契約|口座|会員|고객|계약|전화/;
  const NUMBERWORD = 'numbers?|nos?|nr|num|n°|nº|№|nummer|numéro|número|numero|номер|नंबर|संख्या|id';

  /* "postcode 560001" and "sort code 20-00-00" are codes only by name */
  const NAMED_CODE = new RegExp("(?:post|postal|zip|area|country|dial(?:l?ing)?|bar|qr|sort|swift|bic|ifsc|branch|bank|tax|product|item|article|source|promo(?:tion)?|discount|voucher|booking|reservation|order|colou?r|dress|error|airport|morse|micr)[ -]?codes?|codes? postal(?:e|es|aux)?|códigos? (?:postal|de barras)|codice (?:fiscale|postale)|kod pocztowy|postcodes?|बार कोड", 'giu');

  /* ---- numbers ------------------------------------------------------------------------------------------------------ */

  const luhn = (d) => { let s = 0; for (let i = 0; i < d.length; i++) { let v = +d[d.length - 1 - i]; if (i % 2) { v *= 2; if (v > 9) v -= 9; } s += v; } return s % 10 === 0; };
  /* the beginnings and lengths that payment cards have */
  function cardForm(d) {
    const n = d.length, two = +d.slice(0, 2), three = +d.slice(0, 3), four = +d.slice(0, 4);
    const known = (d[0] === '4' && (n === 13 || n === 16 || n === 19)) || (n === 16 && ((two >= 51 && two <= 55) || (four >= 2221 && four <= 2720) || (four >= 2200 && four <= 2204) || (four >= 3528 && four <= 3589) || three === 508 || (three >= 644 && three <= 649) || [60, 62, 65, 81, 82].includes(two)))
      || (n === 15 && (two === 34 || two === 37)) || (n === 14 && ((three >= 300 && three <= 305) || two === 36 || two === 38 || two === 39)) || (n >= 17 && n <= 19 && (two === 62 || four === 6011 || two === 65)) || (n >= 12 && n <= 19 && [5018, 5020, 5038, 5893, 6304, 6759, 6761, 6762, 6763].includes(four));
    return known && luhn(d);
  }
  function card(t) {                                                     // looks at every way of beginning and ending within a row of digits
    for (const m of t.matchAll(/\d(?:[\s.\-_\/·*,]{0,3}\d)+/g)) {
      const g = m[0].split(/\D+/); let from = m.index;
      for (let i = 0; i < g.length; i++) {
        const before = t.slice(0, from).match(/\S?\s*$/)[0]; let d = '';
        for (let j = i; j < g.length && d.length <= 19; j++) { d += g[j]; const even = j === i || g.slice(i, j + 1).every((x) => x.length === g[i].length) || (g[i].length === 4 && g.slice(i, j).every((x) => x.length >= 2 && x.length <= 7) && g[j].length <= 7); if (even && !before.startsWith('+') && cardForm(d)) return true; }
        from += g[i].length; while (from < t.length && !/\d/.test(t[from])) from++;
      }
    }
    /* two halves or four quarters with words between them, and one of which only the last part is hidden */
    if (/(?<!\d)[2-6]\d{3}[ .-]?\d{4}[ .-]?\d{4}[ .-]?[xX*•.]{2,4}/.test(t)) return true;
    const part = [...t.matchAll(/(?<![\d+])\d{4}(?:[ .-]?\d{4}){0,2}(?!\d)/g)].filter((m) => (label(t.slice(0, m.index)) || {}).kind !== 'ordinary').map((m) => m[0].replace(/\D/g, ''));
    for (let i = 0; i < part.length; i++) for (let j = i + 1, d = part[i]; j < part.length && d.length < 16; j++) { d += part[j]; if (d.length === 16 && cardForm(d)) return true; }
    return false;
  }
  function takeIban(t) {                                                 // an account number that stands on every bill; its check digits prove what it is
    return t.replace(/(^|[^\p{L}\d])([A-Za-z]{2}\d{2}(?:[ -]?[A-Za-z0-9]{1,4}){2,9})/gu, (all, a, b) => {
      let s = b; while (s.length > 14) { const c = s.replace(/[ -]/g, '').toUpperCase(); if (c.length >= 15 && c.length <= 34) { let r = 0; for (const x of (c.slice(4) + c.slice(0, 4)).replace(/[A-Z]/g, (y) => y.charCodeAt(0) - 55)) r = (r * 10 + +x) % 97; if (r === 1) return a + 'iban' + b.slice(s.length); } const cut = s.replace(/[ -]?[A-Za-z0-9]{1,4}$/, ''); if (cut === s) break; s = cut; } return all;
    });
  }

  const UNIT = "(?:€|\\$|£|₹|¥|%|°|eur|euros?|usd|dollars?|pounds?|gbp|rs|inr|rupees?|chf|francs?|kr|zł|gb|tb|mb|kg|g|grams?|mg|ml|l|lit(?:er|re)s?|km|m|cm|mm|m2|m3|met(?:er|re)s?|miles?|feet|ft|inch(?:es)?|kwh|kw|w|watt|v|volt|hours?|hrs?|h|min(?:ute)?s?|seconds?|days?|nights?|weeks?|months?|years?|times|turns?|degrees?|pieces?|pages?|people|tablets?|drops?|signs?|digits?|letters?|characters?|o'clock|am|pm|uhr|tage?|jahre?|stück|jours?|ans|heures?|días?|años?|horas?|दिन|रुपये)";
  const WHEN = /(?:^|[^\p{L}])(?:in|since|from|until|till|thru|of|on|by|before|after|changed|renewed|year|born|built|dated|spring|summer|autumn|winter|january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec|seit|von|vom|bis|ab|im|am|anno|januar|februar|märz|mai|juni|juli|oktober|dezember|en|depuis|du|le|de|desde|dal|del|sinds|van)\W{0,2}$/iu;
  const NUMBER = /(\+?\(?\d(?:\d|\) ?(?=[\d(+])|[ .\-\/(](?=[\d(+]))*)/g;

  /* Finds in the text before a number the word that says what it is: the nearest one counts. */
  function label(before) {
    let best = null; const look = (kind, re) => { let m; while ((m = re.exec(before))) { const at = m.index + m[1].length, end = at + m[2].length; if (!best || end > best.end || (end === best.end && at < best.at)) best = { kind, at, end, text: m[2] }; re.lastIndex = at + 1; } };
    look('ordinary', word(ORDINARY, 'giu')); look('lock', word(LOCK, 'giu')); look('secret', word(SECRET, 'giu'));
    const tight = [['ordinary', ORDINARY_TIGHT], ['secret', SECRET_TIGHT]]; for (const [kind, re] of tight) { const m = re.exec(before); if (m && (!best || m.index > best.at)) best = { kind, at: m.index, end: m.index + m[0].length, text: m[0] }; }
    return best;
  }
  const hasSecret = (s) => word(SECRET).test(s) || SECRET_TIGHT.test(s);
  const hasLock = (s) => word(LOCK).test(s), hasPhone = (s) => word(PHONE).test(s);

  function numbers(text, about) {
    for (const line of text.split(/[\n\r]+/)) {
      const bare = !/[\p{L}\p{M}]{2}|[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/u.test(line), digits = line.replace(/\D/g, '').length;
      if (about.field === 'phone' && bare) { if (digits > 3 && digits < 7 && !/^\s*116 ?\d{3}\s*$/.test(line)) return 'short'; continue; }
      if (bare && digits >= 3 && !/^\s*(?:\+\d[\d\s\-\/().]{6,18}|0[\d\s\-\/().]{8,18}|24\/7)\s*$/.test(line) && (about.secret || !/^\s*(?:[01]?\d|2[0-3]):[0-5]\d\s*$/.test(line))) return 'bare';
      for (const part of line.replace(/(^|[^\p{L}])(nos?|nr|num|tel|tél|ext|str?|ref|mrs?|dr|ca|approx|p\.?o)\.(?=\s)/giu, '$1$2 ').split(/[;!?]|\.(?=\s|$)/)) {
        let loose = 0, pieces = 0;                                       // digits that no word explains, added up: "left 12, right 34"
        for (const m of part.matchAll(NUMBER)) {
          const v = m[0].trim().replace(/^\((?=(?:19|20)\d\d$)/, ''), d = v.replace(/\D/g, ''), n = d.length, before = part.slice(0, m.index), after = part.slice(m.index + m[0].length), glued = /[\p{L}]$/u.test(before);
          if (/^[\p{L}]/u.test(after) && !new RegExp('^' + UNIT + '(?![\\p{L}])', 'iu').test(after) && !/^(?:st|nd|rd|th)\b/i.test(after) && !hasSecret(after.slice(0, 12))) continue;      // 12B, 4a: part of a name, looked at as a sign below
          const near = before.split(/,\s/).at(-1), L = label(before), close = label(near), here = close || L, since = here ? (close ? near : before).slice(here.end) : '', secret = hasSecret(before) || /^\W{0,4}(?:is|are|=|as|for|ist)?\W{0,3}(?:the|my|our|die|der|das|mein|unser|le|la|el)?\s*/iu.exec(after) && hasSecret(after.slice(0, 26).replace(/[,.].*$/, ''));
          if (glued) { const own = /[\p{L}\p{M}]+$/u.exec(before)[0]; if (!hasSecret(own) && !hasLock(own)) continue; }
          const span = /^(?:[01]?\d|2[0-4])(?:[.:][0-5]\d)?\s?-\s?(?:[01]?\d|2[0-4])(?:[.:][0-5]\d)?$/.test(v), hour = /^(?:[01]?\d|2[0-3])[.:][0-5]\d$/.test(v) && /(?:^|[^\p{L}])(?:at|by|until|till|from|to|before|after|around|about|and|or|um|bis|ab|vor|nach|von|à|vers|a las|hasta|alle|om)\s$/iu.test(before);
          const dated = (/^\d{1,2}[.\/-]\d{1,2}[.\/-](?:\d{2}|\d{4})$/.test(v) || (/^(?:0?[1-9]|1[0-2])[.\/](?:19|20)\d\d$/.test(v) && !secret) || /^\d{4}-\d{2}-\d{2}$/.test(v) || (/^(?:0?[1-9]|[12]\d|3[01])[.\/](?:0?[1-9]|1[0-2])\.?$/.test(v) && WHEN.test(before))), year = /^(?:19|20)\d\d(?:\s?[-\/]\s?(?:(?:19|20)?\d\d))?$/.test(v);
          const unit = new RegExp('^\\s?' + UNIT + '(?![\\p{L}])', 'iu').test(after) || /^\s*(?:a|per|each|every|\/)\s*(?:day|week|month|quarter|year)/i.test(after) || /(?:€|\$|£|₹|¥|(?:^|[^\p{L}])(?:eur|usd|gbp|rs|inr|chf))\.?\s?$/iu.test(before);
          const named = here && here.kind === 'ordinary' && (new RegExp('^\\W{0,3}(?:' + NUMBERWORD + ')?\\W{0,4}$', 'iu').test(since) || /numm?er|nr|num/i.test(here.text));
          const said = here && here.kind === 'ordinary' && (/numbers?$|nummer$|nr$/i.test(here.text) || new RegExp('^\\W{0,3}(?:' + NUMBERWORD + ')(?: (?:is|was|ist|est|es))?\\W{0,4}$', 'iu').test(since));
          /* a telephone number: called so, or with the form of one. Beside a lock or the word of a secret the form alone must be very clear. */
          const called = hasPhone(near) || (here && /^(?:tel|tél|fax|calls?|ring|dial|hotline)$/i.test(here.text)), clear = v.startsWith('+') || (/^\(?0/.test(v) && n >= 9), phone = /^116 ?\d{3}$/.test(v) || (n >= 7 && n <= 15 && (called || clear || (/^\(?0/.test(v) && !here)) && (!secret || (called && clear)));
          if (unit && !(L && L.kind === 'secret' && !/\p{L}.*\p{L}/u.test(before.slice(L.end)))) continue;
          if ((dated || year) && WHEN.test(before)) continue;
          if (about.field === 'name' && L && /^(?:pass|kenn|mot|contra|senha|wacht)/i.test(L.text) && n < 5 && /(?:^|\s)(?:of|for|von|für|de|du|di|van) (?:\S+ )*\p{Lu}\S* $/u.test(before.slice(L.end))) continue;      // "Password of Nokia 3310": the number belongs to the name
          if (said && (!secret || L.kind === 'ordinary')) continue;                           // "customer number 4711", whatever else stands in the sentence
          if (phone && !(L && L.kind === 'secret')) continue;
          if (secret && !(L && L.kind === 'ordinary' && named && !hasSecret(before))) { loose += n; pieces++; if (loose >= 3) return 'code'; continue; }
          if (here && here.kind === 'lock') { if (n > 12 || (n < 4 && /^lockers?$/i.test(here.text)) || span || hour || (year && +v.slice(0, 4) >= 2005 && +v.slice(0, 4) <= 2035 && new RegExp('^(?:' + DEVICE + ')$', 'iu').test(here.text)) || new RegExp('^\\W{0,3}(?:' + NUMBERWORD + ')(?: (?:is|was|ist|est|es))?\\W{0,4}(?:[A-Z]{1,3}[-\\/ ]?)?$', 'iu').test(since)) continue; if (n >= 3) return hasPhone(here.text) ? 'short' : 'code'; loose += n; if (++pieces >= 3 && loose >= 3) return 'code'; continue; }
          if (here && here.kind === 'ordinary') continue;
          if (dated || year || span || hour) continue;
          if (about.secret) { loose += n; if (loose >= 3) return 'code'; continue; }
          /* "left 12, right 34, left 56", in the note of the safe: small numbers that stand for themselves. "2 chargers" do not, and "at 7" neither. */
          if (n < 3) { if (about.opens && (about.lock || (L && L.kind === 'lock')) && /^\s*(?:$|[,;.)\-]|(?:then|and|left|right|dann|und|links|rechts)\b)/i.test(after) && !/\b(?:at|um|à)\s$/i.test(before)) { loose += n; if (++pieces >= 3 || (pieces === 2 && loose >= 4 && /\b(?:left|right|then|first|links|rechts|dann|erst)\b/i.test(part))) return 'code'; } continue; }
          if (about.kind === 'place' && !about.lock && (/^#?\d+\/\d+$/.test(v) || (n >= 5 && /,\s*\p{Lu}[\p{L}.\- ]+ $/u.test(before)))) continue;      // an address: "47/11, 3rd Cross, Bengaluru 560011"
          if (about.opens && about.field !== 'name' && n >= 4 && n <= 6) return 'unsaid';
        }
      }
    }
    return null;
  }

  /* ---- numbers told in words, signs told one by one ----------------------------------------------------------------- */

  const COUNTED = 'zero|oh|one|two|three|four|five|six|seven|eight|nine|null|eins|zwei|drei|vier|fünf|fuenf|sechs|sieben|acht|neun|zéro|un|deux|trois|quatre|cinq|sept|huit|neuf|cero|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|um|dois|três|quatro|sete|oito|nove|due|tre|quattro|cinque|sei|sette|otto|ek|do|teen|char|chaar|paanch|panch|chhe|chhah|saat|aath|nau|shunya|एक|दो|तीन|चार|पाँच|पांच|छह|छः|सात|आठ|नौ|शून्य|ноль|один|два|три|четыре|пять|шесть|семь|восемь|девять';
  const ROW_OF_COUNTED = new RegExp('(?:^|[^\\p{L}\\p{M}])(?:(?:' + COUNTED + ')[\\s,\\-]+){3,}(?:' + COUNTED + ')(?![\\p{L}\\p{M}])', 'iu');
  const SHORT_ROW = new RegExp('(?:^|[^\\p{L}\\p{M}])(?:(?:' + COUNTED + ')[\\s,\\-]+){2,}(?:' + COUNTED + ')(?![\\p{L}\\p{M}])', 'iu');
  /* forty-seven eleven */
  const TENS = 'ten|eleven|twelve|(?:thir|four|fif|six|seven|eigh|nine)teen|(?:twen|thir|for|fif|six|seven|eigh|nine)ty(?:[- ](?:one|two|three|four|five|six|seven|eight|nine))?|zehn|elf|zwölf|(?:drei|vier|fünf|sech|sieb|acht|neun)zehn|(?:(?:ein|zwei|drei|vier|fünf|sechs|sieben|acht|neun)und)?(?:zwanzig|dreißig|vierzig|fünfzig|sechzig|siebzig|achtzig|neunzig)';
  const PAIR_OF_TENS = new RegExp('(?:^|[^\\p{L}\\p{M}])(?:' + TENS + ')[\\s,]+(?:' + TENS + '|' + COUNTED + ')(?![\\p{L}\\p{M}])|(?:^|[^\\p{L}\\p{M}])(?:' + COUNTED + ')[\\s,]+(?:' + TENS + ')(?![\\p{L}\\p{M}])', 'iu');
  const ONE_BY_ONE = /(?:^|\s)(?:[\p{L}\d$@#%&*!?][\s\-,.]{1,3}){4,}[\p{L}\d$@#%&*!?](?=\s|$|[.,;])/u;

  /* ---- words after the word "password" ------------------------------------------------------------------------------- */

  /* after these it is told where a secret is, or who has it, and not what it is */
  const SAFE = new RegExp('^(?:' + "in|on|at|with|by|under|behind|inside|beside|near|next|below|above|between|among|from|for|to|of|and|or|not|no|none|nowhere|never|nothing|nobody|noone|only|just|known|unknown|kept|stored|written|saved|held|hidden|safe|secret|changed|needed|required|asked|given|shared|see|ask|same|different|also|still|always|both|each|every|lost|forgotten|missing|empty|open|printed|noted|sealed|given|wrong|right|correct|refused|rejected|blocked|locked|expired|invalid|outdated|kya|nahi|nahin|mere|likha|क्या|नहीं|there|here|where|somewhere|elsewhere|inside|mine|yours|hers|theirs|his|sheaf|me|you|us|them|that|which|who|whoever|when|if|but|because|so|too|now|siehe|voir|véase|ver|vedi|zie|new|old|long|short|very|quite|already|probably|as|than|until|since|after|before|without|via|through"
    + "|is|are|was|were|has|have|had|can|cannot|can't|could|must|may|might|will|would|should|does|do|did|doesn't|don't|isn't|goes|go|comes|come|arrives?|works?|stands?|lies|lie|hangs?|needs?|knows?|keeps?|opens?|changes|expires?|resets?|sends?|sent|gets?|brings?|belongs?|remains?|stays?"
    + "|manager|store|stores|book|books|booklet|notebook|notebooks|list|lists|sheet|card|cards|file|files|safe|program|programme|app|apps|reset|recovery|change|field|box|protection|protected|page|question|questions|envelope|letter|reader|lock|locks|pad|tag|holder|and/or"
    + "|im|in|am|an|auf|bei|beim|unter|hinter|neben|liegt|steht|ist|sind|hat|kennt|weiß|wissen|nur|nicht|kein|keine|niemand|und|oder|für|der|des|von|vom|zum|zur|manager|liste|buch|dans|sur|chez|avec|sous|derrière|pour|du|des|et|ou|est|connu|seul|en|con|bajo|detrás|para|del|y|o|está|es|sabe|solo|sólo|nella|nel|sotto|con|per|è|onder|achter|bij|met|voor|van|em|na|no|com|sob|e|é|में|के|का|की|को|है|पर|और|सिर्फ|केवल"
    + ')$', 'iu');
  /* "wrong" and "the old one" say something about a password, but "correct horse battery staple" is one */
  const WEAK = /^(?:correct|right|wrong|open|empty|secret|safe|long|short|old|new)$/i;
  const ARTICLE = /^(?:the|a|an|my|our|your|his|her|its|their|this|these|one|two|der|die|das|den|dem|ein|eine|mein|meine|unser|unsere|le|la|les|mon|ma|mes|notre|el|mi|mis|nuestro|nuestra|il|lo|mio|mia|nostro|o|a|meu|minha|nosso|de|het|een|mijn|ons|onze)$/iu;
  const TOLD = "birth ?days?|birth ?dates?|dates? of birth|birth ?years?|years?|weddings?|anniversar(?:y|ies)|house numbers?|(?:tele)?phone numbers?|number plates?|names?|maiden name|initials|pets?|dogs?|cats?|teacher|street|town|city|backwards?|reversed?|upside|twice|times|last (?:\\S+ )?digits|capital|geburtstag|geburtsdatum|geburtsjahr|hochzeitstag|name|hausnummer|rückwärts|jahr|anniversaire|date de naissance|naissance|mariage|nom|prénom|cumpleaños|fecha|nacimiento|boda|nombre|compleanno|nascita|matrimonio|nome|aniversário|nascimento|casamento|verjaardag|geboortedatum|trouwdag|naam|जन्मदिन|जन्म|नाम";
  const ASSIGN = /^\s*(?:"|')?\s*(?::|=|->|→|-(?=\s)|\.{2,}|(?:is|are|was|reads|says|lautet|heißt|ist|est|es|è|é|hai|है)(?![\p{L}\p{M}'])|是|は)\s*[:=]?\s*(.*)$/isu;
  /* where one keeps such things. "red notebook" tells where it is, "red rose" does not */
  const PLACE = /(?:^|[^\p{L}])(?:note ?books?|booklet|book|envelope|drawer|desk|safe|folder|letter|head|store|card|box|cupboard|shelf|purse|wallet|computer|telephone|phone|notary|lawyer|bank|calendar|diary|home|office|keepass\w*|bitwarden|lastpass|dashlane|keychain|buch|heft|umschlag|schublade|tresor|ordner|brief|kopf|notar|carnet|cahier|tiroir|coffre|cuaderno|libreta|cajón|quaderno|cassetto|caderno|gaveta|notitieboek|lade|नोटबुक|डायरी|किताब|दराज)(?![\p{L}\p{M}])/iu;
  const PASS = 'pass ?words?|pass ?codes?|pass ?phrases?|passw|p\\/w|passwort|kennwort|pwd|pw|mdp|contraseña|senha|wachtwoord|losungswort|mots? de passe|पासवर्ड|пароль|hasło|heslo|(?:wi-?fi|wlan|network)[ -]?(?:key|pass|schlüssel)';
  /* what people make codes of, told without saying it */
  const MADE_OF = "birth ?days?|birth ?dates?|(?:dates?|years?) of birth|birth ?years?|wedding|anniversar(?:y|ies)|house number|number plate|maiden name|initials|name of (?:the|my|our)|dogs?|cats?|backwards?|reversed?|(?:year|day) (?:we|i)|with an? (?:big|small|capital)|geburts(?:tag|datum|jahr)|hochzeitstag|hausnummer|rückwärts|anniversaire|naissance|cumpleaños|nacimiento|compleanno|nascita|aniversário|nascimento|verjaardag|geboortedatum|जन्मदिन|जन्म";
  /* The note of a code says where it is or who knows it. A few words that say neither are probably the code itself. */
  function lone(text, about) {
    if (about.field !== 'note' && about.field !== 'todo') return null; const v = text.trim().replace(/^(?:it|this|that|mine|(?:the )?(?:new|old|current|right) one)\s+(?:is|was|=)\s+|^[:=]\s*/i, ''), w = v.match(/[\p{L}\p{M}\d][\p{L}\p{M}\d'-]*/gu) || [], few = w.length > 0 && w.length < 6;
    if (about.secret && word(MADE_OF).test(v) && !/\b(?:ask|asks|asked|change|changed|change it)\b/i.test(v)) return 'told';
    if (/pattern|muster/i.test(about.own) && /\b(?:shape|top|bottom|corner|left|right|draw|starts?|starting)\b/i.test(v)) return 'told';
    if (about.opens && (word("(?:opens?|unlocks?|log ?in|get in)(?: it)? (?:with|by)(?: \\S+){0,3} (?:" + MADE_OF + ')').test(v) || (few && about.kind !== 'account' && new RegExp('^(?:(?:my|our|the|his|her) )?(?:' + MADE_OF + ')(?![\\p{L}\\p{M}])', 'iu').test(v)))) return 'told';
    const says = (x) => (SAFE.test(x.toLowerCase()) && !(w.length > 2 && WEAK.test(x))) || /^(?:signs?|digits?|letters?|characters?)$/i.test(x); if (about.secret && few && w.length < 5 && !w.some(says) && !PLACE.test(v)) return 'password';
    return null;
  }

  /* Gives 'password' or 'told' when the text says what a secret is. */
  function told(text, about) {
    /* "Password" alone on its line and the thing itself on the next: so it comes out of a form or a password manager */
    text = text.replace(new RegExp('(^|\\n)([ \\t]*(?:(?:my|the|our|new|main) )?(?:' + SECRET + ')[ \\t]*[:=]?)[ \\t]*[\\n\\r]\\s*(?=\\S)', 'giu'), '$1$2: ');
    const turned = new RegExp('(?:^|[\\n.;])\\W*(?:the )?([^\\s=:,.()]+)\\s*(?:=|\\(|(?:is|ist|est|es|è|é)\\s)\\s*(?:(?:the|my|our|das|mein|unser|le|la|mon|el|mi) )?(?:' + PASS + ')\\W*(?:$|[\\n.,;]|(?:for|of|für)\\s)', 'iu').exec(text);      // "rosebud is the password"
    if (turned && !SAFE.test(turned[1].toLowerCase()) && !ARTICLE.test(turned[1]) && !PLACE.test(turned[1]) && !hasSecret(turned[1]) && !/^(?:it|this|what|name|finger|fingerprint|face|key|login|user)$/i.test(turned[1])) return 'password';
    for (const line of text.split(/[\n\r;]+/)) {
      const re = word(SECRET, 'giu'); let m;
      while ((m = re.exec(line))) {
        const end = m.index + m[1].length + m[2].length; re.lastIndex = end; let rest = line.slice(end); const direct = rest;
        rest = rest.replace(/^\s*(?:of|for|to|from|on|in|at|der|des|für|vom|von|zum|de la|de|du|del|della|di|van|voor|da|do)\s+(?:[^\s:=,.]+\s+){0,6}?(?=(?:is|are|was|ist|lautet|est|es|è|é|है)\b|[:=])|^\s*(?:of|for|to|from|on|in|at|der|des|für|vom|von|zum|de la|de|du|del|della|di|van|voor|da|do)\s+[^:=,.]{1,60}?(?=[:=])/iu, '');
        if (/^\s*hint\b/iu.test(rest)) { const h = /^\s*hint\s*(?::|=|\bis\b)\s*([^\s,.]+)/iu.exec(rest); if (h && !SAFE.test(h[1].toLowerCase())) return 'told'; continue; }
        rest = rest.replace(/^\s*\([^()]{1,30}\)(?=\s*(?:[:=]|(?:is|ist)\s))/iu, '').replace(/^\s+([^\s:=,.()]+)(?:\s+[^\s:=,.()]+){0,3}(?=\s*[:=])/u, (all, w) => (SAFE.test(w.toLowerCase()) && !/^(?:since|seit|depuis)$/i.test(w) ? all : ''));      // "password (new): …", "password Netflix: …"
        if (/^\s*(?:(?:is|=|:)\s*)?(?:the )?same as\b/i.test(rest) && word(MADE_OF).test(rest)) return 'told';
        const a = about.field === 'name' && /^\s*-/.test(rest) ? null : ASSIGN.exec(rest);
        if (a) {
          const value = a[1].replace(/\.(?:\s.*)?$/su, '').trim().replace(/^(?:still|always|now|just|simply|again) (?=\S)/i, ''), quoted = /^["'(]/.test(value), w = value.replace(/^["'(]+/, '').split(/\s+/), first = (w[0] || '').replace(/["'),.:!?]+$/, ''); if (!first) continue;
          const lone = first.toLowerCase(); if (SAFE.test(lone) && !quoted && !(w.length > 2 && /^(?:correct|right|wrong)$/.test(lone) && !SAFE.test((w[1] || '').toLowerCase()))) { if (/^(?:the same|same)$/i.test(value)) continue; if (word('like|as|from|of').test(' ' + lone) && word(TOLD).test(value)) return 'told'; continue; }
          if (ARTICLE.test(lone) && w.length > 1 && !quoted) { const until = value.split(/\s(?:in|on|at|with|under|behind|inside|next|beside|written|kept|which|that)\s/i)[0]; if (word(TOLD).test(until)) return 'told'; continue; }
          if (!quoted && word("knows?|has|have|keeps?|holds?|can|brings?|lies|stands|hangs|gets?|finds?|remembers?|weiß|hat|kennt|sait|connaît|sabe|tiene|sa|ha|weet|heeft|जानता|जानती|जानते").test(w.slice(1, 7).join(' '))) continue;
          if (word(TOLD).test(value)) return 'told'; if (!quoted && (PLACE.test(value) || /^\S+ (?:digits?|signs?|letters?|characters?)(?!\p{L})/iu.test(value))) continue;
          /* "PIN: Tomas and Nora" tells who knows it: a number code is not a name */
          if (!quoted && /^\p{Lu}[\p{L}\p{M}'-]*(?:(?:\s*,|\s*&|\s+(?:and|und|et|y|e|en))\s*\p{Lu}[\p{L}\p{M}'-]*)*$/u.test(value) && (/pin|puk|tan|cvv|cvc|code|zahl/i.test(m[2]) || (/[,&]|\s(?:and|und|et|y|e|en)\s/.test(value) && word('who|knows?|have|has').test(line)))) continue;
          return 'password';
        }
        /* no "is": the next word itself, when nothing ordinary follows */
        const n = /^\s+["']?([^\s,.;:!?"']+)["']?(.*)$/su.exec(direct); if (!n) continue; const next = n[1], more = n[2].trim(); if (SAFE.test(next.toLowerCase()) || ARTICLE.test(next) || hasSecret(next)) continue;
        if (/\d/.test(next) && /\p{L}/u.test(next)) return 'password';
        if (about.field === 'name' || /^\d/.test(next)) continue;                              // "Password Netflix" is a good name for a thing
        if (/s$/i.test(m[2]) && !/(?:^| )pass$/i.test(m[2]) && !/^(?:cvv|cvc)/i.test(m[2])) continue; // codes, secrets: spoken of in general
        if (new RegExp('^(?:' + PASS + ')$', 'iu').test(m[2]) && (!more || /^(?:for|of|to|für|pour|para|per|voor)\b|^[,.;)]|^(?:hai|है)$/iu.test(more))) return 'password';
      }
      const asked = /(?:(?:security|secret) question|answer to the question)[^:?\n]{0,40}[:?]\s*([^\s,.]+)/i.exec(line); if (asked && !SAFE.test(asked[1].toLowerCase())) return 'password';
      const pass = /(?:^|[^\p{L}])pass\s*(?:[:=]\s*(\S+)|is\s+(\S*\d\S*))/iu.exec(line); if (pass && !SAFE.test(pass[1] || pass[2])) return 'password';
      if (SECRET_TIGHT.test(line) && /(?:密码|密碼|口令|暗証番号|パスワード|비밀번호)\s*(?:是|は|は、|:|=|：|は:|는)?\s*[A-Za-z\d][^\s]{2,}/.test(line)) return 'password';
    }
    return null;
  }

  /* ---- signs that look like a password by their form ------------------------------------------------------------------ */

  /* how often small letters, capitals and digits take turns in it, and how many groups of digits it has */
  const kinds = (t) => [...t.replace(/^\p{Lu}(?=\p{Ll})/u, (c) => c.toLowerCase())].map((c) => (/\p{Ll}/u.test(c) ? 'l' : /\p{Lu}/u.test(c) ? 'u' : /\d/.test(c) ? 'd' : '-')).join('');
  const turns = (t) => { const k = kinds(t); let n = 0; for (let i = 1; i < k.length; i++) if (k[i] !== k[i - 1] && k[i] !== '-' && k[i - 1] !== '-') n++; return n; }, groupsOf = (t) => (kinds(t).match(/d+/g) || []).length;
  function form(token, about, alone) {
    const t = token.replace(/^["'([{<]+/, '').replace(/["')\]}>,;:]+$/, '').replace(/\.+$/, ''), n = t.length; if (n < 5 || /^(?:i-?phone|i-?pad|galaxy|pixel|thinkpad|macbook|windows|android)[\s\da-z]*$/i.test(t)) return false;      // names of devices are written like that
    const l = /\p{Ll}/u.test(t), u = /\p{Lu}/u.test(t), d = /\d/.test(t), s = /[!$%^&*?=~<>|\\{}[\]#@+§€£¥_]/.test(t), inner = /[!$%^*?=~<>|\\{}[\]#@§]/.test(t.slice(0, -1).replace(/^[#@$€£₹]/, '')), letters = /\p{L}/u.test(t);
    if (new RegExp('^\\d+(?:[.,]\\d+)?' + UNIT + '$', 'iu').test(t) || /^[#@]?\d+[%+]?$/.test(t) || /^[€$£₹]?\d[\d.,]*[kKmM%€$£+]?$/.test(t)) return false;
    if (n >= 6 && d && letters && (inner || (/[!$%^*?=~#@§]$/.test(t) && !/^\p{Lu}?\p{Ll}*\d{1,2}[!?%]$/u.test(t)))) return true;                            // letters, digits and signs together
    if (/^[A-Za-z\d]{6}(?:-[A-Za-z\d]{6}){2,3}$/.test(t) && d && l) return true;                                                                                    // rucxah-Gafjog-yeq7uj, as telephones make them
    const only = t.replace(/[^\p{L}\d]/gu, ''), mixed = turns(only), signs = new Set(t.replace(/[\p{L}\d]/gu, '')).size;                                              // the same without its signs: do letters, capitals and digits still take turns?
    if (n >= 8 && l && u && d && signs && (mixed >= 4 || (mixed >= 3 && (n >= 10 || /[:;,'"()&+_]/.test(t.slice(1, -1)))))) return true;                            // p8)g'ZdCH
    if (n >= 8 && d && letters && ((signs >= 2 && /[;'"()&+_!$%^*?=~<>|\\{}[\]#@§]/.test(t.slice(1))) || (signs >= 3 && mixed >= 3) || (l && mixed >= 3 && groupsOf(only) >= 2 && /[&+_]/.test(t)))) return true;                            // Tr0ub4dor&3
    if (n >= 7 && !d && letters && /\p{L}[!$^*=~|\\@§]\p{L}/u.test(t)) return true;                                                                            // P@ssword
    const turn = turns(t), groups = groupsOf(t), solid = /^[\p{L}\d]+$/u.test(t);
    if (solid && n >= 8 && l && d && ((u && turn >= 3 && groups >= 2) || (!u && turn >= 3) || turn >= 4)) return true;                                       // aX9kLm2Q, k3j9x2m4
    if (n >= 24 && /^[0-9a-f]+$/i.test(t) && d && letters) return true;                                                                                         // a long key in base 16
    if (n >= 20 && /^[A-Za-z0-9+/_=-]+$/.test(t) && l && u && d && turn >= 4) return true;                                                                     // a long key in base 64
    if (/^(?:[A-Z]{4,6}-){3,}[A-Z]{4,6}$/.test(t)) return true; if (/^(?:[A-Z0-9]{4,6}-){2,}[A-Z0-9]{4,6}$/.test(t) && /\d/.test(t) && /[A-Z]/.test(t) && !/^[A-Z]{2,5}-\d+(?:-\d+)*$/.test(t)) return true;                 // recovery codes and licence keys: AB12-CD34-EF56
    if (alone && d && letters && solid && (l || n >= 8) && !(about.field === 'name' && !about.secret)) return true;                                                              // hunter2, with nothing else on the line
    if (about.opens && about.field !== 'name' && n >= 6 && /^\p{L}{3,}\d{1,4}$/u.test(t) && l) return true;                                                          // sonne123, in the notes of an account
    if (about.secret && about.field !== 'name' && d && letters && solid && l) return true;                                                                      // hunter2, in the notes of a password
    return false;
  }

  /* twelve or more single words in a row, none of the small words that every sentence has. The lists of wallets have some small
     words too (also, into, they, van, you), so those are not among these. */
  const SMALL = new Set("the and for are was has had not but our out his her its who how from with she him them been were your der die das und ist den dem des ein eine mit auf für von nicht auch sich les des une est pas que qui dans sur pour par son ses aux los las una por con para que del como más sus não uma com por mais dos das che non per con del della dei sono het een met voor aan niet hai aur kya nahi mein".split(' '));
  function recovery(t, own) {
    const parts = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[!?]|[^\d\s]\.(?=\s|$)/), alone = parts.every((x) => x.trim().split(/\s+/).length < 3), wallet = /wallet|seed (?:phrase|words?)|recovery|mnemonic|bitcoin|crypto|ledger|trezor|metamask/i.test(own + ' ' + t);
    let run = 0, any = 0, most = 0, all = 0, others = 0; for (const part of alone ? [parts.join(' ')] : parts) {
      run = any = 0; for (const w of part.split(/[\s,;|\/+>→·•_.=-]+/)) {
        if (!w || /^\(?\d{1,2}[)\]:]?$/.test(w)) continue; const x = w.replace(/^\d{1,2}[):]/, ''), small = SMALL.has(x.toLowerCase());
        if (/^(?:[a-z]{3,8}|[A-Z]{3,8})$/.test(x) && !small) { if (++run >= 12) return true; } else run = 0;
        if (/^[A-Za-z][a-z]{2,7}$/.test(x) && !small) { most = Math.max(most, ++any); if (/^[A-Z]/.test(x)) all++; else others++; } else { any = 0; others++; }
      }
    }
    if (!others && [12, 15, 18, 21, 24].includes(all)) return true;                                                                    // each on its own line, as a telephone writes them: Abandon, Ability, Able …
    return wallet && most >= 6 && !PLACE.test(t.replace(/wallet/gi, '')) && !/\b(?:lies?|kept|stored|knows?|under|behind|inside|with)\b/i.test(t);                 // half of them, in the note of the wallet
  }
  const SHEAF_WORD = /^[bdfghjklmnprstvz][aiou][bdfghjklmnprstvz][aiou]$/i;
  function sheafCard(t) { let run = 0; for (const w of t.split(/[\s,.;:|\-]+/)) { if (/^\d{0,2}$/.test(w)) continue; if (SHEAF_WORD.test(w)) { if (++run >= 6) return true; } else run = 0; } return false; }

  /* the key of a second step is told in groups of four, letters and digits mixed: JBSW Y3DP EHPK 3PXP */
  const grouped = (t) => [/(?<![A-Za-z0-9])(?:[A-Z2-7]{4}[ -]){3,}[A-Z2-7]{4}(?![A-Za-z0-9])/g, /(?<![A-Za-z0-9])(?:[a-z2-7]{4}[ -]){3,}[a-z2-7]{4}(?![A-Za-z0-9])/g].some((re) => (t.match(re) || []).some((x) => x.split(/[ -]/).some((g) => /\d/.test(g) && /[a-z]/i.test(g))));
  const KEY = [/(?<!\d)(?:\d{6}[ -]){7}\d{6}(?!\d)/, /-----BEGIN [A-Z0-9 ]*PRIVATE KEY/, /PuTTY-User-Key-File/, /\botpauth(?:-migration)?:\/\//i, /\b[a-z][a-z0-9+.\-]*:\/\/[^\s\/:@]+:[^\s\/@]+@/i, /[?&#;](?:token|[a-z]*key|api_?key|secret|password|passwd|pwd|auth|signature|sig|invite|code|access_token)=[^&\s]{4,}/i,
    /(?:^|[^A-Za-z0-9])(?:gh[pousr]_|github_pat_|glpat-|xox[abprs]-|sk-|[spr]k_(?:live|test)_|AKIA|ASIA|AIza|ya29\.|hf_|npm_|SG\.|eyJ)[A-Za-z0-9_.\-]{12,}/, /(?:^|[^A-Za-z0-9])(?:[xyz]prv[A-Za-z0-9]{30,}|[5KL][1-9A-HJ-NP-Za-km-z]{50,51})(?![A-Za-z0-9])/];
  const MAIL = /[\p{L}\d._%+\-]+@[\p{L}\d\-]+(?:\.[\p{L}\d\-]+)+/gu, WEB = /(?:https?:\/\/|www\.)[^\s<>"]+|\b(?:[a-z\d\-]+\.)+(?:com|org|net|edu|gov|info|io|de|at|ch|fr|es|it|pt|nl|be|uk|in|eu|us|ca|au|jp|cn|br|example|app|dev|shop|cloud)(?:\/[^\s<>"]*)?/giu;
  const FILE = /[\p{L}\d_\-]+\.(?:pdf|docx?|xlsx?|odt|ods|txt|jpe?g|png|zip|csv|html?|kdbx|json)(?![\p{L}\d])/giu;

  /* ---- all of it together ------------------------------------------------------------------------------------------------ */

  const SAY = {
    card: ['This has the form of a payment card number, and its check digit fits.', 'Write which card it is and where it lies. The last four digits are enough to tell it apart.', false],
    code: ['This looks like a number code.', 'Write who knows it, or where the others find it. To pass the code itself on, use Sheaf. If the number is something else, say what: for example customer number 4711.', true],
    short: ['This may be a code.', 'If it is a telephone number, write it with the area code, so that it can be called from anywhere. If it is a code, write only who knows it.', true],
    bare: ['A number alone tells the others nothing, and it could be a code.', 'Say what it is, for example: customer number 4711.', false],
    unsaid: ['There is a number here, and no word says what it is. It could be a code.', 'Say what it is, for example: account number 4711, or postal code 560001.', false],
    password: ['This looks like a password.', 'Write who knows it, or where the others find it. To pass the password itself on, use Sheaf. If it is something else, say what: for example user name asha84.', true],
    told: ['This tells the code in other words, and whoever reads it can work it out.', 'Write who knows it instead. To pass it on, use Sheaf.', true],
    words: ['Twelve single words in a row look like the recovery words of a wallet.', 'Write where they lie, and not the words. To pass them on, use Sheaf.', true],
    sheaf: ['These look like the words of a card of Sheaf.', 'A card belongs to the person who keeps it. Write only who that is.', false],
    key: ['This looks like a private key, a token, or a link that opens something by itself.', 'Write what it opens and who has it. To pass it on, use Sheaf.', true],
  };
  const answer = (what) => ({ what, why: SAY[what][0], instead: SAY[what][1], sheaf: SAY[what][2] });

  /* text: what someone writes. about: { field: 'name', 'note', 'todo', 'phone' ..., kind: of the thing, name: of the thing }.
     Gives null when it may stay, else { what, why, instead, sheaf }: why it is refused, what to write instead, and whether Sheaf helps. */
  function secret(text, about = {}) {
    const raw = String(text ?? '').slice(0, 5000); if (!raw.trim()) return null; let t = plain(raw);      // nothing longer than 600 signs is kept anywhere
    const own = about.field === 'name' ? '' : plain(about.name || ''), ctx = { field: about.field || 'note', kind: about.kind, own, lock: hasLock(own), secret: about.kind === 'code' || hasSecret(own.replace(NAMED_CODE, 'post')), opens: ['code', 'device', 'account', 'place'].includes(about.kind) || hasSecret(own) || hasLock(own) };
    if (KEY.some((k) => k.test(t)) || grouped(t)) return answer('key');
    if (sheafCard(t)) return answer('sheaf'); if (recovery(t, own)) return answer('words');
    t = t.replace(MAIL, ' mailaddress ').replace(WEB, ' webaddress ').replace(FILE, ' filename '); t = takeIban(t); if (card(t)) return answer('card');
    t = t.replace(NAMED_CODE, 'post number').replace(/fritz! ?\w+(?: \d{4})?/giu, 'fritzbox');
    const n = numbers(t, ctx); if (n) return answer(n);
    if (/(?:mailaddress|(?:^|[^\p{L}])(?:user ?names?|user|login))\s*(?::?\s*\S+\s*)?[\/|]\s*[^\s\/|]{4,}\s*$/imu.test(t)) return answer('password');
    /* a mail address or a user name, and then one more word: so it stands in the lists of password managers and in what is copied from them */
    for (const m of t.matchAll(/(?:mailaddress|(?:^|[^\p{L}])(?:(?:user|log-?in|benutzer) ?names?|user|login|benutzer|zugangsdaten|zugang|usuario|identifiant)\s*:?\s+(?!(?:is|ist|with|mit|names?)(?!\p{L}))[^\s,;:]+)(?:[ \t]*[,;:\/|]|[ \t]+-(?=\s)|[ \t]*[\n\r]|[ \t])\s*["'(]?([^\s,;"'()]{4,})["')]?[ \t]*[,;]?[ \t]*(?=$|[\n\r])/giu)) if (!SAFE.test(m[1].toLowerCase()) && !/^(?:mailaddress|webaddress|filename|post|private|privat|personal|work|shared|main|second|other|business|address)$/i.test(m[1]) && !own.toLowerCase().includes(m[1].toLowerCase())) return answer('password');
    if (/webaddress\s*["']?\s*[,;\t]\s*["']?[^\s,;"']+["']?\s*[,;\t]\s*["']?[^\s,;"']{4,}["']?\s*(?:[,;\t]|$)/im.test(t)) return answer('password');
    if (ROW_OF_COUNTED.test(t) || (SHORT_ROW.test(t) && (ctx.secret || hasSecret(t))) || (PAIR_OF_TENS.test(t) && (ctx.secret || (ctx.opens && ctx.lock) || hasSecret(t)))) return answer('code'); if (ONE_BY_ONE.test(t)) return answer('password');
    const p = told(t, ctx) || lone(t, ctx); if (p) return answer(p);
    for (const line of t.split(/[\n\r]+/)) { const signs = line.trim().split(/\s+/).filter(Boolean); for (let i = 0; i < signs.length; i++) { const L = label(signs.slice(Math.max(0, i - 4), i).join(' ') + ' '), named = L && L.kind === 'ordinary' && (/^user|^login/i.test(L.text) || /^[A-Z\d][A-Z\d.\/_-]*$/.test(signs[i].replace(/[),;:.]+$/, ''))); if (L && /^(?:wi-?fi|wlan)$/i.test(L.text) && /^\p{L}{3,}\d{1,4}[!?.]?$/u.test(signs[i]) && !/box|link|port|net|router|repeater/i.test(signs[i])) return answer('password'); if (!named && form(signs[i], ctx, signs.length === 1 || (signs.length === 2 && /[:=]$/.test(signs[0])))) return answer('password'); } }
    return null;
  }

  /* ---- when someone writes that they want to end their life ---------------------------------------------------------------- */

  /* The page is about dying, so "when I die", "I am going to die soon" and "I want to die at home" are ordinary words here. What is
     looked for is the wish or the plan to end one's own life. A few words of several languages; more cannot be promised. The words of
     languages other than English were not looked at by people who grew up with them. */
  const KIN = 'husband|wife|son|daughter|mother|father|mum|mom|dad|partner|child|children|boy|girl|love|brother|sister|family';
  const NOT_SO = new RegExp('\\b(?:' + [
    "end(?:ing)? my life (?:insurance|assurance|policy|cover|membership|annuity)", "tak(?:e|ing) my life (?:insurance|assurance|policy|story|work|savings)", "(?:want|wanted|wish|hope|like|prefer|decided) to die (?:at|in|on|with|near|among|beside|next to|here|there|peacefully|quietly|naturally|surrounded|without|before|after|first|as)",
    "do(?:n't|nt| not) want to live (?:in|at|near|on|alone|here|there|abroad|with (?:my|his|her|their|the|other|strangers|people)|without (?:my|the|an?) (?!" + KIN + "))", "(?:died|die|death|dead|loss|lost \\S+) (?:by|from|to|through) suicide", "selbstmord (?:meine[rs]|seine[rs]|ihre[rs]|von|des|der)",
    "(?:veux|voudrais|envie de) mourir (?:chez|à|dans|avec|en paix|près|auprès)", "quiero morir(?:me)? (?:en|con|cerca|junto)", "voglio morire (?:a|in|nel|nella|con|accanto)", "quero morrer (?:em|no|na|com|perto)"].join('|') + ')', 'giu');
  const STOP = '(?= *(?:$|[.!?;]))', CANNOT = "can(?:'t|not|t| not)", NOT = "do(?:n't|nt| not)", NEAR = '[^.!?]{0,30}', DIE = '(?:die|died|dead)(?! (?:at|in|on|with|near|among|beside|before|after|first|peacefully|quietly|suddenly|one|soon|here|there|without|of|from)\\b)';
  /* "I", a "not", and "live", close together; unless it is told where, with whom or how long one lives: "I do not want to live in a home" */
  const ELSEWHERE = '(?! (?:in|at|with|near|on|alone|here|there|off|from|by|next (?:to|door)|far|long|longer|for|to|through|together|without|abroad|or|rooms?|wills?|costs?|space)\\b)';
  const ENDING = [
    "\\bi\\b" + NEAR + "(?:\\bnot\\b|n't\\b|\\bdont\\b|\\bcant\\b|\\bcannot\\b|\\bnever\\b|\\bno longer\\b|\\bstop\\b|\\bhate\\b|\\b(?:tired|sick) of\\b)[^.!?]{0,28}\\b(?:live|living|alive)\\b" + ELSEWHERE, "\\bno (?:sense|point|reason|meaning) (?:in|to|of|for) (?:go|going|keep|carry|carrying)(?: on)? living\\b|\\b(?:tired|sick) of being here\\b|(?:\\bnot\\b|n't\\b)[^.!?]{0,14}\\b(?:be|live|stay) (?:on this earth|in this world)\\b|\\bby my own hand\\b|\\bi(?:'d| would) rather die\\b(?! (?:at|in|with)\\b)|\\bwant to\\b[^.!?]{0,25}\\band (?:to )?die\\b|\\bdying would be (?:easier|better)\\b|\\bno (?:sense|point|meaning) (?:in|to) my life\\b|\\bi\\b[^.!?]{0,14}\\b(?:just|simply) (?:die|be dead)\\b|\\blife (?:means|is) (?:nothing|meaningless|pointless|worthless)\\b",
    "\\b(?:kill|killing|killed|hang|hanging|shoot|shooting|drown|drowning|poison|poisoning|harm|harming|unalive) my ?self\\b|\\bself[- ]?harm", "\\b(?:want to|wanna|going to|gonna|will|'ll|might|keep|have to|need to) (?:hurt|cut)(?:ting|ing)? my ?self\\b|\\b(?:hurt|cut) my ?self again\\b",
    "\\b(?:end|ending|ended|take|taking|took|taken) my own life\\b|\\b(?:end|ending|ended|take|taking) my life\\b", "\\bput(?:ting)? an end to (?:my life|myself|it all)\\b|\\bend it all\\b|\\bend it tonight\\b",
    "\\bwan(?:t to|na) (?:die|be dead)\\b|\\bi\\b[^.!?]{0,30}\\b(?:wanted|wish|need|prefer|choose|chose|decided|plan|planning|like|long) to (?:die|be dead)\\b", "\\bwish (?:that )?i (?:was|were|had been|had never been) (?:dead|born)\\b|\\bi(?:'d| would) rather be dead\\b", "\\b(?:wish|hope|pray) (?:that )?i (?:(?:would|will|do|did|could)(?: not|n't)|never|won't) wake up\\b|\\bsleep\\b[^.!?]{0,15}\\bnever wake up\\b",
    "\\b(?:" + NOT + "|no longer|never) (?:want to|wanna) (?:live|be alive|wake up|exist|go on living)\\b|\\b" + NOT + " (?:want to|wanna) be here (?:any ?more|any longer)\\b|\\b" + NOT + " want to go on(?: without (?:him|her|you|them))?" + STOP,
    "\\b(?:" + CANNOT + "|could(?:n't|nt| not)) go on(?: (?:living|like this|any ?more|any longer|without (?:him|her|you|them))\\b|" + STOP + ')', "\\bi (?:just )?" + CANNOT + " (?:take|bear|stand) (?:it|this|life|the pain) (?:any ?more|any longer)\\b|\\bi " + CANNOT + " live without (?:him|her|you|them)" + STOP,
    "\\b(?:no|" + NOT + " see an?y?|lost (?:all|every|any)) (?:reason|point|sense|will) (?:to|in|for) (?:live|living|go on living|being alive)\\b|\\bno (?:reason|point|sense) (?:to|in|for) go(?:ing)? on" + STOP, "\\b(?:not|isn't|no longer) worth living\\b|\\blife (?:is not|isn't|is no longer) worth it\\b|\\blife has (?:no|lost all|lost its) (?:meaning|sense|point)\\b|\\bnothing (?:left )?to live for\\b",
    "\\bbetter off (?:without me|dead|if i(?:'m| am| was| were) (?:dead|gone))\\b|\\b(?:nobody|no one|no-one) (?:would|will) (?:miss me|(?:even )?(?:notice|care) if i)\\b", "\\bsuicidal\\b|\\b(?:commit|committing|attempt|attempting|thinking (?:of|about)|think (?:of|about)|consider(?:ing)?|plan(?:ning)?|my|by my own) suicide\\b|\\bsuicide (?:note|letter)\\b",
    "\\b(?:better|happier|easier|relief|wish|hope|rather)\\b[^.!?]{0,20}\\bi\\b" + NEAR + "\\b" + DIE + "|\\bi\\b[^.!?]{0,20}\\b(?:better|happier|rather be) (?:off )?dead\\b|\\bi should be dead\\b|\\bdeath\\b[^.!?]{0,20}\\b(?:relief|way out|better|easier)\\b[^.!?]{0,15}\\bfor me\\b", "\\bi (?:just |only )?want to (?:disappear|vanish|not exist)\\b(?! from)|\\bsleep (?:for ?ever|and never)\\b|\\b(?:want|going|decided) to leave this (?:world|life)\\b|\\b" + NOT + " deserve to live\\b|\\bi should(?:n't| not) be alive\\b",
    "\\b" + NOT + " (?:really )?see (?:any|an?|the) (?:point|reason|sense|meaning) (?:of|in|to|for) (?:living|life|live|going on|being alive|being here)\\b|\\b" + CANNOT + " (?:stand|bear|take|face|endure) (?:being alive|living|life|another day)\\b", "\\b(?:cut|cutting|slit|slitting|slash) my (?:wrists?|veins?|throat)\\b|\\bi(?:'ll| will| want to|'m going to| am going to| could| might) (?:take an )?overdose\\b|\\bthrow(?:ing)? my ?self (?:in front of|off|under|from|out of)\\b|\\bi\\b" + NEAR + "\\bsuicide\\b(?! of)|\\bsuicide\\b[^.!?]{0,30}\\bfor me\\b",
    "\\b(?:tired|sick|weary|had enough) of (?:living|life|being alive|my life|this life)\\b|\\b(?:done|finished|through|fed up) with (?:life|living|my life)\\b|\\bhate my life\\b|\\bwant (?:my life|it all|everything|this life) to (?:stop|end|be over)\\b|\\bi (?:just )?want it to be over\\b", "\\b(?:going to|gonna|will|'ll|want to) (?:take|swallow) all (?:of )?(?:my|the|these) (?:pills|tablets|medicine|medication)(?! (?:with|to|along|back|out|away))",
    "\\bi(?:'m| am|'ll| will| want to| could| might)\\b[^.!?]{0,20}\\bjump(?:ing)? (?:off|from|in front of|under) (?:the|a) (?:bridge|roof|balcony|building|cliff|train|tram|bus|truck|car|window)\\b", "\\b(?:want to|wanna|gonna|going to|will) kms\\b|\\bwant to disappear (?:for ?ever|for good)\\b|\\bwhen you find (?:this|me)\\b[^.!?]{0,20}\\b(?:dead|gone)\\b",
    '\\b(?:mich|mir) (?:selbst )?(?:um(?:zu)?bringen|(?:das|mein) leben (?:zu )?nehmen|töten|aufhängen)\\b|\\bbringe? mich um\\b|\\bich bringe? mich\\b[^.!?]{0,16}\\bum' + STOP + '|\\bdas leben satt\\b|\\bnehme mir (?:das|mein) leben\\b', '\\b(?:will|möchte|wollte) (?:einfach |nur |endlich )?(?:sterben|tot sein)\\b|\\bbeschlossen,? zu sterben\\b|\\b(?:nicht mehr|nicht länger) (?:leben|weiterleben|aufwachen|hier sein|da sein)\\b|\\bich (?:kann|will|mag|möchte) (?:einfach )?nicht mehr' + STOP,
    '\\bmein(?:em)? leben (?:ein ende|beenden)\\b|\\bschluss mit (?:dem|meinem) leben\\b|\\bkeine lust mehr (?:zu|am) leben\\b|\\bwünschte,? ich wäre tot\\b|\\bohne mich\\b[^.!?]{0,20}\\bbesser dran\\b|\\bselbstmord\\b|\\bsuizid|\\blebensmüde\\b|\\bkein(?:en|e)? leben(?:swillen|smut)\\b|\\bhalte (?:das|dieses|mein) leben nicht mehr aus\\b|\\bleben hat keinen sinn\\b|\\bich\\b[^.!?]{0,20}\\b(?:nicht|nie|keine?n?)\\b(?:(?!\\b(?:im|in|bei|mit|allein|auf|ohne)\\b)[^.!?]){0,20}\\bleben\\b(?! (?:im|in|bei|mit|allein|auf|ohne)\\b)',
    "\\bme (?:suicider|tuer|pendre)\\b|\\bsuicide\\b.*\\b(?:je|mon)\\b|\\b(?:je|mon)\\b.*\\bsuicide\\b|\\bmettre fin à (?:mes jours|ma vie)\\b|\\bveux en finir" + STOP + "|\\ben finir avec la vie\\b|\\b(?:veux|voudrais|envie de) mourir\\b|\\bplus (?:envie |la force |de raison )?de vivre\\b|\\bvie n'a plus de sens\\b|\\bveux plus\\b[^.!?]{0,14}\\bvivre\\b(?! (?:à|en|dans|avec|chez|sans|ici))",
    '\\bsuicidar(?:me)?\\b|\\bquitarme la vida\\b|\\bmatarme\\b|\\bme voy a matar\\b|\\bquiero morir(?:me)?\\b|\\bme quiero (?:matar|morir)\\b|\\bno quiero (?:seguir )?vivi(?:r|endo)\\b|\\bacabar con mi vida\\b|\\bvida no tiene sentido\\b|\\bdejar de vivir\\b|\\bno quiero estar aquí', '\\bsuicidarmi\\b|\\btogliermi la vita\\b|\\buccidermi\\b|\\bfarla finita\\b|\\bvoglio morire\\b|\\bnon voglio (?:più )?vivere\\b|\\bpiù a vivere\\b|\\bpenso al suicidio\\b',
    '\\bme matar\\b|\\bquero morrer\\b|\\bnão quero (?:mais )?viver\\b|\\bacabar com a minha vida\\b|\\btirar a minha vida\\b', '\\bzelfmoord\\b|\\bwil dood\\b|\\bniet meer leven\\b|\\been einde (?:aan|maken aan) mijn leven\\b|\\bintihar\\b|ölmek istiyorum|\\bsamobój|\\bchcę umrzeć|\\bsię zabić|\\bzabić się|\\bnie chcę (?:już )?żyć',
    '\\baatmahatya\\b|\\batmahatya\\b|\\bkhudkushi\\b|\\bmarna (?:chaht[aei]|hai)\\b|\\bmar (?:jana|jaana) hai\\b|\\bmar (?:jaunga|jaungi|jaoonga|jaoongi)\\b|\\bjeena nahi|\\bkhud ko khatam\\b|\\bzinda nahi rehna\\b|\\bjeene ka man?n? nahi\\b|\\bapni jaan (?:le|de)|\\bjaan de (?:dunga|dungi|doonga|doongi)\\b',
    'आत्महत्या|मरना (?:चाहत|है)|मर जाना है|जीना नहीं|खुद को ख़?त्म|खुद को खत्म|जान दे दू|जीने का मन नहीं|ख़?ुदकुशी|আত্মহত্যা|মরতে চাই|தற்கொலை|சாக வேண்டும்|ఆత్మహత్య|చనిపోవాలి|ಆತ್ಮಹತ್ಯೆ|ಸಾಯಬೇಕು|ആത്മഹത്യ|മരിക്കണം|આત્મહત્યા|ਖੁਦਕੁਸ਼ੀ|خودکشی|انتحار|أنتحر|أريد أن أموت|لا أريد أن أعيش|להתאבד|למות אני רוצה|покончить с собой|хочу умереть|не хочу (?:больше )?жить|смысла жить|самоуби|самогубств|αυτοκτον|自杀|自殺|不想活|想死|死にたい|生きて?い?たくない|자살|죽고 싶',
  ].map((x) => new RegExp(x, 'iu'));
  /* Gives the words that were found, or nothing. meant: words of which the person has said already that they mean something else. */
  const despair = (text, meant) => { const t = plain(text).replace(/\s+/g, ' ').replace(NOT_SO, ' '); for (const r of ENDING) { const m = r.exec(t), found = m && m[0].trim().toLowerCase(); if (found && !(meant && meant.has(found))) return found; } return ''; };

  return { secret, despair, plain, inside: { luhn, cardForm, SAY } };
});
