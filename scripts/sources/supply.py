"""Aggregate Eurostat FIGARO purchases by origin and destination (million EUR)."""

import os, json, subprocess, concurrent.futures as cf
from pathlib import Path

base = Path(os.environ["ECONOMY_CACHE"])
base.mkdir(parents=True, exist_ok=True)
data = Path("src/data")
iso = json.loads((data / "regions.json").read_text())
codes = {
    iso[json.loads(p.read_text())["iso"]]: p.stem
    for p in (data / "history").glob("*.json")
}
codes["EL"] = codes.pop("GR")
codes["UK"] = codes.pop("GB")


def read(cc):
    p = base / (cc + "input")
    url = (
        "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/naio_10_fcp_ii4?time=2024&c_dest="
        + cc
        + "&unit=MIO_EUR"
    )
    if not p.exists():
        subprocess.run(
            ["curl", "-fsSL", "--max-time", "100", "--retry", "3", url, "-o", str(p)],
            check=True,
        )
    d = json.loads(p.read_text())
    assert d["size"] == [1, 69, 70, 1, 1, 51, 1] and d["dimension"]["c_dest"][
        "category"
    ]["index"] == {cc: 0}
    return url, d


def build(cc):
    url, d = read(cc)
    origins = d["dimension"]["c_orig"]["category"]["index"]
    use = list(d["dimension"]["ind_use"]["category"]["index"])
    supply = list(d["dimension"]["ind_ava"]["category"]["index"])
    assert use[:64] == supply[:64] and use[64] == "P3_S13" and supply[64] == "B2A3G"
    vals = [[0, 0, 0] for _ in origins]
    for k, v in d["value"].items():
        j, origin = divmod(int(k), 51)
        buyer, industry = divmod(j, 70)
        if industry >= 64:
            continue
        vals[origin][0 if buyer < 64 else 1] += v
        if industry >= 27:
            vals[origin][2] += v
    assert supply[27] == "G45"
    flows = {
        codes[s]: [round(n, 3) for n in vals[j]]
        for s, j in origins.items()
        if s in codes and s != cc
    }
    total = sum(vals[j][0] for s, j in origins.items() if s not in [cc, "DOM"])
    return codes[cc], dict(url=url, total=round(total, 3), flows=flows)


countries = read("AT")[1]["dimension"]["c_orig"]["category"]["index"]
with cf.ThreadPoolExecutor(3) as pool:
    rows = dict(pool.map(build, [s for s in countries if s in codes]))
(data / "supply.json").write_text(json.dumps(rows, indent=2) + "\n")
