"""Keep the IMF cross-check distinct from UN Comtrade and from investment stocks."""

import csv, subprocess, json, os
from pathlib import Path

d = Path("src/data")
base = Path(os.environ["ECONOMY_CACHE"])
iso = {json.loads(p.read_text())["iso"]: p.stem for p in (d / "history").glob("*.json")}
out = {s: {} for s in iso.values()}
for key, code, year, field in [
    ("DIP", ".O.INWD_D_NETLA_FALL_ALL..A", 2024, "position"),
    ("IMTS", ".XG_FOB_USD..A", 2025, "exports"),
    ("IMTS", ".MG_CIF_USD..A", 2025, "imports"),
]:
    for i in range(0, len(iso), 12):
        countries = "+".join(sorted(iso)[i : i + 12])
        url = f"https://api.imf.org/external/sdmx/2.1/data/IMF.STA,{key}/{countries}{code}?startPeriod={year}&endPeriod={year}"
        p = base / (field + countries)
        if not p.exists():
            subprocess.run(
                [
                    "curl",
                    "-fsSL",
                    "--max-time",
                    "100",
                    "--retry",
                    "3",
                    "-H",
                    "Accept: application/vnd.sdmx.data+csv;version=2.0.0",
                    url,
                    "-o",
                    str(p),
                ],
                check=True,
            )
        assert p.read_bytes().endswith(b"\n"), p
        for x in csv.DictReader(p.open()):
            a, b = x["COUNTRY"], x["COUNTERPART_COUNTRY"]
            if a not in iso or b not in iso or a == b or not x["OBS_VALUE"]:
                continue
            assert (
                x["TIME_PERIOD"] == str(year)
                and x["INDICATOR"] in code
                and x["UNIT"] == "USD"
            )
            row = out[iso[a]].setdefault(iso[b], {})
            assert field not in row
            row[field] = float(x["OBS_VALUE"])
        print(field, i, flush=True)
(d / "partners.json").write_text(
    json.dumps(out, separators=(",", ":"), sort_keys=True) + "\n"
)
