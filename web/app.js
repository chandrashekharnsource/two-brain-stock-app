const NSE_STOCK_DIRECTORY = [
  { ticker: "RELIANCE", name: "Reliance Industries Ltd", sector: "Energy / Telecom / Retail", aliases: "ril jio" },
  { ticker: "TCS", name: "Tata Consultancy Services Ltd", sector: "IT Services", aliases: "tata software" },
  { ticker: "HDFCBANK", name: "HDFC Bank Ltd", sector: "Banking", aliases: "hdfc" },
  { ticker: "BHARTIARTL", name: "Bharti Airtel Ltd", sector: "Telecom", aliases: "airtel" },
  { ticker: "ICICIBANK", name: "ICICI Bank Ltd", sector: "Banking", aliases: "icici" },
  { ticker: "INFY", name: "Infosys Ltd", sector: "IT Services", aliases: "infosys" },
  { ticker: "SBIN", name: "State Bank of India", sector: "Banking", aliases: "sbi" },
  { ticker: "LT", name: "Larsen & Toubro Ltd", sector: "Infrastructure", aliases: "l&t larsen" },
  { ticker: "ITC", name: "ITC Ltd", sector: "FMCG", aliases: "itc" },
  { ticker: "HINDUNILVR", name: "Hindustan Unilever Ltd", sector: "FMCG", aliases: "hul unilever" },
  { ticker: "HAL", name: "Hindustan Aeronautics Ltd", sector: "Defence", aliases: "hindustan aeronautics" },
  { ticker: "BEL", name: "Bharat Electronics Ltd", sector: "Defence", aliases: "bharat electronics" },
  { ticker: "TATAMOTORS", name: "Tata Motors Ltd", sector: "Automobiles", aliases: "tata motors jlr" },
  { ticker: "TATASTEEL", name: "Tata Steel Ltd", sector: "Metals", aliases: "tata steel" },
  { ticker: "TATAPOWER", name: "Tata Power Company Ltd", sector: "Power", aliases: "tata power" },
  { ticker: "M&M", name: "Mahindra & Mahindra Ltd", sector: "Automobiles", aliases: "mahindra" },
  { ticker: "MARUTI", name: "Maruti Suzuki India Ltd", sector: "Automobiles", aliases: "maruti suzuki" },
  { ticker: "SUNPHARMA", name: "Sun Pharmaceutical Industries", sector: "Pharma", aliases: "sun pharma" },
  { ticker: "CIPLA", name: "Cipla Ltd", sector: "Pharma", aliases: "cipla" },
  { ticker: "DRREDDY", name: "Dr Reddy's Laboratories", sector: "Pharma", aliases: "dr reddy" },
  { ticker: "BAJFINANCE", name: "Bajaj Finance Ltd", sector: "NBFC", aliases: "bajaj finance" },
  { ticker: "BAJAJFINSV", name: "Bajaj Finserv Ltd", sector: "NBFC", aliases: "bajaj finserv" },
  { ticker: "TITAN", name: "Titan Company Ltd", sector: "Consumer / Jewellery", aliases: "titan tanishq" },
  { ticker: "TRENT", name: "Trent Ltd", sector: "Retail", aliases: "trent zudio westside" },
  { ticker: "DMART", name: "Avenue Supermarts Ltd", sector: "Retail", aliases: "dmart avenue" },
  { ticker: "IDEA", name: "Vodafone Idea Ltd", sector: "Telecom", aliases: "vodafone vi idea" },
  { ticker: "TAPARIA", name: "Taparia Tools Ltd", sector: "Hand Tools", aliases: "taparia" },
  { ticker: "NTPC", name: "NTPC Ltd", sector: "Power", aliases: "ntpc" },
  { ticker: "POWERGRID", name: "Power Grid Corporation", sector: "Power", aliases: "power grid" },
  { ticker: "ONGC", name: "Oil & Natural Gas Corporation", sector: "Oil & Gas", aliases: "ongc" },
  { ticker: "COALINDIA", name: "Coal India Ltd", sector: "Mining / Energy", aliases: "coal india" },
  { ticker: "ADANIPORTS", name: "Adani Ports & SEZ Ltd", sector: "Logistics", aliases: "adani ports" },
  { ticker: "ADANIPOWER", name: "Adani Power Ltd", sector: "Power", aliases: "adani power" },
  { ticker: "ADANIENT", name: "Adani Enterprises Ltd", sector: "Conglomerate", aliases: "adani enterprises" },
  { ticker: "WIPRO", name: "Wipro Ltd", sector: "IT Services", aliases: "wipro" },
  { ticker: "HCLTECH", name: "HCL Technologies Ltd", sector: "IT Services", aliases: "hcl" },
  { ticker: "ASIANPAINT", name: "Asian Paints Ltd", sector: "Paints", aliases: "asian paints" },
  { ticker: "ULTRACEMCO", name: "UltraTech Cement Ltd", sector: "Cement", aliases: "ultratech cement" },
  { ticker: "JSWSTEEL", name: "JSW Steel Ltd", sector: "Metals", aliases: "jsw steel" },
  { ticker: "ZOMATO", name: "Eternal (Zomato) Ltd", sector: "Consumer Tech", aliases: "zomato eternal blinkit" },
  { ticker: "IRCTC", name: "IRCTC Ltd", sector: "Railways / Tourism", aliases: "irctc railway" },
  { ticker: "RVNL", name: "Rail Vikas Nigam Ltd", sector: "Railways Infra", aliases: "rvnl rail vikas" },
  { ticker: "MAZDOCK", name: "Mazagon Dock Shipbuilders", sector: "Defence Shipbuilding", aliases: "mazagon dock" },
  { ticker: "SIEMENS", name: "Siemens Ltd", sector: "Capital Goods", aliases: "siemens" },
  { ticker: "ABB", name: "ABB India Ltd", sector: "Capital Goods", aliases: "abb" },
  { ticker: "DLF", name: "DLF Ltd", sector: "Real Estate", aliases: "dlf" },
  { ticker: "VARUNBEV", name: "Varun Beverages Ltd", sector: "Beverages / FMCG", aliases: "vbl varun beverages pepsi" }
];

