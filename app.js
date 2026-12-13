/* =========================================================
   SÖZ DEFTERİM - V2: SIRALI GEZİNTİ, AKILLI AYRIŞTIRMA & KART STÜDYOSU
   ========================================================= */

const STORAGE_KEY = "soz_defterim_quotes_v1";
const THEME_KEY = "soz_defterim_theme_v1";
const FONT_SIZE_KEY = "soz_defterim_font_scale_v1";
const API_KEY_STORAGE = "soz_defterim_gemini_key_v1";
const AI_MODEL_STORAGE = "soz_defterim_gemini_model_v1";
const DEFAULT_AI_MODEL = "gemini-2.5-flash";

const FONT_LEVELS = [
  { label: "Küçük", size: "1.05rem" },
  { label: "Normal", size: "1.22rem" },
  { label: "Büyük", size: "1.38rem" },
  { label: "Çok Büyük", size: "1.56rem" },
];

const TR_ABBR_REGEX =
  /(^|[\s(])(vb|vs|dr|prof|doç|bkz|örn|yy|hz|av|müh|st|cad|sok|mah|no)\./gi;

const state = {
  quotes: [],
  activePool: "all",
  searchQuery: "",
  currentQuoteId: null,
  decks: {},
  fontIndex: 1,
};

const el = {
  updateBanner: document.getElementById("update-banner"),
  reloadAppBtn: document.getElementById("reload-app-btn"),
  totalCount: document.getElementById("total-count"),
  dailyQuoteBtn: document.getElementById("daily-quote-btn"),
  searchToggleBtn: document.getElementById("search-toggle-btn"),
  searchBar: document.getElementById("search-bar"),
  searchInput: document.getElementById("search-input"),
  clearSearchBtn: document.getElementById("clear-search-btn"),
  themeToggleBtn: document.getElementById("theme-toggle-btn"),
  settingsBtn: document.getElementById("settings-btn"),
  openImportBtn: document.getElementById("open-import-btn"),
  poolTabs: document.getElementById("pool-tabs"),
  quoteCard: document.getElementById("quote-card"),
  quoteCategory: document.getElementById("quote-category"),
  quoteIndex: document.getElementById("quote-index"),
  editBtn: document.getElementById("edit-btn"),
  deleteBtn: document.getElementById("delete-btn"),
  quoteText: document.getElementById("quote-text"),
  quoteAuthor: document.getElementById("quote-author"),
  quoteTags: document.getElementById("quote-tags"),
  favBtn: document.getElementById("fav-btn"),
  copyBtn: document.getElementById("copy-btn"),
  shareImgBtn: document.getElementById("share-img-btn"),
  aiFixBtn: document.getElementById("ai-fix-btn"),
  prevBtn: document.getElementById("prev-btn"),
  randomBtn: document.getElementById("random-btn"),
  nextBtn: document.getElementById("next-btn"),

  // Import Modal
  importModal: document.getElementById("import-modal"),
  closeImportBtn: document.getElementById("close-import-btn"),
  txtFileInput: document.getElementById("txt-file-input"),
  splitModeSelect: document.getElementById("split-mode-select"),
  bulkInput: document.getElementById("bulk-input"),
  autoCleanCheck: document.getElementById("auto-clean-check"),
  exportTxtBtn: document.getElementById("export-txt-btn"),
  exportJsonBtn: document.getElementById("export-json-btn"),
  saveNotesBtn: document.getElementById("save-notes-btn"),

  // Edit Modal
  editModal: document.getElementById("edit-modal"),
  closeEditBtn: document.getElementById("close-edit-btn"),
  editQuoteInput: document.getElementById("edit-quote-input"),
  editAuthorInput: document.getElementById("edit-author-input"),
  cancelEditBtn: document.getElementById("cancel-edit-btn"),
  saveEditBtn: document.getElementById("save-edit-btn"),

  // Settings Modal
  settingsModal: document.getElementById("settings-modal"),
  closeSettingsBtn: document.getElementById("close-settings-btn"),
  fontDecBtn: document.getElementById("font-dec-btn"),
  fontIncBtn: document.getElementById("font-inc-btn"),
  fontSizeLabel: document.getElementById("font-size-label"),
  apiKeyInput: document.getElementById("api-key-input"),
  aiModelInput: document.getElementById("ai-model-input"),
  clearApiKeyBtn: document.getElementById("clear-api-key-btn"),
  saveSettingsBtn: document.getElementById("save-settings-btn"),
  clearAllQuotesBtn: document.getElementById("clear-all-quotes-btn"),
};

/* =========================================================
   1. METİN TEMİZLEME, YAZAR/ETİKET AYRIŞTIRMA VE ARAMA MOTORU
   ========================================================= */

function normalizeForSearch(str) {
  return (str || "")
    .replace(/İ/g, "i")
    .replace(/I/g, "i")
    .toLowerCase()
    .replace(/ç/g, "c")
    .replace(/ğ/g, "g")
    .replace(/ı/g, "i")
    .replace(/ö/g, "o")
    .replace(/ş/g, "s")
    .replace(/ü/g, "u")
    .replace(/â/g, "a")
    .replace(/î/g, "i")
    .replace(/û/g, "u");
}

function normalizeDuplicateKey(str) {
  return normalizeForSearch(str)
    .replace(/[.!?…"”',;:()\-—–\s]+/g, " ")
    .trim();
}

function cleanTurkishText(rawText) {
  let text = rawText.trim();
  if (!text) return "";

  text = text.replace(/^(\s*[-*•–—]+|\s*\d+[.)])\s+/, "");

  const savedAbbrs = [];
  text = text.replace(TR_ABBR_REGEX, (match) => {
    const token = `__ABBR_${savedAbbrs.length}__`;
    savedAbbrs.push(match);
    return token;
  });

  text = text.replace(/\s+/g, " ");
  text = text.replace(/\.{2,}/g, "...");
  text = text.replace(/\s+([,.;:!?])/g, "$1");
  text = text.replace(/([,.;:!?])([A-Za-zÇĞİÖŞÜçğıöşü])/g, "$1 $2");
  text = text.replace(/^([a-zçğıöşü])/, (_, ch) =>
    ch.toLocaleUpperCase("tr-TR")
  );
  text = text.replace(
    /([.!?]\s+)([a-zçğıöşü])/g,
    (_, sep, ch) => sep + ch.toLocaleUpperCase("tr-TR")
  );

  savedAbbrs.forEach((abbr, i) => {
    text = text.replace(`__ABBR_${i}__`, abbr);
  });

  if (!/[.!?…"”']$/.test(text)) {
    text += ".";
  }

  return text.trim();
}

function extractMetadata(rawLine) {
  let working = rawLine.trim();
  const tags = [];

  working = working.replace(/(?:^|\s)#([a-zA-Z0-9ÇĞİÖŞÜçğıöşü_]+)/g, (_, tag) => {
    const cleanTag = `#${tag.toLocaleLowerCase("tr-TR")}`;
    if (!tags.includes(cleanTag)) tags.push(cleanTag);
    return "";
  }).trim();

  let author = "";
  const authorMatch = working.match(/\s+(?:—|–|-)\s+([A-ZÇĞİÖŞÜ][^.!?\n]{1,45})$/);
  if (authorMatch && working.indexOf(authorMatch[0]) > 10) {
    author = authorMatch[1].trim();
    working = working.slice(0, working.indexOf(authorMatch[0])).trim();
  }

  return { text: working, author, tags };
}

function countSentences(text) {
  const masked = text
    .replace(TR_ABBR_REGEX, "$1$2")
    .replace(/\b\d+\./g, "")
    .replace(/\.{3}/g, ".");

  const segments = masked
    .split(/[.!?]+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 2);

  return Math.max(1, segments.length);
}

function detectPool(sentenceCount) {
  if (sentenceCount <= 1) return "short";
  if (sentenceCount <= 3) return "medium";
  return "long";
}

function getPoolLabel(pool) {
  const labels = {
    short: "1 Cümle",
    medium: "2-3 Cümle",
    long: "Uzun Alıntı",
  };
  return labels[pool] || "Söz";
}

function splitInputByMode(rawInput, mode) {
  if (mode === "paragraph") {
    return rawInput
      .split(/\r?\n\s*\r?\n+/)
      .map((block) => block.replace(/\s*\r?\n\s*/g, " ").trim())
      .filter(Boolean);
  }

  if (mode === "sentence") {
    const savedAbbrs = [];
    let masked = rawInput.replace(TR_ABBR_REGEX, (match) => {
      const token = `__ABBR_${savedAbbrs.length}__`;
      savedAbbrs.push(match);
      return token;
    });
    masked = masked.replace(/\.{3}/g, "__ELLIPSIS__");

    const rawSentences = masked
      .split(/(?<=[.!?])\s+|\r?\n+/)
      .map((s) => {
        let restored = s.replace(/__ELLIPSIS__/g, "...");
        savedAbbrs.forEach((abbr, i) => {
          restored = restored.replace(`__ABBR_${i}__`, abbr);
        });
        return restored.trim();
      })
      .filter(Boolean);

    return rawSentences;
  }

  // Varsayılan: Satır satır
  return rawInput
    .split(/\r?\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function parseBulkNotes(rawInput, shouldClean, splitMode) {
  const chunks = splitInputByMode(rawInput, splitMode);
  const existingKeys = new Set(
    state.quotes.map((q) => normalizeDuplicateKey(q.text))
  );

  const added = [];
  let skippedDuplicates = 0;

  for (const rawChunk of chunks) {
    let line = rawChunk.trim();
    if (!line || line.length < 4) continue;
    if (/^[-_=*~.]+$/.test(line)) continue;
    if (/^(sayfa\s*)?\d+$/i.test(line)) continue;

    const meta = extractMetadata(line);
    let finalText = shouldClean
      ? cleanTurkishText(meta.text)
      : meta.text.replace(/^(\s*[-*•–—]+|\s*\d+[.)])\s+/, "").trim();

    if (!finalText || finalText.length < 3) continue;

    const dupKey = normalizeDuplicateKey(finalText);
    if (existingKeys.has(dupKey)) {
      skippedDuplicates++;
      continue;
    }

    existingKeys.add(dupKey);
    const sentences = countSentences(finalText);

    added.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      text: finalText,
      author: meta.author,
      tags: meta.tags,
      sentences,
      pool: detectPool(sentences),
      favorite: false,
      createdAt: Date.now(),
    });
  }

  return { added, skippedDuplicates };
}

/* =========================================================
   2. GEMINI API İLE YAPAY ZEKA CÜMLE ONARIM MODÜLÜ
   ========================================================= */

async function repairWithGeminiAI(originalText) {
  const apiKey = (localStorage.getItem(API_KEY_STORAGE) || "").trim();
  const model = (localStorage.getItem(AI_MODEL_STORAGE) || DEFAULT_AI_MODEL).trim();

  if (!apiKey) {
    return { usedAI: false, text: cleanTurkishText(originalText) };
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const prompt = [
    "Aşağıdaki Türkçe özlü söz, atasözü veya alıntıyı sadece harf hataları, yazım yanlışları, noktalama eksikleri ve bariz devriklik/anlatım bozuklukları açısından düzelt.",
    "Sözün orijinal anlamını, üslubunu ve ruhunu kesinlikle değiştirme.",
    "Ek açıklama, başlık veya fazladan tırnak işareti koyma; yalnızca düzeltilmiş son metni döndür.",
    "",
    `Metin: ${originalText}`,
  ].join("\n");

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.2 },
    }),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    const msg = errData?.error?.message || `HTTP ${response.status}`;
    throw new Error(msg);
  }

  const data = await response.json();
  let fixed = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();

  if (!fixed) throw new Error("Yapay zeka boş yanıt döndürdü");

  if (!/^["“]/.test(originalText.trim())) {
    fixed = fixed.replace(/^["“]|["”]$/g, "").trim();
  }

  return { usedAI: true, text: fixed };
}

