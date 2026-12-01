/* ============================================================
   WHITEBIT FUTURES TOURNAMENT — interactions & state machine
   ============================================================ */
(() => {
  "use strict";

  const STATES = ["logged_out", "logged_in", "joined"];
  const USER = "romanenkos#8816";
  const PROMO_START = new Date("2026-10-23T00:00:00");
  const PROMO_END = new Date("2026-11-10T23:59:59");
  const MIN_VOLUME = 1000;

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const body = document.body;

  /* ---------------- Standings data ---------------- */
  const STANDINGS = [
    { rank: 1,  nick: "sparktaker#7173",          vol: "888,888.00", tri: "up",   top: true },
    { rank: 2,  nick: "nextlash#5206",            vol: "536,035.81", tri: "down", top: true },
    { rank: 3,  nick: "ShadowRift#7271",          vol: "376,572.57", tri: "up",   top: true },
    { rank: 4,  nick: "stormbear#4955",           vol: "98,744.64",  tri: "down", badge: "Photo finish · 364.60 gap" },
    { rank: 5,  nick: "Crex#0558",                vol: "98,380.04",  tri: "up" },
    { rank: 6,  nick: "mission_pancakeswap#0087", vol: "55,692.58",  tri: "down" },
    { rank: 7,  nick: "eastam_polygon#9390",      vol: "50,759.81",  tri: "up" },
    { rank: 8,  nick: "Hulia#9901",               vol: "49,585.91",  tri: "down" },
    { rank: 9,  nick: "KattySatti#43",            vol: "33,395.08",  tri: "up" },
    { rank: 10, nick: "Daryna#8885",              vol: "29,792.86",  tri: "down" },
    { rank: 11, nick: "Majestic_Dragon#9667",     vol: "26,640.69",  tri: "up" },
    { rank: 12, nick: "easy_festival#4424",       vol: "20,056.55",  tri: "down" },
    { rank: 13, nick: "Romance_M#0699",           vol: "19,100.37",  tri: "up" },
    { rank: 14, nick: "Master#5557",              vol: "17,660.82",  tri: "down" },
    { rank: 15, nick: "party_trick#7699",         vol: "16,779.61",  tri: "up" },
  ];

  const FAQ = [
    { q: "When does trading volume start counting?", a: "Volume starts counting from the moment you successfully join the tournament and only for futures trades made during the promo period (23.10 — 10.11.2026).", relevant: ["logged_out", "logged_in"] },
    { q: "Do trades made before joining count?", a: "No. Trades executed before you join the tournament do not count toward your volume. Join first, then trade.", relevant: ["logged_out", "logged_in"] },
    { q: "Which trades count?", a: "All executed futures trades on WhiteBIT during the promo period count. Volume is summed from every filled order, regardless of direction or position size.", relevant: [] },
    { q: "Does spot trading count?", a: "No. Only futures trading volume counts toward the tournament standings.", relevant: [] },
    { q: "Do canceled orders count?", a: "No. Only filled (executed) trades generate volume. Canceled or unfilled orders add nothing to your result.", relevant: [] },
    { q: "How often is my progress updated?", a: "Your volume and rank on the leaderboard update in near real time. Minor delays of up to 15 minutes may occur during periods of high activity.", relevant: ["joined"] },
    { q: "Do sub-account trades count?", a: "No. Volume is counted only on the main account that joined the tournament. Trades made on sub-accounts are not summed.", relevant: [] },
    { q: "What happens to open positions?", a: "Open positions can be held as usual during the promotion. Only executed trades add volume — unrealized profit or loss does not affect your standing.", relevant: [] },
    { q: "How are winners determined?", a: "The 30 participants with the highest futures trading volume during the promo period win. If two participants have equal volume, the higher place goes to whoever reached the volume first.", relevant: [] },
    { q: "When will the results be announced?", a: "Final standings will be published on this page within 5 business days after the promotion ends. Winners will also be notified by email.", relevant: [] },
    { q: "Where can I read the full rules?", a: "The complete terms and conditions are available on the official WhiteBIT website in the promotion&rsquo;s Terms &amp; Conditions section.", relevant: [] },
  ];

  const FAQ_DEFAULT_OPEN = { logged_out: 0, logged_in: 1, joined: 5 };

  const CTA_TEXT = {
    logged_out: "Log in",
    logged_in: "Join",
    joined: "Trade Futures",
  };

  /* ---------------- State machine ---------------- */
  let currentState = null;

  function applyState(state, { updateUrl = true } = {}) {
    if (!STATES.includes(state)) state = "logged_out";
    currentState = state;
    body.dataset.state = state;

    if (updateUrl) {
      const url = new URL(window.location.href);
      url.searchParams.set("state", state);
      window.history.replaceState(null, "", url);
    }

    /* --- CTAs --- */
    $$("[data-cta]").forEach((btn) => { btn.textContent = CTA_TEXT[state]; });
    syncHeaderCta();

    /* --- Hero --- */
    $("#telemetryCard").hidden = state !== "joined";
    $("#userBadge").hidden = state === "logged_out";
    $("#joinedPill").hidden = state !== "joined";
    $("#ctaNote").hidden = state !== "logged_in";

    /* --- Personal card --- */
    renderPersonalCard(state);

    /* --- Steps --- */
    renderSteps(state);

    /* --- Prize ladder active tier --- */
    renderLadder(state);

    /* --- Standings table + personal row --- */
    renderTable(state);

    /* --- FAQ --- */
    renderFaq(state);
  }

  function syncHeaderCta() {
    const headerCta = $("#headerCta");
    headerCta.textContent = CTA_TEXT[currentState];
    headerCta.disabled = false;
    headerCta.classList.remove("btn-ghost");
    headerCta.style.opacity = "";
    headerCta.style.cursor = "";
  }

  /* ---------------- Personal card ---------------- */
  function renderPersonalCard(state) {
    const card = $("#personalCard");
    const nick = $("#pcNickname");
    const hint = $("#pcHint");
    const rank = $("#pcRank");
    const vol = $("#pcVolume");
    const fill = $("#pcProgressFill");
    const bar = $("#pcProgress");
    const caption = $("#pcProgressCaption");
    const cta = $("#pcCta");

    card.classList.remove("is-blurred", "is-locked");
    $$(".pc-stats, .pc-action").forEach((el) => (el.style.display = ""));

    if (state === "logged_out") {
      nick.textContent = "Your spot could be here";
      hint.textContent = "Log in to claim your place in the standings";
      rank.textContent = "—";
      vol.textContent = "—";
      fill.style.width = "0%";
      bar.setAttribute("aria-valuenow", "0");
      caption.textContent = "1,000 USDT minimum volume to qualify";
      cta.textContent = "Log in";
      card.classList.add("is-blurred", "is-locked");
      $$(".pc-stats").forEach((el) => (el.style.display = ""));
    } else if (state === "logged_in") {
      nick.textContent = USER;
      hint.textContent = "Account ready — join to start counting your volume";
      rank.textContent = "—";
      vol.textContent = "0.00 USDT";
      fill.style.width = "0%";
      bar.setAttribute("aria-valuenow", "0");
      caption.textContent = "Join the tournament to start counting volume";
      cta.textContent = "Join";
    } else {
      nick.textContent = USER;
      hint.textContent = "Participating — next prize zone: #20 · VIP level 2";
      rank.innerHTML = '#24 <span class="delta-up">▲ 3</span>';
      vol.textContent = "8,420.50 USDT";
      fill.style.width = "100%";
      bar.setAttribute("aria-valuenow", "100");
      caption.textContent = "1,000 USDT minimum qualified · Next prize zone: #20 — VIP level 2";
      cta.textContent = "Trade Futures";
    }
  }

  /* ---------------- Steps ---------------- */
  function renderSteps(state) {
    const doneCount = { logged_out: 0, logged_in: 2, joined: 3 }[state];
    const activeStep = { logged_out: 1, logged_in: 3, joined: 4 }[state];
    $$(".step").forEach((step) => {
      const n = Number(step.dataset.step);
      step.classList.toggle("done", n <= doneCount);
      step.classList.toggle("active", n === activeStep);
    });
    const rail = $("#railFill");
    const widths = { logged_out: "12%", logged_in: "62%", joined: "100%" };
    rail.style.width = widths[state];
  }

  /* ---------------- Prize ladder ---------------- */
  function renderLadder(state) {
    $$(".tier").forEach((t) => t.classList.remove("mine"));
    /* active tier highlight handled in CSS via body[data-state] */
  }

  /* ---------------- Standings table ---------------- */
  function triIcon(dir) {
    const path = dir === "up" ? "M12 19V5M5 12l7-7 7 7" : "M12 5v14M19 12l-7 7-7-7";
    return `<svg class="icon tri ${dir}" viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
  }

  function personalRowHtml(state) {
    if (state === "logged_out") {
      return `<tr class="personal-row muted">
        <td><span class="rank-cell">?</span></td>
        <td class="nick-cell">Your spot could be here — log in to see your rank</td>
        <td class="num">—</td>
      </tr>`;
    }
    if (state === "logged_in") {
      return `<tr class="personal-row">
        <td><span class="rank-cell">—</span></td>
        <td class="nick-cell">${USER} <span class="photo-badge">Not joined</span></td>
        <td class="num">0.00</td>
      </tr>`;
    }
    return `<tr class="personal-row">
      <td><span class="rank-cell">#24 ${triIcon("up")}</span></td>
      <td class="nick-cell">${USER} <span class="photo-badge" style="color:#04120b;background:var(--accent-primary);border-color:var(--accent-primary)">You</span></td>
      <td class="num">8,420.50</td>
    </tr>`;
  }

  function renderTable(state) {
    const tbody = $("#standingsBody");
    tbody.innerHTML = STANDINGS.map((r) => `
      <tr class="${r.top ? "top-row" : ""}">
        <td><span class="rank-cell">${r.rank} ${r.tri ? triIcon(r.tri) : ""}</span>${r.badge ? `<span class="photo-badge">${r.badge}</span>` : ""}</td>
        <td class="nick-cell">${r.nick}</td>
        <td class="num">${r.vol}</td>
      </tr>`).join("") + personalRowHtml(state);
  }

  /* ---------------- FAQ ---------------- */
  function buildFaq() {
    const acc = $("#accordion");
    acc.innerHTML = FAQ.map((item, i) => `
      <div class="acc-item" data-idx="${i}">
        <h3 class="acc-heading" style="margin:0">
          <button class="acc-trigger" type="button" aria-expanded="false" aria-controls="acc-panel-${i}" id="acc-btn-${i}">
            <span>${item.q}</span>
            <span class="acc-badge" data-relevant hidden>Relevant now</span>
            <svg class="icon acc-chevron" aria-hidden="true"><use href="#i-chev"/></svg>
          </button>
        </h3>
        <div class="acc-panel" id="acc-panel-${i}" role="region" aria-labelledby="acc-btn-${i}">
          <div class="acc-panel-inner"><p>${item.a}</p></div>
        </div>
      </div>`).join("");

    acc.addEventListener("click", (e) => {
      const btn = e.target.closest(".acc-trigger");
      if (!btn) return;
      const item = btn.closest(".acc-item");
      const isOpen = item.classList.contains("open");
      $$(".acc-item.open", acc).forEach((el) => {
        el.classList.remove("open");
        $(".acc-trigger", el).setAttribute("aria-expanded", "false");
      });
      if (!isOpen) {
        item.classList.add("open");
        btn.setAttribute("aria-expanded", "true");
      }
    });
  }

  function renderFaq(state) {
    $$(".acc-item").forEach((el) => {
      const idx = Number(el.dataset.idx);
      const badge = $("[data-relevant]", el);
      badge.hidden = !FAQ[idx].relevant.includes(state);
    });
    const openIdx = FAQ_DEFAULT_OPEN[state];
    $$(".acc-item").forEach((el) => {
      const isOpen = Number(el.dataset.idx) === openIdx;
      el.classList.toggle("open", isOpen);
      $(".acc-trigger", el).setAttribute("aria-expanded", String(isOpen));
    });
  }

  /* ---------------- Countdown ---------------- */
  function pad(n) { return String(n).padStart(2, "0"); }

  const CD_TARGET = Date.now() > PROMO_END
    ? Date.now() + (PROMO_END - PROMO_START)
    : PROMO_END.getTime();

  function tickCountdown() {
    let diff = Math.max(0, CD_TARGET - Date.now());
    const d = Math.floor(diff / 86400000); diff -= d * 86400000;
    const h = Math.floor(diff / 3600000); diff -= h * 3600000;
    const m = Math.floor(diff / 60000); diff -= m * 60000;
    const s = Math.floor(diff / 1000);
    $("#cdD").textContent = pad(d);
    $("#cdH").textContent = pad(h);
    $("#cdM").textContent = pad(m);
    $("#cdS").textContent = pad(s);
  }

  /* ---------------- CTA actions ---------------- */
  function handleCta() {
    if (currentState === "logged_out") openModal();
    else if (currentState === "logged_in") applyState("joined");
    /* joined: non-clickable confirmation pill + Trade Futures header link */
  }

  /* ---------------- Login modal ---------------- */
  const modal = $("#loginModal");
  let lastFocused = null;

  function openModal() {
    lastFocused = document.activeElement;
    modal.hidden = false;
    $("#loginPass").value = "";
    $("#loginNick").focus();
    document.addEventListener("keydown", onModalKeydown);
  }

  function closeModal() {
    modal.hidden = true;
    document.removeEventListener("keydown", onModalKeydown);
    if (lastFocused) lastFocused.focus();
  }

  function onModalKeydown(e) {
    if (e.key === "Escape") { closeModal(); return; }
    if (e.key !== "Tab") return;
    const focusables = $$("button, input, [href]", modal).filter((el) => !el.disabled && el.offsetParent !== null);
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) { last.focus(); e.preventDefault(); }
    else if (!e.shiftKey && document.activeElement === last) { first.focus(); e.preventDefault(); }
  }

  /* ---------------- Count-up on scroll ---------------- */
  function animateCount(el) {
    const to = Number(el.dataset.countTo);
    const dur = 1300;
    if (reducedMotion) { el.textContent = to.toLocaleString("en-US"); return; }
    const start = performance.now();
    function frame(now) {
      const p = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(to * eased).toLocaleString("en-US");
      if (p < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  /* ---------------- Reveal on scroll ---------------- */
  function initReveal() {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("in");
        $$(".count", entry.target).forEach(animateCount);
        io.unobserve(entry.target);
      });
    }, { threshold: 0.18 });
    $$(".reveal").forEach((el) => io.observe(el));
  }

  /* ---------------- Winners matrix (30 dots) ---------------- */
  function buildMatrix() {
    const box = $("#winnersMatrix");
    let html = "";
    for (let i = 0; i < 30; i++) html += `<i class="${i < 30 ? "on" : ""}"></i>`;
    box.innerHTML = html;
  }

  /* ---------------- Hero strips pointer light ---------------- */
  function initStrips() {
    const strips = $("#heroStrips");
    const hero = $("#hero");
    if (window.matchMedia("(hover: none)").matches) return;
    hero.addEventListener("pointermove", (e) => {
      const r = hero.getBoundingClientRect();
      strips.style.setProperty("--mx", `${((e.clientX - r.left) / r.width) * 100}%`);
      strips.style.setProperty("--my", `${((e.clientY - r.top) / r.height) * 100}%`);
    });
  }

  /* ---------------- Prize cluster parallax ---------------- */
  function initParallax() {
    if (reducedMotion) return;
    const cluster = $("#prizeCluster");
    const visual = $("#heroVisual");
    if (window.matchMedia("(hover: none)").matches) return;
    visual.addEventListener("pointermove", (e) => {
      const r = visual.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width - 0.5;
      const ny = (e.clientY - r.top) / r.height - 0.5;
      $$(".pc-item", cluster).forEach((item) => {
        const depth = Number(item.dataset.depth || 20);
        item.style.transform = `translate3d(${(-nx * depth).toFixed(1)}px, ${(-ny * depth).toFixed(1)}px, 0)`;
      });
    });
    visual.addEventListener("pointerleave", () => {
      $$(".pc-item", cluster).forEach((item) => (item.style.transform = ""));
    });
  }

  /* ---------------- Chart line draw ---------------- */
  function drawChartLine() {
    const line = $("#chartLine");
    if (!line || reducedMotion) return;
    const len = line.getTotalLength();
    line.style.strokeDasharray = len;
    line.style.strokeDashoffset = len;
    line.style.transition = "stroke-dashoffset 2.4s cubic-bezier(0.3, 0.6, 0.2, 1)";
    requestAnimationFrame(() => { line.style.strokeDashoffset = "0"; });
  }

  /* ---------------- State preview pills ---------------- */
  function syncPills() {
    $$("[data-state-btn]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.stateBtn === currentState));
    });
  }

  /* ---------------- Back to top ---------------- */
  $("#backTop").addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
  });

  /* ---------------- Wire-up ---------------- */
  function init() {
    buildFaq();
    buildMatrix();
    initReveal();
    initStrips();
    initParallax();
    drawChartLine();
    tickCountdown();
    setInterval(tickCountdown, 1000);

    const params = new URLSearchParams(window.location.search);
    const initial = STATES.includes(params.get("state")) ? params.get("state") : "logged_out";
    applyState(initial, { updateUrl: true });
    syncPills();

    document.addEventListener("click", (e) => {
      if (e.target.closest("[data-cta]")) handleCta();
      const stateBtn = e.target.closest("[data-state-btn]");
      if (stateBtn) { applyState(stateBtn.dataset.stateBtn); syncPills(); }
    });

    $("#loginClose").addEventListener("click", closeModal);
    modal.addEventListener("pointerdown", (e) => { if (e.target === modal) closeModal(); });
    $("#loginForm").addEventListener("submit", (e) => {
      e.preventDefault();
      closeModal();
      applyState("logged_in");
      syncPills();
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();
