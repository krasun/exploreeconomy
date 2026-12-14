"""Read Eurostat JSON-stat by dimension index, retaining observation flags."""

import os, json, subprocess
from pathlib import Path
from collections import Counter

data = Path("src/data")
regions = json.loads((data / "regions.json").read_text())
codes = {
    regions[json.loads(p.read_text())["iso"]]: p.stem
    for p in (data / "history").glob("*.json")
}
codes.update(EL=codes["GR"], UK=codes["GB"])
api = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/"
sources = {
    "remit24": api
    + "bop_rem6?time=2024&currency=MIO_EUR&bop_item=R1&bop_item=D752W&bop_item=D752&stk_flow=CRE&stk_flow=DEB",
    "fdi24": api
    + "bop_fdi6_flow?time=2024&currency=MIO_EUR&entity=TOTAL&nace_r2=TOTAL&stk_flow=NI&fdi_item=DI__D__F",
}
out = {}
for key, url in sources.items():
    p = Path(os.environ["ECONOMY_CACHE"]) / key
    if not p.exists():
        subprocess.run(["curl", "-fsSL", "--retry", "3", url, "-o", str(p)], check=True)
    d = json.loads(p.read_text())
    axes = {
        k: {n: c for c, n in d["dimension"][k]["category"]["index"].items()}
        for k in d["id"]
    }
    for index, value in d["value"].items():
        i = int(index)
        r = {}
        for k in reversed(d["id"]):
            i, n = divmod(i, len(axes[k]))
            r[k] = axes[k][n]
        assert not i and r["time"] == "2024" and r["currency"] == "MIO_EUR"
        a, b = codes.get(r["geo"]), codes.get(r["partner"])
        if not a or not b or a == b or value is None:
            continue
        field = r.get("bop_item", "FDI") + "_" + r["stk_flow"]
        row = out.setdefault(a, {}).setdefault(b, {})
        assert field not in row
        row[field] = [value, d.get("status", {}).get(index, "")]
print(Counter(k for pairs in out.values() for row in pairs.values() for k in row))
(data / "transfers.json").write_text(
    json.dumps(dict(sources=sources, flows=out), sort_keys=True, separators=(",", ":"))
    + "\n"
)