/* =========================================================
   3. FİLTRELEME, SIRALI GEZİNTİ VE TEKRARSIZ RASTGELE DESTE
   ========================================================= */

function getFilteredQuotes() {
  const q = normalizeForSearch(state.searchQuery.trim());

  return state.quotes.filter((item) => {
    const matchesPool =
      state.activePool === "all" ||
      (state.activePool === "favorites" && item.favorite) ||
      item.pool === state.activePool;

    if (!matchesPool) return false;
    if (!q) return true;

    const haystack = [
      item.text,
      item.author || "",
      ...(item.tags || []),
    ].join(" ");

    return normalizeForSearch(haystack).includes(q);
  });
}

function getFilterKey() {
  return `${state.activePool}::${normalizeForSearch(state.searchQuery.trim())}`;
}

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function drawNextRandomQuote() {
  const filtered = getFilteredQuotes();
  if (filtered.length === 0) return null;

  const key = getFilterKey();
  const validIds = new Set(filtered.map((q) => q.id));

  let deck = (state.decks[key] || []).filter((id) => validIds.has(id));

  if (deck.length === 0) {
    deck = shuffleArray(filtered.map((q) => q.id));
    if (deck.length > 1 && deck[deck.length - 1] === state.currentQuoteId) {
      [deck[0], deck[deck.length - 1]] = [deck[deck.length - 1], deck[0]];
    }
  }

  const nextId = deck.pop();
  state.decks[key] = deck;
  return filtered.find((q) => q.id === nextId) || null;
}

