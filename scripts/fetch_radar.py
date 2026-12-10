import argparse
import json
import re
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path

import yfinance as yf

try:
    from nse import Nse
except ImportError:
    Nse = None


SECTOR_LEADERS = [
    {"ticker": "RELIANCE", "name": "Reliance Industries", "sector": "OIL_GAS_ENERGY", "rank": "#1 Conglomerate / Energy / Retail"},
    {"ticker": "BHARTIARTL", "name": "Bharti Airtel", "sector": "TELECOM", "rank": "#1 Listed Telecom / Digital"},
    {"ticker": "TCS", "name": "Tata Consultancy Services", "sector": "IT_SERVICES", "rank": "#1 IT Services Exporter"},
    {"ticker": "HDFCBANK", "name": "HDFC Bank", "sector": "BANKING", "rank": "#1 Private Sector Bank"},
    {"ticker": "HAL", "name": "Hindustan Aeronautics", "sector": "DEFENCE", "rank": "#1 Aerospace & Defence PSU"},
    {"ticker": "LT", "name": "Larsen & Toubro", "sector": "INFRASTRUCTURE", "rank": "#1 Engineering & Construction"},
    {"ticker": "SUNPHARMA", "name": "Sun Pharmaceutical", "sector": "PHARMA", "rank": "#1 Indian Pharma Company"},
    {"ticker": "M&M", "name": "Mahindra & Mahindra", "sector": "AUTOMOBILES", "rank": "#1 SUV & Tractor Leader"},
]

TRACKED_UNIVERSE = {
    "RELIANCE": "Reliance Industries",
    "BHARTIARTL": "Bharti Airtel",
    "TCS": "Tata Consultancy Services",
    "HDFCBANK": "HDFC Bank",
    "ICICIBANK": "ICICI Bank",
    "INFY": "Infosys",
    "SBIN": "State Bank of India",
    "LT": "Larsen & Toubro",
    "HAL": "Hindustan Aeronautics",
    "BEL": "Bharat Electronics",
    "TATAMOTORS": "Tata Motors",
    "M&M": "Mahindra & Mahindra",
    "SUNPHARMA": "Sun Pharma",
    "BAJFINANCE": "Bajaj Finance",
    "TITAN": "Titan Company",
    "TRENT": "Trent",
    "NTPC": "NTPC",
    "ONGC": "ONGC",
    "ADANIPOWER": "Adani Power",
    "ADANIPORTS": "Adani Ports",
    "WIPRO": "Wipro",
    "ITC": "ITC",
    "HINDUNILVR": "Hindustan Unilever",
    "DMART": "Avenue Supermarts",
    "IDEA": "Vodafone Idea",
    "SKIPPER": "Skipper",
    "ITI": "ITI",
    "ZOMATO": "Eternal Zomato",
    "DLF": "DLF",
    "SIEMENS": "Siemens",
    "ABB": "ABB India",
}

ORDER_MATCH_TERMS = [
    "order", "orders", "contract", "contracts", "loa", "letter of award",
    "work order", "purchase order", "bags", "bagged", "wins", "won", "secures", "secured"
]


def safe_float(val):
    try:
        if val is None or val == "":
            return None
        num = float(str(val).replace(",", ""))
        return num if num == num else None
    except (ValueError, TypeError):
        return None


def match_ticker_from_text(text: str) -> tuple[str | None, str | None]:
    upper = text.upper()
    for sym, comp_name in TRACKED_UNIVERSE.items():
        if re.search(rf"\b{re.escape(sym)}\b", upper) or comp_name.upper() in upper:
            return sym, comp_name
    return None, None


