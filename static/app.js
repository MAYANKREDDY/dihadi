(() => {
  "use strict";

  // Detect low-memory devices to disable translucent blur fallbacks
  if (typeof navigator.deviceMemory === "number" && navigator.deviceMemory <= 1) {
    document.body.classList.add("no-glass");
  }

  // Progressive enhancement: enable Chromium SVG refraction on Speak orb
  const isChromium =
    Boolean(window.chrome) &&
    /Chrome|Chromium|Edg/.test(navigator.userAgent) &&
    CSS.supports("backdrop-filter", "blur(1px)");
  if (isChromium) {
    document.body.classList.add("chromium-lens");
  }

  const STORAGE_CONSENT = "dihadi_consent";
  const STORAGE_LANG = "dihadi_lang";

  const state = {
    consent: localStorage.getItem(STORAGE_CONSENT), // "yes" | "no" | null
    langCode: localStorage.getItem(STORAGE_LANG) || "en-IN",
    activeTab: "worker",
    entries: [],
    employers: [],
    selectedEmployer: "ALL",
    stats: { days_logged: 0, confirmed_count: 0, unpaid_total: 0, score: 0 },
    currentTranscript: "",
    isListening: false,
    isLoading: true,
    voices: [],
    confirmResolver: null,
  };

  // DOM helpers
  const $ = (id) => document.getElementById(id);

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getLangObj(code = state.langCode) {
    return (
      window.DIHADI_LANGUAGES.find((l) => l.code === code) ||
      window.DIHADI_LANGUAGES[0]
    );
  }

  function getPrompts() {
    const lang = getLangObj();
    if (lang.hasPrompts && window.DIHADI_PROMPTS[lang.base]) {
      return { prompts: window.DIHADI_PROMPTS[lang.base], speakLang: lang.code };
    }
    return { prompts: window.DIHADI_PROMPTS.en, speakLang: "en-IN" };
  }

  // Toast
  let toastTimer = null;
  function showToast(message) {
    const toast = $("toast");
    toast.textContent = message;
    toast.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.add("hidden");
    }, 3400);
  }

  // Voices loading
  function refreshVoices() {
    if (!("speechSynthesis" in window)) return;
    state.voices = window.speechSynthesis.getVoices() || [];
  }
  refreshVoices();
  if ("speechSynthesis" in window && typeof window.speechSynthesis.onvoiceschanged !== "undefined") {
    window.speechSynthesis.onvoiceschanged = refreshVoices;
  }

  function hasVoiceForLang(code) {
    if (!state.voices || state.voices.length === 0) return true; // Unknown until loaded
    const base = code.split("-")[0].toLowerCase();
    return state.voices.some((v) => {
      const vl = (v.lang || "").toLowerCase();
      return vl === code.toLowerCase() || vl.startsWith(base + "-") || vl === base;
    });
  }

  // Speech output helper: stops prior speech, resolves on end or 9-second timeout
  function speak(text, forcedLang = null) {
    return new Promise((resolve) => {
      if (!("speechSynthesis" in window) || !text) {
        resolve();
        return;
      }
      try {
        window.speechSynthesis.cancel();
      } catch (_) {
        // Ignore cancel errors
      }

      const { speakLang } = getPrompts();
      const targetLang = forcedLang || speakLang;
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = targetLang;
      utter.rate = 0.96;

      if (state.voices.length > 0) {
        const base = targetLang.split("-")[0].toLowerCase();
        const match =
          state.voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase()) ||
          state.voices.find((v) => v.lang.toLowerCase().startsWith(base + "-") || v.lang.toLowerCase() === base);
        if (match) utter.voice = match;
      }

      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve();
      };

      const timer = setTimeout(finish, 9000);
      utter.onend = finish;
      utter.onerror = finish;

      try {
        window.speechSynthesis.speak(utter);
      } catch (_) {
        finish();
      }
    });
  }

  // Speech input helper: listens for one utterance and returns transcript or rejects with reason
  function listenOnce() {
    return new Promise((resolve, reject) => {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) {
        reject({ code: "unsupported", message: "Unsupported browser" });
        return;
      }
      if (!navigator.onLine) {
        reject({ code: "offline", message: "Offline" });
        return;
      }

      const recognition = new SR();
      const lang = getLangObj();
      recognition.lang = lang.code;
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.continuous = false;

      let settled = false;
      const safetyTimer = setTimeout(() => {
        if (settled) return;
        settled = true;
        try {
          recognition.abort();
        } catch (_) {}
        reject({ code: "no-speech", message: "No speech heard" });
      }, 10000);

      recognition.onresult = (event) => {
        if (settled) return;
        settled = true;
        clearTimeout(safetyTimer);
        const transcript = event.results?.[0]?.[0]?.transcript?.trim() || "";
        if (!transcript) {
          reject({ code: "no-speech", message: "No speech heard" });
        } else {
          resolve(transcript);
        }
      };

      recognition.onerror = (event) => {
        if (settled) return;
        settled = true;
        clearTimeout(safetyTimer);
        const err = event.error || "";
        if (err === "not-allowed" || err === "service-not-allowed") {
          reject({ code: "permission", message: "Permission denied" });
        } else if (err === "network") {
          reject({ code: "network", message: "Network error" });
        } else {
          reject({ code: "no-speech", message: "No speech heard" });
        }
      };

      recognition.onend = () => {
        if (settled) return;
        settled = true;
        clearTimeout(safetyTimer);
        reject({ code: "no-speech", message: "No speech heard" });
      };

      try {
        recognition.start();
      } catch (_) {
        settled = true;
        clearTimeout(safetyTimer);
        reject({ code: "unsupported", message: "Could not start speech recognition" });
      }
    });
  }

  // Accessible Confirmation Dialog
  function askConfirm({ title, message, yesLabel = "Yes, continue", noLabel = "Cancel" }) {
    return new Promise((resolve) => {
      state.confirmResolver = resolve;
      $("confirm-dialog-title").textContent = title;
      $("confirm-dialog-message").textContent = message;
      $("confirm-dialog-yes-label").textContent = yesLabel;
      $("confirm-dialog-no-label").textContent = noLabel;
      $("confirm-dialog").classList.remove("hidden");
      $("confirm-dialog-yes").focus();
    });
  }

  function resolveConfirm(answer) {
    $("confirm-dialog").classList.add("hidden");
    if (state.confirmResolver) {
      const fn = state.confirmResolver;
      state.confirmResolver = null;
      fn(answer);
    }
  }

  // API helpers
  async function apiFetch(url, options = {}) {
    if (!navigator.onLine) {
      throw new Error("OFFLINE");
    }
    const res = await fetch(url, {
      headers: { "Content-Type": "application/json", ...(options.headers || {}) },
      ...options,
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, ok: res.ok, data };
  }

  async function loadAllData() {
    state.isLoading = true;
    renderLedger();
    try {
      const [statsRes, entriesRes, empRes] = await Promise.all([
        apiFetch("/api/stats"),
        apiFetch("/api/entries"),
        apiFetch("/api/employers"),
      ]);
      if (statsRes.ok) state.stats = statsRes.data;
      if (entriesRes.ok) state.entries = entriesRes.data.entries || [];
      if (empRes.ok) state.employers = empRes.data.employers || [];
    } catch (err) {
      const { prompts } = getPrompts();
      const msg = err.message === "OFFLINE" ? prompts.errOffline : prompts.errServer;
      showToast(msg);
      speak(msg);
    } finally {
      state.isLoading = false;
      renderStats();
      renderLedger();
      renderEmployerView();
    }
  }

  // Rendering
  function renderConsentState() {
    const isOff = state.consent !== "yes";
    $("consent-off-banner").classList.toggle("hidden", state.consent !== "no");
    $("entry-consent-warning").classList.toggle("hidden", !isOff);
    $("save-entry-btn").disabled = isOff;
  }

  function renderLanguageLabel() {
    const lang = getLangObj();
    $("current-lang-label").textContent = lang.name;
  }

  function renderStats() {
    $("unpaid-total").textContent = `₹${state.stats.unpaid_total ?? 0}`;
    $("stat-days").textContent = String(state.stats.days_logged ?? 0);
    $("stat-confirmed").textContent = String(state.stats.confirmed_count ?? 0);
    $("stat-score").textContent = String(state.stats.score ?? 0);
  }

  function statusStampHtml(status) {
    const icons = {
      pending: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg>`,
      confirmed: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`,
      paid: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polyline points="8.5 12.5 11 15 15.5 9.5"/></svg>`,
      disputed: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
    };
    const label = status.charAt(0).toUpperCase() + status.slice(1);
    return `<span class="status-stamp stamp-${escapeHtml(status)}">${icons[status] || ""}<span>${escapeHtml(label)}</span></span>`;
  }

  function renderLedger() {
    const container = $("ledger-list");
    if (state.isLoading) {
      container.innerHTML = `<div class="skeleton-card"></div><div class="skeleton-card"></div>`;
      return;
    }

    if (!state.entries.length) {
      container.innerHTML = `
        <div class="empty-state glass-strong">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
            <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
          </svg>
          <div>No entries yet. Tap Speak and say what work you did today.</div>
        </div>`;
      return;
    }

    container.innerHTML = state.entries
      .map((entry) => {
        const skillPart = entry.skill ? `<span>Skill: ${escapeHtml(entry.skill)}</span>` : "";
        const resendBtn =
          entry.status === "disputed"
            ? `<div class="entry-actions">
                <button type="button" class="btn btn-primary btn-full js-resend-btn" data-id="${entry.id}">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
                  </svg>
                  <span>Send again</span>
                </button>
              </div>`
            : "";

        return `
          <article class="entry-card glass-strong status-${escapeHtml(entry.status)}">
            <div class="entry-top">
              <div>
                <h3 class="entry-employer" dir="auto">${escapeHtml(entry.employer)}</h3>
                <div class="entry-meta">${escapeHtml(entry.hours)} hrs · ₹${escapeHtml(entry.amount)}</div>
                <div class="entry-sub">
                  <span>Date: ${escapeHtml(entry.day)}</span>
                  ${skillPart}
                </div>
              </div>
              ${statusStampHtml(entry.status)}
            </div>
            ${resendBtn}
          </article>`;
      })
      .join("");
  }

  function renderEmployerView() {
    const pillsEl = $("employer-pills");
    const listEl = $("employer-list");

    const waitingEntries = state.entries.filter(
      (e) => e.status === "pending" || e.status === "confirmed"
    );

    if (!waitingEntries.length || !state.employers.length) {
      $("employer-picker-wrap").classList.add("hidden");
      listEl.innerHTML = `
        <div class="empty-state glass-strong">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <polyline points="20 6 9 17 4 12" />
          </svg>
          <div>Nothing is waiting for employer confirmation or payment.</div>
        </div>`;
      return;
    }

    $("employer-picker-wrap").classList.remove("hidden");

    const validSelected =
      state.selectedEmployer === "ALL" ||
      state.employers.some(
        (emp) => emp.employer.toLowerCase() === state.selectedEmployer.toLowerCase()
      );
    if (!validSelected) {
      state.selectedEmployer = "ALL";
    }

    const pills = [
      { key: "ALL", label: `All (${waitingEntries.length})` },
      ...state.employers.map((emp) => ({
        key: emp.employer,
        label: `${emp.employer} (${emp.pending_count + emp.confirmed_count})`,
      })),
    ];

    pillsEl.innerHTML = pills
      .map((p) => {
        const active =
          p.key.toLowerCase() === state.selectedEmployer.toLowerCase() ? "active" : "";
        return `<button type="button" class="employer-pill ${active}" data-employer="${escapeHtml(p.key)}" role="option" aria-selected="${Boolean(active)}">${escapeHtml(p.label)}</button>`;
      })
      .join("");

    const filtered =
      state.selectedEmployer === "ALL"
        ? waitingEntries
        : waitingEntries.filter(
            (e) => e.employer.toLowerCase() === state.selectedEmployer.toLowerCase()
          );

    listEl.innerHTML = filtered
      .map((entry) => {
        let actionsHtml = "";
        if (entry.status === "pending") {
          actionsHtml = `
            <div class="entry-actions">
              <div class="yes-no-row">
                <button type="button" class="btn btn-yes js-emp-status" data-id="${entry.id}" data-status="confirmed">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <polyline points="20 6 9 17 4 12"/>
                  </svg>
                  <span>Yes</span>
                </button>
                <button type="button" class="btn btn-no js-emp-status" data-id="${entry.id}" data-status="disputed">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                  </svg>
                  <span>No</span>
                </button>
              </div>
              <button type="button" class="btn btn-glass-strong btn-full js-emp-voice" data-id="${entry.id}" data-amount="${escapeHtml(entry.amount)}">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/>
                  <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
                </svg>
                <span>Answer by voice</span>
              </button>
            </div>`;
        } else if (entry.status === "confirmed") {
          actionsHtml = `
            <div class="entry-actions">
              <button type="button" class="btn btn-primary btn-full js-emp-status" data-id="${entry.id}" data-status="paid">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
                <span>Mark paid</span>
              </button>
            </div>`;
        }

        return `
          <article class="entry-card glass-strong status-${escapeHtml(entry.status)}">
            <div class="entry-top">
              <div>
                <h3 class="entry-employer">Worker: Ramesh · For <span dir="auto">${escapeHtml(entry.employer)}</span></h3>
                <div class="entry-meta">${escapeHtml(entry.hours)} hrs · ₹${escapeHtml(entry.amount)}</div>
                <div class="entry-sub"><span>Date: ${escapeHtml(entry.day)}</span></div>
              </div>
              ${statusStampHtml(entry.status)}
            </div>
            ${actionsHtml}
          </article>`;
      })
      .join("");
  }

  // Language Picker
  function renderLanguageList(query = "") {
    const q = query.trim().toLowerCase();
    const items = window.DIHADI_LANGUAGES.filter(
      (l) =>
        !q ||
        l.name.toLowerCase().includes(q) ||
        l.native.toLowerCase().includes(q) ||
        l.code.toLowerCase().includes(q)
    );

    $("lang-list").innerHTML = items
      .map((l) => {
        const active = l.code === state.langCode ? "active" : "";
        const promptBadge = l.hasPrompts
          ? `<span class="lang-badge badge-prompts">Voice prompts</span>`
          : "";
        const voiceMissing =
          state.voices.length > 0 && !hasVoiceForLang(l.code)
            ? `<span class="lang-badge badge-no-voice">No device voice</span>`
            : "";
        return `
          <li>
            <button type="button" class="lang-row ${active}" data-code="${escapeHtml(l.code)}" role="option" aria-selected="${Boolean(active)}">
              <span class="lang-names">
                <span class="lang-native" dir="${l.rtl ? "rtl" : "ltr"}">${escapeHtml(l.native)}</span>
                <span class="lang-english">${escapeHtml(l.name)}</span>
              </span>
              <span class="lang-badges">${promptBadge}${voiceMissing}</span>
            </button>
          </li>`;
      })
      .join("");
  }

  function openLanguageSheet() {
    refreshVoices();
    $("lang-search-input").value = "";
    renderLanguageList("");
    $("language-sheet").classList.remove("hidden");
    $("lang-search-input").focus();
  }

  function closeLanguageSheet() {
    $("language-sheet").classList.add("hidden");
  }

  // Entry Sheet & Fair Wage
  function updateFieldNeededUI() {
    const emp = $("field-employer").value.trim();
    const hrs = Number($("field-hours").value);
    const amt = Number($("field-amount").value);

    const empMissing = !emp;
    const hrsMissing = !Number.isFinite(hrs) || hrs <= 0;
    const amtMissing = !Number.isFinite(amt) || amt <= 0;

    $("group-employer").classList.toggle("is-needed", empMissing);
    $("needed-employer").classList.toggle("hidden", !empMissing);

    $("group-hours").classList.toggle("is-needed", hrsMissing);
    $("needed-hours").classList.toggle("hidden", !hrsMissing);

    $("group-amount").classList.toggle("is-needed", amtMissing);
    $("needed-amount").classList.toggle("hidden", !amtMissing);

    return { empMissing, hrsMissing, amtMissing };
  }

  async function refreshFairWageHint() {
    const skill = $("field-skill").value;
    const hours = Number($("field-hours").value);
    const amount = Number($("field-amount").value);
    const hintEl = $("fair-wage-hint");

    if (!skill || !Number.isFinite(hours) || hours <= 0 || !Number.isFinite(amount) || amount <= 0) {
      hintEl.classList.add("hidden");
      hintEl.classList.remove("is-below");
      return;
    }

    try {
      const params = new URLSearchParams({
        skill,
        hours: String(hours),
        amount: String(amount),
      });
      const res = await apiFetch(`/api/fair?${params.toString()}`);
      if (!res.ok || !res.data.known_skill) {
        hintEl.classList.add("hidden");
        return;
      }
      const { low, high, below_range } = res.data;
      hintEl.classList.remove("hidden");
      hintEl.classList.toggle("is-below", Boolean(below_range));
      if (below_range) {
        hintEl.textContent = `Pay looks low for ${hours} hrs as a ${skill}. Usual sample range: ₹${low} to ₹${high}.`;
      } else {
        hintEl.textContent = `Usual sample range for ${hours} hrs (${skill}): ₹${low} to ₹${high}.`;
      }
    } catch (_) {
      hintEl.classList.add("hidden");
    }
  }

  async function openEntrySheet(parsed, transcript = "") {
    state.currentTranscript = transcript;
    $("field-employer").value = parsed.employer || "";
    $("field-hours").value = parsed.hours ?? "";
    $("field-amount").value = parsed.amount ?? "";
    $("field-skill").value = parsed.skill || "";

    renderConsentState();
    const { empMissing, hrsMissing, amtMissing } = updateFieldNeededUI();
    await refreshFairWageHint();
    $("entry-sheet").classList.remove("hidden");

    const { prompts } = getPrompts();
    if (!empMissing && !hrsMissing && !amtMissing) {
      await speak(prompts.entryConfirm(parsed.employer, parsed.hours, parsed.amount));
      if ($("entry-sheet").classList.contains("hidden")) return;
      try {
        const reply = await listenOnce();
        if ($("entry-sheet").classList.contains("hidden")) return;
        const yn = window.DIHADI_YES_NO.detect(reply);
        if (yn === "yes") {
          await submitEntryForm();
        } else if (yn === "no") {
          closeEntrySheet();
          showToast("Cancelled.");
        }
      } catch (_) {
        // Silence or unsupported leaves the sheet open for tapping
      }
    } else {
      await speak(prompts.fillEmpty);
      if (empMissing) $("field-employer").focus();
      else if (hrsMissing) $("field-hours").focus();
      else if (amtMissing) $("field-amount").focus();
    }
  }

  function closeEntrySheet() {
    $("entry-sheet").classList.add("hidden");
    if ("speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }
  }

  async function parseAndOpenSheet(text) {
    const clean = (text || "").trim();
    if (!clean) {
      showToast("Please say or type your day's work.");
      return;
    }
    try {
      const res = await apiFetch("/api/parse", {
        method: "POST",
        body: JSON.stringify({ text: clean }),
      });
      if (!res.ok) {
        showToast(res.data.error || "Could not check that text.");
        return;
      }
      await openEntrySheet(res.data, clean);
    } catch (err) {
      const { prompts } = getPrompts();
      const msg = err.message === "OFFLINE" ? prompts.errOffline : prompts.errServer;
      showToast(msg);
      speak(msg);
    }
  }

  async function submitEntryForm(force = false) {
    if (state.consent !== "yes") {
      showToast("Turn saving on from Permission to save entries.");
      return;
    }

    const { empMissing, hrsMissing, amtMissing } = updateFieldNeededUI();
    const { prompts } = getPrompts();
    if (empMissing || hrsMissing || amtMissing) {
      speak(prompts.fillEmpty);
      if (empMissing) $("field-employer").focus();
      else if (hrsMissing) $("field-hours").focus();
      else $("field-amount").focus();
      return;
    }

    const employer = $("field-employer").value.trim();
    const hours = Number($("field-hours").value);
    const amount = Number($("field-amount").value);
    const skill = $("field-skill").value;

    if (hours <= 0 || hours > 24) {
      showToast("Hours must be between 0.5 and 24.");
      $("field-hours").focus();
      return;
    }
    if (amount <= 0 || amount > 100000) {
      showToast("Amount must be between 1 and 100000 rupees.");
      $("field-amount").focus();
      return;
    }

    if (!force && (hours > 16 || amount > 5000)) {
      const ok = await askConfirm({
        title: "Check unusual amount or hours",
        message: `You entered ${hours} hours and ₹${amount} for ${employer}. Do you want to save this entry?`,
        yesLabel: "Yes, save it",
        noLabel: "Go back",
      });
      if (!ok) return;
    }

    try {
      const res = await apiFetch("/api/entries", {
        method: "POST",
        body: JSON.stringify({
          employer,
          hours,
          amount,
          skill,
          transcript: state.currentTranscript,
          force,
        }),
      });

      if (res.status === 409) {
        const addAnother = await askConfirm({
          title: "Already logged today",
          message: `You already have an entry for ${employer} today. Add another entry?`,
          yesLabel: "Add another",
          noLabel: "Cancel",
        });
        if (addAnother) {
          await submitEntryForm(true);
        }
        return;
      }

      if (!res.ok) {
        showToast(res.data.error || "Could not save entry.");
        return;
      }

      closeEntrySheet();
      $("work-text-input").value = "";
      $("voice-feedback").classList.add("hidden");
      showToast("Saved.");
      speak(prompts.saved);
      await loadAllData();
    } catch (err) {
      const msg = err.message === "OFFLINE" ? prompts.errOffline : prompts.errServer;
      showToast(msg);
      speak(msg);
    }
  }

  // Speak Orb handler
  async function handleSpeakTap() {
    if (state.isListening) return;
    const wrap = $("orb-wrap");
    const orb = $("speak-orb");
    const label = $("orb-label");
    const feedback = $("voice-feedback");

    state.isListening = true;
    wrap.classList.add("listening");
    orb.setAttribute("aria-pressed", "true");
    label.textContent = "Listening";
    feedback.classList.add("hidden");

    try {
      const transcript = await listenOnce();
      feedback.textContent = `Heard: "${transcript}"`;
      feedback.classList.remove("hidden");
      $("work-text-input").value = transcript;
      await parseAndOpenSheet(transcript);
    } catch (err) {
      const { prompts } = getPrompts();
      let msg = prompts.errNoSpeech;
      if (err?.code === "permission") msg = prompts.errPermission;
      else if (err?.code === "unsupported") msg = prompts.errUnsupported;
      else if (err?.code === "offline") msg = prompts.errOffline;
      else if (err?.code === "network") msg = prompts.errServer;

      feedback.textContent = msg;
      feedback.classList.remove("hidden");
      $("type-drawer").open = true;
      $("work-text-input").focus();
      await speak(msg);
    } finally {
      state.isListening = false;
      wrap.classList.remove("listening");
      orb.setAttribute("aria-pressed", "false");
      label.textContent = "Speak";
    }
  }

  // Status update helper
  async function changeEntryStatus(entryId, status) {
    try {
      const res = await apiFetch(`/api/entries/${entryId}/status`, {
        method: "POST",
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        showToast(res.data.error || "Could not update status.");
        return;
      }
      const messages = {
        confirmed: "Entry confirmed.",
        disputed: "Marked as disputed.",
        paid: "Marked as paid.",
        pending: "Sent again for confirmation.",
      };
      showToast(messages[status] || "Updated.");
      await loadAllData();
    } catch (err) {
      const { prompts } = getPrompts();
      showToast(err.message === "OFFLINE" ? prompts.errOffline : prompts.errServer);
    }
  }

  // Employer Voice Confirm
  async function handleEmployerVoice(entryId, amount) {
    const { prompts } = getPrompts();
    await speak(prompts.employerConfirm(amount));
    try {
      const reply = await listenOnce();
      const yn = window.DIHADI_YES_NO.detect(reply);
      if (yn === "yes") {
        await changeEntryStatus(entryId, "confirmed");
      } else if (yn === "no") {
        await changeEntryStatus(entryId, "disputed");
      } else {
        showToast(prompts.unclearTap);
        await speak(prompts.unclearTap);
      }
    } catch (_) {
      showToast(prompts.unclearTap);
      await speak(prompts.unclearTap);
    }
  }

  // Tab switching
  function switchTab(tab) {
    state.activeTab = tab;
    const isEmployer = tab === "employer";
    $("worker-view").classList.toggle("hidden", isEmployer);
    $("employer-view").classList.toggle("hidden", !isEmployer);
    $("tab-worker").classList.toggle("active", !isEmployer);
    $("tab-employer").classList.toggle("active", isEmployer);
    $("tab-worker").setAttribute("aria-selected", String(!isEmployer));
    $("tab-employer").setAttribute("aria-selected", String(isEmployer));
    document.querySelector(".tab-bar").classList.toggle("employer-active", isEmployer);
  }

  // Consent Modal
  function openConsentModal() {
    $("consent-modal").classList.remove("hidden");
    $("consent-yes-btn").focus();
  }

  function setConsent(value) {
    state.consent = value;
    localStorage.setItem(STORAGE_CONSENT, value);
    $("consent-modal").classList.add("hidden");
    renderConsentState();
  }

  // Event wiring
  function bindEvents() {
    $("tab-worker").addEventListener("click", () => switchTab("worker"));
    $("tab-employer").addEventListener("click", () => switchTab("employer"));

    $("unpaid-card").addEventListener("click", () => {
      const { prompts } = getPrompts();
      speak(prompts.waitingTotal(state.stats.unpaid_total ?? 0));
    });

    $("speak-orb").addEventListener("click", handleSpeakTap);

    $("check-text-btn").addEventListener("click", () => {
      parseAndOpenSheet($("work-text-input").value);
    });

    $("work-text-input").addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        parseAndOpenSheet($("work-text-input").value);
      }
    });

    document.querySelectorAll(".example-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        const text = chip.getAttribute("data-example") || "";
        $("work-text-input").value = text;
        parseAndOpenSheet(text);
      });
    });

    // Entry sheet events
    ["field-employer", "field-hours", "field-amount", "field-skill"].forEach((id) => {
      $(id).addEventListener("input", () => {
        updateFieldNeededUI();
        refreshFairWageHint();
      });
      $(id).addEventListener("change", () => {
        updateFieldNeededUI();
        refreshFairWageHint();
      });
    });

    $("entry-form").addEventListener("submit", (e) => {
      e.preventDefault();
      submitEntryForm(false);
    });

    $("cancel-entry-btn").addEventListener("click", closeEntrySheet);

    // Ledger delegated events (Send again)
    $("ledger-list").addEventListener("click", (e) => {
      const btn = e.target.closest(".js-resend-btn");
      if (btn) {
        const id = Number(btn.getAttribute("data-id"));
        changeEntryStatus(id, "pending");
      }
    });

    // Employer view delegated events
    $("employer-pills").addEventListener("click", (e) => {
      const pill = e.target.closest(".employer-pill");
      if (pill) {
        state.selectedEmployer = pill.getAttribute("data-employer") || "ALL";
        renderEmployerView();
      }
    });

    $("employer-list").addEventListener("click", (e) => {
      const statusBtn = e.target.closest(".js-emp-status");
      if (statusBtn) {
        const id = Number(statusBtn.getAttribute("data-id"));
        const status = statusBtn.getAttribute("data-status");
        changeEntryStatus(id, status);
        return;
      }
      const voiceBtn = e.target.closest(".js-emp-voice");
      if (voiceBtn) {
        const id = Number(voiceBtn.getAttribute("data-id"));
        const amount = voiceBtn.getAttribute("data-amount") || "0";
        handleEmployerVoice(id, amount);
      }
    });

    // Consent modal events
    $("permission-btn").addEventListener("click", openConsentModal);

    $("consent-yes-btn").addEventListener("click", () => {
      setConsent("yes");
      showToast("Saving turned on.");
    });

    $("consent-no-btn").addEventListener("click", () => {
      setConsent("no");
      showToast("Saving is turned off.");
    });

    $("consent-listen-btn").addEventListener("click", async () => {
      const { prompts } = getPrompts();
      await speak(prompts.consentRead);
      try {
        const reply = await listenOnce();
        const yn = window.DIHADI_YES_NO.detect(reply);
        if (yn === "yes") {
          setConsent("yes");
          showToast("Saving turned on.");
          speak(prompts.voiceConsentSaved);
        } else if (yn === "no") {
          setConsent("no");
          showToast("Saving is turned off.");
          speak(prompts.voiceConsentDeclined);
        }
      } catch (_) {
        // Leave modal open for tapping
      }
    });

    // Language sheet events
    $("lang-picker-btn").addEventListener("click", openLanguageSheet);
    $("close-lang-btn").addEventListener("click", closeLanguageSheet);
    $("lang-search-input").addEventListener("input", (e) => {
      renderLanguageList(e.target.value);
    });
    $("lang-list").addEventListener("click", (e) => {
      const row = e.target.closest(".lang-row");
      if (!row) return;
      const code = row.getAttribute("data-code");
      if (code) {
        state.langCode = code;
        localStorage.setItem(STORAGE_LANG, code);
        renderLanguageLabel();
        closeLanguageSheet();
        showToast(`Language: ${getLangObj(code).name}`);
      }
    });

    // Delete all data
    $("delete-data-btn").addEventListener("click", async () => {
      const ok = await askConfirm({
        title: "Delete all your data?",
        message: "This will permanently delete all work entries on this server.",
        yesLabel: "Delete everything",
        noLabel: "Keep my data",
      });
      if (!ok) return;
      try {
        const res = await apiFetch("/api/data", { method: "DELETE" });
        if (res.ok) {
          showToast("All data deleted.");
          await loadAllData();
        }
      } catch (err) {
        const { prompts } = getPrompts();
        showToast(err.message === "OFFLINE" ? prompts.errOffline : prompts.errServer);
      }
    });

    // Confirmation dialog buttons
    $("confirm-dialog-yes").addEventListener("click", () => resolveConfirm(true));
    $("confirm-dialog-no").addEventListener("click", () => resolveConfirm(false));

    // Escape closes sheets/dialogs
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      if (!$("confirm-dialog").classList.contains("hidden")) {
        resolveConfirm(false);
      } else if (!$("language-sheet").classList.contains("hidden")) {
        closeLanguageSheet();
      } else if (!$("entry-sheet").classList.contains("hidden")) {
        closeEntrySheet();
      }
    });
  }

  // Initialize
  function init() {
    renderLanguageLabel();
    renderConsentState();
    bindEvents();
    loadAllData();
    if (state.consent !== "yes" && state.consent !== "no") {
      openConsentModal();
    }
  }

  init();
})();
