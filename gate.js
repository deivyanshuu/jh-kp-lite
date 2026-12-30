/* E-JH online: Google sign-in, five saved charts, and access that only the owner can grant. Every limit here is also enforced by the
   database rules (firestore.rules); this file only shows people what those rules allow. The app itself arrives after sign-in. */
(function (root) {
  "use strict";
  const CFG = { apiKey: "AIzaSyC1LUMhVAyWTSM4FEBcr5c4ZzhamlaEI_0", authDomain: "study-career.firebaseapp.com", projectId: "study-career", storageBucket: "study-career.firebasestorage.app", messagingSenderId: "886907951660", appId: "1:886907951660:web:c9209366379e64fb468f89" };
  const $ = s => document.querySelector(s), esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";"), VIVAH = document.documentElement.dataset.page === "vivah";
  const fb = root.firebase.initializeApp(CFG, "ejh"), auth = fb.auth(), db = fb.firestore();       // a named app, so the other sites on this address keep their own sign-in
  let user = null, stop = [];
  const box = h => { const g = $("#gate"); g.hidden = false; g.innerHTML = h; }, plain = e => ({ "permission-denied": "The database refused this. Sign in again, or ask for access.", unavailable: "No connection. Check the internet and try again.", "auth/popup-blocked": "The sign-in window was blocked. Allow pop-ups for this page and try again.", "auth/popup-closed-by-user": "The sign-in window was closed before it finished.", "auth/network-request-failed": "No connection. Check the internet and try again." })[e && e.code] || (e && e.message) || "Something went wrong.";
  const inApp = /Discord|FBAN|FBAV|Instagram|Line\/|; wv\)/i.test(navigator.userAgent);
  const hello = (msg) => box(`<div class="hello"><h1>${VIVAH ? "Vivah Milan" : "E-JH"}</h1><p class="big">${VIVAH ? "Matchmaking, Muhurta and the chart directory. Open to people who have been given access." : "Birth charts, KP, dashas and transits, in the numbers of Jagannatha Hora."}</p><p>Sign in with Google to continue. ${VIVAH ? "" : "Your account can keep five charts, which only you can see."}</p><button class="btn pri" type="button" id="g-in">Sign in with Google</button>${inApp ? `<p class="msg">Google does not allow sign-in inside this app’s browser. Open this page in Chrome or Safari.</p>` : ""}${msg ? `<p class="msg" role="alert">${esc(msg)}</p>` : ""}</div>`);
  async function signIn() { const p = new root.firebase.auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: "select_account" }); try { await auth.signInWithPopup(p); } catch (e) { hello(plain(e)); } }

  /* a bundle: { v, n } in "index", then n parts of gzip in base64. It opens to { seq, html, css }; a name in seq is a public file, an object is code */
  async function bundle(name) {
    const c = db.collection(name), h = await c.doc("index").get(); if (!h.exists) throw new Error("The app has not been uploaded yet."); const L = await Promise.all(Array.from({ length: h.data().n }, (_, i) => c.doc("p" + i).get())), s = atob(L.map(d => d.data().d).join("")), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    return JSON.parse(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).text());
  }
  async function run(B) {
    const st = document.createElement("style"); st.textContent = B.css; document.head.append(st); $("#gate").hidden = true; $("#app").innerHTML = B.html;
    for (const x of B.seq) await new Promise((ok, no) => { const s = document.createElement("script"); if (typeof x === "string") { s.src = x; s.async = false; s.onload = ok; s.onerror = () => no(new Error("A file could not be loaded: " + x)); document.body.append(s); } else { s.textContent = x.code; document.body.append(s); ok(); } });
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
    async ownerPanel(el) {
      el.innerHTML = `<section class="sec"><h2>People and access</h2><p class="dim">Loading…</p></section>`; let R, A; try { [R, A] = await Promise.all([db.collection("ejh_requests").orderBy("t", "desc").limit(200).get(), db.collection("ejh_access").get()]); } catch (e) { el.innerHTML = `<p class="msg">${esc(plain(e))}</p>`; return; }
      const acc = {}; A.forEach(d => (acc[d.id] = d.data())); const L = R.docs.map(d => Object.assign({ id: d.id }, d.data())); for (const id in acc) if (!L.some(x => x.id === id)) L.push({ id, name: acc[id].name, email: acc[id].email });
      el.innerHTML = `<section class="sec"><h2>People and access</h2><p class="lead">Only you see this. Nobody can open Vivah Milan or go past five charts until you allow it here.</p>${L.length ? `<ul class="mine1">${L.map(x => { const a = acc[x.id] || {}; return `<li data-uid="${esc(x.id)}" data-n="${esc(x.name)}" data-e="${esc(x.email)}"><div><b>${esc(x.name || "No name")}</b><span class="dim">${esc(x.email)}${x.what ? `, asked for ${x.what === "more" ? "more charts" : "Vivah Milan"}` : ""}</span></div><p class="row"><label class="ck"><input type="checkbox" data-av1${a.vivah ? " checked" : ""}> Vivah Milan</label><label class="ck">Charts <input type="number" min="0" max="99" data-lim value="${a.limit == null ? 5 : a.limit}"></label><button class="btn sm" type="button" data-acc>Save</button></p></li>`; }).join("")}</ul>` : "<p>No requests yet.</p>"}<h3 class="tt">App files</h3><p class="dim">After a new build, choose the files from the “upload” folder.</p><label class="btn sm" for="up1" tabindex="0">Choose app or Vivah file</label><input id="up1" type="file" accept=".json" multiple hidden><p id="up-m" role="status"></p></section>`;
      el.onclick = async e => { const b = e.target.closest("[data-acc]"); if (!b) return; const r = b.closest("li"), lim = Math.max(0, Math.min(99, Math.round(+r.querySelector("[data-lim]").value) || 0)); b.disabled = true; try { await db.collection("ejh_access").doc(r.dataset.uid).set({ vivah: r.querySelector("[data-av1]").checked, limit: lim, name: r.dataset.n, email: r.dataset.e }); b.textContent = "Saved"; } catch (x) { b.textContent = "Not saved"; } setTimeout(() => { b.disabled = false; b.textContent = "Save"; }, 1800); };
      el.querySelector("#up1").onchange = async e => { const m = el.querySelector("#up-m"); for (const f of e.target.files) try { const j = JSON.parse(await f.text()); if (!/^ejh_(app|vivah)$/.test(j.to) || !Array.isArray(j.parts)) throw new Error("This is not an E-JH build file."); const c = db.collection(j.to); for (let i = 0; i < j.parts.length; i++) { m.textContent = `Uploading ${f.name}, part ${i + 1} of ${j.parts.length}…`; await c.doc("p" + i).set({ d: j.parts[i] }); } await c.doc("index").set({ n: j.parts.length, v: j.v }); m.textContent = `${f.name} is live.`; } catch (x) { m.textContent = `${f.name}: ${plain(x)}`; } };
    }
  };
  /* Vivah Milan keeps each person's cases in their own private place, through the same calls it used before */
  function shim() {
    const col = () => mine().collection("vivah"), id = p => p.split("/").pop(), wrap = s => ({ id: s.id, exists: s.exists, data: () => JSON.parse(s.data().j) });
    root.claude = { use: async k => k === "user" ? { id: () => user.uid } : k === "downloads" ? { save: async ({ filename, data }) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([data], { type: "text/html" })); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); } } : k === "db" ? { doc: p => ({ get: async () => { const s = await col().doc(id(p)).get(); return s.exists ? wrap(s) : { exists: false, data: () => null }; }, set: o => col().doc(id(p)).set({ j: JSON.stringify(o) }), delete: () => col().doc(id(p)).delete() }), collection: () => ({ onSnapshot: (f, no) => { const u = col().onSnapshot(s => f({ docs: s.docs.map(wrap) }), no); stop.push(u); return u; } }) } : null };
  }
  async function enter() {
    box(`<div class="hello"><p class="big">Opening…</p></div>`); try {
      const a = await db.collection("ejh_access").doc(user.uid).get(), d = a.exists ? a.data() : {}; C.vivah = !!d.vivah; if (d.limit != null) C.limit = d.limit; C.owner = await db.collection("ejh_requests").limit(1).get().then(() => true, () => false);
      if (VIVAH) {
        if (!C.vivah && !C.owner) { box(`<div class="hello"><h1>Vivah Milan</h1><p class="big">This part opens once you have been given access.</p><p>You are signed in as ${esc(user.email)}.</p><p class="row"><button class="btn pri" type="button" id="g-ask">Ask for access</button><a class="btn" href="./">Back to E-JH</a><button class="btn lite" type="button" id="g-out">Use another account</button></p><p id="g-m" role="status"></p></div>`); return; }
        shim(); return await run(await bundle("ejh_vivah"));
      }
      const s = await mine().collection("charts").get(); C.charts = s.docs.map(x => ({ slot: +x.id, p: JSON.parse(x.data().p) })).sort((p, q) => p.slot - q.slot); await run(await bundle("ejh_app")); const w = $("#acct"); if (w) w.innerHTML = `<span>${esc(user.displayName || user.email)}</span> <button class="btn sm lite" type="button" id="g-out">Sign out</button>`;
    } catch (e) { if (C.owner && /not been uploaded/.test(e.message)) { box(`<div class="in"><h1>E-JH</h1><p class="lead">The app files are not uploaded yet. Choose app.json and vivah.json below, then reload.</p><div id="first"></div></div>`); return C.ownerPanel($("#first")); }
      box(`<div class="hello"><p class="big">E-JH could not open.</p><p class="msg" role="alert">${esc(plain(e))}</p><p class="row"><button class="btn" type="button" id="g-re">Try again</button><button class="btn lite" type="button" id="g-out">Sign out</button></p></div>`); }
  }
  document.addEventListener("click", e => { const i = e.target.id; if (i === "g-in") signIn(); else if (i === "g-out") { stop.forEach(f => f()); try { sessionStorage.removeItem("ej.now"); } catch (x) {} auth.signOut().then(() => location.reload()); } else if (i === "g-re") location.reload(); else if (i === "g-ask") C.ask("vivah").then(() => ($("#g-m").textContent = "Your request was sent."), x => ($("#g-m").textContent = x.message)); });
  let first = true; auth.onAuthStateChanged(u => { const ok = u && !u.isAnonymous && u.providerData.some(p => p.providerId === "google.com"); if (!ok) { user = null; if (first || !u) hello(); first = false; return; } first = false; if (user && user.uid === u.uid) return; user = u; enter(); });
})(window);
