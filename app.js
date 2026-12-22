(function () {
  "use strict";

  const DATA = window.QUIZ_DATA;
  const app = document.getElementById("app");
  const LETTERS = ["1", "2", "3", "4", "5", "6", "7", "8"];

  /* ---------------- storage ---------------- */
  const store = {
    get(key, def) {
      try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : def; } catch (e) { return def; }
    },
    set(key, val) {
      try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* private mode */ }
    },
  };
  const K_RES = "t2026-results-v1", K_SET = "t2026-settings-v1", K_WRONG = "t2026-wrong-v1";
  const settings = () => Object.assign({ timer: true, seconds: 45 }, store.get(K_SET, {}));
  const results = () => store.get(K_RES, {});
  const wrongSet = () => new Set(store.get(K_WRONG, []));

  /* ---------------- utils ---------------- */
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  function shuffle(a) {
    const b = a.slice();
    for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
    return b;
  }
  const PRAISE = ["Дұрыс!", "Керемет!", "Жарайсың!", "Дәл таптың!", "Тамаша!"];
  const MISS = ["Қате.", "Өкінішті.", "Келесіде шығады.", "Жақын болды."];

  const allQuestions = [];
  const byNumber = new Map();
  DATA.files.forEach((f) => f.tests.forEach((t) => t.questions.forEach((q) => {
    const item = Object.assign({}, q, { fileTitle: f.title, testTitle: t.title });
    allQuestions.push(item); byNumber.set(q.number, item);
  })));

  function findTest(source, id) {
    if (source === "mix") {
      return { key: "mix#all", title: "Аралас тест", fileTitle: "Барлық тақырыптар",
        questions: shuffle(allQuestions).slice(0, 25) };
    }
    if (source === "wrong") {
      const ws = wrongSet();
      return { key: "wrong#all", title: "Қателер бойынша", fileTitle: "Қате жауап берілген сұрақтар",
        questions: allQuestions.filter((q) => ws.has(q.number)) };
    }
    if (source === "full") {
      return { key: "full#all", title: "Толық емтихан", fileTitle: "Барлық " + allQuestions.length + " сұрақ",
        questions: allQuestions.slice() };
    }
    const f = DATA.files.find((x) => x.source === source);
    const t = f && f.tests.find((x) => String(x.id) === String(id));
    if (!t) return null;
    return { key: source + "#" + t.id, title: t.title, fileTitle: f.title,
      questions: t.questions.map((q) => byNumber.get(q.number)) };
  }

  /* ---------------- router ---------------- */
  let cleanup = null;
  function route() {
    if (cleanup) { cleanup(); cleanup = null; }
    const parts = location.hash.replace(/^#\/?/, "").split("/");
    if (parts[0] === "quiz") {
      const test = findTest(parts[1], parts[2]);
      if (test && test.questions.length) return renderQuiz(test);
    }
    renderHome();
  }
  window.addEventListener("hashchange", route);

  /* ---------------- home ---------------- */
  function renderHome() {
    const res = results(), st = settings(), ws = wrongSet();
    const doneTests = Object.keys(res).filter((k) => !/^(mix|wrong|full)#/.test(k)).length;
    const totalTests = DATA.files.reduce((n, f) => n + f.tests.length, 0);
    document.title = "АиГ — ТЕСТ 2026, тренажёр";
    let html = `<section class="screen">
      <div class="hero"><div class="brand">АГ</div><div>
        <h1>Акушерия және гинекология</h1>
        <p>ТЕСТ 2026 тренажёрі · ${allQuestions.length} сұрақ · ${totalTests} тест</p></div></div>
      <div class="toolbar">
        <button class="chip ${st.timer ? "on" : ""}" data-act="timer">⏱ Таймер: ${st.timer ? st.seconds + " сек" : "өшірулі"}</button>
        ${st.timer ? `<button class="chip" data-act="secs">Уақытты өзгерту</button>` : ""}
        <span class="stat-line">Өтілген тесттер: ${doneTests} / ${totalTests}</span>
      </div>
      <div class="file-section"><div class="file-head"><h2>Жылдам режимдер</h2></div><div class="tests-grid">
        ${specialCard("mix", "🎲", "Аралас тест", "Барлық тақырыптан кездейсоқ 25 сұрақ", res["mix#all"])}
        ${specialCard("full", "📚", "Толық емтихан", "Барлық " + allQuestions.length + " сұрақ қатарынан", res["full#all"])}
        ${ws.size ? specialCard("wrong", "🎯", "Қателерді қайталау", ws.size + " сұрақ, қате жауап берілген", res["wrong#all"]) : ""}
      </div></div>`;
    DATA.files.forEach((f) => {
      html += `<div class="file-section"><div class="file-head"><h2>${esc(f.title)}</h2><span>${f.total} сұрақ · ${f.tests.length} тест</span></div><div class="tests-grid">`;
      f.tests.forEach((t, i) => {
        const r = res[f.source + "#" + t.id];
        html += `<button class="test-card" style="animation-delay:${i * 40}ms" data-go="#/quiz/${f.source}/${t.id}">
          <div class="top"><span class="num">${t.id}</span>${r && r.best >= 80 ? `<span class="badge">✓ өтті</span>` : ""}</div>
          <h3>${esc(t.title)}</h3><div class="meta">№${t.from}–${t.to} · ${t.count} сұрақ</div>
          <div class="best-bar"><i style="width:${r ? r.best : 0}%"></i></div>
          <div class="best-txt">${r ? `Үздік: ${r.best}% · әрекет: ${r.attempts}` : "Әлі өтілмеген"}</div></button>`;
      });
      html += `</div></div>`;
    });
    html += `</section><div class="signature"><i></i>АиГ тренажёр</div>`;
    app.innerHTML = html;

    app.onclick = (e) => {
      const go = e.target.closest("[data-go]");
      if (go) { location.hash = go.dataset.go; return; }
      const act = e.target.closest("[data-act]");
      if (!act) return;
      const s = settings();
      if (act.dataset.act === "timer") s.timer = !s.timer;
      if (act.dataset.act === "secs") { const opts = [30, 45, 60, 90]; s.seconds = opts[(opts.indexOf(s.seconds) + 1) % opts.length]; }
      store.set(K_SET, s); renderHome();
    };
  }
  function specialCard(src, icon, title, meta, r) {
    return `<button class="test-card special" data-go="#/quiz/${src}/all">
      <div class="top"><span class="num">${icon}</span></div><h3>${esc(title)}</h3><div class="meta">${esc(meta)}</div>
      <div class="best-txt">${r ? `Үздік: ${r.best}% · соңғы: ${r.last}%` : ""}</div></button>`;
  }

  /* ---------------- quiz ---------------- */
  function renderQuiz(test) {
    const st = settings();
    const qs = shuffle(test.questions).map((q) => ({ q, opts: shuffle(q.options.map((o, i) => Object.assign({ i }, o))) }));
    const answers = []; // {q, chosen:[idx], ok}
    let idx = 0, streak = 0, bestStreak = 0, answered = false, selected = new Set();
    let timerId = null, left = 0;
    const startedAt = Date.now();
    document.title = test.title + " — АиГ";

    function stopTimer() { if (timerId) { clearInterval(timerId); timerId = null; } }
    cleanup = () => { stopTimer(); document.onkeydown = null; };

    function show() {
      answered = false; selected = new Set();
      const { q, opts } = qs[idx];
      const multi = opts.filter((o) => o.correct).length > 1;
      const imgs = (q.images || []).map((s) => `<img src="${esc(s)}" alt="Сурет" loading="lazy">`).join("");
      app.innerHTML = `<section class="quiz screen">
        <div class="qbar">
          <button class="icon-btn" data-act="exit" title="Шығу">✕</button>
          <span class="counter">${idx + 1} / ${qs.length}</span>
          ${streak >= 2 ? `<span class="streak">🔥 ${streak}</span>` : ""}
          <span class="spacer"></span>
          ${st.timer ? `<div class="timer" id="timer"><svg width="42" height="42"><circle class="bg" cx="21" cy="21" r="17"/><circle class="fg" cx="21" cy="21" r="17" stroke-dasharray="106.8" stroke-dashoffset="0"/></svg><b>${st.seconds}</b></div>` : ""}
        </div>
        <div class="progress"><i style="width:${(idx / qs.length) * 100}%"></i></div>
        <div class="qlabel">${esc(q.fileTitle)} · ${esc(q.testTitle)} · №${q.number} файлда</div>
        <p class="qtext">${esc(q.text)}</p>
        ${imgs ? `<div class="qimgs">${imgs}</div>` : ""}
        ${multi ? `<div class="note">Бірнеше дұрыс жауап — барлығын белгілеңіз</div>` : ""}
        <div class="options">${opts.map((o, i) => `<button class="opt" data-i="${i}" style="animation-delay:${i * 30}ms"><span class="k">${LETTERS[i]}</span><span class="t">${esc(o.text)}</span><span class="mark"></span></button>`).join("")}</div>
        <div id="fb"></div>
        <div class="actions" id="actions">${multi ? `<button class="btn" data-act="check">Тексеру</button>` : ""}</div>
        <div class="hint">Пернетақта: 1–${opts.length} — жауап таңдау · Enter — келесі</div>
      </section>`;

      if (st.timer) {
        left = st.seconds;
        const ring = app.querySelector("#timer");
        timerId = setInterval(() => {
          left--;
          ring.querySelector("b").textContent = left;
          ring.querySelector(".fg").setAttribute("stroke-dashoffset", String(106.8 * (1 - left / st.seconds)));
          ring.classList.toggle("warn", left <= 10 && left > 5);
          ring.classList.toggle("danger", left <= 5);
          if (left <= 0) { stopTimer(); submit(true); }
        }, 1000);
      }

      app.onclick = (e) => {
        const act = e.target.closest("[data-act]");
        const opt = e.target.closest(".opt");
        const img = e.target.closest(".qimgs img");
        if (img) return lightbox(img.src);
        if (act) {
          if (act.dataset.act === "exit") {
            if (answers.length === 0 || confirm("Тесттен шығасыз ба? Нәтиже сақталмайды.")) location.hash = "#/";
          } else if (act.dataset.act === "check") submit(false);
          else if (act.dataset.act === "next") next();
          return;
        }
        if (opt && !answered) choose(Number(opt.dataset.i), multi);
      };
      document.onkeydown = (e) => {
        if (document.querySelector(".lightbox")) { if (e.key === "Escape") document.querySelector(".lightbox").remove(); return; }
        const n = parseInt(e.key, 10);
        if (!answered && n >= 1 && n <= opts.length) choose(n - 1, multi);
        else if (e.key === "Enter") { e.preventDefault(); answered ? next() : multi && submit(false); }
        else if (e.key === "Escape") app.querySelector('[data-act="exit"]').click();
      };
    }

    function choose(i, multi) {
      if (multi) {
        selected.has(i) ? selected.delete(i) : selected.add(i);
        app.querySelectorAll(".opt").forEach((b, j) => b.classList.toggle("on", selected.has(j)));
        app.querySelectorAll(".opt").forEach((b, j) => (b.style.borderColor = selected.has(j) ? "var(--accent)" : ""));
      } else { selected = new Set([i]); submit(false); }
    }

    function submit(timeout) {
      if (answered) return;
      answered = true; stopTimer();
      const { q, opts } = qs[idx];
      const correctIdx = opts.map((o, i) => (o.correct ? i : -1)).filter((i) => i >= 0);
      const ok = selected.size === correctIdx.length && correctIdx.every((i) => selected.has(i));
      answers.push({ q, chosen: [...selected].map((i) => opts[i].text), ok, timeout: timeout && !selected.size });
      if (ok) { streak++; bestStreak = Math.max(bestStreak, streak); } else streak = 0;

      const ws = wrongSet();
      ok ? ws.delete(q.number) : ws.add(q.number);
      store.set(K_WRONG, [...ws]);

      app.querySelectorAll(".opt").forEach((b, j) => {
        b.disabled = true; b.style.borderColor = "";
        const mark = b.querySelector(".mark");
        if (opts[j].correct) { b.classList.add("correct"); mark.textContent = "✓"; if (!selected.has(j) && correctIdx.length > 1) b.style.borderStyle = "dashed"; }
        else if (selected.has(j)) { b.classList.add("wrong"); mark.textContent = "✗"; }
        else b.classList.add("dim");
      });
      const right = opts.filter((o) => o.correct).map((o) => esc(o.text)).join("; ");
      app.querySelector("#fb").innerHTML = `<div class="feedback ${ok ? "ok" : "bad"}">
        <div class="head">${ok ? pick(PRAISE) + (streak >= 3 ? ` 🔥 ${streak} қатарынан` : " +1 ұпай") : (timeout && !selected.size ? "⏱ Уақыт бітті." : pick(MISS))}</div>
        ${ok ? "" : `<div>Дұрыс жауап: <b>${right}</b></div>`}
        ${q.note ? `<div class="note">${esc(q.note)}</div>` : ""}</div>`;
      app.querySelector("#actions").innerHTML = `<button class="btn" data-act="next">${idx + 1 < qs.length ? "Келесі →" : "Нәтиже"}</button>`;
      const sp = app.querySelector(".streak"); if (sp) { sp.textContent = "🔥 " + streak; sp.classList.add("bump"); }
    }

    function next() {
      if (idx + 1 < qs.length) { idx++; show(); window.scrollTo({ top: 0, behavior: "smooth" }); }
      else finish();
    }

    function finish() {
      stopTimer(); document.onkeydown = null;
      const correct = answers.filter((a) => a.ok).length;
      const pct = Math.round((correct / qs.length) * 100);
      const res = results();
      const prev = res[test.key];
      res[test.key] = { best: Math.max(pct, prev ? prev.best : 0), attempts: (prev ? prev.attempts : 0) + 1, last: pct };
      store.set(K_RES, res);
      renderResult(test, answers, pct, correct, qs.length, bestStreak, Math.round((Date.now() - startedAt) / 1000), !prev || pct > prev.best);
    }

    show();
  }

  /* ---------------- result ---------------- */
  function renderResult(test, answers, pct, correct, total, bestStreak, secs, record) {
    const C = 2 * Math.PI * 70;
    const mm = Math.floor(secs / 60), ss = String(secs % 60).padStart(2, "0");
    const title = pct >= 90 ? "Керемет нәтиже!" : pct >= 70 ? "Жақсы!" : pct >= 50 ? "Жаман емес" : "Тағы қайталау керек";
    const wrong = answers.filter((a) => !a.ok);
    app.innerHTML = `<section class="result-card screen">
      <div class="sub">${esc(test.fileTitle)} · ${esc(test.title)}</div>
      <div class="ring"><svg width="170" height="170"><circle class="bg" cx="85" cy="85" r="70"/><circle class="fg" id="ringfg" cx="85" cy="85" r="70" stroke-dasharray="${C}" stroke-dashoffset="${C}"/></svg>
        <div class="val"><b>${pct}%</b><span>${correct} / ${total}</span></div></div>
      <h1>${title}</h1><div class="sub">${record ? "Жаңа рекорд 🎉" : ""}</div>
      <div class="stats">
        <div class="stat"><b>${correct}</b><span>дұрыс</span></div>
        <div class="stat"><b>${total - correct}</b><span>қате</span></div>
        <div class="stat"><b>🔥 ${bestStreak}</b><span>үздік серия</span></div>
        <div class="stat"><b>${mm}:${ss}</b><span>уақыт</span></div></div>
      <div class="center-actions">
        <button class="btn" data-act="again">Қайта өту</button>
        ${wrong.length ? `<button class="btn ghost" data-act="wrong">Қателерді қайталау</button>` : ""}
        <button class="btn ghost" data-act="home">Тесттер тізімі</button></div>
      ${wrong.length ? `<div class="mistakes"><h2>Қателер (${wrong.length})</h2>${wrong.map((a) => `<div class="mistake">
        <div class="q">№${a.q.number}. ${esc(a.q.text)}</div>
        <div class="row yours">Сіздің жауабыңыз: ${a.chosen.length ? a.chosen.map(esc).join("; ") : "— (уақыт бітті)"}</div>
        <div class="row right">Дұрыс жауап: ${a.q.options.filter((o) => o.correct).map((o) => esc(o.text)).join("; ")}</div>
        ${a.q.note ? `<div class="note">${esc(a.q.note)}</div>` : ""}</div>`).join("")}</div>` : ""}
    </section>`;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const fg = document.getElementById("ringfg"); if (fg) fg.setAttribute("stroke-dashoffset", String(C * (1 - pct / 100)));
    }));
    if (pct >= 80) confetti();
    app.onclick = (e) => {
      const act = e.target.closest("[data-act]"); if (!act) return;
      if (act.dataset.act === "home") location.hash = "#/";
      if (act.dataset.act === "again") route();
      if (act.dataset.act === "wrong") { if (location.hash === "#/quiz/wrong/all") route(); else location.hash = "#/quiz/wrong/all"; }
    };
  }

  function confetti() {
    const colors = ["#c96442", "#4f8a5b", "#b9862a", "#6c7fb8", "#d9a0c4"];
    for (let i = 0; i < 70; i++) {
      const c = document.createElement("i");
      c.className = "confetti";
      c.style.left = Math.random() * 100 + "vw";
      c.style.background = pick(colors);
      c.style.animationDuration = 2 + Math.random() * 2 + "s";
      c.style.animationDelay = Math.random() * 0.6 + "s";
      document.body.appendChild(c);
      setTimeout(() => c.remove(), 5000);
    }
  }

  function lightbox(src) {
    const d = document.createElement("div");
    d.className = "lightbox"; d.innerHTML = `<img src="${esc(src)}" alt="">`;
    d.onclick = () => d.remove();
    document.body.appendChild(d);
  }

  route();
})();
