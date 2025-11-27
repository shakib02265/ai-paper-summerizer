// Backend URL
const BACKEND_URL = "http://127.0.0.1:8000";

// DOM elements
const pdfForm = document.getElementById("pdfForm");
const pdfFileInput = document.getElementById("pdfFile");
const pdfInfoEl = document.getElementById("pdfInfo");

const textForm = document.getElementById("textForm");
const inputText = document.getElementById("inputText");

const paraForm = document.getElementById("paraForm");
const paraInput = document.getElementById("paraInput");
const paraOutput = document.getElementById("paraOutput");
const downloadParaBtn = document.getElementById("downloadParaBtn");

const paraPdfForm = document.getElementById("paraPdfForm");
const paraPdfFile = document.getElementById("paraPdfFile");
const paraPdfInfo = document.getElementById("paraPdfInfo");

const bulletsEl = document.getElementById("bullets");
const highlightsEl = document.getElementById("highlights");
const keywordsEl = document.getElementById("keywords");
const sectionsEl = document.getElementById("sections");
const comparisonEl = document.getElementById("comparison");
const wordCloudEl = document.getElementById("wordCloud");

const summaryTitleEl = document.getElementById("summaryTitle");
const statsEl = document.getElementById("stats");
const downloadSummaryBtn = document.getElementById("downloadSummaryBtn");

const lengthSelect = document.getElementById("lengthSelect");
const simpleToggle = document.getElementById("simpleToggle");

const statusEl = document.getElementById("status");
const loaderEl = document.getElementById("loader");

const historyEl = document.getElementById("history");

let fullBulletsText = "";
let lastSummaryReport = null;
let lastParaphraseOriginal = "";
let lastParaphraseText = "";

// ========== History helpers ==========

const HISTORY_KEY = "ai_paper_app_history";

function loadHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

function saveHistory(items) {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(items));
}

function addHistoryEntry(entry) {
  const items = loadHistory();
  items.unshift(entry);
  saveHistory(items.slice(0, 20)); // keep last 20
  renderHistory();
}

function renderHistory() {
  const items = loadHistory();
  historyEl.innerHTML = "";

  if (!items.length) {
    historyEl.innerHTML = `<p class="small-text">No history yet. Generate a summary or paraphrase to see it here.</p>`;
    return;
  }

  items.forEach((entry, idx) => {
    const div = document.createElement("div");
    div.className = "history-item";

    const titleDiv = document.createElement("div");
    titleDiv.className = "history-title";

    const metaDiv = document.createElement("div");
    metaDiv.className = "history-meta";

    const date = new Date(entry.timestamp);
    const timeStr = date.toLocaleString();

    if (entry.type === "summary") {
      const data = entry.summary;
      titleDiv.textContent = data.title || `Summary #${items.length - idx}`;
      const lengthLabel = data.length || "medium";
      const src = entry.source || "text";
      metaDiv.textContent = `Summary • ${src.toUpperCase()} • ${lengthLabel} • ${timeStr}`;
    } else if (entry.type === "paraphrase") {
      titleDiv.textContent = entry.title || `Paraphrase #${items.length - idx}`;
      const modeLabel = entry.mode || "text";
      metaDiv.textContent = `Paraphrase • ${modeLabel.toUpperCase()} • ${timeStr}`;
    }

    div.appendChild(titleDiv);
    div.appendChild(metaDiv);

    div.addEventListener("click", () => {
      if (entry.type === "summary") {
        renderSummary(entry.summary);
        setStatus("Loaded summary from history.");
      } else if (entry.type === "paraphrase") {
        lastParaphraseOriginal = entry.original || "";
        lastParaphraseText = entry.paraphrased || "";
        paraOutput.textContent = lastParaphraseText;
        // For text-mode paraphrases, restore input as well
        if (entry.mode === "text") {
          paraInput.value = entry.original || "";
        } else {
          paraInput.value = "";
        }
        if (lastParaphraseText.trim()) {
          downloadParaBtn.classList.remove("hidden");
        }
        setStatus("Loaded paraphrase from history.");
      }
    });

    historyEl.appendChild(div);
  });
}

// Helper: status + loader
function setStatus(msg) {
  statusEl.textContent = msg || "";
}

function showLoader(msg) {
  loaderEl.classList.remove("hidden");
  loaderEl.querySelector(".loader-text").textContent = msg || "Processing with AI...";
}

function hideLoader() {
  loaderEl.classList.add("hidden");
}

// Simple view toggle
function applySimpleView() {
  if (!fullBulletsText) {
    bulletsEl.textContent = "";
    return;
  }
  const lines = fullBulletsText.split("\n").filter((l) => l.trim());
  if (simpleToggle.checked) {
    bulletsEl.textContent = lines.slice(0, 3).join("\n");
  } else {
    bulletsEl.textContent = fullBulletsText;
  }
}

simpleToggle.addEventListener("change", applySimpleView);

