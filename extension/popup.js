// Backend & Web App Endpoints
const LIVE_API_BASE_URL = "https://ai-reading-assistant-tbt9.onrender.com";
const LOCAL_API_BASE_URL = "http://localhost:8000"; // For local testing

const LIVE_WEB_APP_URL = "https://ai-reading-assistant-rust.vercel.app";
const LOCAL_WEB_APP_URL = "http://localhost:3000";

const STORAGE_TOKEN_KEY = "aarc_token";
const STORAGE_MODE_KEY = "aarc_api_mode"; // "live" | "local"

const state = {
  apiMode: "live",
  token: null,
  activeTabId: null,
  activeUrl: "",
  activeTitle: "",
  savedArticleId: null,
};

// DOM References
const loginView = document.getElementById("login-view");
const saveView = document.getElementById("save-view");

const loginForm = document.getElementById("login-form");
const emailInput = document.getElementById("email-input");
const passwordInput = document.getElementById("password-input");
const loginError = document.getElementById("login-error");
const loginSubmitBtn = document.getElementById("login-submit-btn");

const loginSettingsToggle = document.getElementById("login-settings-toggle");
const loginSettingsPanel = document.getElementById("login-settings-panel");
const saveSettingsToggle = document.getElementById("save-settings-toggle");
const saveSettingsPanel = document.getElementById("save-settings-panel");
const logoutBtn = document.getElementById("logout-btn");

const tabDomainEl = document.getElementById("tab-domain");
const youtubeBadgeEl = document.getElementById("youtube-badge");
const tabTitleEl = document.getElementById("tab-title");
const tabUrlEl = document.getElementById("tab-url");

const saveIdleArea = document.getElementById("save-idle-area");
const saveBtn = document.getElementById("save-btn");
const saveLoadingArea = document.getElementById("save-loading-area");
const saveSuccessArea = document.getElementById("save-success-area");
const successLabelEl = document.getElementById("success-label");
const openAarcBtn = document.getElementById("open-aarc-btn");
const saveErrorArea = document.getElementById("save-error-area");
const saveErrorText = document.getElementById("save-error-text");

function getApiBase() {
  return state.apiMode === "local" ? LOCAL_API_BASE_URL : LIVE_API_BASE_URL;
}

function getWebAppBase() {
  return state.apiMode === "local" ? LOCAL_WEB_APP_URL : LIVE_WEB_APP_URL;
}

function isSupportedHttpUrl(rawUrl) {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function isYouTubeUrl(rawUrl) {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    return (
      host === "youtube.com" ||
      host.endsWith(".youtube.com") ||
      host === "youtu.be" ||
      host.endsWith(".youtu.be")
    );
  } catch {
    return false;
  }
}

function isYouTubeVideoUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    if (host === "youtu.be" || host.endsWith(".youtu.be")) {
      return parsed.pathname.replace(/\//g, "").length > 0;
    }
    if (host === "youtube.com" || host.endsWith(".youtube.com")) {
      return (
        (parsed.pathname === "/watch" && Boolean(parsed.searchParams.get("v"))) ||
        parsed.pathname.startsWith("/shorts/") ||
        parsed.pathname.startsWith("/live/")
      );
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Executed inside the active YouTube tab via chrome.scripting.executeScript.
 * Uses the user's residential IP & session cookies to fetch fresh page HTML,
 * extract ytInitialPlayerResponse captionTracks, and return a clean transcript.
 */
async function extractYouTubeTranscriptInTab() {
  function extractJsonObjectAfterMarker(html, marker) {
    const idx = html.indexOf(marker);
    if (idx === -1) return null;
    const braceStart = html.indexOf("{", idx + marker.length);
    if (braceStart === -1) return null;

    let depth = 0;
    let inString = false;
    let escaped = false;

    for (let i = braceStart; i < html.length; i++) {
      const ch = html[i];
      if (inString) {
        if (escaped) {
          escaped = false;
        } else if (ch === "\\") {
          escaped = true;
        } else if (ch === '"') {
          inString = false;
        }
        continue;
      }
      if (ch === '"') {
        inString = true;
      } else if (ch === "{") {
        depth++;
      } else if (ch === "}") {
        depth--;
        if (depth === 0) {
          try {
            return JSON.parse(html.slice(braceStart, i + 1));
          } catch {
            return null;
          }
        }
      }
    }
    return null;
  }

  function decodeEntities(text) {
    const el = document.createElement("textarea");
    el.innerHTML = text;
    return el.value;
  }

  function groupSegmentsIntoParagraphs(segments, chunkSize = 6) {
    const paragraphs = [];
    for (let i = 0; i < segments.length; i += chunkSize) {
      const chunk = segments.slice(i, i + chunkSize).join(" ").trim();
      if (chunk) paragraphs.push(chunk);
    }
    return paragraphs.join("\n\n");
  }

  function parseJson3Transcript(data) {
    if (!data || !Array.isArray(data.events)) return "";
    const segments = [];
    for (const ev of data.events) {
      if (!Array.isArray(ev.segs)) continue;
      const line = ev.segs
        .map((s) => (s && typeof s.utf8 === "string" ? s.utf8 : ""))
        .join("")
        .replace(/\s+/g, " ")
        .trim();
      if (line) segments.push(line);
    }
    return groupSegmentsIntoParagraphs(segments);
  }

  function parseXmlTranscript(xmlText) {
    const doc = new DOMParser().parseFromString(xmlText, "text/xml");
    const nodes = doc.getElementsByTagName("text");
    const segments = [];
    for (let i = 0; i < nodes.length; i++) {
      const raw = nodes[i].textContent || "";
      const cleaned = decodeEntities(raw).replace(/\s+/g, " ").trim();
      if (cleaned) segments.push(cleaned);
    }
    return groupSegmentsIntoParagraphs(segments);
  }

  try {
    let playerResponse = null;

    // Fetch fresh HTML for current URL to avoid stale SPA ytInitialPlayerResponse
    const pageResp = await fetch(window.location.href, { credentials: "include" });
    if (pageResp.ok) {
      const html = await pageResp.text();
      playerResponse =
        extractJsonObjectAfterMarker(html, "var ytInitialPlayerResponse =") ||
        extractJsonObjectAfterMarker(html, "ytInitialPlayerResponse =") ||
        extractJsonObjectAfterMarker(html, '"ytInitialPlayerResponse":');
    }

    // Fallback to global player response only if videoId matches current URL
    if (!playerResponse && typeof window.ytInitialPlayerResponse === "object") {
      const currentVid = new URLSearchParams(window.location.search).get("v");
      const globalVid = window.ytInitialPlayerResponse?.videoDetails?.videoId;
      if (!currentVid || currentVid === globalVid) {
        playerResponse = window.ytInitialPlayerResponse;
      }
    }

    const tracks = playerResponse?.captions?.playerCaptionsTracklistRenderer?.captionTracks;
    if (!Array.isArray(tracks) || tracks.length === 0) {
      return { error: "No captions found for this video." };
    }

    // Prefer manual English -> any English -> first available track
    const selectedTrack =
      tracks.find((t) => t.languageCode === "en" && t.kind !== "asr") ||
      tracks.find((t) => /^en(-|$)/i.test(t.languageCode || "") && t.kind !== "asr") ||
      tracks.find((t) => /^en(-|$)/i.test(t.languageCode || "")) ||
      tracks[0];

    if (!selectedTrack || !selectedTrack.baseUrl) {
      return { error: "No captions found for this video." };
    }

    let transcript = "";

    // 1. Primary: JSON3 format
    try {
      const jsonUrl = new URL(selectedTrack.baseUrl);
      jsonUrl.searchParams.set("fmt", "json3");
      const capResp = await fetch(jsonUrl.toString(), { credentials: "include" });
      if (capResp.ok) {
        const jsonData = await capResp.json();
        transcript = parseJson3Transcript(jsonData);
      }
    } catch {
      // Fall through to XML parser
    }

    // 2. Fallback: XML format
    if (!transcript) {
      const xmlUrl = new URL(selectedTrack.baseUrl);
      xmlUrl.searchParams.delete("fmt");
      const xmlResp = await fetch(xmlUrl.toString(), { credentials: "include" });
      if (xmlResp.ok) {
        const xmlText = await xmlResp.text();
        transcript = parseXmlTranscript(xmlText);
      }
    }

    if (!transcript || !transcript.trim()) {
      return { error: "No captions found for this video." };
    }

    const rawTitle =
      playerResponse?.videoDetails?.title ||
      document.title.replace(/\s*-\s*YouTube$/, "").trim();

    return {
      title: rawTitle || "",
      transcript,
    };
  } catch (err) {
    return {
      error:
        err instanceof Error
          ? `Could not extract YouTube captions: ${err.message}`
          : "Could not extract YouTube captions.",
    };
  }
}

function extractDomain(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return parsed.hostname.replace(/^www\./, "");
  } catch {
    return "unsupported page";
  }
}

function syncModeButtons() {
  const allSegBtns = document.querySelectorAll(".seg-btn");
  allSegBtns.forEach((btn) => {
    const isActive = btn.dataset.mode === state.apiMode;
    btn.classList.toggle("active", isActive);
  });
}

function showLoginView(errorMessage = "") {
  saveView.classList.add("hidden");
  loginView.classList.remove("hidden");
  if (errorMessage) {
    loginError.textContent = errorMessage;
    loginError.classList.remove("hidden");
  } else {
    loginError.textContent = "";
    loginError.classList.add("hidden");
  }
}

function showSaveView() {
  loginView.classList.add("hidden");
  saveView.classList.remove("hidden");
  resetSaveState();
}

function resetSaveState() {
  saveIdleArea.classList.remove("hidden");
  saveLoadingArea.classList.add("hidden");
  saveSuccessArea.classList.add("hidden");
  saveErrorArea.classList.add("hidden");
  saveErrorText.textContent = "";
  state.savedArticleId = null;
}

function showSaveError(message) {
  saveErrorText.textContent = message;
  saveErrorArea.classList.remove("hidden");
}

async function populateActiveTab() {
  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    const tab = tabs && tabs[0];

    const url = tab?.url || "";
    const title = tab?.title || "Untitled Page";

    state.activeTabId = tab?.id ?? null;
    state.activeUrl = url;
    state.activeTitle = title;

    if (!isSupportedHttpUrl(url)) {
      tabDomainEl.textContent = url ? url.split(":")[0] : "internal";
      youtubeBadgeEl.classList.add("hidden");
      tabTitleEl.textContent = title || "Unsupported Browser Page";
      tabUrlEl.textContent = url || "No URL detected";
      saveBtn.disabled = true;
      showSaveError("Cannot save internal browser pages (chrome://, edge://, about:). Open a web article or YouTube video.");
      return;
    }

    tabDomainEl.textContent = extractDomain(url);
    youtubeBadgeEl.classList.toggle("hidden", !isYouTubeUrl(url));
    tabTitleEl.textContent = title;
    tabUrlEl.textContent = url;
    saveBtn.disabled = false;
  } catch (err) {
    saveBtn.disabled = true;
    showSaveError("Unable to read the active browser tab.");
  }
}