/* =========================================================
   4. EKRANA ÇİZİM VE GEZİNTİ (OKLAR SIRALI, BUTON RASTGELE)
   ========================================================= */

function updateTotalCount() {
  el.totalCount.textContent = `${state.quotes.length} söz`;
}

function renderCard(quote, animate = true) {
  const filtered = getFilteredQuotes();

  const applyContent = () => {
    if (!quote) {
      state.currentQuoteId = null;
      el.quoteCategory.textContent =
        state.activePool === "favorites" ? "Favoriler" : "Boş Havuz";
      el.quoteIndex.textContent = "0 / 0";
      el.quoteText.textContent =
        state.quotes.length === 0
          ? 'Henüz not eklenmedi. Sağ üstteki "+ Ekle" butonundan notlarını yapıştırarak başlayabilirsin.'
          : "Bu havuzda veya aramada eşleşen söz bulunamadı.";
      el.quoteAuthor.classList.add("hidden");
      el.quoteTags.classList.add("hidden");
      el.favBtn.classList.remove("favorited");
      el.favBtn.textContent = "☆ Favori";
      el.editBtn.classList.add("hidden");
      el.deleteBtn.classList.add("hidden");
      return;
    }

    state.currentQuoteId = quote.id;
    const position = filtered.findIndex((item) => item.id === quote.id) + 1;

    el.quoteCategory.textContent = `${getPoolLabel(quote.pool)} • ${quote.sentences} cümle`;
    el.quoteIndex.textContent = `${position} / ${filtered.length}`;
    el.quoteText.textContent = quote.text;
    el.editBtn.classList.remove("hidden");
    el.deleteBtn.classList.remove("hidden");

    if (quote.author) {
      el.quoteAuthor.textContent = `— ${quote.author}`;
      el.quoteAuthor.classList.remove("hidden");
    } else {
      el.quoteAuthor.classList.add("hidden");
    }

    if (Array.isArray(quote.tags) && quote.tags.length > 0) {
      el.quoteTags.innerHTML = quote.tags
        .map((t) => `<span class="tag-chip">${t}</span>`)
        .join("");
      el.quoteTags.classList.remove("hidden");
    } else {
      el.quoteTags.classList.add("hidden");
    }

    if (quote.favorite) {
      el.favBtn.classList.add("favorited");
      el.favBtn.textContent = "★ Favori";
    } else {
      el.favBtn.classList.remove("favorited");
      el.favBtn.textContent = "☆ Favori";
    }
  };

  if (!animate) {
    applyContent();
    return;
  }

  el.quoteCard.classList.add("is-switching");
  setTimeout(() => {
    applyContent();
    el.quoteCard.classList.remove("is-switching");
  }, 120);
}

