"""Refresh annual bilateral rows from the same UN preview queries as the site."""

import json, os, time, subprocess
from pathlib import Path

base = Path(os.environ["ECONOMY_CACHE"])
base.mkdir(parents=True, exist_ok=True)
target = Path("src/data/trade.json")
old = json.loads(target.read_text())
codes = {s: v["code"] for s, v in old.items()}
for line in Path(__file__).with_name("countries.txt").read_text().splitlines():
    iso, code, title = line.split(" ", 2)
    codes[title.lower().replace(" ", "-")] = int(code) if iso != "TWN" else None
tw = "https://service.mof.gov.tw/public/Data/statistic/bulletin/115/114%E5%B9%B4%E6%88%91%E5%9C%8B%E5%87%BA%E9%80%B2%E5%8F%A3%E8%B2%BF%E6%98%93%E6%A6%82%E6%B3%81_%E8%8B%B1%E6%96%87%E7%89%88.pdf"


def query(n, flow=""):
    key = "trade" + str(n) + flow
    p = base / key
    url = (
        f"https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode={n}&cmdCode=TOTAL&partner2Code=0&customsCode=C00&motCode=0"
        + ("&flowCode=" + flow if flow else "")
    )
    if not p.exists():
        time.sleep(7)
        subprocess.run(
            ["curl", "-fsSL", "--retry", "4", "--retry-delay", "15", url, "-o", str(p)],
            check=True,
        )
    raw = json.loads(p.read_text())
    assert len(raw["data"]) == raw["count"] and not raw.get("error")
    return url, raw["data"]


out = {}
for s, n in sorted(codes.items()):
    flows = {p: {"M": None, "X": None} for p in sorted(codes) if p != s}
    sources = {}
    if n is None:
        for p, m, x in [
            ("united-states", 48.2, 198.3),
            ("japan", 54.8, 30),
            ("south-korea", 63.7, 26.6),
            # International Trade Administration, p. 5. Units are USD 100 million.
            ("indonesia", 6.550, 4.715),
        ]:
            flows[p] = dict(M=m * 1e9, X=x * 1e9)
        sources = {"M": tw, "X": tw}
    else:
        url, rows = (
            query(n) if not (base / ("trade" + str(n) + "M")).exists() else ("", None)
        )
        for flow in "MX":
            u, records = (
                query(n, flow) if rows is None or len(rows) >= 500 else (url, rows)
            )
            assert len(records) < 500
            sources[flow] = u
            for r in records:
                if r["flowCode"] != flow:
                    continue
                assert (
                    r["reporterCode"] == n
                    and r["period"] == "2025"
                    and r["cmdCode"] == "TOTAL"
                    and r["partner2Code"] == 0
                    and r["motCode"] == 0
                    and r["customsCode"] == "C00"
                )
                partner = next(
                    (k for k, v in codes.items() if v and v == r["partnerCode"]), None
                )
                if partner in flows:
                    assert flows[partner][flow] is None
                    flows[partner][flow] = r["primaryValue"]
    out[s] = dict(code=n, flows=flows, sources=sources)
    if s == "taiwan":
        out[s]["partnerSources"] = {
            "indonesia": "https://www.trade.gov.tw/Files/PageFile/725481/72548134f1i20261117103639.pdf#page=5"
        }
print(
    sum(
        v is not None
        for c in out.values()
        for row in c["flows"].values()
        for v in row.values()
    ),
    "reported observations",
)
target.write_text(json.dumps(out, indent=2) + "\n")
