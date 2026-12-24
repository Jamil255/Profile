const GITHUB_USER = "Jamil255";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

document.getElementById("year").textContent = new Date().getFullYear();

// ---------- GitHub stats (followers · repos) ----------
fetch(`https://api.github.com/users/${GITHUB_USER}`)
  .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
  .then((u) => {
    document.getElementById("gh-stats").textContent =
      `${u.followers} followers · ${u.public_repos} repos`;
  })
  .catch(() => {});

// ---------- Contribution heatmap ----------
const heatmap = document.getElementById("heatmap");
const totalEl = document.getElementById("contrib-total");

function el(tag, className) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  return node;
}

function renderHeatmap(days) {
  // Pad the start so the first column begins on Sunday.
  const first = new Date(days[0].date + "T00:00:00");
  const padded = Array(first.getDay()).fill(null).concat(days);

  const weeks = [];
  for (let i = 0; i < padded.length; i += 7) weeks.push(padded.slice(i, i + 7));

  const monthsRow = el("div", "hm-months");
  const grid = el("div", "hm-grid");
  let lastMonth = -1;
  let lastLabelWeek = -10;
  let lastLabelEl = null;

  weeks.forEach((week, wi) => {
    // Label the first week of each month. If two labels would collide
    // (e.g. a partial month at the very start), keep only the newer one.
    const firstDay = week.find(Boolean);
    const m = el("div", "hm-month");
    if (firstDay) {
      const month = new Date(firstDay.date + "T00:00:00").getMonth();
      if (month !== lastMonth && wi < weeks.length - 2) {
        if (wi - lastLabelWeek < 3 && lastLabelEl) lastLabelEl.remove();
        const label = el("span");
        label.textContent = MONTHS[month];
        m.appendChild(label);
        lastLabelWeek = wi;
        lastLabelEl = label;
      }
      lastMonth = month;
    }
    monthsRow.appendChild(m);

    const col = el("div", "hm-week");
    for (let d = 0; d < 7; d++) {
      const day = week[d];
      const cell = el("div", "hm-cell " + (day ? `lv${day.level}` : "hm-empty"));
      if (day) {
        const n = day.count;
        cell.title = `${n} contribution${n === 1 ? "" : "s"} on ${day.date}`;
      }
      col.appendChild(cell);
    }
    grid.appendChild(col);
  });

  heatmap.replaceChildren(monthsRow, grid);
}

fetch(`https://github-contributions-api.jogruber.de/v4/${GITHUB_USER}?y=last`)
  .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
  .then((data) => {
    const days = data.contributions || [];
    if (!days.length) throw new Error("no data");
    renderHeatmap(days);
    const total = days.reduce((sum, d) => sum + d.count, 0);
    totalEl.textContent = `${total.toLocaleString()} contributions in the last year`;
  })
  .catch(() => {
    const msg = el("div", "heatmap-error");
    msg.textContent = "couldn't load activity — see github.com/" + GITHUB_USER;
    heatmap.replaceChildren(msg);
  });

// ---------- Contact ----------
const CONTACT_EMAIL = "jamilafzal255@gmail.com";
// Optional: paste a form endpoint (e.g. https://formspree.io/f/xxxxxxx) to receive
// messages directly. Left empty, the form opens the visitor's email app instead.
const FORM_ENDPOINT = "";

// Copy email to clipboard.
const copyBtn = document.getElementById("copy-email");
if (copyBtn) {
  copyBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(copyBtn.dataset.copy);
      copyBtn.textContent = "copied ✓";
    } catch {
      copyBtn.textContent = "press ctrl+c";
      const range = document.createRange();
      range.selectNodeContents(copyBtn.previousElementSibling);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
    }
    copyBtn.classList.add("is-done");
    setTimeout(() => {
      copyBtn.textContent = "copy";
      copyBtn.classList.remove("is-done");
    }, 2000);
  });
}

// Live local time in Pakistan.
const timeEl = document.getElementById("local-time");
if (timeEl) {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Karachi",
    hour: "2-digit",
    minute: "2-digit",
  });
  const tick = () => (timeEl.textContent = `${fmt.format(new Date())} PKT (UTC+5)`);
  tick();
  setInterval(tick, 30000);
}

// Contact form.
const form = document.getElementById("contact-form");
if (form) {
  const statusEl = document.getElementById("form-status");
  const submitBtn = form.querySelector("button[type=submit]");
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const setStatus = (text) => (statusEl.textContent = text);
  const thanksEl = document.getElementById("form-thanks");

  // Replace the form with a simple thank-you line.
  function showThanks() {
    form.reset();
    form.hidden = true;
    thanksEl.hidden = false;
    thanksEl.focus();
  }

  form.addEventListener("input", (e) => e.target.removeAttribute("aria-invalid"));

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    if (data.company_site) return; // bot filled the spam trap

    const name = (data.name || "").trim();
    const email = (data.email || "").trim();
    const message = (data.message || "").trim();

    const bad = [];
    if (!name) bad.push(form.elements.name);
    if (!EMAIL_RE.test(email)) bad.push(form.elements.email);
    if (message.length < 10) bad.push(form.elements.message);
    if (bad.length) {
      bad.forEach((f) => f.setAttribute("aria-invalid", "true"));
      bad[0].focus();
      setStatus(
        bad[0] === form.elements.email
          ? "please enter a valid email address."
          : bad[0] === form.elements.message
            ? "please write a message (at least 10 characters)."
            : "please enter your name."
      );
      return;
    }

    if (FORM_ENDPOINT) {
      submitBtn.disabled = true;
      setStatus("sending…");
      try {
        const res = await fetch(FORM_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ name, email, message }),
        });
        if (!res.ok) throw new Error(res.status);
        showThanks();
      } catch {
        setStatus(`couldn't send. please email ${CONTACT_EMAIL} directly.`);
      } finally {
        submitBtn.disabled = false;
      }
      return;
    }

    const subject = `Portfolio contact from ${name}`;
    const body = `${message}\n\n— ${name}\n${email}`;
    window.location.href =
      `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    showThanks();
  });
}

// ---------- Nav: highlight the section in view ----------
const navLinks = [...document.querySelectorAll('.nav-links a[href^="#"]')];
const sections = navLinks.map((a) => document.querySelector(a.getAttribute("href"))).filter(Boolean);
if ("IntersectionObserver" in window && sections.length) {
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        navLinks.forEach((a) =>
          a.classList.toggle("is-active", a.getAttribute("href") === `#${entry.target.id}`)
        );
      });
    },
    { rootMargin: "-40% 0px -55% 0px" }
  );
  sections.forEach((s) => io.observe(s));
}
