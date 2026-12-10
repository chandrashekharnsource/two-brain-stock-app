const state = {
  activeTab: "radar",
  radarItems: [],
  radarFilter: "ALL",
  lastReport: null,
  portfolio: JSON.parse(localStorage.getItem("tb_portfolio_v2") || "[]"),
  portfolioEvaluations: {},
};

const DATA_PATHS = {
  radar: "../data/radar_feed.json",
  cacheDir: "../data/stock_cache",
};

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
    renderPortfolioList();
  }
}

document.querySelectorAll(".yt-tab").forEach((btn) => {
  btn.addEventListener("click", () => {
    const target = btn.dataset.tab;
    switchTab(target, { keepInput: false, autoRun: false });
  });
});

// --- Tab 1: Market Radar ("Newspaper") ---
async function loadRadar() {
  const statusEl = document.getElementById("radar-status");
  try {
    const res = await fetch(DATA_PATHS.radar, { cache: "no-store" });
    if (!res.ok) throw new Error("Feed not yet generated");
    const data = await res.json();
    state.radarItems = data.items || [];
    statusEl.textContent = `Updated: ${new Date(data.generated_at).toLocaleString()} • ${state.radarItems.length} items`;
    renderRadar();
  } catch {
    // Fallback sample items before radar_feed.json is populated
    state.radarItems = [
      {
        id: "sample-1",
        category: "SECTOR_LEADER",
        badge: "SECTOR LEADER",
        ticker: "RELIANCE",
        company_name: "Reliance Industries",
        price: 1325.0,
        headline: "#1 Conglomerate / Energy / Retail — core benchmark candidate.",
        meta: "Sample Feed"
      },
      {
        id: "sample-2",
        category: "SECTOR_LEADER",
        badge: "TELECOM WATCH",
        ticker: "IDEA",
        company_name: "Vodafone Idea",
        price: 11.8,
        headline: "High-leverage telecom turnaround candidate — test survival & peer comparison.",
        meta: "Sample Feed"
      }
    ];
    statusEl.textContent = "Showing starter radar items (connects automatically to data/radar_feed.json).";
    renderRadar();
  }
}

function renderRadar() {
  const listEl = document.getElementById("radar-list");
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
  try {
    const res = await fetch(`${DATA_PATHS.cacheDir}/${sym}.json`, { cache: "no-store" });
    if (res.ok) return await res.json();
  } catch {
    // Fallback to client preview when pre-cached JSON is not yet present
  }

  return {
    ticker: sym,
    company_name: sym,
    sector: "GENERAL",
    price: null,
    market_cap_cr: null,
    pe_ratio: null,
    roe_pct: null,
    debt_to_equity: null,
    ocf_to_pat_ratio: null,
    scores: { quant_45: 25.0, moat_40: 24.0, valuation_15: 9.0, modifier: 0.0, total_100: 58.0 },
    tier: "TIER_3_MIXED_PROFILE",
    red_flags: [],
    liquidity_flags: [],
    top_drivers: [
      { type: "WATCH", text: `Live cache file data/stock_cache/${sym}.json not found yet; showing baseline preview.` },
      { type: "PRO", text: "Run scripts/evaluate_stock.py or GitHub workflow to populate full live numbers." }
    ],
    stronger_sector_peer: { ticker: "RELIANCE", reason: "Large liquid benchmark to compare fundamentals." },
    evaluated_at: new Date().toISOString()
  };
}

function tierBadgeClass(tier = "") {
  if (tier.startsWith("TIER_1")) return "badge-good";
  if (tier.startsWith("TIER_2")) return "badge";
  if (tier.startsWith("TIER_3")) return "badge-warn";
  return "badge-bad";
}

async function runStockEvaluation(ticker) {
  const statusEl = document.getElementById("analyzer-status");
  const resultEl = document.getElementById("analyzer-result");
  statusEl.textContent = `Evaluating ${ticker.toUpperCase()}...`;

  const report = await fetchOrBuildStockReport(ticker);
  state.lastReport = report;
  state.portfolioEvaluations[report.ticker] = report;

  const totalFlags = (report.red_flags?.length || 0) + (report.liquidity_flags?.length || 0);
  const driversHtml = (report.top_drivers || []).map((d) => `
    <li class="${d.type === "PRO" ? "drv-pro" : "drv-watch"}">
      <strong>${d.type === "PRO" ? "[+]" : "[!]"}</strong> ${d.text}
    </li>
  `).join("");

  // Conditional Stronger Peer Card (only when flagged or Tier 3/4)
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

  statusEl.textContent = `Completed evaluation for ${report.ticker}.`;
}

document.getElementById("analyzer-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const val = document.getElementById("ticker-input").value.trim().toUpperCase();
  if (val) runStockEvaluation(val);
});

// --- Tab 3: Portfolio Tracker & Retirement Plan ---
function savePortfolio() {
  localStorage.setItem("tb_portfolio_v2", JSON.stringify(state.portfolio));
}

document.getElementById("portfolio-form").addEventListener("submit", (e) => {
  e.preventDefault();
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
      <div class="card" onclick="runStockEvaluation('${h.ticker}'); switchTab('analyzer', { ticker: '${h.ticker}', autoRun: true, keepInput: true });">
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
  bannerEl.innerHTML = `<div class="card">Running v1.1 safety checks across ${state.portfolio.length} holdings...</div>`;

  for (const h of state.portfolio) {
    state.portfolioEvaluations[h.ticker] = await fetchOrBuildStockReport(h.ticker);
  }

  renderPortfolioList();

  // Compute portfolio weights & safety rules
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

// Retirement & Step-Up SIP Calculator
document.getElementById("btn-calc-retirement").addEventListener("click", () => {
  const years = Math.max(1, parseFloat(document.getElementById("ret-years").value) || 15);
  const targetCorpus = (parseFloat(document.getElementById("ret-corpus").value) || 3.0) * 1e7; // ₹ Cr to ₹
  const g = (parseFloat(document.getElementById("ret-stepup").value) || 0) / 100;
  const r = (parseFloat(document.getElementById("ret-rate").value) || 12) / 100;

  // Annualized step-up SIP approximation to hit targetCorpus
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

// --- PDF Dossier Generator (Uses Cached Data) ---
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
renderPortfolioList();