// Sadece Rastgele Butonu ve Space Tuşu için
function showRandomQuote(animate = true) {
  const nextQuote = drawNextRandomQuote();
  if (!nextQuote) {
    renderCard(null, animate);
    return;
  }
  renderCard(nextQuote, animate);
}

// Sol Ok (←) ve Sağa Kaydırma: Tamamen Sıralı Önceki Kart (50 -> 49)
function showPrevQuote() {
  const filtered = getFilteredQuotes();
  if (filtered.length === 0) {
    renderCard(null, true);
    return;
  }

  const currentIndex = filtered.findIndex((q) => q.id === state.currentQuoteId);
  if (currentIndex === -1) {
    renderCard(filtered[0], true);
    return;
  }

  const prevIndex = (currentIndex - 1 + filtered.length) % filtered.length;
  if (currentIndex === 0 && filtered.length > 1) {
    showToast(`Baştan sona geçildi (${filtered.length}. söz)`);
  }
  renderCard(filtered[prevIndex], true);
}

// Sağ Ok (→) ve Sola Kaydırma: Tamamen Sıralı Sonraki Kart (50 -> 51)
function showNextQuote() {
  const filtered = getFilteredQuotes();
  if (filtered.length === 0) {
    renderCard(null, true);
    return;
  }

  const currentIndex = filtered.findIndex((q) => q.id === state.currentQuoteId);
  if (currentIndex === -1) {
    renderCard(filtered[0], true);
    return;
  }

  const nextIndex = (currentIndex + 1) % filtered.length;
  if (nextIndex === 0 && filtered.length > 1) {
    showToast("Liste tamamlandı, 1. söze dönüldü");
  }
  renderCard(filtered[nextIndex], true);
}

// Günün Sözü (Tarihe göre sabit günlük seçim)
function showDailyQuote() {
  if (state.quotes.length === 0) {
    showToast("Önce deftere söz eklemelisin");
    return;
  }

  // Tüm havuzuna geç ki günün sözü kesin görünsün
  state.activePool = "all";
  state.searchQuery = "";
  el.searchInput.value = "";
  el.searchBar.classList.add("hidden");
  document.querySelectorAll(".tab-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.pool === "all");
  });

  const today = new Date().toISOString().slice(0, 10);
  let hash = 0;
  for (let i = 0; i < today.length; i++) {
    hash = (hash * 31 + today.charCodeAt(i)) >>> 0;
  }
  const index = hash % state.quotes.length;
  renderCard(state.quotes[index], true);
  showToast(`☀️ Günün Sözü (${index + 1}. kart)`);
}