const FILTER_DESCRIPTIONS = {
  ALL: "Showing all market triggers: bulk/block deals, contract wins, YoY results & sector leaders.",
  BIG_DEAL: "Big Deals: NSE/BSE bulk deals, block deals & large institutional stake activity.",
  GOVT_LEADER_ORDER: "Orders: New contract wins, work orders & project awards from govt, PSUs or major clients.",
  YOY_RESULTS: "YoY Results: Companies showing strong Year-on-Year revenue or net profit growth.",
  SECTOR_LEADER: "Sector Leaders: Top #1 benchmark companies across major Indian industries."
};

const state = {
  activeTab: "radar",
  radarItems: [],
  radarFilter: "ALL",
  lastReport: null,
  portfolio: JSON.parse(localStorage.getItem("tb_portfolio_v2") || "[]"),
  portfolioEvaluations: {},
  stockDirectory: [...NSE_STOCK_DIRECTORY],
};

// Auto-detect whether app is served from /web/ subfolder or root /
const IS_IN_WEB_SUBFOLDER = window.location.pathname.includes("/web/");
const DATA_PATHS = {
  radar: IS_IN_WEB_SUBFOLDER ? "../data/radar_feed.json" : "./data/radar_feed.json",
  cacheDir: IS_IN_WEB_SUBFOLDER ? "../data/stock_cache" : "./data/stock_cache",
};

function mergeIntoDirectory(items) {
  const seen = new Set(state.stockDirectory.map((s) => s.ticker));
  items.forEach((it) => {
    const sym = (it.ticker || "").toUpperCase().trim();
    if (sym && sym.length <= 15 && !seen.has(sym)) {
      seen.add(sym);
      state.stockDirectory.push({
        ticker: sym,
        name: it.company_name || sym,
        sector: it.meta || "Radar Discovery",
        aliases: (it.headline || "").toLowerCase(),
      });
    }
  });
}

