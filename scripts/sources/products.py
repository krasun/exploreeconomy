"""Aggregate 2024 BACI HS22 values to chapters, retaining both directions."""

import csv, io, zipfile, os, json, subprocess
from pathlib import Path
from collections import defaultdict

base = Path(os.environ["ECONOMY_CACHE"])
data = Path("src/data")
url = "https://www.cepii.fr/DATA_DOWNLOAD/baci/data/BACI_HS22_V202601.zip"
p = base / "baci22"
if not p.exists():
    subprocess.run(["curl", "-fsSL", "--retry", "2", url, "-o", str(p)], check=True)
iso = {
    json.loads(f.read_text())["iso"]: f.stem for f in (data / "history").glob("*.json")
}
with zipfile.ZipFile(p) as z:
    countries = csv.DictReader(
        io.TextIOWrapper(z.open("country_codes_V202601.csv"), encoding="utf-8-sig")
    )
    codes = {
        x["country_code"]: iso[x["country_iso3"]]
        for x in countries
        if x["country_iso3"] in iso
    }
    assert "490" not in codes
    totals = defaultdict(lambda: defaultdict(lambda: defaultdict(int)))
    with z.open("BACI_HS22_Y2024_V202601.csv") as f:
        next(f)
        for row in f:
            year, i, j, k, v, q = row.decode().rstrip().split(",")
            if i not in codes or j not in codes or i == j:
                continue
            assert year == "2024" and len(k) == 6
            totals[codes[i]][codes[j]][k[:2]] += round(float(v) * 1000)
(data / "products.json").write_text(
    json.dumps(dict(url=url, flows=totals), sort_keys=True, separators=(",", ":"))
    + "\n"
)
