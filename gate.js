/* Jh & KP Lite: a chart as a link. The birth details travel inside the link, after the #, which browsers do not send to any server.
   pack makes the text, unpack reads it back and accepts nothing but a well-formed birth. */
(function (root) {
  "use strict";
  if (root.Share) return; const enc = s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""), dec = s => new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)));
  const text = (x, n) => typeof x === "string" ? x.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n) : "", day = x => typeof x === "string" && /^\d{4}-\d\d-\d\d$/.test(x) && !isNaN(Date.parse(x)) && new Date(x).toISOString().slice(0, 10) === x;
  const pack = (p, named) => enc(JSON.stringify([1, named ? text(p.name, 80) : "", p.sex || "", p.date, p.time, text(p.place, 120), +(+p.lat).toFixed(4), +(+p.lon).toFixed(4), p.zone || "", p.off == null ? "" : p.off, p.jul || ""]));
  function unpack(s) {
    try {
      if (typeof s !== "string" || s.length > 1500 || !/^[\w-]+$/.test(s)) return null; const a = JSON.parse(dec(s)); if (!Array.isArray(a) || a[0] !== 1) return null; const [, name, sex, date, time, place, lat, lon, zone, off, jul] = a;
      if (!day(date) || date < "1700-01-10" || date > "2300-12-20" || typeof time !== "string" || !/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(time)) return null; if (typeof lat !== "number" || typeof lon !== "number" || !(Math.abs(lat) <= 90) || !(Math.abs(lon) <= 180)) return null;
      if (zone !== "") { if (typeof zone !== "string" || !/^[A-Za-z0-9_+\-/]{1,50}$/.test(zone)) return null; new Intl.DateTimeFormat("en", { timeZone: zone }); } if (off !== "" && !(Number.isFinite(+off) && Math.abs(+off) <= 1000)) return null; if (zone === "" && off === "") return null;
      const p = { mode: "time", name: text(name, 80) || "Shared chart", sex: sex === "M" || sex === "F" ? sex : "", date, time, place: text(place, 120), lat, lon, zone, off: off === "" ? "" : +off }; if (day(jul)) p.jul = jul; return p;
    } catch (e) { return null; }
  }
  root.Share = { pack, unpack, mark: "#share=" };
})(typeof window !== "undefined" ? window : globalThis);
/* Jh & KP Lite online: open to everyone as a guest, or with Google sign-in to keep charts in an account. Vivah Milan needs sign-in and the
   owner's yes. Those limits are also enforced by the database rules (firestore.rules); this file only shows people what the rules allow. */