// --- YouTube-Style Tab Switcher ---
function switchTab(tabName, opts = {}) {
  state.activeTab = tabName;

  document.querySelectorAll(".yt-tab").forEach((btn) => {
    const isActive = btn.dataset.tab === tabName;
    btn.classList.toggle("active", isActive);
    btn.setAttribute("aria-selected", String(isActive));
  });

  document.querySelectorAll(".tab-panel").forEach((panel) => {
    panel.classList.toggle("active", panel.id === `tab-${tabName}`);
  });

  if (tabName === "analyzer") {
    const input = document.getElementById("ticker-input");
    hideAllAutocompletes();
    renderQuickChips();
    if (opts.ticker) {
      input.value = opts.ticker.toUpperCase();
    } else if (!opts.keepInput) {
      input.value = "";
      input.focus();
    }
    if (opts.autoRun && opts.ticker) {
      runStockEvaluation(opts.ticker.toUpperCase());
    }
  } else if (tabName === "portfolio") {
    hideAllAutocompletes();
    renderPortfolioList();
  }
}

document.querySelectorAll(".yt-tab").forEach((btn) => {
  btn.addEventListener("click", () => {
    switchTab(btn.dataset.tab, { keepInput: false, autoRun: false });
  });
});

// --- Smart Ranked Mobile Touch Autocomplete ---
function highlightMatch(text, query) {
  if (!query) return text;
  const escaped = query.replace(/[.*+?^${}()|[\]\]/g, "\$&");
  return text.replace(new RegExp(`(${escaped})`, "ig"), '<span class="ac-match">$1</span>');
}

function rankStockMatches(rawQuery) {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return [];

  const scored = [];
  for (const s of state.stockDirectory) {
    const t = s.ticker.toLowerCase();
    const n = s.name.toLowerCase();
    const sec = (s.sector || "").toLowerCase();
    const al = (s.aliases || "").toLowerCase();

    let rank = 999;
    if (t === q) rank = 1;
    else if (t.startsWith(q)) rank = 2;
    else if (n.startsWith(q)) rank = 3;
    else if (t.includes(q)) rank = 4;
    else if (n.includes(q)) rank = 5;
    else if (al.includes(q) || sec.includes(q)) rank = 6;

    if (rank < 999) {
      scored.push({ ...s, rank });
    }
  }

  scored.sort((a, b) => a.rank - b.rank || a.ticker.localeCompare(b.ticker));
  return scored.slice(0, 8);
}

function bindAutocomplete(inputEl, dropdownEl, onSelectCallback) {
  function showDropdown(matches, query) {
    if (!matches.length) {
      dropdownEl.classList.add("hidden");
      dropdownEl.innerHTML = "";
      return;
    }
    dropdownEl.innerHTML = matches.map((m) => `
      <div class="ac-item" data-sym="${m.ticker}">
        <div>
          <strong>${highlightMatch(m.ticker, query)}</strong><br />
          <span class="sub" style="margin:0;">${highlightMatch(m.name, query)}</span>
        </div>
        <span class="badge">${m.sector}</span>
      </div>
    `).join("");
    dropdownEl.classList.remove("hidden");
  }

  inputEl.addEventListener("input", () => {
    const q = inputEl.value.trim();
    if (!q) {
      dropdownEl.classList.add("hidden");
      return;
    }
    showDropdown(rankStockMatches(q), q);
  });

  inputEl.addEventListener("focus", () => {
    const q = inputEl.value.trim();
    if (q) {
      showDropdown(rankStockMatches(q), q);
    } else {
      // Show top popular suggestions immediately on focus when empty
      showDropdown(state.stockDirectory.slice(0, 6), "");
    }
  });

  dropdownEl.addEventListener("click", (e) => {
    const row = e.target.closest(".ac-item");
    if (!row) return;
    const sym = row.dataset.sym;
    inputEl.value = sym;
    dropdownEl.classList.add("hidden");
    onSelectCallback(sym);
  });
}

function hideAllAutocompletes() {
  document.querySelectorAll(".ac-dropdown").forEach((el) => {
    el.classList.add("hidden");
  });
}

document.addEventListener("click", (e) => {
  if (!e.target.closest(".autocomplete-wrap")) hideAllAutocompletes();
});

// Wire autocomplete to BOTH Tab 2 (Analyzer) and Tab 3 (Portfolio Add)
const tickerInput = document.getElementById("ticker-input");
const acList = document.getElementById("autocomplete-list");
bindAutocomplete(tickerInput, acList, (sym) => {
  runStockEvaluation(sym);
});