// Word cloud
function renderWordCloud(text) {
  wordCloudEl.innerHTML = "";
  if (!text || !text.trim()) return;

  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w && w.length > 3);

  const freq = {};
  words.forEach((w) => (freq[w] = (freq[w] || 0) + 1));

  const entries = Object.entries(freq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 25);

  entries.forEach(([word]) => {
    const span = document.createElement("span");
    span.className = "tag";
    span.textContent = word;
    wordCloudEl.appendChild(span);
  });
}

// Summary comparison
function renderComparison() {
  comparisonEl.innerHTML = "";
  if (!fullBulletsText) return;

  const lines = fullBulletsText.split("\n").filter((l) => l.trim());
  if (!lines.length) return;

  const short = lines.slice(0, 2).join("\n");
  const medium = lines.slice(0, 4).join("\n");
  const long = lines.join("\n");

  comparisonEl.innerHTML = "";

  function block(label, text) {
    const div = document.createElement("div");
    div.className = "comparison-block";
    const h4 = document.createElement("h4");
    h4.textContent = label;
    const pre = document.createElement("pre");
    pre.textContent = text;
    div.appendChild(h4);
    div.appendChild(pre);
    comparisonEl.appendChild(div);
  }

  block("Short", short);
  block("Medium", medium);
  block("Long", long);
}

// Render summary response
function renderSummary(data) {
  fullBulletsText = data.bullets || "";
  summaryTitleEl.textContent = data.title || "Summary";

  applySimpleView();

  if (data.original_word_count && data.summary_word_count) {
    const ratio = (data.summary_word_count / data.original_word_count) * 100;
    const origMin = Math.max(1, Math.round(data.original_word_count / 200));
    const sumMin = Math.max(1, Math.round(data.summary_word_count / 200));
    statsEl.textContent =
      `Original: ${data.original_word_count} words (~${origMin} min read) • ` +
      `Summary: ${data.summary_word_count} words (~${sumMin} min, ${ratio.toFixed(1)}% of original)`;
  } else {
    statsEl.textContent = "";
  }

  highlightsEl.innerHTML = "";
  if (Array.isArray(data.highlights) && data.highlights.length) {
    data.highlights.forEach((h) => {
      const li = document.createElement("li");
      li.textContent = h;
      highlightsEl.appendChild(li);
    });
  }

  keywordsEl.innerHTML = "";
  if (Array.isArray(data.keywords) && data.keywords.length) {
    data.keywords.forEach((kw) => {
      const span = document.createElement("span");
      span.className = "tag";
      span.textContent = kw;
      keywordsEl.appendChild(span);
    });
  }

  sectionsEl.innerHTML = "";
  if (data.sections) {
    Object.entries(data.sections).forEach(([name, content]) => {
      const block = document.createElement("div");
      block.className = "section-block";
      const h4 = document.createElement("h4");
      h4.textContent = name.charAt(0).toUpperCase() + name.slice(1);
      const pre = document.createElement("pre");
      pre.textContent = content;
      block.appendChild(h4);
      block.appendChild(pre);
      sectionsEl.appendChild(block);
    });
  }

  renderComparison();
  const wcSource = data.summary || fullBulletsText || "";
  renderWordCloud(wcSource);

  downloadSummaryBtn.classList.remove("hidden");

  lastSummaryReport = {
    title: data.title || "Summary",
    bullets: fullBulletsText,
    highlights: data.highlights || [],
    keywords: data.keywords || [],
    sections: data.sections || {},
    original_word_count: data.original_word_count || null,
    summary_word_count: data.summary_word_count || null,
    length: data.length || lengthSelect.value,
  };
}

// Summarize PDF
pdfForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const file = pdfFileInput.files[0];
  if (!file) return alert("Please select a PDF file.");

  const length = lengthSelect.value;

  const fd = new FormData();
  fd.append("file", file);
  fd.append("length", length);
  fd.append("language", "en");

  setStatus("Summarizing PDF...");
  showLoader("Summarizing PDF...");
  bulletsEl.textContent = "";
  highlightsEl.innerHTML = "";
  keywordsEl.innerHTML = "";
  sectionsEl.innerHTML = "";
  comparisonEl.innerHTML = "";
  wordCloudEl.innerHTML = "";
  pdfInfoEl.textContent = "";
  downloadSummaryBtn.classList.add("hidden");

  try {
    const res = await fetch(`${BACKEND_URL}/summarize-pdf`, {
      method: "POST",
      body: fd,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to summarize PDF.");
    pdfInfoEl.textContent = "File: " + file.name;
    renderSummary(data);
    addHistoryEntry({
      type: "summary",
      timestamp: Date.now(),
      source: "pdf",
      summary: data,
    });
    setStatus("Done ✔");
  } catch (err) {
    console.error(err);
    setStatus("Error: " + err.message);
  } finally {
    hideLoader();
  }
});