(function (root) {
  "use strict";
  const CFG = { apiKey: "AIzaSyC1LUMhVAyWTSM4FEBcr5c4ZzhamlaEI_0", authDomain: "study-career.firebaseapp.com", projectId: "study-career", storageBucket: "study-career.firebasestorage.app", messagingSenderId: "886907951660", appId: "1:886907951660:web:c9209366379e64fb468f89" };
  const $ = s => document.querySelector(s), esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";"), VIVAH = document.documentElement.dataset.page === "vivah";
  const fb = root.firebase.initializeApp(CFG, "ejh"), auth = fb.auth(), db = fb.firestore();       // a named app, so the other sites on this address keep their own sign-in
  let user = null, stop = [];
  const box = h => { const g = $("#gate"); g.hidden = false; g.innerHTML = h; }, plain = e => ({ "permission-denied": "The database refused this. Sign in again, or ask for access.", unavailable: "No connection. Check the internet and try again.", "auth/popup-blocked": "The sign-in window was blocked. Allow pop-ups for this page and try again.", "auth/popup-closed-by-user": "The sign-in window was closed before it finished.", "auth/network-request-failed": "No connection. Check the internet and try again." })[e && e.code] || (e && e.message) || "Something went wrong.";
  const inApp = /Discord|FBAN|FBAV|Instagram|Line\/|; wv\)/i.test(navigator.userAgent);
  const hello = (msg) => box(`<div class="hello"><h1>${VIVAH ? "Vivah Milan" : "Jh &amp; KP Lite"}</h1><p class="big">${VIVAH ? "Matchmaking, Muhurta and the chart directory. Open to people who have been given access." : "Birth charts, KP, dashas and transits, in the numbers of Jagannatha Hora."}</p><p>${VIVAH ? "Sign in with Google to continue." : "Sign in to keep five charts in your account and open them on any device. As a guest, everything works and your charts stay in this browser only."}</p><p class="row"><button class="btn pri" type="button" id="g-in">Sign in with Google</button>${VIVAH ? "" : `<button class="btn" type="button" id="g-guest">Continue as guest</button>`}</p>${inApp ? `<p class="msg">Google does not allow sign-in inside this app’s browser. Open this page in Chrome or Safari${VIVAH ? "" : ", or continue as a guest"}.</p>` : ""}${msg ? `<p class="msg" role="alert">${esc(msg)}</p>` : ""}</div>`);
  async function signIn() { const p = new root.firebase.auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: "select_account" }); try { await auth.signInWithPopup(p); } catch (e) { if (!C.guest) hello(plain(e)); else if (e.code !== "auth/popup-closed-by-user" && e.code !== "auth/cancelled-popup-request") alert(plain(e)); } }

  /* a bundle: { v, n } in "index", then n parts of gzip in base64. It opens to { seq, html, css }; a name in seq is a public file, an object is code */
  const KEEP = "jhkp-app", APPF = "app.json?v=34467790";      // the app itself is a public file; only Vivah Milan, which holds the chart directory, waits behind the rules
  async function bundle(name) {
    if (name === "ejh_app") { const r = await fetch(APPF); if (!r.ok) throw new Error("The app could not be loaded. Check the internet and try again."); return r.json(); }
    const c = db.collection(name), h = await c.doc("index").get(); if (!h.exists) throw new Error("The app has not been uploaded yet."); const { n } = h.data();
    const L = await Promise.all(Array.from({ length: n }, (_, i) => c.doc("p" + i).get())), s = atob(L.map(d => d.data().d).join("")), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    const text = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).text(); return JSON.parse(text);
  }
  async function run(B) {
    const st = document.createElement("style"); st.textContent = B.css; document.head.append(st); $("#gate").hidden = true; $("#app").innerHTML = B.html;
    for (const x of B.seq) if (typeof x === "string") { const l = document.createElement("link"); l.rel = "preload"; l.as = "script"; l.href = x; document.head.append(l); }      // all of them at once, not one after the other
    for (const x of B.seq) await new Promise((ok, no) => { const s = document.createElement("script"); if (typeof x === "string") { s.src = x; s.async = false; s.onload = ok; s.onerror = () => no(new Error("A file could not be loaded: " + x)); document.body.append(s); } else { s.textContent = x.code; document.body.append(s); ok(); } });
    const nav = $(".top nav"); if (!VIVAH && (!nav || !nav.children.length)) throw new Error("This page is from an older version. Press Ctrl + Shift + R to load the new one.");
  }

  const mine = () => db.collection("ejh_users").doc(user.uid);
  const C = root.Cloud = {
    local: false, limit: 5, owner: false, vivah: false, charts: [],
    async save(p, slot) {
      const q = JSON.parse(JSON.stringify(p)); delete q.keep; const used = C.charts.map(c => c.slot); if (slot == null || !used.includes(slot)) { slot = 1; while (used.includes(slot)) slot++; if (slot > C.limit) throw new Error(`Your account keeps ${C.limit} charts. Delete one, or ask for more on My charts.`); }
      try { await mine().collection("charts").doc(String(slot)).set({ p: JSON.stringify(q), t: root.firebase.firestore.FieldValue.serverTimestamp() }); } catch (e) { throw new Error("Not saved. " + plain(e)); } C.charts = C.charts.filter(c => c.slot !== slot).concat({ slot, p: q }).sort((a, b) => a.slot - b.slot); return slot;
    },
    async remove(slot) { try { await mine().collection("charts").doc(String(slot)).delete(); } catch (e) { throw new Error("Not deleted. " + plain(e)); } C.charts = C.charts.filter(c => c.slot !== slot); },
    async ask(what) { try { await db.collection("ejh_requests").doc(user.uid).set({ name: (user.displayName || "").slice(0, 80), email: user.email, what: what === "more" ? "more" : "vivah", t: root.firebase.firestore.FieldValue.serverTimestamp() }); } catch (e) { throw new Error("Not sent. " + plain(e)); } },
    /* a person's notes sit in 20 numbered places of their own, so nobody can flood the owner */
    async notes() { const s = await db.collection("ejh_notes").where("uid", "==", user.uid).get(); return s.docs.map(d => { const x = d.data(); return { id: d.id, kind: x.kind, text: x.text, t: x.t && x.t.toMillis ? x.t.toMillis() : x.t }; }).sort((a, b) => b.t - a.t); },
    async note(o) {
      try { const used = (await C.notes()).map(x => x.id); let i = 1; while (used.includes(user.uid + "_" + i)) i++; if (i > 20) throw new Error("You have sent 20 notes. Delete one of them first.");
        await db.collection("ejh_notes").doc(user.uid + "_" + i).set({ uid: user.uid, name: (user.displayName || "").slice(0, 80), email: user.email, kind: String(o.kind).slice(0, 30), text: String(o.text).slice(0, 2000), page: String(o.page || "").slice(0, 40), t: root.firebase.firestore.FieldValue.serverTimestamp() }); } catch (e) { throw new Error("Not sent. " + (e.code ? plain(e) : e.message)); }
    },
    async dropNote(id) { try { await db.collection("ejh_notes").doc(id).delete(); } catch (e) { throw new Error("Not deleted. " + plain(e)); } },
    async ownerNotes(el) {
      let s; try { s = await db.collection("ejh_notes").orderBy("t", "desc").limit(300).get(); } catch (e) { el.innerHTML = `<h3 class="tt">Suggestions and notes</h3><p class="msg">${e.code === "permission-denied" ? "The suggestions box is not switched on in the database yet." : esc(plain(e))}</p>`; return; }
      el.innerHTML = `<h3 class="tt">Suggestions and notes (${s.docs.length})</h3>${s.docs.length ? `<ul class="mine1">${s.docs.map(d => { const x = d.data(), t = x.t && x.t.toMillis ? x.t.toMillis() : x.t; return `<li><div><b>${esc(x.name || "No name")}</b><span class="dim">${esc(x.email)}, ${esc(x.kind)}${x.page ? `, on ${esc(x.page)}` : ""}${t ? `, ${new Date(t).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}` : ""}</span><p class="ntx">${esc(x.text)}</p></div><button class="btn sm lite" type="button" data-nd="${esc(d.id)}">Delete</button></li>`; }).join("")}</ul>` : "<p>Nothing yet.</p>"}`;
      el.onclick = e => { const b = e.target.closest("[data-nd]"); if (!b) return; e.stopPropagation(); if (confirm("Delete this note? This cannot be undone.")) C.dropNote(b.dataset.nd).then(() => C.ownerNotes(el), x => alert(x.message)); };
    },
    async ownerPanel(el) {
      el.innerHTML = `<section class="sec"><h2>People and access</h2><p class="dim">Loading…</p></section>`; let R, A; try { [R, A] = await Promise.all([db.collection("ejh_requests").orderBy("t", "desc").limit(200).get(), db.collection("ejh_access").get()]); } catch (e) { el.innerHTML = `<p class="msg">${esc(plain(e))}</p>`; return; }
      const acc = {}; A.forEach(d => (acc[d.id] = d.data())); const L = R.docs.map(d => Object.assign({ id: d.id }, d.data())); for (const id in acc) if (!L.some(x => x.id === id)) L.push({ id, name: acc[id].name, email: acc[id].email });
      el.innerHTML = `<section class="sec"><h2>People and access</h2><p class="lead">Only you see this. Nobody can open Vivah Milan or go past five charts until you allow it here.</p>${L.length ? `<ul class="mine1">${L.map(x => { const a = acc[x.id] || {}; return `<li data-uid="${esc(x.id)}" data-n="${esc(x.name)}" data-e="${esc(x.email)}"><div><b>${esc(x.name || "No name")}</b><span class="dim">${esc(x.email)}${x.what ? `, asked for ${x.what === "more" ? "more charts" : "Vivah Milan"}` : ""}</span></div><p class="row"><label class="ck"><input type="checkbox" data-av1${a.vivah ? " checked" : ""}> Vivah Milan</label><label class="ck">Charts <input type="number" min="0" max="99" data-lim value="${a.limit == null ? 5 : a.limit}"></label><button class="btn sm" type="button" data-acc>Save</button></p></li>`; }).join("")}</ul>` : "<p>No requests yet.</p>"}<div id="onotes"></div><h3 class="tt">App files</h3><p id="ver" role="status">Checking which build is live…</p><p class="dim">The app comes with the site by itself. Only Vivah Milan is uploaded here, and only when its line above says so: choose vivah.json from the “upload” folder.</p><label class="btn sm" for="up1" tabindex="0">Choose vivah.json</label><input id="up1" type="file" accept=".json" multiple hidden><p id="up-m" role="status"></p></section>`;
      const state = () => Promise.all([fetch("version.json", { cache: "no-store" }).then(r => r.json()), db.collection("ejh_vivah").doc("index").get()]).then(([w, y]) => { const say = (n, d, v) => { const have = d.exists ? d.data().v : 0, t = new Date(have * 1000).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); return `<b>${n}:</b> ${!have ? "not uploaded yet" : have < v ? `the build of ${t} is live. <b class="t3">A newer one is waiting to be uploaded.</b>` : `up to date, build of ${t}`}`; }; el.querySelector("#ver").innerHTML = say("vivah.json", y, w.vivah); }, () => (el.querySelector("#ver").textContent = "")); state(); C.ownerNotes(el.querySelector("#onotes"));
      el.onclick = async e => { const b = e.target.closest("[data-acc]"); if (!b) return; const r = b.closest("li"), lim = Math.max(0, Math.min(99, Math.round(+r.querySelector("[data-lim]").value) || 0)); b.disabled = true; try { await db.collection("ejh_access").doc(r.dataset.uid).set({ vivah: r.querySelector("[data-av1]").checked, limit: lim, name: r.dataset.n, email: r.dataset.e }); b.textContent = "Saved"; } catch (x) { b.textContent = "Not saved"; } setTimeout(() => { b.disabled = false; b.textContent = "Save"; }, 1800); };
      el.querySelector("#up1").onchange = async e => { const m = el.querySelector("#up-m"); for (const f of e.target.files) try { const j = JSON.parse(await f.text()); if (!/^ejh_(app|vivah)$/.test(j.to) || !Array.isArray(j.parts)) throw new Error("This is not a Jh & KP Lite build file."); const c = db.collection(j.to); for (let i = 0; i < j.parts.length; i++) { m.textContent = `Uploading ${f.name}, part ${i + 1} of ${j.parts.length}…`; await c.doc("p" + i).set({ d: j.parts[i] }); } await c.doc("index").set({ n: j.parts.length, v: j.v }); m.textContent = `${f.name} is live. Reload the page to use it.`; state(); } catch (x) { m.textContent = `${f.name}: ${plain(x)}`; } };
    }
  };
  /* Vivah Milan keeps each person's cases in their own private place, through the same calls it used before */
  function shim() {
    const col = () => mine().collection("vivah"), id = p => p.split("/").pop(), wrap = s => ({ id: s.id, exists: s.exists, data: () => JSON.parse(s.data().j) });
    root.claude = { use: async k => k === "user" ? { id: () => user.uid } : k === "downloads" ? { save: async ({ filename, data }) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([data], { type: "text/html" })); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); } } : k === "db" ? { doc: p => ({ get: async () => { const s = await col().doc(id(p)).get(); return s.exists ? wrap(s) : { exists: false, data: () => null }; }, set: o => col().doc(id(p)).set({ j: JSON.stringify(o) }), delete: () => col().doc(id(p)).delete() }), collection: () => ({ onSnapshot: (f, no) => { const u = col().onSnapshot(s => f({ docs: s.docs.map(wrap) }), no); stop.push(u); return u; } }) } : null };
  }
  /* a link such as ?chart=venus-williams opens that chart at once. The names it knows are the public people in shared.json, nothing else */
  const want = VIVAH ? "" : new URLSearchParams(location.search).get("chart") || "", sent = !VIVAH && location.hash.startsWith("#share=") ? location.hash.slice(7) : "";
  if (!VIVAH) addEventListener("hashchange", e => { if (location.hash.startsWith("#share=")) { e.stopImmediatePropagation(); location.reload(); } });      // a shared link pasted into an open page
  async function linked() {
    if (sent) { const p = root.Share.unpack(sent); history.replaceState(null, "", location.pathname + "#chart"); try { if (p) sessionStorage.setItem("ej.now", JSON.stringify([p, null])); sessionStorage.setItem("ej.shared", p ? "1" : "0"); } catch (e) {} return; }
    if (!want) return; try { const p = (await (await fetch("shared.json", { cache: "no-cache" })).json())[want]; if (!p) return; sessionStorage.setItem("ej.now", JSON.stringify([p, null])); history.replaceState(null, "", location.pathname + "#chart"); } catch (e) {} }

  /* a guest: no account, charts in this browser only */
  const GK = "jhkp.guest", GC = "jhkp.guest.charts", get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }, isGuest = () => !VIVAH && get(GK, 0) === 1;
  async function guest() {
    put(GK, 1); const list = () => C.charts.map(c => ({ slot: c.slot, p: c.p })), full = "This browser does not allow saving.", need = async () => { throw new Error("Please sign in first."); };
    Object.assign(C, { guest: true, local: true, limit: 5, charts: get(GC, []), notes: async () => [], ask: need, dropNote: need, note: async () => { throw new Error("Please sign in to send a message."); },
      async save(p, slot) { const q = JSON.parse(JSON.stringify(p)), old = C.charts; delete q.keep; const used = old.map(c => c.slot); if (slot == null || !used.includes(slot)) { slot = 1; while (used.includes(slot)) slot++; if (slot > C.limit) throw new Error(`A guest can keep ${C.limit} charts. Delete one first.`); } C.charts = old.filter(c => c.slot !== slot).concat({ slot, p: q }).sort((a, b) => a.slot - b.slot); if (!put(GC, list())) { C.charts = old; throw new Error(full); } return slot; },
      async remove(slot) { C.charts = C.charts.filter(c => c.slot !== slot); if (!put(GC, list())) throw new Error(full); } });
    box(`<div class="hello"><p class="big">Opening…</p></div>`); try { await linked(); await run(await bundle("ejh_app")); $("#acct").innerHTML = `<span>Guest</span> <button class="btn sm lite" type="button" id="g-in">Sign in</button>`; } catch (e) { failed(e); }
  }
  const failed = e => box(`<div class="hello"><p class="big">Jh &amp; KP Lite could not open.</p><p class="msg" role="alert">${esc(plain(e))}</p><p class="row"><button class="btn" type="button" id="g-re">Try again</button><button class="btn lite" type="button" id="g-out">${C.guest ? "Back to the start" : "Sign out"}</button></p></div>`);
  /* charts a person kept as a guest can move into the account they just signed in to */
  async function bring() {
    const L = get(GC, []); if (!L.length) return; const room = C.limit - C.charts.length, n = Math.min(room, L.length); if (n < 1 || !confirm(`Move ${n === 1 ? "the chart" : n + " charts"} saved in this browser to your account?`)) return;
    const left = L.slice(); try { for (let i = 0; i < n; i++) { await C.save(L[i].p, null); left.shift(); put(GC, left); } } catch (e) { alert(e.message); }
  }
  async function enter() {
    box(`<div class="hello"><p class="big">Opening…</p></div>`); try {
      const wait = p => p.then(v => () => v, e => () => { throw e; }), files = wait(bundle(VIVAH ? "ejh_vivah" : "ejh_app")), kept = VIVAH ? null : wait(mine().collection("charts").get()), own = db.collection("ejh_requests").limit(1).get().then(() => true, () => false);
      const a = await db.collection("ejh_access").doc(user.uid).get(), d = a.exists ? a.data() : {}; C.vivah = !!d.vivah; if (d.limit != null) C.limit = d.limit; C.owner = await own;
      if (VIVAH) {
        if (!C.vivah && !C.owner) { box(`<div class="hello"><h1>Vivah Milan</h1><p class="big">This part opens once you have been given access.</p><p>You are signed in as ${esc(user.email)}.</p><p class="row"><button class="btn pri" type="button" id="g-ask">Ask for access</button><a class="btn" href="./">Back to Jh &amp; KP Lite</a><button class="btn lite" type="button" id="g-out">Use another account</button></p><p id="g-m" role="status"></p></div>`); return; }
        shim(); return await run((await files)());
      }
      const s = (await kept)(); C.charts = s.docs.map(x => ({ slot: +x.id, p: JSON.parse(x.data().p) })).sort((p, q) => p.slot - q.slot); await bring(); await linked(); await run((await files)()); const w = $("#acct"); if (w) w.innerHTML = `<span>${esc(user.displayName || user.email)}</span> <button class="btn sm lite" type="button" id="g-out">Sign out</button>`;
    } catch (e) { if (C.owner && /not been uploaded/.test(e.message)) { box(`<div class="in"><h1>Jh &amp; KP Lite</h1><p class="lead">The app files are not uploaded yet. Choose app.json and vivah.json below, then reload.</p><div id="first"></div></div>`); return C.ownerPanel($("#first")); }
      failed(e); }
  }
  document.addEventListener("click", e => { const i = e.target.id; if (i === "g-in") signIn(); else if (i === "g-guest") guest(); else if (i === "g-out") { stop.forEach(f => f()); try { sessionStorage.removeItem("ej.now"); localStorage.removeItem(GK); } catch (x) {} (root.caches ? caches.delete(KEEP) : Promise.resolve()).catch(() => {}).then(() => auth.signOut()).then(() => location.reload()); } else if (i === "g-re") location.reload(); else if (i === "g-ask") C.ask("vivah").then(() => ($("#g-m").textContent = "Your request was sent."), x => ($("#g-m").textContent = x.message)); });
  /* sw.js keeps the files whose address carries their version, so a second visit does not fetch them again */
  if (navigator.serviceWorker) navigator.serviceWorker.register("sw.js").then(() => navigator.serviceWorker.ready).then(() => setTimeout(async () => { const c = await caches.open("jhkp-files"); for (const e of performance.getEntriesByType("resource")) if (e.name.startsWith(location.origin) && /[?]v=/.test(e.name) && !(await c.match(e.name))) await c.add(new Request(e.name, { cache: "force-cache" })); }, 6000)).catch(() => {});
  let first = true; auth.onAuthStateChanged(u => {
    const ok = u && !u.isAnonymous && u.providerData.some(p => p.providerId === "google.com");
    if (!ok) { user = null; if (C.guest) return; if (isGuest() || want || sent) guest(); else if (first || !u) hello(); first = false; return; }
    if (C.guest) { try { localStorage.removeItem(GK); } catch (x) {} location.reload(); return; }      // a guest who signs in starts afresh with the account
    first = false; if (user && user.uid === u.uid) return; user = u; enter();
  });
})(window);
