import argparse
import json
from datetime import datetime, timezone
from pathlib import Path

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
]

ORDER_KEYWORDS = [
    "order", "contract", "award", "work order", "letter of award", "loa",
    "ministry of defence", "mod", "nhai", "railway", "psu", "supply agreement"
]


def safe_float(val):
    try:
        if val is None or val == "":
            return None
        num = float(str(val).replace(",", ""))
        return num if num == num else None
    except (ValueError, TypeError):
        return None


def fetch_big_deals(nse_client) -> list:
    items = []
    if nse_client is None:
        return items

    for deal_type, fetcher_name in [("BULK_DEAL", "bulk_deals"), ("BLOCK_DEAL", "block_deals")]:
        try:
            fetcher = getattr(nse_client, fetcher_name, None)
            if not callable(fetcher):
                continue
            raw = fetcher()
            rows = raw.get("data", []) if isinstance(raw, dict) else (raw or [])
            for row in rows[:15]:
                if not isinstance(row, dict):
                    continue
                symbol = (row.get("symbol") or row.get("TCKR_SYM") or "").strip().upper()
                if not symbol:
                    continue
                client_name = row.get("clientName") or row.get("client_name") or "Market Participant"
                deal_side = row.get("buySell") or row.get("buy_sell") or "DEAL"
                qty = safe_float(row.get("qty") or row.get("quantity") or row.get("TRAD_QTY"))
                price = safe_float(row.get("price") or row.get("tradePrice") or row.get("WAT_P"))

                items.append({
                    "id": f"{deal_type}_{symbol}_{len(items)}",
                    "category": "BIG_DEAL",
                    "badge": f"{deal_type.replace('_', ' ')} • {deal_side}",
                    "ticker": symbol,
                    "company_name": row.get("companyName") or symbol,
                    "price": price,
                    "headline": f"{client_name} ({deal_side}) — Qty: {int(qty):,}" if qty else f"{client_name} ({deal_side})",
                    "meta": f"Avg Price: ₹{price:.2f}" if price else "NSE Disclosure",
                })
        except Exception:
            continue

    return items[:20]


def fetch_orders_and_results(nse_client) -> tuple[list, list]:
    orders = []
    results = []
    if nse_client is None:
        return orders, results

    # 1. Corporate announcements for Govt / Sector Leader orders
    try:
        ann_raw = nse_client.announcements() if callable(getattr(nse_client, "announcements", None)) else []
        ann_rows = ann_raw.get("data", []) if isinstance(ann_raw, dict) else (ann_raw or [])
        for row in ann_rows:
            if not isinstance(row, dict):
                continue
            symbol = (row.get("symbol") or row.get("sm_symbol") or "").strip().upper()
            desc = str(row.get("desc") or row.get("attchmntText") or row.get("subject") or "")
            desc_lower = desc.lower()
            if symbol and any(k in desc_lower for k in ORDER_KEYWORDS):
                orders.append({
                    "id": f"ORDER_{symbol}_{len(orders)}",
                    "category": "GOVT_LEADER_ORDER",
                    "badge": "GOVT / LEADER ORDER",
                    "ticker": symbol,
                    "company_name": row.get("sm_name") or row.get("companyName") or symbol,
                    "price": None,
                    "headline": desc.strip()[:160] or "New contract / order win announced",
                    "meta": row.get("an_dt") or row.get("broadcastDate") or "Exchange Filing",
                })
                if len(orders) >= 15:
                    break
    except Exception:
        pass

    # 2. Financial results for YoY growth highlights
    try:
        res_fn = getattr(nse_client, "financial_results", None)
        res_raw = res_fn() if callable(res_fn) else []
        res_rows = res_raw.get("data", []) if isinstance(res_raw, dict) else (res_raw or [])
        for row in res_rows[:25]:
            if not isinstance(row, dict):
                continue
            symbol = (row.get("symbol") or "").strip().upper()
            if not symbol:
                continue
            period = row.get("re_desc") or row.get("period") or "Quarterly Result"
            results.append({
                "id": f"RESULT_{symbol}_{len(results)}",
                "category": "YOY_RESULTS",
                "badge": "QUARTERLY RESULTS",
                "ticker": symbol,
                "company_name": row.get("comp_name") or row.get("companyName") or symbol,
                "price": None,
                "headline": f"Financial results filed ({period}) — inspect YoY revenue & net profit growth.",
                "meta": row.get("re_create_dt") or row.get("broadcastDate") or "Recent Filing",
            })
            if len(results) >= 15:
                break
    except Exception:
        pass

    return orders, results


def build_sector_leaders_feed(nse_client) -> list:
    leaders_out = []
    for item in SECTOR_LEADERS:
        price = None
        if nse_client is not None:
            try:
                q = nse_client.quote(item["ticker"]) or {}
                p_info = q.get("priceInfo", {}) if isinstance(q, dict) else {}
                price = safe_float(p_info.get("lastPrice"))
            except Exception:
                pass
        leaders_out.append({
            "id": f"LEADER_{item['ticker']}",
            "category": "SECTOR_LEADER",
            "badge": "SECTOR LEADER",
            "ticker": item["ticker"],
            "company_name": item["name"],
            "sector": item["sector"],
            "price": price,
            "headline": f"{item['rank']} — core sector benchmark candidate.",
            "meta": item["sector"].replace("_", " "),
        })
    return leaders_out


def main():
    parser = argparse.ArgumentParser(description="Build Market Radar feed JSON (Tab 1)")
    parser.add_argument("--out-file", default="data/radar_feed.json", help="Output radar feed JSON path")
    args = parser.parse_args()

    big_deals = []
    orders = []
    results = []
    leaders = []

    if Nse is not None:
        try:
            with Nse() as nse:
                big_deals = fetch_big_deals(nse)
                orders, results = fetch_orders_and_results(nse)
                leaders = build_sector_leaders_feed(nse)
        except Exception:
            leaders = build_sector_leaders_feed(None)
    else:
        leaders = build_sector_leaders_feed(None)

    all_items = big_deals + orders + results + leaders

    payload = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "counts": {
            "all": len(all_items),
            "big_deals": len(big_deals),
            "govt_leader_orders": len(orders),
            "yoy_results": len(results),
            "sector_leaders": len(leaders),
        },
        "items": all_items,
    }

    out_path = Path(args.out_file)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    print(f"Wrote {out_path} with {len(all_items)} radar items.")


if __name__ == "__main__":
    main()