// Summarize Text
textForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = inputText.value.trim();
  if (!text) return alert("Paste some text first.");

  const length = lengthSelect.value;

  setStatus("Summarizing text...");
  showLoader("Summarizing text...");
  bulletsEl.textContent = "";
  highlightsEl.innerHTML = "";
  keywordsEl.innerHTML = "";
  sectionsEl.innerHTML = "";
  comparisonEl.innerHTML = "";
  wordCloudEl.innerHTML = "";
  pdfInfoEl.textContent = "";
  downloadSummaryBtn.classList.add("hidden");

  try {
    const res = await fetch(`${BACKEND_URL}/summarize-text`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, length, language: "en" }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to summarize text.");
    renderSummary(data);
    addHistoryEntry({
      type: "summary",
      timestamp: Date.now(),
      source: "text",
      summary: data,
    });
    setStatus("Done ✔");
  } catch (err) {
    console.error(err);
    setStatus("Error: " + err.message);
  } finally {
    hideLoader();
  }
});

// Download summary PDF
downloadSummaryBtn.addEventListener("click", async () => {
  if (!lastSummaryReport) return alert("No summary available.");
  setStatus("Generating summary PDF...");
  showLoader("Generating summary PDF...");

  try {
    const res = await fetch(`${BACKEND_URL}/download-summary-pdf`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(lastSummaryReport),
    });
    if (!res.ok) throw new Error("Failed to generate PDF.");
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "summary-report.pdf";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setStatus("Summary PDF downloaded ✔");
  } catch (err) {
    console.error(err);
    setStatus("Error: " + err.message);
  } finally {
    hideLoader();
  }
});

// Paraphrase text
paraForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = paraInput.value.trim();
  if (!text) return alert("Enter text to paraphrase.");

  setStatus("Paraphrasing text...");
  showLoader("Paraphrasing text...");
  paraOutput.textContent = "";
  downloadParaBtn.classList.add("hidden");

  try {
    const res = await fetch(`${BACKEND_URL}/paraphrase-text`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to paraphrase text.");
    paraOutput.textContent = data.paraphrased || "";
    lastParaphraseOriginal = text;
    lastParaphraseText = data.paraphrased || "";
    if (lastParaphraseText.trim()) {
      downloadParaBtn.classList.remove("hidden");
    }
    addHistoryEntry({
      type: "paraphrase",
      mode: "text",
      timestamp: Date.now(),
      title: "Paraphrased Text",
      original: text,
      paraphrased: lastParaphraseText,
    });
    setStatus("Done ✔");
  } catch (err) {
    console.error(err);
    setStatus("Error: " + err.message);
  } finally {
    hideLoader();
  }
});

// Paraphrase PDF
paraPdfForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const file = paraPdfFile.files[0];
  if (!file) return alert("Select a PDF to paraphrase.");

  setStatus("Paraphrasing PDF excerpt...");
  showLoader("Paraphrasing PDF excerpt...");
  paraOutput.textContent = "";
  paraPdfInfo.textContent = "";
  downloadParaBtn.classList.add("hidden");

  const fd = new FormData();
  fd.append("file", file);

  try {
    const res = await fetch(`${BACKEND_URL}/paraphrase-pdf`, {
      method: "POST",
      body: fd,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to paraphrase PDF.");
    paraPdfInfo.textContent = "File: " + data.filename + " (excerpt paraphrased)";
    paraOutput.textContent = data.paraphrased || "";
    lastParaphraseOriginal = data.original_excerpt || "";
    lastParaphraseText = data.paraphrased || "";
    if (lastParaphraseText.trim()) {
      downloadParaBtn.classList.remove("hidden");
    }
    addHistoryEntry({
      type: "paraphrase",
      mode: "pdf",
      timestamp: Date.now(),
      title: data.filename || "PDF Paraphrase",
      original: lastParaphraseOriginal,
      paraphrased: lastParaphraseText,
    });
    setStatus("Done ✔");
  } catch (err) {
    console.error(err);
    setStatus("Error: " + err.message);
  } finally {
    hideLoader();
  }
});

// Download paraphrase PDF
downloadParaBtn.addEventListener("click", async () => {
  if (!lastParaphraseText.trim()) return alert("No paraphrase available.");

  const payload = {
    title: "Paraphrased Text",
    original: lastParaphraseOriginal || paraInput.value || "(original not available)",
    paraphrased: lastParaphraseText,
  };

  setStatus("Generating paraphrase PDF...");
  showLoader("Generating paraphrase PDF...");

  try {
    const res = await fetch(`${BACKEND_URL}/download-paraphrase-pdf`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error("Failed to generate paraphrase PDF.");
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "paraphrase.pdf";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setStatus("Paraphrase PDF downloaded ✔");
  } catch (err) {
    console.error(err);
    setStatus("Error: " + err.message);
  } finally {
    hideLoader();
  }
});

// Init
renderHistory();
setStatus("");
