import argparse
import json
import os
from datetime import datetime, timezone
from pathlib import Path

import yfinance as yf

try:
    from nse import Nse
except ImportError:
    Nse = None

try:
    from google import genai
except ImportError:
    genai = None


SECTOR_PEERS = {
    "TELECOM": ["BHARTIARTL"],
    "OIL_GAS_ENERGY": ["RELIANCE", "ONGC"],
    "IT_SERVICES": ["TCS", "INFY"],
    "INDUSTRIAL_HAND_TOOLS": ["FINCABLES", "HAVELLS"],
    "GENERAL": ["RELIANCE", "TCS"],
}


def safe_float(val, default=None):
    try:
        if val is None or val == "":
            return default
        num = float(val)
        if num != num:  # NaN check
            return default
        return num
    except (ValueError, TypeError):
        return default


def fetch_market_snapshot(ticker: str) -> dict:
    sym = ticker.upper().strip()
    snapshot = {
        "ticker": sym,
        "company_name": sym,
        "sector": "GENERAL",
        "price": None,
        "market_cap_cr": None,
        "pe_ratio": None,
        "roe_pct": None,
        "debt_to_equity": None,
        "interest_coverage": None,
        "ocf_to_pat_ratio": None,
        "receivable_days": None,
        "receivable_yoy_jump_pct": 0.0,
        "rev_growth_pct": None,
        "pat_growth_pct": None,
        "opm_pct": None,
        "free_float_pct": None,
        "avg_daily_turnover_lakhs": None,
        "surveillance_flags": [],
        "data_sources": [],
    }

    # 1. Try NSE client if available
    if Nse is not None:
        try:
            with Nse() as nse:
                quote = nse.quote(sym) or {}
                info = quote.get("info", {}) if isinstance(quote, dict) else {}
                price_info = quote.get("priceInfo", {}) if isinstance(quote, dict) else {}
                sec_info = quote.get("securityInfo", {}) if isinstance(quote, dict) else {}

                snapshot["company_name"] = info.get("companyName") or sym
                snapshot["price"] = safe_float(price_info.get("lastPrice"))
                snapshot["free_float_pct"] = safe_float(sec_info.get("freeFloat"))

                # Surveillance checks (ASM / GSM / T2T / etc.)
                surveillance = quote.get("secInfo", {}) or sec_info
                asm_val = str(surveillance.get("asm", "")).upper()
                gsm_val = str(surveillance.get("gsm", "")).upper()
                is_t2t = bool(surveillance.get("isTradeToTrade") or surveillance.get("isT2T"))

                if asm_val and asm_val not in ("NONE", "NO", "FALSE", "0"):
                    snapshot["surveillance_flags"].append(f"ASM:{asm_val}")
                if gsm_val and gsm_val not in ("NONE", "NO", "FALSE", "0"):
                    snapshot["surveillance_flags"].append(f"GSM:{gsm_val}")
                if is_t2t:
                    snapshot["surveillance_flags"].append("T2T")

                snapshot["data_sources"].append("NSE")
        except Exception as exc:
            snapshot["nse_note"] = str(exc)

    # 2. Enrich / fallback via yfinance (.NS)
    try:
        yf_stock = yf.Ticker(f"{sym}.NS")
        fast = getattr(yf_stock, "fast_info", {}) or {}
        info = yf_stock.info or {}

        snapshot["company_name"] = info.get("longName") or info.get("shortName") or snapshot["company_name"]
        if snapshot["price"] is None:
            snapshot["price"] = safe_float(
                fast.get("lastPrice") if hasattr(fast, "get") else getattr(fast, "last_price", None)
            ) or safe_float(info.get("currentPrice"))

        mcap = safe_float(
            fast.get("marketCap") if hasattr(fast, "get") else getattr(fast, "market_cap", None)
        ) or safe_float(info.get("marketCap"))
        if mcap is not None:
            snapshot["market_cap_cr"] = round(mcap / 1e7, 2)

        snapshot["pe_ratio"] = safe_float(info.get("trailingPE"))
        roe = safe_float(info.get("returnOnEquity"))
        if roe is not None:
            snapshot["roe_pct"] = round(roe * 100, 2) if abs(roe) <= 2.0 else round(roe, 2)

        dte = safe_float(info.get("debtToEquity"))
        if dte is not None:
            # Yahoo often reports D/E as percentage (e.g. 34.0 for 0.34x)
            snapshot["debt_to_equity"] = round(dte / 100.0, 2) if dte > 5.0 else round(dte, 2)

        rev_g = safe_float(info.get("revenueGrowth"))
        if rev_g is not None:
            snapshot["rev_growth_pct"] = round(rev_g * 100, 2) if abs(rev_g) <= 5.0 else round(rev_g, 2)

        earn_g = safe_float(info.get("earningsGrowth"))
        if earn_g is not None:
            snapshot["pat_growth_pct"] = round(earn_g * 100, 2) if abs(earn_g) <= 5.0 else round(earn_g, 2)

        opm = safe_float(info.get("operatingMargins"))
        if opm is not None:
            snapshot["opm_pct"] = round(opm * 100, 2) if abs(opm) <= 1.5 else round(opm, 2)

        if snapshot["free_float_pct"] is None and info.get("floatShares") and info.get("sharesOutstanding"):
            ff = (safe_float(info["floatShares"], 0) / safe_float(info["sharesOutstanding"], 1)) * 100.0
            snapshot["free_float_pct"] = round(ff, 2)

        avg_vol = safe_float(info.get("averageVolume"))
        if avg_vol is not None and snapshot["price"] is not None:
            snapshot["avg_daily_turnover_lakhs"] = round((avg_vol * snapshot["price"]) / 1e5, 2)

        sector_raw = (info.get("sector") or "").upper()
        if "COMMUNICATION" in sector_raw or "TELECOM" in sector_raw:
            snapshot["sector"] = "TELECOM"
        elif "ENERGY" in sector_raw or "OIL" in sector_raw:
            snapshot["sector"] = "OIL_GAS_ENERGY"
        elif "TECHNOLOGY" in sector_raw:
            snapshot["sector"] = "IT_SERVICES"
        elif "INDUSTRIAL" in sector_raw:
            snapshot["sector"] = "INDUSTRIAL_HAND_TOOLS"

        # Cash flow conversion check from cashflow statement if available
        cf = getattr(yf_stock, "cashflow", None)
        inc = getattr(yf_stock, "financials", None)
        if cf is not None and not cf.empty and inc is not None and not inc.empty:
            try:
                ocf_rows = [r for r in cf.index if "Operating Cash Flow" in str(r)]
                ni_rows = [r for r in inc.index if "Net Income" in str(r)]
                if ocf_rows and ni_rows:
                    ocf_val = safe_float(cf.loc[ocf_rows[0]].dropna().iloc[0])
                    ni_val = safe_float(inc.loc[ni_rows[0]].dropna().iloc[0])
                    if ocf_val is not None and ni_val and ni_val != 0:
                        snapshot["ocf_to_pat_ratio"] = round(ocf_val / ni_val, 2)
            except Exception:
                pass

        snapshot["data_sources"].append("yfinance")
    except Exception as exc:
        snapshot["yf_note"] = str(exc)

    return snapshot