/* =========================================================
   5. GÖRSEL KART STÜDYOSU (OFFLINE CANVAS PNG OLUŞTURUCU)
   ========================================================= */

async function shareOrDownloadQuoteCard() {
  const current = state.quotes.find((q) => q.id === state.currentQuoteId);
  if (!current) return;

  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext("2d");

  // Arka plan gradyanı
  const grad = ctx.createLinearGradient(0, 0, 1080, 1080);
  grad.addColorStop(0, "#0b1120");
  grad.addColorStop(0.5, "#0f172a");
  grad.addColorStop(1, "#1e293b");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1080, 1080);

  // Dekoratif dış çerçeve
  ctx.strokeStyle = "rgba(56, 189, 248, 0.35)";
  ctx.lineWidth = 4;
  ctx.strokeRect(56, 56, 968, 968);

  // Büyük tırnak işareti
  ctx.fillStyle = "rgba(56, 189, 248, 0.22)";
  ctx.font = "bold 180px Georgia, serif";
  ctx.fillText("“", 95, 225);

  // Metni satırlara böl
  const maxWidth = 860;
  const fontSize = current.text.length > 260 ? 38 : current.text.length > 140 ? 46 : 54;
  const lineHeight = Math.round(fontSize * 1.48);
  ctx.font = `500 ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  ctx.fillStyle = "#f8fafc";

  const words = current.text.split(/\s+/);
  const lines = [];
  let line = "";
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);

  const totalTextHeight = lines.length * lineHeight;
  let startY = Math.max(270, (1080 - totalTextHeight) / 2);

  lines.forEach((l) => {
    ctx.fillText(l, 110, startY);
    startY += lineHeight;
  });

  // Yazar varsa ekle
  if (current.author) {
    ctx.fillStyle = "#38bdf8";
    ctx.font = 'italic 600 36px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillText(`— ${current.author}`, 110, Math.min(930, startY + 40));
  }

  // Alt imza
  ctx.fillStyle = "rgba(148, 163, 184, 0.6)";
  ctx.font = '600 26px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillText("Söz Defterim", 110, 975);

  canvas.toBlob(async (blob) => {
    if (!blob) return;
    const file = new File([blob], "soz-karti.png", { type: "image/png" });

    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: "Söz Defterim",
        });
        return;
      } catch {
        // Kullanıcı iptal ederse indirmeye düş
      }
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "soz-karti.png";
    a.click();
    URL.revokeObjectURL(url);
    showToast("🖼️ Söz kartı görseli indirildi");
  }, "image/png");
}

/* =========================================================
   6. KAYIT, YEDEKLEME, TEMA, YAZI BOYUTU VE BİLDİRİMLER
   ========================================================= */

function saveToStorage() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.quotes));
  updateTotalCount();
}

function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    state.quotes = Array.isArray(parsed) ? parsed : [];
  } catch {
    state.quotes = [];
  }
  updateTotalCount();
}

function applyTheme(theme) {
  const isLight = theme === "light";
  document.body.classList.toggle("light-theme", isLight);
  el.themeToggleBtn.textContent = isLight ? "☀️" : "🌙";
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute("content", isLight ? "#f8fafc" : "#0f172a");
  localStorage.setItem(THEME_KEY, theme);
}

function applyFontScale(index) {
  const clamped = Math.max(0, Math.min(FONT_LEVELS.length - 1, index));
  state.fontIndex = clamped;
  const level = FONT_LEVELS[clamped];
  document.documentElement.style.setProperty("--quote-font-size", level.size);
  el.fontSizeLabel.textContent = level.label;
  localStorage.setItem(FONT_SIZE_KEY, String(clamped));
}

let toastTimer = null;
function showToast(message) {
  let toast = document.querySelector(".toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.className = "toast";
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.remove("hidden");

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.add("hidden");
  }, 2500);
}

function exportQuotesAsTxt() {
  if (state.quotes.length === 0) {
    showToast("Yedeklenecek söz yok");
    return;
  }

  const content = state.quotes
    .map((q) => {
      let line = q.text;
      if (q.author) line += ` — ${q.author}`;
      if (Array.isArray(q.tags) && q.tags.length) line += ` ${q.tags.join(" ")}`;
      return line;
    })
    .join("\n\n");

  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "soz-defterim-yedek.txt";
  link.click();
  URL.revokeObjectURL(url);
  showToast(`${state.quotes.length} söz .txt olarak indirildi`);
}

function exportQuotesAsJson() {
  if (state.quotes.length === 0) {
    showToast("Yedeklenecek söz yok");
    return;
  }

  const payload = JSON.stringify(state.quotes, null, 2);
  const blob = new Blob([payload], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `soz-defterim-tam-yedek-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
  showToast("Tam yedek (.json) indirildi");
}

