/* kp-core.js: the KP Paddhati chart, without any page. Needs engine.js loaded first (which needs eph.js), in a browser or in Node.
   Gives one object per chart: sidereal planets (true node), Placidus cusps, Chalit bhava of each graha, sign/star/sub/sub-sub lords,
   the houses each graha signifies (Kundli Soft's rules), Vimshottari dasha from the Moon or any point, and the KP reading of a period
   lord for a life event. Everything here was checked against Kundli Soft; see HANDOFF.md for the rules in words. */
(function (root) {
  "use strict";
  const KP = root.KP, mod = KP.mod;
  const SEVEN = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"], NINE = SEVEN.concat(["Rahu", "Ketu"]);
  const ASP = { Mars: [4, 7, 8], Jupiter: [5, 7, 9], Saturn: [3, 7, 10] };   // special aspects counted by sign; every other graha aspects the 7th

  /* utcMs: the birth moment in UTC milliseconds. lat north +, lon east +. key: "ks" (Kundli Soft default), "kp" or "lahiri".
     horary: 1 to 249 for a KP horary chart, or null. from: "Moon" (default), any of the nine grahas, or "H1".."H12" for a cusp. */
  function chart(utcMs, lat, lon, opt) {
    opt = opt || {};
    const key = opt.key || "ks";
    if (!KP.inRange(utcMs)) throw new Error("Dates from 1800 to 2100 are covered.");
    const pl = KP.planets(utcMs, key);
    const c = opt.horary ? KP.horary(utcMs, lat, lon, key, opt.horary) : KP.cusps(utcMs, lat, lon, key);
    const C = { utcMs, lat, lon, key, ayanamsha: KP.ayan(KP.times(utcMs).tt, key), pl, cusps: c, bhava: {}, sign: {}, lords: {}, cuspLords: [] };
    for (const p of KP.PL) { C.bhava[p] = KP.houseOf(pl[p].lon, c); C.sign[p] = Math.floor(pl[p].lon / 30); C.lords[p] = KP.lords(pl[p].lon); }
    for (let h = 1; h <= 12; h++) C.cuspLords[h] = KP.lords(c[h]);
    C.lagnaSign = Math.floor(c[1] / 30);
    /* sign-chart (rashi) house of a graha, counted from the lagna sign */
    C.rashiHouse = p => mod(C.sign[p] - C.lagnaSign, 12) + 1;

    /* houses a graha signifies:
       - every graha: the Chalit bhava it occupies;
       - the seven classical grahas also: every cusp whose sign they rule;
       - Rahu and Ketu also: the houses of their sign lord, and of every classical graha that joins them in a sign or aspects their sign.
       Only the nine grahas are used; Uranus, Neptune and Pluto are left out. */
    const own = p => { const o = []; for (let h = 1; h <= 12; h++) if (C.cuspLords[h].sign === p) o.push(h); return o; };
    const base = p => [...new Set([C.bhava[p], ...(SEVEN.includes(p) ? own(p) : [])])];
    C.why = {};
    C.houses = p => {
      if (p !== "Rahu" && p !== "Ketu") return base(p).sort((a, b) => a - b);
      const set = new Set(base(p)), sl = KP.SIGNL[C.sign[p]], by = [sl];
      for (const x of base(sl)) set.add(x);
      for (const q of SEVEN) {
        if (q === sl) continue;
        const on = C.sign[q] === C.sign[p] || (ASP[q] || [7]).some(n => mod(C.sign[q] + n - 1, 12) === C.sign[p]);
        if (on) { by.push(q); for (const x of base(q)) set.add(x); }
      }
      C.why[p] = by; return [...set].sort((a, b) => a - b);
    };
    /* the three rows of a Nadi Dashboard card: the graha, its star lord, its sub lord (for a cusp: its sign, star and sub lords) */
    C.card = p => [p, C.lords[p].star, C.lords[p].sub].map(x => ({ graha: x, houses: C.houses(x) }));
    C.cuspCard = h => [C.cuspLords[h].sign, C.cuspLords[h].star, C.cuspLords[h].sub].map(x => ({ graha: x, houses: C.houses(x) }));
    /* house frequency: how often each house appears over the nine traditional grahas' cards */
    C.frequency = () => { const f = {}; for (const p of NINE) for (const r of C.card(p)) for (const h of r.houses) f[h] = (f[h] || 0) + 1; return f; };

    const fh = /^H(\d+)$/.exec(opt.from || ""), fromLon = fh ? c[+fh[1]] : pl[NINE.includes(opt.from) ? opt.from : "Moon"].lon;
    C.dasha = KP.dasha(fromLon, utcMs);   // {md:[{l,a,b}], sub(period) -> the nine sub-periods}; a and b in UTC ms; years of 365.25 days
    C.running = t => { const out = []; let L = C.dasha.md; for (let d = 0; d < 3; d++) { const x = L.find(m => m.a <= t && t < m.b); if (!x) break; out.push(x); L = C.dasha.sub(x); } return out; };
    C.read = (p, ev, up) => readLord(C, p, ev, up);
    return C;
  }

  /* a life event: the houses that give it, and those against it. Only what the signification sheet names, or what the user types, counts as against */
  function event(goodHouses, against) { const tidy = L => [...new Set(L)].sort((a, b) => a - b), want = tidy(goodHouses); return { want, neg: tidy(against || []).filter(h => !want.includes(h)) }; }
  /* the houses in a row of the KP signification sheet (kp-events.json: [event, main house, houses and conditions]) */
  const housesOf = t => [...new Set((t.replace(/\([^)]*\)?/g, " ").split(/\bnot\b/i)[0].match(/\b\d{1,2}(?!\d|st\b|nd\b|rd\b|th\b)/g) || []).map(Number).filter(n => n >= 1 && n <= 12))];
  const againstOf = t => { const m = t.split(/\bnot\b/i).slice(1).join(" "); return (m.match(/\b\d{1,2}\b/g) || []).map(Number).filter(n => n >= 1 && n <= 12); };
  const sheetEvent = row => { const hs = housesOf(row[2]); return Object.assign(event(hs.length ? hs : [row[1]], againstOf(row[2])), { name: row[0], main: row[1], text: row[2] }); };

  /* KP reading of a period lord, by the owner's rule: it gives the event only when every number of the event is on its card, that is among
     the houses of the graha, its star lord and its sub lord together. The dasha is judged alone, the bhukti together
     with its dasha, the antar together with its dasha and bhukti: up holds the lords above the one asked about.
     k: 1 gives, 0 every number but also one against it, -1 against, null not every number */
  function readLord(C, p, ev, up) {
    const own = C.houses(p), st = C.houses(C.lords[p].star), sb = C.houses(C.lords[p].sub), team = [...(up || []), p].filter((x, i, L) => L.indexOf(x) === i), all = new Set(team.flatMap(q => [...C.houses(q), ...C.houses(C.lords[q].star), ...C.houses(C.lords[q].sub)])), wth = team.length > 1 ? ` (${team.join(", ")} together)` : ""; if (!ev) return { own, star: st, sub: sb, got: [], miss: [], k: null, say: "" };
    const got = ev.want.filter(h => all.has(h)), miss = ev.want.filter(h => !all.has(h)), no = ev.neg.filter(h => all.has(h)), full = ev.want.length > 0 && !miss.length, r = { own, star: st, sub: sb, got, miss }, l = L => L.length > 1 ? L.slice(0, -1).join(", ") + " and " + L[L.length - 1] : String(L[0]), is = L => L.length > 1 ? "are" : "is", end = q => Object.assign(q, { say: q.say + wth });
    if (full) return end(Object.assign(r, no.length ? { k: 0, say: `${l(got)} ${is(got)} present, but so ${is(no)} ${l(no)}, against it` } : { k: 1, say: `Gives: ${got.length > 1 ? "all of " : ""}${l(got)} ${is(got)} present` }));
    if (no.length) return end(Object.assign(r, { k: -1, say: `Against: ${l(no)} ${is(no)} present${miss.length ? `, and ${l(miss)} ${is(miss)} missing` : ""}` }));
    return end(Object.assign(r, { k: null, say: ev.want.length ? got.length ? `Not complete: ${l(miss)} ${is(miss)} missing` : "None of the numbers is present" : "No link to the event" }));
  }

  root.KPCORE = { chart, event, sheetEvent, housesOf, readLord, NINE, SEVEN };
})(typeof window !== "undefined" ? window : globalThis);