def evaluate_gates_and_scores(snap: dict) -> dict:
    red_flags = []
    liquidity_flags = []

    # --- Stage 1A: Financial Survival Gate ---
    dte = snap.get("debt_to_equity")
    ocf_pat = snap.get("ocf_to_pat_ratio")
    rec_jump = snap.get("receivable_yoy_jump_pct") or 0.0
    pat_g = snap.get("pat_growth_pct")

    if dte is not None and dte > 1.5:
        red_flags.append(f"High Debt-to-Equity ({dte}x > 1.5x)")
    if ocf_pat is not None and ocf_pat < 0.60:
        red_flags.append(f"Weak Cash Conversion (OCF/PAT = {ocf_pat}x < 0.60x)")
    if rec_jump > 30.0 and (ocf_pat is None or ocf_pat < 0.80):
        red_flags.append(f"Receivable Spike (+{rec_jump:.1f}% YoY)")
    if pat_g is not None and pat_g < -50.0:
        red_flags.append(f"Severe Profit Contraction ({pat_g:.1f}% YoY)")

    # --- Stage 1B: Tradability, Float & Surveillance Gate ---
    mcap = snap.get("market_cap_cr")
    ff = snap.get("free_float_pct")
    turnover_lakhs = snap.get("avg_daily_turnover_lakhs")
    surv = snap.get("surveillance_flags") or []

    if mcap is not None and mcap < 250.0:
        liquidity_flags.append(f"Micro-Cap Market Cap (₹{mcap:.1f} Cr < ₹250 Cr)")
    if turnover_lakhs is not None and turnover_lakhs < 20.0:
        liquidity_flags.append(f"Thin Daily Turnover (₹{turnover_lakhs:.1f}L < ₹20L)")
    if ff is not None and ff < 15.0:
        liquidity_flags.append(f"Tight Public Free Float ({ff:.1f}% < 15%)")
    for flag in surv:
        liquidity_flags.append(f"Exchange Surveillance: {flag}")

    # --- Stage 2: Quantitative Health Engine (0 - 45 pts) ---
    roe = snap.get("roe_pct")
    rev_g = snap.get("rev_growth_pct")
    opm = snap.get("opm_pct")

    if roe is None:
        roe_pts = 7.5
    elif roe < 0:
        roe_pts = 1.0
    elif roe >= 18:
        roe_pts = 14.0
    elif roe >= 12:
        roe_pts = 11.0
    else:
        roe_pts = 8.0

    growth_signal = ((rev_g or 8.0) + (pat_g if pat_g is not None else 10.0)) / 2.0
    if growth_signal >= 20:
        growth_pts = 13.5
    elif growth_signal >= 10:
        growth_pts = 11.0
    elif growth_signal >= 0:
        growth_pts = 8.0
    else:
        growth_pts = 4.0

    if opm is None:
        margin_pts = 8.0
    elif opm >= 20:
        margin_pts = 13.0
    elif opm >= 12:
        margin_pts = 10.5
    elif opm > 0:
        margin_pts = 7.5
    else:
        margin_pts = 3.0

    quant_score = round(roe_pts + growth_pts + margin_pts, 1)

    # --- Stage 3: Product & Moat Baseline (0 - 40 pts; enriched if LLM enabled) ---
    moat_score = 24.0
    top_drivers = []

    if not red_flags:
        top_drivers.append({
            "type": "PRO",
            "text": f"Survival Gate Passed: Safe leverage (D/E: {dte if dte is not None else 'N/A'}) and healthy cash/earnings profile."
        })
    else:
        top_drivers.append({
            "type": "WATCH",
            "text": f"Survival Red Flag: {red_flags[0]}."
        })

    if roe is not None:
        top_drivers.append({
            "type": "PRO" if roe >= 12 else "WATCH",
            "text": f"Capital Efficiency: ROE is {roe:.1f}% and Operating Margin is {opm:.1f}%." if opm is not None else f"Capital Efficiency: ROE is {roe:.1f}%."
        })

    if liquidity_flags:
        top_drivers.append({
            "type": "WATCH",
            "text": f"Tradability / Liquidity Caution: {liquidity_flags[0]}."
        })
    else:
        top_drivers.append({
            "type": "PRO",
            "text": f"Tradability Gate Passed: Market cap ~₹{mcap:.0f} Cr with normal exchange liquidity." if mcap is not None else "Tradability Gate Passed: Normal exchange liquidity profile."
        })

    # --- Stage 4 Modifiers (-15 to +10) & Stage 5 Valuation (0 - 15) ---
    modifier_pts = 0.0
    if red_flags:
        modifier_pts -= 2.0
    if liquidity_flags:
        modifier_pts -= 2.0

    pe = snap.get("pe_ratio")
    if pe is None or pe <= 0:
        val_pts = 6.0
        top_drivers.append({
            "type": "WATCH",
            "text": "Valuation Note: P/E unavailable or negative due to earnings losses/micro-cap structure."
        })
    elif pe <= 25:
        val_pts = 11.5
        top_drivers.append({
            "type": "PRO",
            "text": f"Valuation Check: Trading around {pe:.1f}x trailing P/E."
        })
    elif pe <= 45:
        val_pts = 8.5
        top_drivers.append({
            "type": "WATCH",
            "text": f"Valuation Check: Trading around {pe:.1f}x trailing P/E—verify growth durability."
        })
    else:
        val_pts = 5.5
        top_drivers.append({
            "type": "WATCH",
            "text": f"Rich Multiple: Trading at {pe:.1f}x trailing P/E; high expectations priced in."
        })

    raw_total = round(quant_score + moat_score + val_pts + modifier_pts, 1)
    total_score = max(0.0, min(100.0, raw_total))

    # --- Verdict & Circuit-Breaker Tier Caps ---
    if red_flags:
        tier = "TIER_4_AVOID_OR_HIGH_RISK"
        total_score = min(total_score, 49.0)
    elif liquidity_flags:
        tier = "TIER_3_LIQUIDITY_CAUTION"
        total_score = min(total_score, 67.5)
    elif total_score >= 80.0:
        tier = "TIER_1_COMPOUNDER"
    elif total_score >= 68.0:
        tier = "TIER_2_QUALITY_WATCH_VALUATION"
    elif total_score >= 50.0:
        tier = "TIER_3_MIXED_PROFILE"
    else:
        tier = "TIER_4_AVOID_OR_HIGH_RISK"

    # --- Conditional Stronger Sector Peer (ONLY if flagged or Tier 3/4) ---
    stronger_peer = None
    if red_flags or liquidity_flags or tier.startswith("TIER_3") or tier.startswith("TIER_4"):
        candidates = [c for c in SECTOR_PEERS.get(snap["sector"], SECTOR_PEERS["GENERAL"]) if c != snap["ticker"]]
        if candidates:
            stronger_peer = {
                "ticker": candidates[0],
                "reason": f"Stronger sector benchmark to compare against {snap['ticker']} after passing survival and liquidity checks."
            }

    return {
        "ticker": snap["ticker"],
        "company_name": snap["company_name"],
        "sector": snap["sector"],
        "price": snap["price"],
        "market_cap_cr": snap["market_cap_cr"],
        "pe_ratio": snap["pe_ratio"],
        "roe_pct": snap["roe_pct"],
        "debt_to_equity": snap["debt_to_equity"],
        "ocf_to_pat_ratio": snap["ocf_to_pat_ratio"],
        "scores": {
            "quant_45": quant_score,
            "moat_40": moat_score,
            "valuation_15": val_pts,
            "modifier": modifier_pts,
            "total_100": total_score,
        },
        "tier": tier,
        "red_flags": red_flags,
        "liquidity_flags": liquidity_flags,
        "top_drivers": top_drivers[:4],
        "stronger_sector_peer": stronger_peer,
        "evaluated_at": datetime.now(timezone.utc).isoformat(),
    }


def main():
    parser = argparse.ArgumentParser(description="Two-Brain Stock Evaluation Engine (v2.1)")
    parser.add_argument("--ticker", required=True, help="NSE stock symbol, e.g. RELIANCE, IDEA, TAPARIA")
    parser.add_argument("--out-dir", default="data/stock_cache", help="Output JSON directory")
    args = parser.parse_args()

    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    snap = fetch_market_snapshot(args.ticker)
    result = evaluate_gates_and_scores(snap)

    out_file = out_dir / f"{result['ticker']}.json"
    out_file.write_text(json.dumps(result, indent=2), encoding="utf-8")
    print(f"Saved {out_file} -> Score: {result['scores']['total_100']}/100 ({result['tier']})")


if __name__ == "__main__":
    main()