async function setApiMode(nextMode) {
  state.apiMode = nextMode === "local" ? "local" : "live";
  await chrome.storage.local.set({ [STORAGE_MODE_KEY]: state.apiMode });
  syncModeButtons();
}

function setupSettingsToggles() {
  const togglePanel = (btn, panel) => {
    const willOpen = panel.classList.contains("hidden");
    panel.classList.toggle("hidden", !willOpen);
    btn.setAttribute("aria-expanded", String(willOpen));
  };

  loginSettingsToggle.addEventListener("click", () => {
    togglePanel(loginSettingsToggle, loginSettingsPanel);
  });

  saveSettingsToggle.addEventListener("click", () => {
    togglePanel(saveSettingsToggle, saveSettingsPanel);
  });

  document.querySelectorAll(".seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      void setApiMode(btn.dataset.mode);
    });
  });
}

// Login Handler
loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = emailInput.value.trim();
  const password = passwordInput.value;

  if (!email || !password) {
    showLoginView("Please enter both email and password.");
    return;
  }

  loginError.classList.add("hidden");
  loginSubmitBtn.disabled = true;
  loginSubmitBtn.textContent = "Signing In...";

  try {
    const body = new URLSearchParams({
      username: email,
      password: password,
    });

    const response = await fetch(`${getApiBase()}/api/v1/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: body.toString(),
    });

    if (!response.ok) {
      let detail = "Sign in failed. Please check your credentials.";
      try {
        const errData = await response.json();
        if (errData?.detail) detail = errData.detail;
      } catch {
        // Ignore JSON parse fallback
      }
      throw new Error(detail);
    }

    const data = await response.json();
    if (!data?.access_token) {
      throw new Error("Server did not return an access token.");
    }

    state.token = data.access_token;
    await chrome.storage.local.set({ [STORAGE_TOKEN_KEY]: state.token });

    passwordInput.value = "";
    showSaveView();
    await populateActiveTab();
  } catch (err) {
    const msg =
      err instanceof TypeError
        ? `Unable to reach ${getApiBase()}. Check your connection or backend server.`
        : err.message || "Sign in failed.";
    showLoginView(msg);
  } finally {
    loginSubmitBtn.disabled = false;
    loginSubmitBtn.textContent = "Sign In";
  }
});

// Save Current Page Handler
saveBtn.addEventListener("click", async () => {
  if (!state.token) {
    showLoginView("Please sign in to save links.");
    return;
  }

  if (!isSupportedHttpUrl(state.activeUrl)) {
    showSaveError("Only http:// and https:// pages can be saved to AARC.");
    return;
  }

  saveIdleArea.classList.add("hidden");
  saveErrorArea.classList.add("hidden");
  saveSuccessArea.classList.add("hidden");
  saveLoadingArea.classList.remove("hidden");

  try {
    const payload = { url: state.activeUrl };

    if (isYouTubeVideoUrl(state.activeUrl)) {
      if (state.activeTabId === null) {
        throw new Error("Unable to access the active YouTube tab.");
      }

      const execResults = await chrome.scripting.executeScript({
        target: { tabId: state.activeTabId },
        func: extractYouTubeTranscriptInTab,
      });

      const extraction = execResults?.[0]?.result;
      if (!extraction) {
        throw new Error("Could not extract captions from this YouTube tab.");
      }
      if (extraction.error) {
        throw new Error(extraction.error);
      }

      payload.content = extraction.transcript;
      if (extraction.title) {
        payload.title = extraction.title;
      }
    }

    const response = await fetch(`${getApiBase()}/api/v1/articles/ingest`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${state.token}`,
      },
      body: JSON.stringify(payload),
    });

    if (response.status === 401) {
      await chrome.storage.local.remove(STORAGE_TOKEN_KEY);
      state.token = null;
      showLoginView("Session expired. Please sign in again.");
      return;
    }

    if (!response.ok) {
      let detail = "Failed to save this page.";
      try {
        const errData = await response.json();
        if (errData?.detail) detail = errData.detail;
      } catch {
        // Ignore JSON parse fallback
      }
      throw new Error(detail);
    }

    const data = await response.json();
    state.savedArticleId = data?.id ?? null;

    saveLoadingArea.classList.add("hidden");
    successLabelEl.textContent = data?.already_existed
      ? "Already in Library"
      : "Saved to Library";
    saveSuccessArea.classList.remove("hidden");
  } catch (err) {
    saveLoadingArea.classList.add("hidden");
    saveIdleArea.classList.remove("hidden");
    const msg =
      err instanceof TypeError
        ? `Unable to reach ${getApiBase()}. Check your connection or backend server.`
        : err.message || "Could not ingest this page.";
    showSaveError(msg);
  }
});

// Open Saved Article in New Tab
openAarcBtn.addEventListener("click", () => {
  const base = getWebAppBase();
  const targetUrl = state.savedArticleId
    ? `${base}/article/${state.savedArticleId}`
    : `${base}/dashboard`;
  chrome.tabs.create({ url: targetUrl });
});

// Sign Out Handler
logoutBtn.addEventListener("click", async () => {
  await chrome.storage.local.remove(STORAGE_TOKEN_KEY);
  state.token = null;
  showLoginView();
});

// Init on Popup Open
async function initPopup() {
  setupSettingsToggles();

  const stored = await chrome.storage.local.get([
    STORAGE_TOKEN_KEY,
    STORAGE_MODE_KEY,
  ]);

  state.apiMode = stored[STORAGE_MODE_KEY] === "local" ? "local" : "live";
  state.token = stored[STORAGE_TOKEN_KEY] || null;
  syncModeButtons();

  if (state.token) {
    showSaveView();
    await populateActiveTab();
  } else {
    showLoginView();
  }
}

void initPopup();
