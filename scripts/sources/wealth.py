"""Extract WID equal-split adult net personal wealth shares, preserving quality codes."""

import csv, json, os, subprocess, concurrent.futures
from pathlib import Path

cache = Path(os.environ["ECONOMY_CACHE"])


def extract(cc):
    p = cache / ("wealth-" + cc)
    if p.exists():
        return
    url = "https://wid.world/bulk_download/WID_data_" + cc + ".csv"
    proc = subprocess.Popen(
        [
            "curl",
            "-fsSL",
            "--max-time",
            "140",
            "--retry",
            "1",
            "--retry-all-errors",
            url,
        ],
        stdout=subprocess.PIPE,
        text=True,
    )
    rows = {}
    for line in proc.stdout:
        if ";shweal992j;p90p100;" not in line:
            continue
        country, code, group, year, v, _, _, *quality = line.strip().split(";")
        if country == cc and 2010 <= int(year) <= 2025:
            rows[year] = [100 * float(v), quality[0] if quality else None]
    if proc.wait():
        raise RuntimeError(url)
    p.write_text(json.dumps(rows))
    print(cc, len(rows), flush=True)


with concurrent.futures.ThreadPoolExecutor(3) as pool:
    list(pool.map(extract, json.load(open("src/data/regions.json")).values()))
