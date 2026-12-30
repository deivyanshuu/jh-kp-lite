/* KP engine. Positions from the KPEPH series, fitted to the Swiss Ephemeris (with its JPL-based files) the way Kundli Soft calls it:
   planets at Terrestrial Time from UTC and leap seconds, house cusps at UT1, Placidus, true node, sidereal by a mean ayanamsha. */
(function (root) {
  "use strict";
  const R = Math.PI / 180, mod = (x, n) => ((x % n) + n) % n, E = root.KPEPH, DAY = 86400000;
  const raw = Uint8Array.from(atob(E.b), c => c.charCodeAt(0)); delete E.b;
  const Q = {}; for (const k in E.q) { const [off, seg, deg, n, w] = E.q[k], at = []; let o = off; for (const b of w) { at.push(o); o += b * n; } Q[k] = { seg, deg, n, w, at, i: -1, c: new Float64Array(deg + 1) }; }
  function coef(q, i) {
    if (q.i === i) return q.c; q.i = i;
    for (let k = 0; k <= q.deg; k++) { const w = q.w[k]; let p = q.at[k] + i * w, v = 0; for (let b = 0; b < w; b++) v += raw[p + b] * 2 ** (8 * b); if (v >= 2 ** (8 * w - 1)) v -= 2 ** (8 * w); q.c[k] = v / E.s; }
    return q.c;
  }
  function val(name, j) {
    const q = Q[name], i = Math.min(q.n - 1, Math.max(0, Math.floor((j - E.j0) / q.seg))), c = coef(q, i), x = 2 * (j - E.j0 - i * q.seg) / q.seg - 1; let b1 = 0, b2 = 0;
    for (let k = q.deg; k > 0; k--) { const t = 2 * x * b1 - b2 + c[k]; b2 = b1; b1 = t; } return x * b1 - b2 + c[0];
  }
  const ORD0 = ["Ketu", "Venus", "Sun", "Moon", "Mars", "Rahu", "Jupiter", "Saturn", "Mercury"], YRS0 = { Ketu: 7, Venus: 20, Sun: 6, Moon: 10, Mars: 7, Rahu: 18, Jupiter: 16, Saturn: 19, Mercury: 17 };
  const inRange = ms => { const j = ms / DAY + 2440587.5; return j >= E.j0 + 2 && j < E.j1 - 2; };

  /* ---- time: UTC to Terrestrial Time and UT1, as swe_utc_to_jd does ---- */
  const LEAP = [[1972, 7], [1973, 1], [1974, 1], [1975, 1], [1976, 1], [1977, 1], [1978, 1], [1979, 1], [1980, 1], [1981, 7], [1982, 7], [1983, 7], [1985, 7], [1988, 1], [1990, 1], [1991, 1], [1992, 7], [1993, 7], [1994, 7], [1996, 1], [1997, 7], [1999, 1], [2006, 1], [2009, 1], [2012, 7], [2015, 7], [2017, 1]].map(([y, m]) => Date.UTC(y, m - 1, 1));
  const T1972 = Date.UTC(1972, 0, 1), TLAST = LEAP[LEAP.length - 1];
  function times(ms) {
    const ju = ms / DAY + 2440587.5, dT = j => val("DT", j) / 86400;   // the DT channel holds delta-T in seconds
    if (ms < T1972) { const tt = ju + dT(ju); return { ut: ju, tt }; }
    let n = 10; for (const t of LEAP) if (ms >= t) n++;
    const tt = ju + (n + 32.184) / 86400; let ut = tt - dT(tt);
    if (ms >= TLAST && ut < ju - 1 / 86400) return { ut: ju, tt: ju + dT(ju) };   // UT1 more than a second behind UTC: the Swiss Ephemeris then takes UTC as UT1
    return { ut, tt };
  }

  /* ---- ayanamsha: all three are mean values (without nutation), as the Swiss Ephemeris applies them to sidereal positions ---- */
  const AYANAMSA = {
    ks: ["KundliSoft", 16.66 / 3600, "Krishnamurti plus 16.66″, the default in Kundli Soft"],
    kp: ["Krishnamurti", 0, "The Swiss Ephemeris Krishnamurti ayanamsha"],
    lahiri: ["Lahiri", 348.668 / 3600, "Lahiri (Chitrapaksha), as most Vedic software"]
  };
  const ayan = (tt, key) => val("AyK", tt) + (AYANAMSA[key] || AYANAMSA.ks)[1];

  const PL = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"];
  function tropical(p, tt) { return p === "Ketu" ? val("Rahu", tt) + 180 : val(p, tt); }
  function planets(ms, key) {
    const { tt } = times(ms), ay = ayan(tt, key), out = {};
    for (const p of PL) { const l = mod(tropical(p, tt) - ay, 360), sp = (mod(tropical(p, tt + .25) - tropical(p, tt - .25) + 180, 360) - 180) * 2; out[p] = { lon: l, speed: sp, retro: sp < 0 }; }
    return out;
  }

  /* ---- house cusps: Placidus, true obliquity, cusps reduced by the ayanamsha with nutation, as swe_houses_ex does for sidereal ---- */
  function armcAt(ms, east) { const { ut } = times(ms), era = 360 * (0.7790572732640 + 1.00273781191135448 * (ut - 2451545)); return mod(era + val("ST", ut) + east, 360); }
  function cusps(ms, lat, east, key, armc) {
    const { tt } = times(ms), A = armc != null ? armc : armcAt(ms, east);
    const e = val("Eps", tt) * R, ay = ayan(tt, key) + val("Nut", tt), tl = Math.tan(lat * R), te = Math.tan(e);
    const ecl = ra => mod(Math.atan2(Math.sin(ra * R), Math.cos(ra * R) * Math.cos(e)) / R, 360);
    const as = mod(Math.atan2(Math.cos(A * R), -(Math.sin(A * R) * Math.cos(e) + tl * Math.sin(e))) / R, 360), mc = ecl(A);
    const c = Array(13); c[1] = as; c[10] = mc; let porphyry = Math.abs(lat) >= 90 - e / R;
    if (!porphyry) for (const [h, add, f] of [[11, 30, 1 / 3], [12, 60, 2 / 3], [2, 120, 2 / 3], [3, 150, 1 / 3]]) {
      let ra = A + add; for (let i = 0; i < 100; i++) { const v = tl * te * Math.sin(ra * R); if (Math.abs(v) > 1) { porphyry = true; break; } const nr = A + add + f * Math.asin(v) / R; if (Math.abs(nr - ra) < 1e-11) { ra = nr; break; } ra = nr; } c[h] = ecl(ra);
    }
    if (porphyry) { const q = mod(as - mc, 360) / 3, r = mod(mc + 180 - as, 360) / 3; c[11] = mod(mc + q, 360); c[12] = mod(mc + 2 * q, 360); c[2] = mod(as + r, 360); c[3] = mod(as + 2 * r, 360); }
    for (const h of [4, 5, 6, 7, 8, 9]) c[h] = mod(c[h > 6 ? h - 6 : h + 6] + 180, 360);
    for (let h = 1; h <= 12; h++) c[h] = mod(c[h] - ay, 360);
    c.porphyry = porphyry; c.armc = A; c.ay = ay; return c;
  }
  /* KP horary: the ascendant put at the start of sub number n (1 to 249), the other cusps from the sidereal time that gives it */
  const SUBS = (() => { const T = []; for (let n = 0; n < 27; n++) { let i = n % 9, a = n * 40 / 3; for (let k = 0; k < 9; k++, i = (i + 1) % 9) { const w = 40 / 3 * YRS0[ORD0[i]] / 120, b = a + w, sb = Math.floor((a + 1e-9) / 30) * 30 + 30; T.push(a); if (b > sb + 1e-9) T.push(sb); a = b; } } return T; })();
  function horary(ms, lat, east, key, n) {
    const want = SUBS[n - 1]; let A = armcAt(ms, east);
    for (let i = 0; i < 60; i++) { const d = mod(want - cusps(ms, lat, east, key, A)[1] + 180, 360) - 180; if (Math.abs(d) < 1e-10) break; A = mod(A + d * .9, 360); }
    const c = cusps(ms, lat, east, key, A); c[1] = want; return c;
  }
  const houseOf = (x, c) => { for (let h = 1; h <= 12; h++) if (mod(x - c[h], 360) < mod(c[h % 12 + 1] - c[h], 360)) return h; return 1; };

  /* ---- star, sub and sub-sub lords ---- */
  const ORD = ["Ketu", "Venus", "Sun", "Moon", "Mars", "Rahu", "Jupiter", "Saturn", "Mercury"], YRS = { Ketu: 7, Venus: 20, Sun: 6, Moon: 10, Mars: 7, Rahu: 18, Jupiter: 16, Saturn: 19, Mercury: 17 };
  const SIGNL = ["Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter"], NAKW = 40 / 3;
  function split(start, x, width) {           // which of the nine parts of `width` the offset x falls in, starting with lord `start`
    let i = ORD.indexOf(start), a = 0;
    for (let k = 0; k < 9; k++, i = (i + 1) % 9) { const w = width * YRS[ORD[i]] / 120; if (x < a + w || k === 8) return { lord: ORD[i], from: a, w }; a += w; }
  }
  function lords(lon) {
    const x = mod(lon, 360), n = Math.min(26, Math.floor(x / NAKW)), star = ORD[n % 9], s = split(star, x - n * NAKW, NAKW), ss = split(s.lord, x - n * NAKW - s.from, s.w);
    return { sign: SIGNL[Math.floor(x / 30)], nak: n, star, sub: s.lord, subsub: ss.lord };
  }

  /* ---- Vimshottari from the Moon, years of 365.25 days ---- */
  const YEAR = 365.25 * DAY;
  function dasha(moon, birth) {
    const n = Math.floor(mod(moon, 360) / NAKW), f = (mod(moon, 360) - n * NAKW) / NAKW, i0 = n % 9, start = birth - f * YRS[ORD[i0]] * YEAR;
    const kids = (lord, a, len, depth) => { const out = []; let i = ORD.indexOf(lord), t = a; for (let k = 0; k < 9; k++, i = (i + 1) % 9) { const l = ORD[i], d = len * YRS[l] / 120; out.push({ l, a: t, b: t + d, d: depth }); t += d; } return out; };
    const md = []; let t = start; for (let k = 0; k < 9; k++) { const l = ORD[(i0 + k) % 9], d = YRS[l] * YEAR; md.push({ l, a: t, b: t + d, d: 0 }); t += d; }
    return { md, sub: (p) => kids(p.l, p.a, p.b - p.a, p.d + 1), start };
  }

  root.KP = { SUBS, horary, armcAt, val, times, ayan, AYANAMSA, PL, planets, cusps, houseOf, lords, split, ORD, YRS, SIGNL, dasha, mod, inRange, DAY };
})(typeof window !== "undefined" ? window : globalThis);
