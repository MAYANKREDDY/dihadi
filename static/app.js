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
  const STORAGE_USER_NAME = "dihadi_user_name";

  const state = {
    consent: localStorage.getItem(STORAGE_CONSENT), // "yes" | "no" | null
    langCode: localStorage.getItem(STORAGE_LANG) || "en-IN",
    userName: localStorage.getItem(STORAGE_USER_NAME) || "Ramesh",
    activeTab: "worker",
    entries: [],
    employers: [],
    selectedEmployer: "ALL",
    stats: { days_logged: 0, confirmed_count: 0, unpaid_total: 0, score: 0 },
    currentTranscript: "",
    isListening: false,
    activeRecognition: null,
    activeUtterance: null,
    onboardingPending: false,
    entrySessionId: 0,
    speakSessionId: 0,
    consentVoiceSessionId: 0,
    nameVoiceSessionId: 0,
    employerVoiceSessionId: 0,
    lastScore: null,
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

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function abortActiveListening() {
    if (state.activeRecognition) {
      try {
        state.activeRecognition.abort();
      } catch (_) {}
      state.activeRecognition = null;
    }
  }

  function pickVoice(targetLang) {
    if (!state.voices || state.voices.length === 0) return null;
    const exact = targetLang.toLowerCase();
    const base = exact.split("-")[0];
    return (
      state.voices.find((v) => v.localService && v.lang.toLowerCase() === exact) ||
      state.voices.find((v) => v.localService && (v.lang.toLowerCase().startsWith(base + "-") || v.lang.toLowerCase() === base)) ||
      state.voices.find((v) => v.lang.toLowerCase() === exact) ||
      state.voices.find((v) => v.lang.toLowerCase().startsWith(base + "-") || v.lang.toLowerCase() === base) ||
      null
    );
  }

  // Speech output helper: stops prior speech, resolves on end or 9-second timeout
  function speak(text, forcedLang = null) {
    return new Promise((resolve) => {
      if (!("speechSynthesis" in window) || !text) {
        resolve();
        return;
      }

      refreshVoices();
      const synth = window.speechSynthesis;
      const wasActive = synth.speaking || synth.pending;
      if (wasActive) {
        try {
          synth.cancel();
        } catch (_) {}
      }

      const { speakLang } = getPrompts();
      const targetLang = forcedLang || speakLang;
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = targetLang;
      utter.rate = 0.96;

      const match = pickVoice(targetLang);
      if (match) utter.voice = match;

      state.activeUtterance = utter;

      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        if (state.activeUtterance === utter) {
          state.activeUtterance = null;
        }
        resolve();
      };

      const timer = setTimeout(finish, 9000);
      utter.onend = finish;
      utter.onerror = finish;

      const startSpeaking = () => {
        if (done) return;
        try {
          if (synth.paused) synth.resume();
          synth.speak(utter);
        } catch (_) {
          finish();
        }
      };

      if (wasActive) {
        setTimeout(startSpeaking, 60);
      } else {
        startSpeaking();
      }
    });
  }

  function friendlyVoiceError(err) {
    const { prompts } = getPrompts();
    switch (err?.code) {
      case "permission":
        return prompts.errPermission;
      case "no-mic":
        return prompts.errNoMic;
      case "unsupported":
        return prompts.errUnsupported;
      case "insecure":
        return prompts.errInsecure;
      case "lang-unsupported":
        return prompts.errLangUnsupported;
      case "offline":
        return prompts.errOffline;
      case "network":
        return prompts.errServer;
      default:
        return prompts.errNoSpeech;
    }
  }

  // Speech input helper: listens for one utterance (with live interim results) and returns transcript
  function listenOnce({ onInterim = null, langOverride = null } = {}) {
    return new Promise(async (resolve, reject) => {
      if (!window.isSecureContext) {
        reject({ code: "insecure", message: "Secure context required" });
        return;
      }
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) {
        reject({ code: "unsupported", message: "Unsupported browser" });
        return;
      }
      if (!navigator.onLine) {
        reject({ code: "offline", message: "Offline" });
        return;
      }

      abortActiveListening();

      const recognition = new SR();
      const langCode = langOverride || getLangObj().code;
      recognition.lang = langCode;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognition.continuous = false;

      // Progressive enhancement: use on-device recognition when browser reports it available
      if (typeof SR.available === "function") {
        try {
          const avail = await SR.available({ langs: [langCode], processLocally: true });
          if (avail === "available" && "processLocally" in recognition) {
            recognition.processLocally = true;
          }
        } catch (_) {}
      }

      state.activeRecognition = recognition;
      let latestTranscript = "";
      let finalTranscript = "";
      let settled = false;

      const cleanup = () => {
        clearTimeout(safetyTimer);
        if (state.activeRecognition === recognition) {
          state.activeRecognition = null;
        }
      };

      const safetyTimer = setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        try {
          recognition.abort();
        } catch (_) {}
        const best = (finalTranscript || latestTranscript).trim();
        if (best) {
          resolve(best);
        } else {
          reject({ code: "no-speech", message: "No speech heard" });
        }
      }, 12000);

      recognition.onresult = (event) => {
        let interim = "";
        let finalized = "";
        for (let i = 0; i < event.results.length; i += 1) {
          const part = event.results[i][0]?.transcript || "";
          if (event.results[i].isFinal) {
            finalized += (finalized ? " " : "") + part;
          } else {
            interim += (interim ? " " : "") + part;
          }
        }
        if (finalized.trim()) {
          finalTranscript = finalized.trim();
        }
        latestTranscript = (finalTranscript || interim).trim();

        if (latestTranscript && typeof onInterim === "function") {
          onInterim(latestTranscript);
        }

        if (finalTranscript && !settled) {
          settled = true;
          cleanup();
          try {
            recognition.stop();
          } catch (_) {}
          resolve(finalTranscript);
        }
      };

      recognition.onerror = (event) => {
        if (settled) return;
        settled = true;
        cleanup();
        const err = event.error || "";
        if (err === "not-allowed" || err === "service-not-allowed") {
          reject({ code: "permission", message: "Permission denied" });
        } else if (err === "audio-capture") {
          reject({ code: "no-mic", message: "No microphone found" });
        } else if (err === "language-not-supported") {
          reject({ code: "lang-unsupported", message: "Language not supported" });
        } else if (err === "network") {
          reject({ code: "network", message: "Network error" });
        } else if (err === "aborted") {
          const best = (finalTranscript || latestTranscript).trim();
          if (best) resolve(best);
          else reject({ code: "aborted", message: "Listening stopped" });
        } else {
          reject({ code: "no-speech", message: "No speech heard" });
        }
      };

      recognition.onend = () => {
        if (settled) return;
        settled = true;
        cleanup();
        const best = (finalTranscript || latestTranscript).trim();
        if (best) {
          resolve(best);
        } else {
          reject({ code: "no-speech", message: "No speech heard" });
        }
      };

      try {
        recognition.start();
      } catch (_) {
        settled = true;
        cleanup();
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
      cache: "no-store",
      headers: { "Content-Type": "application/json", ...(options.headers || {}) },
      ...options,
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, ok: res.ok, data };
  }

  async function loadAllData({ silent = false } = {}) {
    if (!silent) {
      state.isLoading = true;
      renderLedger();
    }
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

  function renderUserName() {
    const name = state.userName || "Ramesh";
    $("greeting-name").textContent = name;
    $("employer-sub-name").textContent = name;
    renderEmployerView();
  }

  function renderStats() {
    const score = Number(state.stats.score ?? 0);
    $("unpaid-total").textContent = `₹${state.stats.unpaid_total ?? 0}`;
    $("stat-days").textContent = String(state.stats.days_logged ?? 0);
    $("stat-confirmed").textContent = String(state.stats.confirmed_count ?? 0);
    $("stat-score").textContent = String(score);
    const clamped = Math.max(0, Math.min(100, score));
    $("score-bar-fill").style.width = `${clamped}%`;

    const tile = $("score-tile");
    if (state.lastScore !== null && score > state.lastScore) {
      tile.classList.remove("score-boost");
      void tile.offsetWidth;
      tile.classList.add("score-boost");
    }
    state.lastScore = score;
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
                <h3 class="entry-employer">Worker: <span dir="auto">${escapeHtml(state.userName || "Ramesh")}</span> · For <span dir="auto">${escapeHtml(entry.employer)}</span></h3>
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

  function openLanguageSheet({ isOnboarding = false } = {}) {
    refreshVoices();
    if (isOnboarding) {
      state.onboardingPending = true;
      $("lang-sheet-title").textContent = "Choose your language";
    } else {
      $("lang-sheet-title").textContent = "Choose language";
    }
    $("lang-search-input").value = "";
    renderLanguageList("");
    $("language-sheet").classList.remove("hidden");
    $("lang-search-input").focus();
  }

  function closeLanguageSheet() {
    $("language-sheet").classList.add("hidden");
    if (state.onboardingPending) {
      state.onboardingPending = false;
      localStorage.setItem(STORAGE_LANG, state.langCode);
      renderLanguageLabel();
      if (state.consent !== "yes" && state.consent !== "no") {
        openConsentModal();
      }
    }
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

  async function parseFollowUpReply(field, reply) {
    const clean = (reply || "").trim();
    if (!clean) return {};

    let parsed = {};
    try {
      const res = await apiFetch("/api/parse", {
        method: "POST",
        body: JSON.stringify({ text: clean }),
      });
      if (res.ok) parsed = res.data || {};
    } catch (_) {}

    if (field === "hours" && parsed.hours == null) {
      try {
        const res = await apiFetch("/api/parse", {
          method: "POST",
          body: JSON.stringify({ text: `${clean} hours` }),
        });
        if (res.ok && res.data?.hours != null) {
          parsed.hours = res.data.hours;
        }
      } catch (_) {}
    } else if (field === "amount" && parsed.amount == null) {
      try {
        const res = await apiFetch("/api/parse", {
          method: "POST",
          body: JSON.stringify({ text: `${clean} rupees` }),
        });
        if (res.ok && res.data?.amount != null) {
          parsed.amount = res.data.amount;
        }
      } catch (_) {}
    } else if (field === "employer" && !parsed.employer) {
      try {
        const res = await apiFetch("/api/parse", {
          method: "POST",
          body: JSON.stringify({ text: `for ${clean}` }),
        });
        if (res.ok && res.data?.employer) {
          parsed.employer = res.data.employer;
        }
      } catch (_) {}
      if (!parsed.employer) {
        parsed.employer = clean
          .replace(/^(?:it\s+is|it's|name\s+is|employer\s+is|for|at|with)\s+/i, "")
          .replace(/[.,!?]+$/, "")
          .trim();
      }
    }

    return parsed;
  }

  function isCancelUtterance(text) {
    const cleaned = String(text || "").trim().toLowerCase();
    return /^(?:cancel|stop|close|exit|quit|band karo|ruko|aapu|niruthu|रद्द|बंद करो|ఆపు|நிறுத்து)$/i.test(
      cleaned
    );
  }

  async function askYesNoUntilClear({
    promptText,
    unclearText,
    isStillActive,
    onStatus = null,
    onHardError = null,
  }) {
    const { prompts } = getPrompts();
    if (typeof onStatus === "function") onStatus(promptText, false);
    await speak(promptText);

    while (isStillActive()) {
      await sleep(180);
      if (!isStillActive()) return "aborted";

      if (typeof onStatus === "function") onStatus(`${promptText} (Listening...)`, false);

      let reply = "";
      try {
        reply = await listenOnce({
          onInterim: (partial) => {
            if (typeof onStatus === "function") {
              onStatus(`${promptText} — "${partial}"`, false);
            }
          },
        });
      } catch (err) {
        if (!isStillActive() || err?.code === "aborted") {
          return "aborted";
        }
        if (err?.code === "no-speech") {
          const retryLine = `${prompts.didNotCatchPrefix || "I did not catch that."} ${unclearText}`;
          if (typeof onStatus === "function") onStatus(retryLine, true);
          await speak(retryLine);
          continue;
        }
        if (typeof onHardError === "function") {
          onHardError(err);
        }
        return "error";
      }

      if (!isStillActive()) return "aborted";
      if (isCancelUtterance(reply)) return "cancel";

      const yn = window.DIHADI_YES_NO.detect(reply);
      if (yn === "yes" || yn === "no") {
        return yn;
      }

      const retryLine = `${prompts.didNotCatchPrefix || "I did not catch that."} ${unclearText}`;
      if (typeof onStatus === "function") onStatus(retryLine, true);
      await speak(retryLine);
    }

    return "aborted";
  }

  function getFieldConfig(field) {
    const { prompts } = getPrompts();
    if (field === "hours") {
      return {
        field: "hours",
        question: prompts.askMissingHours || prompts.fillEmpty,
        inputEl: $("field-hours"),
        isMissing: () => {
          const v = Number($("field-hours").value);
          return !Number.isFinite(v) || v <= 0;
        },
        sectionPrompt: (val) =>
          prompts.confirmSectionHours
            ? prompts.confirmSectionHours(val)
            : `Hours is ${val}. Is this correct?`,
      };
    }
    if (field === "amount") {
      return {
        field: "amount",
        question: prompts.askMissingAmount || prompts.fillEmpty,
        inputEl: $("field-amount"),
        isMissing: () => {
          const v = Number($("field-amount").value);
          return !Number.isFinite(v) || v <= 0;
        },
        sectionPrompt: (val) =>
          prompts.confirmSectionAmount
            ? prompts.confirmSectionAmount(val)
            : `Amount is ${val} rupees. Is this correct?`,
      };
    }
    return {
      field: "employer",
      question: prompts.askMissingEmployer || prompts.fillEmpty,
      inputEl: $("field-employer"),
      isMissing: () => !$("field-employer").value.trim(),
      sectionPrompt: (val) =>
        prompts.confirmSectionEmployer
          ? prompts.confirmSectionEmployer(val)
          : `Employer is ${val}. Is this correct?`,
    };
  }

  async function askFieldUntilFilled(field, sessionId, { fromVoice = false, allowMultipleFill = true } = {}) {
    const promptEl = $("entry-voice-prompt");
    const { prompts } = getPrompts();
    const cfg = getFieldConfig(field);
    const isStillActive = () =>
      state.entrySessionId === sessionId && !$("entry-sheet").classList.contains("hidden");
    let retrying = false;

    while (isStillActive() && cfg.isMissing()) {
      const spokenPrompt = retrying
        ? `${prompts.didNotCatchPrefix || "I did not catch that."} ${cfg.question}`
        : cfg.question;

      promptEl.textContent = spokenPrompt;
      promptEl.classList.remove("hidden");
      cfg.inputEl.focus();

      await speak(spokenPrompt);
      if (!fromVoice || !isStillActive()) return "aborted";

      await sleep(180);
      if (!isStillActive()) return "aborted";

      promptEl.textContent = `${cfg.question} (Listening...)`;
      let reply = "";
      try {
        reply = await listenOnce({
          onInterim: (partial) => {
            promptEl.textContent = `${cfg.question} — "${partial}"`;
          },
        });
      } catch (err) {
        if (!isStillActive() || err?.code === "aborted") return "aborted";
        if (err?.code === "no-speech") {
          retrying = true;
          continue;
        }
        const msg = friendlyVoiceError(err);
        promptEl.textContent = msg;
        await speak(msg);
        return "error";
      }

      if (!isStillActive()) return "aborted";
      if (isCancelUtterance(reply)) return "cancel";

      const followUp = await parseFollowUpReply(field, reply);
      if (!isStillActive()) return "aborted";

      if (field === "employer" || allowMultipleFill) {
        if (followUp.employer && !$("field-employer").value.trim()) {
          $("field-employer").value = followUp.employer;
        }
      }
      if (field === "hours" || allowMultipleFill) {
        if (followUp.hours != null && !$("field-hours").value) {
          $("field-hours").value = followUp.hours;
        }
      }
      if (field === "amount" || allowMultipleFill) {
        if (followUp.amount != null && !$("field-amount").value) {
          $("field-amount").value = followUp.amount;
        }
      }
      if (followUp.skill && !$("field-skill").value) {
        $("field-skill").value = followUp.skill;
      }

      state.currentTranscript = [state.currentTranscript, reply]
        .filter(Boolean)
        .join(" | ")
        .slice(0, 500);

      updateFieldNeededUI();
      await refreshFairWageHint();

      if (cfg.isMissing()) {
        retrying = true;
        continue;
      }
      return "filled";
    }

    return cfg.isMissing() ? "aborted" : "filled";
  }

  async function runEntryVoiceAssistant(sessionId, { fromVoice = false } = {}) {
    const promptEl = $("entry-voice-prompt");
    const { prompts } = getPrompts();
    const isStillActive = () =>
      state.entrySessionId === sessionId && !$("entry-sheet").classList.contains("hidden");

    const setPromptStatus = (text) => {
      promptEl.textContent = text;
      promptEl.classList.remove("hidden");
    };

    const handleHardError = (err) => {
      const msg = friendlyVoiceError(err);
      setPromptStatus(msg);
      speak(msg);
    };

    // 1. Ask for any missing required boxes until all three are understood and filled
    for (const field of ["employer", "hours", "amount"]) {
      if (!isStillActive()) return;
      const cfg = getFieldConfig(field);
      if (cfg.isMissing()) {
        const res = await askFieldUntilFilled(field, sessionId, {
          fromVoice,
          allowMultipleFill: true,
        });
        if (res === "cancel") {
          closeEntrySheet();
          showToast("Cancelled.");
          return;
        }
        if (res !== "filled") return;
      }
    }

    // 2. Full readback confirmation; if user says No (wrong), verify section by section
    while (isStillActive()) {
      const empVal = $("field-employer").value.trim();
      const hrsVal = $("field-hours").value;
      const amtVal = $("field-amount").value;
      const confirmText = prompts.entryConfirm(empVal, hrsVal, amtVal);

      if (!fromVoice) {
        setPromptStatus(confirmText);
        await speak(confirmText);
        return;
      }

      const answer = await askYesNoUntilClear({
        promptText: confirmText,
        unclearText: prompts.confirmUnclear || "Please say Yes to save, or No if something is wrong.",
        isStillActive,
        onStatus: (txt) => setPromptStatus(txt),
        onHardError: handleHardError,
      });

      if (answer === "yes") {
        await submitEntryForm();
        return;
      }
      if (answer === "cancel") {
        closeEntrySheet();
        showToast("Cancelled.");
        return;
      }
      if (answer !== "no") {
        return;
      }

      // User said it is wrong -> check every section one by one; only advance when confirmed Yes
      for (const field of ["employer", "hours", "amount"]) {
        const cfg = getFieldConfig(field);
        let sectionConfirmed = false;

        while (isStillActive() && !sectionConfirmed) {
          if (cfg.isMissing()) {
            const fillRes = await askFieldUntilFilled(field, sessionId, {
              fromVoice: true,
              allowMultipleFill: false,
            });
            if (fillRes === "cancel") {
              closeEntrySheet();
              showToast("Cancelled.");
              return;
            }
            if (fillRes !== "filled") return;
          }

          cfg.inputEl.focus();
          const currentVal = cfg.inputEl.value.trim();
          const secAns = await askYesNoUntilClear({
            promptText: cfg.sectionPrompt(currentVal),
            unclearText: prompts.sectionUnclear || "Please say Yes if this is correct, or No to change it.",
            isStillActive,
            onStatus: (txt) => setPromptStatus(txt),
            onHardError: handleHardError,
          });

          if (secAns === "yes") {
            sectionConfirmed = true;
          } else if (secAns === "no") {
            cfg.inputEl.value = "";
            updateFieldNeededUI();
            await refreshFairWageHint();
            const refill = await askFieldUntilFilled(field, sessionId, {
              fromVoice: true,
              allowMultipleFill: false,
            });
            if (refill === "cancel") {
              closeEntrySheet();
              showToast("Cancelled.");
              return;
            }
            if (refill !== "filled") return;
            // Loop back to confirm the updated value for this same section
          } else if (secAns === "cancel") {
            closeEntrySheet();
            showToast("Cancelled.");
            return;
          } else {
            return;
          }
        }
      }
    }
  }

  async function openEntrySheet(parsed, transcript = "", { fromVoice = false } = {}) {
    state.entrySessionId += 1;
    const sessionId = state.entrySessionId;

    state.currentTranscript = transcript;
    $("field-employer").value = parsed.employer || "";
    $("field-hours").value = parsed.hours ?? "";
    $("field-amount").value = parsed.amount ?? "";
    $("field-skill").value = parsed.skill || "";

    $("entry-voice-prompt").classList.add("hidden");

    renderConsentState();
    updateFieldNeededUI();
    await refreshFairWageHint();
    $("entry-sheet").classList.remove("hidden");

    await runEntryVoiceAssistant(sessionId, { fromVoice });
  }

  function closeEntrySheet() {
    state.entrySessionId += 1;
    abortActiveListening();
    $("entry-voice-prompt").classList.add("hidden");
    $("entry-sheet").classList.add("hidden");
    if ("speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }
  }

  async function parseAndOpenSheet(text, { fromVoice = false } = {}) {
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
      await openEntrySheet(res.data, clean, { fromVoice });
    } catch (err) {
      const { prompts } = getPrompts();
      const msg = err.message === "OFFLINE" ? prompts.errOffline : prompts.errServer;
      showToast(msg);
      speak(msg);
    }
  }

  async function submitEntryForm(force = false) {
    state.entrySessionId += 1;
    abortActiveListening();
    if ("speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }

    if (state.consent !== "yes") {
      showToast("Turn saving on from Permission to save entries.");
      return;
    }

    const { empMissing, hrsMissing, amtMissing } = updateFieldNeededUI();
    const { prompts } = getPrompts();
    if (empMissing || hrsMissing || amtMissing) {
      const msg = empMissing
        ? prompts.askMissingEmployer
        : hrsMissing
        ? prompts.askMissingHours
        : prompts.askMissingAmount;
      $("entry-voice-prompt").textContent = msg;
      $("entry-voice-prompt").classList.remove("hidden");
      speak(msg);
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
      await loadAllData({ silent: true });
    } catch (err) {
      const msg = err.message === "OFFLINE" ? prompts.errOffline : prompts.errServer;
      showToast(msg);
      speak(msg);
    }
  }

  // Speak Orb handler (keeps asking on silence until speech is heard or stopped)
  async function handleSpeakTap() {
    if (state.isListening) {
      state.speakSessionId += 1;
      if (state.activeRecognition) {
        try {
          state.activeRecognition.stop();
        } catch (_) {
          abortActiveListening();
        }
      }
      if ("speechSynthesis" in window) {
        try {
          window.speechSynthesis.cancel();
        } catch (_) {}
      }
      return;
    }

    state.speakSessionId += 1;
    const mySession = state.speakSessionId;

    const wrap = $("orb-wrap");
    const orb = $("speak-orb");
    const label = $("orb-label");
    const feedback = $("voice-feedback");
    const { prompts } = getPrompts();

    state.isListening = true;
    wrap.classList.add("listening");
    orb.setAttribute("aria-pressed", "true");
    label.textContent = "Listening";
    feedback.classList.add("hidden");

    try {
      while (state.speakSessionId === mySession) {
        try {
          const transcript = await listenOnce({
            onInterim: (partial) => {
              feedback.textContent = `Listening: "${partial}"`;
              feedback.classList.remove("hidden");
            },
          });
          if (state.speakSessionId !== mySession) return;
          if (isCancelUtterance(transcript)) {
            feedback.classList.add("hidden");
            showToast("Cancelled.");
            return;
          }
          feedback.textContent = `Heard: "${transcript}"`;
          feedback.classList.remove("hidden");
          $("work-text-input").value = transcript;
          state.isListening = false;
          wrap.classList.remove("listening");
          orb.setAttribute("aria-pressed", "false");
          label.textContent = "Speak";
          await parseAndOpenSheet(transcript, { fromVoice: true });
          return;
        } catch (err) {
          if (state.speakSessionId !== mySession || err?.code === "aborted") {
            return;
          }
          if (err?.code === "no-speech") {
            const retryMsg = prompts.speakRetry || prompts.errNoSpeech;
            feedback.textContent = retryMsg;
            feedback.classList.remove("hidden");
            await speak(retryMsg);
            await sleep(180);
            continue;
          }
          const msg = friendlyVoiceError(err);
          feedback.textContent = msg;
          feedback.classList.remove("hidden");
          $("type-drawer").open = true;
          $("work-text-input").focus();
          await speak(msg);
          return;
        }
      }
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
      await loadAllData({ silent: true });
      const messages = {
        confirmed: `Entry confirmed. Dihadi score: ${state.stats.score ?? 0}`,
        disputed: "Marked as disputed.",
        paid: "Marked as paid.",
        pending: "Sent again for confirmation.",
      };
      showToast(messages[status] || "Updated.");
    } catch (err) {
      const { prompts } = getPrompts();
      showToast(err.message === "OFFLINE" ? prompts.errOffline : prompts.errServer);
    }
  }

  // Employer Voice Confirm (keeps asking on silence or unclear speech until Yes/No)
  async function handleEmployerVoice(entryId, amount, triggerBtn = null) {
    state.employerVoiceSessionId += 1;
    const mySession = state.employerVoiceSessionId;
    const { prompts } = getPrompts();
    const labelSpan = triggerBtn ? triggerBtn.querySelector("span") : null;

    const isStillActive = () =>
      state.employerVoiceSessionId === mySession && state.activeTab === "employer";

    const answer = await askYesNoUntilClear({
      promptText: prompts.employerConfirm(amount, state.userName || "Ramesh"),
      unclearText: prompts.employerUnclear || prompts.unclearTap,
      isStillActive,
      onStatus: (txt) => {
        if (labelSpan) {
          labelSpan.textContent = txt.includes("(Listening...)") ? "Listening..." : "Speaking...";
        }
      },
      onHardError: (err) => {
        const msg = friendlyVoiceError(err);
        showToast(msg);
        speak(msg);
      },
    });

    if (labelSpan) labelSpan.textContent = "Answer by voice";

    if (answer === "yes") {
      await changeEntryStatus(entryId, "confirmed");
    } else if (answer === "no") {
      await changeEntryStatus(entryId, "disputed");
    } else if (answer === "cancel") {
      showToast("Cancelled.");
    }
  }

  // Tab switching
  function switchTab(tab) {
    state.speakSessionId += 1;
    state.employerVoiceSessionId += 1;
    abortActiveListening();
    if ("speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }
    state.activeTab = tab;
    const isEmployer = tab === "employer";
    $("worker-view").classList.toggle("hidden", isEmployer);
    $("employer-view").classList.toggle("hidden", !isEmployer);
    $("tab-worker").classList.toggle("active", !isEmployer);
    $("tab-employer").classList.toggle("active", isEmployer);
    $("tab-worker").setAttribute("aria-selected", String(!isEmployer));
    $("tab-employer").setAttribute("aria-selected", String(isEmployer));
    document.querySelector(".tab-bar").classList.toggle("employer-active", isEmployer);
    loadAllData({ silent: true });
  }

  // Consent Modal
  async function startConsentVoicePrompt({ autoStarted = false } = {}) {
    state.consentVoiceSessionId += 1;
    const mySession = state.consentVoiceSessionId;
    const { prompts } = getPrompts();
    const statusEl = $("consent-voice-status");

    const isStillActive = () =>
      state.consentVoiceSessionId === mySession && !$("consent-modal").classList.contains("hidden");

    const answer = await askYesNoUntilClear({
      promptText: prompts.consentRead,
      unclearText: prompts.consentUnclear || prompts.unclearTap,
      isStillActive,
      onStatus: (txt, isRetry) => {
        statusEl.textContent = txt;
        statusEl.classList.remove("hidden");
        statusEl.classList.toggle("is-below", Boolean(isRetry));
      },
      onHardError: (err) => {
        if (autoStarted && (err?.code === "permission" || err?.code === "unsupported")) {
          statusEl.textContent = "Tap Yes or No below.";
          statusEl.classList.remove("hidden");
          statusEl.classList.remove("is-below");
          return;
        }
        const msg = friendlyVoiceError(err);
        statusEl.textContent = msg;
        statusEl.classList.remove("hidden");
        statusEl.classList.add("is-below");
        speak(msg);
      },
    });

    if (answer === "yes") {
      statusEl.classList.add("hidden");
      showToast("Saving turned on.");
      await setConsent("yes", { spokenFeedback: prompts.voiceConsentSaved });
    } else if (answer === "no") {
      statusEl.classList.add("hidden");
      showToast("Saving is turned off.");
      await setConsent("no", { spokenFeedback: prompts.voiceConsentDeclined });
    } else if (answer === "cancel") {
      statusEl.classList.add("hidden");
    }
  }

  function openConsentModal({ autoVoice = true } = {}) {
    state.entrySessionId += 1;
    state.nameVoiceSessionId += 1;
    abortActiveListening();
    $("consent-voice-status").classList.add("hidden");
    $("consent-modal").classList.remove("hidden");
    $("consent-yes-btn").focus();
    if (autoVoice) {
      startConsentVoicePrompt({ autoStarted: true });
    }
  }

  async function setConsent(value, { spokenFeedback = null } = {}) {
    state.consentVoiceSessionId += 1;
    abortActiveListening();
    if ("speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }
    state.consent = value;
    localStorage.setItem(STORAGE_CONSENT, value);
    $("consent-voice-status").classList.add("hidden");
    $("consent-modal").classList.add("hidden");
    renderConsentState();

    if (spokenFeedback) {
      await speak(spokenFeedback);
    }

    if (!localStorage.getItem(STORAGE_USER_NAME)) {
      openNameModal({ autoVoice: true });
    }
  }

  // Worker Name Modal (asked right after server permission)
  function cleanSpokenName(raw) {
    let text = String(raw || "").trim();
    text = text
      .replace(
        /^(?:my\s+name\s+is|i\s+am|i'm|this\s+is|name\s+is|mera\s+naam|main|naa\s+peru|en\s+peyar|amar\s+naam|mazhe\s+naav|मेरा\s+नाम|मैं|నా\s+పేరు|என்\s+பெயர்|আমার\s+নাম|माझे\s+नाव)\s+/iu,
        ""
      )
      .replace(/\s+(?:hai|hu|hoon|है|हूँ|అండి|ங்க)$/iu, "")
      .replace(/^[.,!?\s]+|[.,!?\s]+$/g, "")
      .trim();
    return text.slice(0, 60);
  }

  function saveUserName(rawName) {
    const clean = String(rawName || "").trim().slice(0, 60);
    if (!clean) {
      $("group-user-name").classList.add("is-needed");
      $("needed-user-name").classList.remove("hidden");
      $("user-name-input").focus();
      return false;
    }
    state.nameVoiceSessionId += 1;
    abortActiveListening();
    if ("speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }
    state.userName = clean;
    localStorage.setItem(STORAGE_USER_NAME, clean);
    $("name-voice-status").classList.add("hidden");
    $("name-modal").classList.add("hidden");
    renderUserName();
    showToast(`Hello, ${clean}`);
    return true;
  }

  async function startNameVoicePrompt({ autoStarted = false } = {}) {
    state.nameVoiceSessionId += 1;
    const mySession = state.nameVoiceSessionId;
    const { prompts } = getPrompts();
    const statusEl = $("name-voice-status");
    const speakBtn = $("name-speak-btn");
    const speakLabel = speakBtn ? speakBtn.querySelector("span") : null;
    const isStillActive = () =>
      state.nameVoiceSessionId === mySession && !$("name-modal").classList.contains("hidden");

    let retrying = false;

    try {
      while (isStillActive()) {
        const question = prompts.askUserName || "What is your name?";
        const spokenLine = retrying
          ? `${prompts.didNotCatchPrefix || "I did not catch that."} ${question}`
          : question;

        statusEl.textContent = spokenLine;
        statusEl.classList.remove("hidden");
        statusEl.classList.toggle("is-below", retrying);
        if (speakLabel) speakLabel.textContent = "Speaking...";
        $("user-name-input").focus();

        await speak(spokenLine);
        if (!isStillActive()) return;

        await sleep(180);
        if (!isStillActive()) return;

        statusEl.textContent = `${question} (Listening...)`;
        if (speakLabel) speakLabel.textContent = "Listening...";
        let reply = "";
        try {
          reply = await listenOnce({
            onInterim: (partial) => {
              statusEl.textContent = `${question} — "${partial}"`;
            },
          });
        } catch (err) {
          if (!isStillActive() || err?.code === "aborted") return;
          if (err?.code === "no-speech") {
            retrying = true;
            continue;
          }
          if (autoStarted && (err?.code === "permission" || err?.code === "unsupported")) {
            statusEl.textContent = "Tap Speak your name to answer by voice, or type below.";
            statusEl.classList.remove("is-below");
            return;
          }
          const msg = friendlyVoiceError(err);
          statusEl.textContent = msg;
          statusEl.classList.add("is-below");
          speak(msg);
          return;
        }

        if (!isStillActive()) return;
        const cleaned = cleanSpokenName(reply);
        if (!cleaned) {
          retrying = true;
          continue;
        }

        $("user-name-input").value = cleaned;
        $("group-user-name").classList.remove("is-needed");
        $("needed-user-name").classList.add("hidden");

        const confirmPrompt = prompts.confirmUserName
          ? prompts.confirmUserName(cleaned)
          : `Your name is ${cleaned}. Is this correct?`;

        const yn = await askYesNoUntilClear({
          promptText: confirmPrompt,
          unclearText: prompts.nameUnclear || "Please say Yes if that is your name, or No to say it again.",
          isStillActive,
          onStatus: (txt, isRetry) => {
            statusEl.textContent = txt;
            statusEl.classList.remove("hidden");
            statusEl.classList.toggle("is-below", Boolean(isRetry));
            if (speakLabel) {
              speakLabel.textContent = txt.includes("(Listening...)") ? "Listening..." : "Speaking...";
            }
          },
          onHardError: (err) => {
            const msg = friendlyVoiceError(err);
            statusEl.textContent = msg;
            statusEl.classList.add("is-below");
            speak(msg);
          },
        });

        if (yn === "yes") {
          saveUserName(cleaned);
          return;
        }
        if (yn === "no") {
          $("user-name-input").value = "";
          retrying = false;
          continue;
        }
        return;
      }
    } finally {
      if (speakLabel) speakLabel.textContent = "Speak your name";
    }
  }

  function openNameModal({ autoVoice = true } = {}) {
    state.nameVoiceSessionId += 1;
    abortActiveListening();
    $("user-name-input").value = localStorage.getItem(STORAGE_USER_NAME) || "";
    $("group-user-name").classList.remove("is-needed");
    $("needed-user-name").classList.add("hidden");
    $("name-voice-status").classList.add("hidden");
    $("name-modal").classList.remove("hidden");
    $("user-name-input").focus();
    if (autoVoice) {
      startNameVoicePrompt({ autoStarted: true });
    }
  }

  // Event wiring
  function bindEvents() {
    $("tab-worker").addEventListener("click", () => switchTab("worker"));
    $("tab-employer").addEventListener("click", () => switchTab("employer"));

    $("unpaid-card").addEventListener("click", () => {
      const { prompts } = getPrompts();
      speak(prompts.waitingTotal(state.stats.unpaid_total ?? 0));
    });

    $("score-tile").addEventListener("click", () => {
      const { prompts } = getPrompts();
      const score = state.stats.score ?? 0;
      speak(prompts.scoreRead ? prompts.scoreRead(score) : `Your Dihadi score is ${score} out of 100.`);
    });

    $("entry-voice-resume-btn").addEventListener("click", () => {
      state.entrySessionId += 1;
      abortActiveListening();
      runEntryVoiceAssistant(state.entrySessionId, { fromVoice: true });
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
      $(id).addEventListener("pointerdown", () => {
        state.entrySessionId += 1;
        abortActiveListening();
      });
      $(id).addEventListener("input", () => {
        state.entrySessionId += 1;
        abortActiveListening();
        updateFieldNeededUI();
        refreshFairWageHint();
      });
      $(id).addEventListener("change", () => {
        state.entrySessionId += 1;
        abortActiveListening();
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
        state.employerVoiceSessionId += 1;
        abortActiveListening();
        const id = Number(statusBtn.getAttribute("data-id"));
        const status = statusBtn.getAttribute("data-status");
        changeEntryStatus(id, status);
        return;
      }
      const voiceBtn = e.target.closest(".js-emp-voice");
      if (voiceBtn) {
        const id = Number(voiceBtn.getAttribute("data-id"));
        const amount = voiceBtn.getAttribute("data-amount") || "0";
        handleEmployerVoice(id, amount, voiceBtn);
      }
    });

    // Consent modal events
    $("permission-btn").addEventListener("click", () => openConsentModal({ autoVoice: true }));
    $("consent-fix-banner-btn").addEventListener("click", () => openConsentModal({ autoVoice: true }));
    $("entry-fix-consent-btn").addEventListener("click", () => openConsentModal({ autoVoice: true }));

    $("consent-yes-btn").addEventListener("click", () => {
      showToast("Saving turned on.");
      setConsent("yes");
    });

    $("consent-no-btn").addEventListener("click", () => {
      showToast("Saving is turned off.");
      setConsent("no");
    });

    // Worker name modal events
    $("edit-name-btn").addEventListener("click", () => openNameModal({ autoVoice: true }));
    $("name-speak-btn").addEventListener("click", () => {
      startNameVoicePrompt({ autoStarted: false });
    });
    $("user-name-input").addEventListener("pointerdown", () => {
      state.nameVoiceSessionId += 1;
      abortActiveListening();
    });
    $("user-name-input").addEventListener("input", () => {
      state.nameVoiceSessionId += 1;
      abortActiveListening();
      if ($("user-name-input").value.trim()) {
        $("group-user-name").classList.remove("is-needed");
        $("needed-user-name").classList.add("hidden");
      }
    });
    $("name-form").addEventListener("submit", (e) => {
      e.preventDefault();
      if (!saveUserName($("user-name-input").value)) {
        const { prompts } = getPrompts();
        speak(prompts.askUserName || "What is your name?");
      }
    });

    // Language sheet events
    $("lang-picker-btn").addEventListener("click", () => openLanguageSheet());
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
    const hasSavedLang = Boolean(localStorage.getItem(STORAGE_LANG));
    const hasSavedName = Boolean(localStorage.getItem(STORAGE_USER_NAME));
    renderLanguageLabel();
    renderUserName();
    renderConsentState();
    bindEvents();
    loadAllData();
    if (!hasSavedLang) {
      openLanguageSheet({ isOnboarding: true });
    } else if (state.consent !== "yes" && state.consent !== "no") {
      openConsentModal();
    } else if (!hasSavedName) {
      openNameModal({ autoVoice: true });
    }
  }

  init();
})();