def extract_company_and_ticker(title: str) -> tuple[str, str]:
    sym, comp = match_ticker_from_text(title)
    if sym:
        return sym, comp or sym

    cleaned = re.split(
        r"\b(?:bags?|wins?|won|secures?|secured|receives?|received|gets?|announces?)\b",
        title,
        maxsplit=1,
        flags=re.IGNORECASE,
    )[0].strip(" :-–—")
    words = cleaned.split()
    company_guess = " ".join(words[:4]) if words else "NSE Company"
    ticker_guess = re.sub(r"[^A-Z0-9]", "", company_guess.upper())[:12] or "ORDER"
    return ticker_guess, company_guess


def fetch_google_news_rss(query: str, limit: int = 12) -> list[dict]:
    encoded = urllib.parse.quote(query)
    url = f"https://news.google.com/rss/search?q={encoded}&hl=en-IN&gl=IN&ceid=IN:en"
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    items = []
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            xml_bytes = resp.read()
        root = ET.fromstring(xml_bytes)
        for item in root.findall(".//item")[:limit]:
            title = (item.findtext("title") or "").strip()
            pub_date = (item.findtext("pubDate") or "").strip()
            source = (item.findtext("source") or "Market News").strip()
            clean_title = title.rsplit(" - ", 1)[0].strip()
            items.append({"title": clean_title, "pub_date": pub_date, "source": source})
    except Exception as exc:
        print(f"RSS warning for '{query}': {exc}")
    return items


def build_big_deals_feed(nse_client) -> list:
    items = []
    if nse_client is not None:
        for deal_type, fn_name in [("BULK DEAL", "bulk_deals"), ("BLOCK DEAL", "block_deals")]:
            try:
                fn = getattr(nse_client, fn_name, None)
                if callable(fn):
                    raw = fn()
                    rows = raw.get("data", []) if isinstance(raw, dict) else (raw or [])
                    for row in rows[:10]:
                        sym = (row.get("symbol") or "").strip().upper()
                        if not sym:
                            continue
                        client = row.get("clientName") or "Institutional Participant"
                        side = row.get("buySell") or "DEAL"
                        price = safe_float(row.get("price"))
                        items.append({
                            "id": f"DEAL_{sym}_{len(items)}",
                            "category": "BIG_DEAL",
                            "badge": f"{deal_type} • {side}",
                            "ticker": sym,
                            "company_name": row.get("companyName") or sym,
                            "price": price,
                            "headline": f"{client} ({side})",
                            "meta": "NSE Disclosure",
                        })
            except Exception as exc:
                print(f"NSE {fn_name} skipped: {exc}")

    if len(items) < 4:
        rss_rows = fetch_google_news_rss("NSE BSE bulk deal OR block deal shares India", limit=15)
        for r in rss_rows:
            sym, comp = extract_company_and_ticker(r["title"])
            items.append({
                "id": f"RSS_DEAL_{sym}_{len(items)}",
                "category": "BIG_DEAL",
                "badge": "BIG MARKET DEAL",
                "ticker": sym,
                "company_name": comp,
                "price": None,
                "headline": r["title"][:165],
                "meta": r["source"],
            })
            if len(items) >= 12:
                break
    return items


def build_orders_feed() -> list:
    orders = []
    seen_titles = set()
    queries = [
        'India stock "order" OR "contract" OR "LOA" crore when:7d',
        '"bags order" OR "wins order" OR "receives order" India NSE BSE when:7d',
    ]

    for q in queries:
        for r in fetch_google_news_rss(q, limit=18):
            title = (r.get("title") or "").strip()
            key = title.lower()
            if not title or key in seen_titles:
                continue
            if not any(term in key for term in ORDER_MATCH_TERMS):
                continue

            seen_titles.add(key)
            sym, comp = extract_company_and_ticker(title)
            orders.append({
                "id": f"ORDER_{sym}_{len(orders)}",
                "category": "GOVT_LEADER_ORDER",
                "badge": "GOVT / LEADER ORDER",
                "ticker": sym,
                "company_name": comp,
                "price": None,
                "headline": title[:165],
                "meta": r.get("source") or "Order Disclosure",
            })
            if len(orders) >= 12:
                return orders

    return orders