function importJsonBackup(jsonText) {
  const arr = JSON.parse(jsonText);
  if (!Array.isArray(arr)) throw new Error("Geçersiz JSON formatı");

  const existingKeys = new Set(
    state.quotes.map((q) => normalizeDuplicateKey(q.text))
  );
  let addedCount = 0;

  for (const item of arr) {
    if (!item || typeof item.text !== "string" || !item.text.trim()) continue;
    const key = normalizeDuplicateKey(item.text);
    if (existingKeys.has(key)) continue;

    existingKeys.add(key);
    const sentences = countSentences(item.text);
    state.quotes.push({
      id: item.id || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      text: item.text.trim(),
      author: item.author || "",
      tags: Array.isArray(item.tags) ? item.tags : [],
      sentences,
      pool: detectPool(sentences),
      favorite: Boolean(item.favorite),
      createdAt: item.createdAt || Date.now(),
    });
    addedCount++;
  }

  state.decks = {};
  saveToStorage();
  if (state.quotes.length > 0) renderCard(state.quotes[state.quotes.length - 1], true);
  showToast(`JSON yedekten ${addedCount} yeni söz yüklendi`);
}

function isAnyModalOpen() {
  return (
    !el.importModal.classList.contains("hidden") ||
    !el.editModal.classList.contains("hidden") ||
    !el.settingsModal.classList.contains("hidden")
  );
}

/* =========================================================
   7. TÜM ETKİLEŞİMLER VE OLAY DİNLEYİCİLERİ
   ========================================================= */