const pfTickerInput = document.getElementById("pf-ticker");
const pfAcList = document.getElementById("pf-autocomplete-list");
bindAutocomplete(pfTickerInput, pfAcList, () => {
  document.getElementById("pf-qty").focus();
});

// Quick-Tap Suggestion Chips in Analyzer
function renderQuickChips() {
  const wrap = document.getElementById("analyzer-quick-chips");
  if (!wrap) return;
  const picks = ["RELIANCE", "TCS", "BHARTIARTL", "HDFCBANK", "HAL", "IDEA", "TATAMOTORS", "INFY"];
  wrap.innerHTML = picks.map((sym) => `
    <button type="button" class="q-chip" onclick="onQuickPick('${sym}')">${sym}</button>
  `).join("");
}

window.onQuickPick = function (sym) {
  tickerInput.value = sym;
  hideAllAutocompletes();
  runStockEvaluation(sym);
};

// --- Tab 1: Market Radar ("Newspaper") ---
async function fetchWithTimeout(url, timeoutMs = 6000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { cache: "no-store", signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function loadRadar() {
  const statusEl = document.getElementById("radar-status");
  try {
    const res = await fetch(`${DATA_PATHS.radar}?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) throw new Error("Feed not yet generated");
    const data = await res.json();
    state.radarItems = data.items || [];
    mergeIntoDirectory(state.radarItems);
    statusEl.textContent = `Live Feed Updated: ${new Date(data.generated_at).toLocaleString()} • ${state.radarItems.length} items`;
    renderRadar();
  } catch {
    statusEl.textContent = "Waiting for radar_feed.json (run GitHub Actions workflow once).";
    document.getElementById("radar-list").innerHTML = `
      <div class="card">
        <strong>No live radar_feed.json loaded yet</strong>
        <p class="sub" style="margin:6px 0 0;">
          Open GitHub → <strong>Actions</strong> → <strong>Update Market Radar &amp; Stock Cache</strong> → tap <strong>Run workflow</strong>.
        </p>
      </div>
    `;
  }
}

function renderRadar() {
  const listEl = document.getElementById("radar-list");
  const descEl = document.getElementById("radar-filter-desc");
  if (descEl) descEl.textContent = FILTER_DESCRIPTIONS[state.radarFilter] || "";

  const filtered = state.radarFilter === "ALL"
    ? state.radarItems
    : state.radarItems.filter((it) => it.category === state.radarFilter);

  if (!filtered.length) {
    listEl.innerHTML = `<div class="card">No radar items in this filter right now.</div>`;
    return;
  }

  listEl.innerHTML = filtered.map((item) => `
    <div class="card">
      <div class="card-top">
        <span class="badge">${item.badge || item.category}</span>
        <strong>${item.price ? "₹" + Number(item.price).toFixed(2) : ""}</strong>
      </div>
      <div><strong>${item.company_name || item.ticker}</strong> <span class="sub">(${item.ticker})</span></div>
      <p class="sub" style="margin:6px 0 8px;">${item.headline}</p>
      <div class="card-top" style="margin-bottom:0;">
        <span class="sub" style="margin:0;">${item.meta || ""}</span>
        <button class="btn btn-primary btn-sm" onclick="onRadarGetReport('${item.ticker}')">
          🔬 Get Report →
        </button>
      </div>
    </div>
  `).join("");
}

window.onRadarGetReport = function (ticker) {
  switchTab("analyzer", { ticker, autoRun: true, keepInput: true });
};

document.querySelectorAll("#radar-filters .chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    document.querySelectorAll("#radar-filters .chip").forEach((c) => c.classList.remove("active"));
    chip.classList.add("active");
    state.radarFilter = chip.dataset.filter;
    renderRadar();
  });
});

// --- Tab 2: Manual Analyzer ---
async function fetchOrBuildStockReport(ticker) {
  const sym = ticker.toUpperCase().trim();
  const res = await fetch(`${DATA_PATHS.cacheDir}/${sym}.json?t=${Date.now()}`, { cache: "no-store" });
  if (res.ok) return await res.json();
  throw new Error(`No cached evaluation found for ${sym}`);
}

function tierBadgeClass(tier = "") {
  if (tier.startsWith("TIER_1")) return "badge-good";
  if (tier.startsWith("TIER_2")) return "badge";
  if (tier.startsWith("TIER_3")) return "badge-warn";
  return "badge-bad";
}

async function runStockEvaluation(ticker) {
  const sym = ticker.toUpperCase().trim();
  const statusEl = document.getElementById("analyzer-status");
  const resultEl = document.getElementById("analyzer-result");
  statusEl.textContent = `Loading evaluation for ${sym}...`;

  try {
    const report = await fetchOrBuildStockReport(sym);
    state.lastReport = report;
    state.portfolioEvaluations[report.ticker] = report;

    const totalFlags = (report.red_flags?.length || 0) + (report.liquidity_flags?.length || 0);
    const driversHtml = (report.top_drivers || []).map((d) => `
      <li class="${d.type === "PRO" ? "drv-pro" : "drv-watch"}">
        <strong>${d.type === "PRO" ? "[+]" : "[!]"}</strong> ${d.text}
      </li>
    `).join("");

    const showPeer = report.stronger_sector_peer && (totalFlags > 0 || String(report.tier).includes("TIER_3") || String(report.tier).includes("TIER_4"));
    const peerHtml = showPeer ? `
      <div class="card peer-card">
        <div class="card-top">
          <strong>💡 Stronger Alternative in Same Sector</strong>
          <span class="badge badge-good">${report.stronger_sector_peer.ticker}</span>
        </div>
        <p class="sub" style="margin:6px 0 8px;">${report.stronger_sector_peer.reason}</p>
        <button class="btn btn-secondary btn-sm" onclick="onRadarGetReport('${report.stronger_sector_peer.ticker}')">
          🔬 Analyze ${report.stronger_sector_peer.ticker}
        </button>
      </div>
    ` : "";

    resultEl.innerHTML = `
      <div class="card">
        <div class="card-top">
          <div>
            <strong>${report.company_name}</strong> <span class="sub">(${report.ticker})</span>
          </div>
          <strong>${report.price ? "₹" + Number(report.price).toFixed(2) : ""}</strong>
        </div>
        <div class="score-box">
          <div>
            <span class="score-num">${Number(report.scores?.total_100 ?? 0).toFixed(1)}</span>
            <span class="sub">/ 100</span>
          </div>
          <div>
            <span class="badge ${tierBadgeClass(report.tier)}">${report.tier}</span>
            <span class="badge ${totalFlags === 0 ? "badge-good" : "badge-bad"}">${totalFlags} Flag(s)</span>
          </div>
        </div>
        <ul class="drivers">${driversHtml}</ul>
        <button class="btn btn-primary" onclick="openSingleStockPdf()">📄 Generate Full Report (PDF)</button>
      </div>
      ${peerHtml}
    `;
    statusEl.textContent = `Showing live cached report for ${report.ticker}.`;
  } catch {
    statusEl.textContent = `${sym} has not been evaluated in data/stock_cache/ yet.`;
    resultEl.innerHTML = `
      <div class="card">
        <strong>${sym} is not in your stock cache yet</strong>
        <p class="sub" style="margin:6px 0 0;">
          Open GitHub → <strong>Actions</strong> → <strong>Update Market Radar &amp; Stock Cache</strong> → <strong>Run workflow</strong> and enter <strong>${sym}</strong> in the ticker box to cache its live report.
        </p>
      </div>
    `;
  }
}

document.getElementById("analyzer-form").addEventListener("submit", (e) => {
  e.preventDefault();
  hideAllAutocompletes();
  const val = tickerInput.value.trim().toUpperCase();
  if (val) runStockEvaluation(val);
});

// --- Tab 3: Portfolio Tracker & Retirement Plan ---
function savePortfolio() {
  localStorage.setItem("tb_portfolio_v2", JSON.stringify(state.portfolio));
}

document.getElementById("portfolio-form").addEventListener("submit", (e) => {
  e.preventDefault();
  hideAllAutocompletes();
  const ticker = document.getElementById("pf-ticker").value.trim().toUpperCase();
  const qty = parseFloat(document.getElementById("pf-qty").value) || 0;
  const buyPrice = parseFloat(document.getElementById("pf-buy").value) || 0;
  if (!ticker) return;

  state.portfolio.push({ ticker, qty, buyPrice });
  savePortfolio();
  e.target.reset();
  renderPortfolioList();
});

function removeHolding(idx) {
  state.portfolio.splice(idx, 1);
  savePortfolio();
  renderPortfolioList();
}

function renderPortfolioList() {
  const listEl = document.getElementById("portfolio-list");
  if (!state.portfolio.length) {
    listEl.innerHTML = `<div class="card">No companies in portfolio yet. Add a ticker above.</div>`;
    return;
  }

  listEl.innerHTML = state.portfolio.map((h, i) => {
    const ev = state.portfolioEvaluations[h.ticker];
    const scoreText = ev ? `${Number(ev.scores.total_100).toFixed(1)} / 100` : "Tap Test to Score";
    const tierBadge = ev ? `<span class="badge ${tierBadgeClass(ev.tier)}">${ev.tier}</span>` : "";
    return `
      <div class="card" onclick="switchTab('analyzer', { ticker: '${h.ticker}', autoRun: true, keepInput: true });">
        <div class="card-top">
          <strong>${h.ticker}</strong>
          <div>
            ${tierBadge}
            <button class="btn btn-outline btn-sm" onclick="event.stopPropagation(); removeHolding(${i})">Remove</button>
          </div>
        </div>
        <div class="card-top" style="margin-bottom:0;">
          <span class="sub" style="margin:0;">${h.qty ? `Qty: ${h.qty}` : "Equal weight"}${h.buyPrice ? ` • Buy: ₹${h.buyPrice}` : ""}</span>
          <strong>${scoreText}</strong>
        </div>
      </div>
    `;
  }).join("");
}

document.getElementById("btn-test-portfolio").addEventListener("click", async () => {
  if (!state.portfolio.length) return;
  const bannerEl = document.getElementById("portfolio-safety-banner");
  bannerEl.innerHTML = `<div class="card">Checking cached reports across ${state.portfolio.length} holdings...</div>`;

  const missing = [];
  for (const h of state.portfolio) {
    try {
      state.portfolioEvaluations[h.ticker] = await fetchOrBuildStockReport(h.ticker);
    } catch {
      missing.push(h.ticker);
    }
  }

  renderPortfolioList();

  if (missing.length) {
    bannerEl.innerHTML = `
      <div class="card">
        <strong>Missing Cached Reports for: ${missing.join(", ")}</strong>
        <p class="sub" style="margin:6px 0 0;">Run those tickers once in GitHub Actions so live scores are cached before running the portfolio safety check.</p>
      </div>
    `;
    return;
  }

  const values = state.portfolio.map((h) => {
    const ev = state.portfolioEvaluations[h.ticker];
    const px = h.buyPrice || ev.price || 1;
    return h.qty > 0 ? h.qty * px : 1;
  });
  const totalVal = values.reduce((a, b) => a + b, 0) || 1;

  let weightedScore = 0;
  let tier4Weight = 0;
  let maxSingleWeight = 0;

  state.portfolio.forEach((h, idx) => {
    const w = values[idx] / totalVal;
    const ev = state.portfolioEvaluations[h.ticker];
    weightedScore += Number(ev.scores.total_100 || 0) * w;
    if (String(ev.tier).includes("TIER_4") || (ev.red_flags && ev.red_flags.length > 0)) {
      tier4Weight += w * 100;
    }
    if (w * 100 > maxSingleWeight) maxSingleWeight = w * 100;
  });

  const isSafe = weightedScore >= 75 && tier4Weight === 0 && maxSingleWeight <= 35;
  const badgeCls = isSafe ? "badge-good" : (tier4Weight > 0 ? "badge-bad" : "badge-warn");
  const verdict = isSafe ? "SAFE / COMPOUNDER PORTFOLIO" : (tier4Weight > 0 ? "AT RISK — RED FLAG DETECTED" : "MODERATE — REVIEW WEIGHTS/SCORES");

  bannerEl.innerHTML = `
    <div class="card">
      <div class="card-top">
        <strong>Portfolio Safety Result</strong>
        <span class="badge ${badgeCls}">${verdict}</span>
      </div>
      <p class="sub" style="margin:6px 0 0;">
        Weighted Score: <strong>${weightedScore.toFixed(1)} / 100</strong> •
        Red-Flag Weight: <strong>${tier4Weight.toFixed(1)}%</strong> •
        Max Stock Weight: <strong>${maxSingleWeight.toFixed(1)}%</strong>
      </p>
    </div>
  `;

  document.getElementById("btn-portfolio-pdf").disabled = false;
});

document.getElementById("btn-calc-retirement").addEventListener("click", () => {
  const years = Math.max(1, parseFloat(document.getElementById("ret-years").value) || 15);
  const targetCorpus = (parseFloat(document.getElementById("ret-corpus").value) || 3.0) * 1e7;
  const g = (parseFloat(document.getElementById("ret-stepup").value) || 0) / 100;
  const r = (parseFloat(document.getElementById("ret-rate").value) || 12) / 100;

  let factor = 0;
  for (let y = 0; y < years; y++) {
    factor += Math.pow(1 + g, y) * Math.pow(1 + r, years - y - 1);
  }
  const annualSip = factor > 0 ? targetCorpus / factor : 0;
  const monthlySip = annualSip / 12;
  const safeMonthlyIncomeAt4Pct = (targetCorpus * 0.04) / 12;

  document.getElementById("retirement-output").innerHTML = `
    <div>Required Starting Monthly SIP: <strong>₹${Math.round(monthlySip).toLocaleString("en-IN")}/mo</strong> (with ${(g * 100).toFixed(0)}% annual step-up over ${years} yrs)</div>
    <div>Est. Safe Monthly Retirement Income (@4% SWR): <strong>₹${Math.round(safeMonthlyIncomeAt4Pct).toLocaleString("en-IN")}/mo</strong></div>
  `;
});

function openReportModal(title, htmlContent) {
  document.getElementById("report-title").textContent = title;
  document.getElementById("report-body").innerHTML = htmlContent;
  document.getElementById("report-modal").classList.remove("hidden");
}

window.openSingleStockPdf = function () {
  const r = state.lastReport;
  if (!r) return;
  const drivers = (r.top_drivers || []).map((d) => `<li><strong>${d.type}:</strong> ${d.text}</li>`).join("");
  openReportModal(
    `${r.company_name} (${r.ticker}) — Full v1.1 Dossier`,
    `
      <p><strong>Evaluated At:</strong> ${r.evaluated_at}</p>
      <p><strong>Score:</strong> ${r.scores.total_100} / 100 (${r.tier}) | <strong>Price:</strong> ${r.price ?? "N/A"}</p>
      <p><strong>Sub-scores:</strong> Quant ${r.scores.quant_45}/45 • Moat ${r.scores.moat_40}/40 • Valuation ${r.scores.valuation_15}/15 • Modifier ${r.scores.modifier}</p>
      <p><strong>Stage 1A Red Flags:</strong> ${(r.red_flags || []).join("; ") || "None"}</p>
      <p><strong>Stage 1B Liquidity/Surveillance Flags:</strong> ${(r.liquidity_flags || []).join("; ") || "None"}</p>
      <h4>Key Drivers</h4>
      <ul>${drivers}</ul>
      <p class="sub">Disclaimer: Educational decision-support output only, not investment advice.</p>
    `
  );
};

document.getElementById("btn-portfolio-pdf").addEventListener("click", () => {
  const rows = state.portfolio.map((h) => {
    const ev = state.portfolioEvaluations[h.ticker] || {};
    const sc = ev.scores?.total_100 ?? "N/A";
    return `<li><strong>${h.ticker}</strong> — Score: ${sc}/100 (${ev.tier || "Unscored"})</li>`;
  }).join("");

  openReportModal(
    "Portfolio Safety & Holdings Master Report",
    `
      <p><strong>Total Holdings:</strong> ${state.portfolio.length}</p>
      <ul>${rows}</ul>
      <p class="sub">Generated from cached portfolio evaluation data. Educational decision-support only.</p>
    `
  );
});

document.getElementById("btn-close-report").addEventListener("click", () => {
  document.getElementById("report-modal").classList.add("hidden");
});

document.getElementById("btn-print-report").addEventListener("click", () => {
  window.print();
});

// Initial load
loadRadar();
renderQuickChips();
renderPortfolioList();