def build_yoy_results_and_leaders() -> tuple[list, list]:
    results = []
    leaders_out = []
    leader_map = {item["ticker"]: item for item in SECTOR_LEADERS}

    for sym, comp_name in TRACKED_UNIVERSE.items():
        try:
            tk = yf.Ticker(f"{sym}.NS")
            info = tk.info or {}
            fast = getattr(tk, "fast_info", {}) or {}
            price = safe_float(
                fast.get("lastPrice") if hasattr(fast, "get") else getattr(fast, "last_price", None)
            ) or safe_float(info.get("currentPrice"))

            rev_g = safe_float(info.get("revenueGrowth"))
            pat_g = safe_float(info.get("earningsGrowth"))
            rev_pct = round(rev_g * 100, 1) if rev_g is not None and abs(rev_g) <= 5 else None
            pat_pct = round(pat_g * 100, 1) if pat_g is not None and abs(pat_g) <= 5 else None

            if sym in leader_map:
                ld = leader_map[sym]
                leaders_out.append({
                    "id": f"LEADER_{sym}",
                    "category": "SECTOR_LEADER",
                    "badge": "SECTOR LEADER",
                    "ticker": sym,
                    "company_name": ld["name"],
                    "sector": ld["sector"],
                    "price": round(price, 2) if price else None,
                    "headline": f"{ld['rank']} — core sector benchmark candidate.",
                    "meta": ld["sector"].replace("_", " "),
                })

            if (pat_pct is not None and pat_pct >= 12.0) or (rev_pct is not None and rev_pct >= 12.0):
                parts = []
                if rev_pct is not None:
                    parts.append(f"Revenue {rev_pct:+.1f}% YoY")
                if pat_pct is not None:
                    parts.append(f"Net Profit {pat_pct:+.1f}% YoY")
                results.append({
                    "id": f"YOY_{sym}",
                    "category": "YOY_RESULTS",
                    "badge": "STRONG YoY RESULTS",
                    "ticker": sym,
                    "company_name": comp_name,
                    "price": round(price, 2) if price else None,
                    "headline": f"Quarterly growth alert: {' | '.join(parts)}.",
                    "meta": "YoY Earnings Screen",
                })
        except Exception as exc:
            print(f"yfinance warning for {sym}: {exc}")
            if sym in leader_map:
                ld = leader_map[sym]
                leaders_out.append({
                    "id": f"LEADER_{sym}",
                    "category": "SECTOR_LEADER",
                    "badge": "SECTOR LEADER",
                    "ticker": sym,
                    "company_name": ld["name"],
                    "sector": ld["sector"],
                    "price": None,
                    "headline": f"{ld['rank']} — core sector benchmark candidate.",
                    "meta": ld["sector"].replace("_", " "),
                })

    return results[:12], leaders_out


def main():
    parser = argparse.ArgumentParser(description="Build Market Radar feed JSON (Tab 1)")
    parser.add_argument("--out-file", default="data/radar_feed.json", help="Output radar feed JSON path")
    args = parser.parse_args()

    nse_client = None
    if Nse is not None:
        try:
            nse_client = Nse()
        except Exception as exc:
            print(f"NSE session init skipped: {exc}")

    big_deals = build_big_deals_feed(nse_client)
    orders = build_orders_feed()
    yoy_results, leaders = build_yoy_results_and_leaders()

    if nse_client is not None:
        try:
            nse_client.exit()
        except Exception:
            pass

    all_items = big_deals + orders + yoy_results + leaders
    payload = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "counts": {
            "all": len(all_items),
            "big_deals": len(big_deals),
            "govt_leader_orders": len(orders),
            "yoy_results": len(yoy_results),
            "sector_leaders": len(leaders),
        },
        "items": all_items,
    }

    out_path = Path(args.out_file)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    print(f"Wrote {out_path}: deals={len(big_deals)}, orders={len(orders)}, yoy={len(yoy_results)}, leaders={len(leaders)}")


if __name__ == "__main__":
    main()