function bindEvents() {
  // Gezinti: Oklar Sıralı, Ortadaki Buton Rastgele
  el.randomBtn.addEventListener("click", () => showRandomQuote(true));
  el.prevBtn.addEventListener("click", showPrevQuote);
  el.nextBtn.addEventListener("click", showNextQuote);
  el.dailyQuoteBtn.addEventListener("click", showDailyQuote);

  // Kart Numarasına Dokununca Doğrudan Gitme (50 / 120)
  el.quoteIndex.addEventListener("click", () => {
    const filtered = getFilteredQuotes();
    if (filtered.length === 0) return;

    const input = prompt(`1 ile ${filtered.length} arasında gitmek istediğin söz numarasını yaz:`);
    if (!input) return;

    const target = parseInt(input.trim(), 10);
    if (isNaN(target) || target < 1 || target > filtered.length) {
      showToast(`1 - ${filtered.length} arası bir sayı girmelisin`);
      return;
    }

    renderCard(filtered[target - 1], true);
  });

  // Havuz Sekmeleri
  el.poolTabs.addEventListener("click", (e) => {
    const btn = e.target.closest(".tab-btn");
    if (!btn) return;

    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");

    state.activePool = btn.dataset.pool;
    const filtered = getFilteredQuotes();
    renderCard(filtered[0] || null, true);
  });

  // Favori
  el.favBtn.addEventListener("click", () => {
    const current = state.quotes.find((q) => q.id === state.currentQuoteId);
    if (!current) return;

    current.favorite = !current.favorite;
    saveToStorage();
    renderCard(current, false);
    showToast(current.favorite ? "★ Favorilere eklendi" : "Favorilerden çıkarıldı");
  });

  // Kopyala
  el.copyBtn.addEventListener("click", async () => {
    const current = state.quotes.find((q) => q.id === state.currentQuoteId);
    if (!current) return;

    const fullText = current.author ? `${current.text}\n— ${current.author}` : current.text;
    try {
      await navigator.clipboard.writeText(fullText);
      showToast("Söz panoya kopyalandı");
    } catch {
      showToast("Kopyalama başarısız");
    }
  });

  // Görsel Kart Paylaş / İndir
  el.shareImgBtn.addEventListener("click", shareOrDownloadQuoteCard);

  // Yapay Zeka ile Düzelt
  el.aiFixBtn.addEventListener("click", async () => {
    const current = state.quotes.find((q) => q.id === state.currentQuoteId);
    if (!current) return;

    const originalBtnText = el.aiFixBtn.textContent;
    el.aiFixBtn.disabled = true;
    el.aiFixBtn.textContent = "⏳...";

    try {
      const result = await repairWithGeminiAI(current.text);
      current.text = result.text;
      current.sentences = countSentences(result.text);
      current.pool = detectPool(current.sentences);
      saveToStorage();
      renderCard(current, false);
      showToast(result.usedAI ? "✨ Yapay zeka ile onarıldı" : "Çevrimdışı noktalama toparlandı");
    } catch (err) {
      showToast(`AI hatası: ${err.message.slice(0, 45)}`);
    } finally {
      el.aiFixBtn.disabled = false;
      el.aiFixBtn.textContent = originalBtnText;
    }
  });

  // Düzenleme Penceresi
  el.editBtn.addEventListener("click", () => {
    const current = state.quotes.find((q) => q.id === state.currentQuoteId);
    if (!current) return;

    el.editQuoteInput.value = current.text;
    el.editAuthorInput.value = current.author || "";
    el.editModal.classList.remove("hidden");
    el.editQuoteInput.focus();
  });

  const closeEditModal = () => el.editModal.classList.add("hidden");
  el.closeEditBtn.addEventListener("click", closeEditModal);
  el.cancelEditBtn.addEventListener("click", closeEditModal);
  el.editModal.addEventListener("click", (e) => {
    if (e.target === el.editModal) closeEditModal();
  });

  el.saveEditBtn.addEventListener("click", () => {
    const current = state.quotes.find((q) => q.id === state.currentQuoteId);
    if (!current) return;

    const updatedText = el.editQuoteInput.value.trim();
    if (!updatedText) {
      showToast("Söz metni boş olamaz");
      return;
    }

    current.text = updatedText;
    current.author = el.editAuthorInput.value.trim();
    current.sentences = countSentences(updatedText);
    current.pool = detectPool(current.sentences);
    state.decks = {};
    saveToStorage();
    closeEditModal();
    renderCard(current, false);
    showToast("Söz güncellendi");
  });

  // Kart Silme
  el.deleteBtn.addEventListener("click", () => {
    const filteredBefore = getFilteredQuotes();
    const currentIdx = filteredBefore.findIndex((q) => q.id === state.currentQuoteId);
    if (currentIdx === -1) return;

    const current = filteredBefore[currentIdx];
    if (!confirm("Bu sözü kalıcı olarak silmek istiyor musun?")) return;

    state.quotes = state.quotes.filter((q) => q.id !== current.id);
    state.decks = {};
    saveToStorage();

    const filteredAfter = getFilteredQuotes();
    const nextCard = filteredAfter[Math.min(currentIdx, filteredAfter.length - 1)] || null;
    renderCard(nextCard, true);
    showToast("Söz silindi");
  });

  // Ayarlar Penceresi
  el.settingsBtn.addEventListener("click", () => {
    el.apiKeyInput.value = localStorage.getItem(API_KEY_STORAGE) || "";
    el.aiModelInput.value = localStorage.getItem(AI_MODEL_STORAGE) || DEFAULT_AI_MODEL;
    el.settingsModal.classList.remove("hidden");
  });

  const closeSettingsModal = () => el.settingsModal.classList.add("hidden");
  el.closeSettingsBtn.addEventListener("click", closeSettingsModal);
  el.settingsModal.addEventListener("click", (e) => {
    if (e.target === el.settingsModal) closeSettingsModal();
  });

  el.fontDecBtn.addEventListener("click", () => applyFontScale(state.fontIndex - 1));
  el.fontIncBtn.addEventListener("click", () => applyFontScale(state.fontIndex + 1));

  el.saveSettingsBtn.addEventListener("click", () => {
    const key = el.apiKeyInput.value.trim();
    const model = el.aiModelInput.value.trim() || DEFAULT_AI_MODEL;

    if (key) localStorage.setItem(API_KEY_STORAGE, key);
    else localStorage.removeItem(API_KEY_STORAGE);

    localStorage.setItem(AI_MODEL_STORAGE, model);
    closeSettingsModal();
    showToast("Ayarlar kaydedildi");
  });

  el.clearApiKeyBtn.addEventListener("click", () => {
    localStorage.removeItem(API_KEY_STORAGE);
    el.apiKeyInput.value = "";
    showToast("API anahtarı silindi");
  });

  el.clearAllQuotesBtn.addEventListener("click", () => {
    if (state.quotes.length === 0) {
      showToast("Zaten kayıtlı söz yok");
      return;
    }

    if (!confirm(`Kayıtlı ${state.quotes.length} sözün tamamı silinecek. Emin misin?`)) return;

    state.quotes = [];
    state.decks = {};
    saveToStorage();
    closeSettingsModal();
    renderCard(null, false);
    showToast("Tüm sözler temizlendi");
  });

  // Tema
  el.themeToggleBtn.addEventListener("click", () => {
    const isLight = document.body.classList.contains("light-theme");
    applyTheme(isLight ? "dark" : "light");
  });

  // Arama
  el.searchToggleBtn.addEventListener("click", () => {
    el.searchBar.classList.toggle("hidden");
    if (!el.searchBar.classList.contains("hidden")) el.searchInput.focus();
  });

  el.searchInput.addEventListener("input", () => {
    state.searchQuery = el.searchInput.value;
    const filtered = getFilteredQuotes();
    renderCard(filtered[0] || null, false);
  });

  el.clearSearchBtn.addEventListener("click", () => {
    el.searchInput.value = "";
    state.searchQuery = "";
    el.searchBar.classList.add("hidden");
    const filtered = getFilteredQuotes();
    renderCard(filtered[0] || null, false);
  });

  // Not Ekleme ve Yedekleme Penceresi
  el.openImportBtn.addEventListener("click", () => {
    el.importModal.classList.remove("hidden");
    el.bulkInput.focus();
  });

  el.closeImportBtn.addEventListener("click", () => el.importModal.classList.add("hidden"));
  el.importModal.addEventListener("click", (e) => {
    if (e.target === el.importModal) el.importModal.classList.add("hidden");
  });

  el.txtFileInput.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target.result || "";
      if (file.name.toLowerCase().endsWith(".json")) {
        try {
          importJsonBackup(text);
          el.importModal.classList.add("hidden");
        } catch (err) {
          showToast(`JSON okuma hatası: ${err.message}`);
        }
      } else {
        el.bulkInput.value = text;
        showToast(`${file.name} yüklendi, "Kaydet"e bas`);
      }
    };
    reader.readAsText(file, "UTF-8");
    e.target.value = "";
  });

  el.saveNotesBtn.addEventListener("click", () => {
    const raw = el.bulkInput.value.trim();
    if (!raw) {
      showToast("Önce not yapıştır veya dosya seç");
      return;
    }

    const { added, skippedDuplicates } = parseBulkNotes(
      raw,
      el.autoCleanCheck.checked,
      el.splitModeSelect.value
    );

    if (added.length === 0) {
      showToast("Yeni söz bulunamadı (tümü zaten kayıtlı)");
      return;
    }

    state.quotes.push(...added);
    state.decks = {};
    saveToStorage();

    el.bulkInput.value = "";
    el.importModal.classList.add("hidden");
    renderCard(added[0], true);

    const msg =
      skippedDuplicates > 0
        ? `${added.length} söz eklendi (${skippedDuplicates} tekrar atlandı)`
        : `${added.length} yeni söz eklendi`;
    showToast(msg);
  });

  el.exportTxtBtn.addEventListener("click", exportQuotesAsTxt);
  el.exportJsonBtn.addEventListener("click", exportQuotesAsJson);

  // Mobil Sağa / Sola Kaydırma (Sıralı)
  let touchStartX = 0;
  el.quoteCard.addEventListener(
    "touchstart",
    (e) => {
      touchStartX = e.changedTouches[0].screenX;
    },
    { passive: true }
  );

  el.quoteCard.addEventListener(
    "touchend",
    (e) => {
      const diff = e.changedTouches[0].screenX - touchStartX;
      if (diff < -50) showNextQuote();
      if (diff > 50) showPrevQuote();
    },
    { passive: true }
  );

  // Klavye Kısayolları
  document.addEventListener("keydown", (e) => {
    if (isAnyModalOpen()) return;
    if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;

    if (e.code === "Space") {
      e.preventDefault();
      showRandomQuote(true);
    } else if (e.code === "ArrowRight") {
      showNextQuote();
    } else if (e.code === "ArrowLeft") {
      showPrevQuote();
    }
  });
}

/* =========================================================
   8. BAŞLATMA VE PWA GÜNCELLEME ALGILAMA
   ========================================================= */

function init() {
  const savedTheme = localStorage.getItem(THEME_KEY) || "dark";
  const savedFont = parseInt(localStorage.getItem(FONT_SIZE_KEY) || "1", 10);
  applyTheme(savedTheme);
  applyFontScale(isNaN(savedFont) ? 1 : savedFont);
  loadFromStorage();
  bindEvents();

  if (state.quotes.length > 0) {
    renderCard(state.quotes[0], false);
  } else {
    renderCard(null, false);
  }
}

init();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("./sw.js")
      .then((reg) => {
        reg.addEventListener("updatefound", () => {
          const newWorker = reg.installing;
          if (!newWorker) return;
          newWorker.addEventListener("statechange", () => {
            if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
              el.updateBanner.classList.remove("hidden");
            }
          });
        });
      })
      .catch((err) => console.warn("Service Worker kaydı başarısız:", err));
  });

  el.reloadAppBtn.addEventListener("click", () => {
    window.location.reload();
  });
}