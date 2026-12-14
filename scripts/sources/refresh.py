import json, subprocess, concurrent.futures as cf, pathlib, zipfile
import os

base = pathlib.Path(os.environ["ECONOMY_CACHE"])
base.mkdir(exist_ok=True, parents=True)
new = [
    s.split(" ", 2)
    for s in pathlib.Path(__file__).with_name("countries.txt").read_text().splitlines()
]
wb = "BX.GSR.FCTY.CD BX.GSR.ROYL.CD BX.GSR.TRVL.ZS BX.GSR.TRAN.ZS BX.GSR.INSF.ZS BM.GSR.FCTY.CD BM.GSR.ROYL.CD BM.GSR.TRVL.ZS BM.GSR.TRAN.ZS BM.GSR.INSF.ZS BM.GSR.GNFS.CD NY.GNP.MKTP.CN NY.ADJ.DKAP.CD NY.GSR.NFCY.CD BX.KLT.DINV.CD.WD BM.KLT.DINV.CD.WD NY.GDP.MKTP.KD.ZG SL.UEM.TOTL.ZS NE.EXP.GNFS.ZS NE.IMP.GNFS.ZS NE.CON.PRVT.ZS NE.CON.GOVT.ZS NE.GDI.FTOT.ZS NY.GNP.MKTP.CD NY.ADJ.NNTY.PC.CD NY.GDP.PCAP.PP.CD NY.GNP.PCAP.PP.CD NE.CON.PRVT.PP.CD SL.GDP.PCAP.EM.KD NY.GDP.MKTP.CN NE.EXP.GNFS.CD NE.IMP.GNFS.CD NE.CON.PRVT.CD NE.CON.GOVT.CD NE.GDI.FTOT.CD NV.AGR.TOTL.CD NV.IND.TOTL.CD NV.SRV.TOTL.CD NV.IND.MANF.CD BX.GSR.NFSV.CD BM.GSR.NFSV.CD BX.GSR.GNFS.CD FM.LBL.BMNY.GD.ZS FS.AST.PRVT.GD.ZS FD.AST.PRVT.GD.ZS FP.CPI.TOTL.ZG TX.VAL.FUEL.ZS.UN TX.VAL.MANF.ZS.UN TX.VAL.FOOD.ZS.UN TX.VAL.MMTL.ZS.UN TX.VAL.AGRI.ZS.UN TX.VAL.MRCH.CD.WT TM.VAL.MRCH.CD.WT SL.TLF.TOTL.IN BX.TRF.PWKR.CD.DT BM.TRF.PWKR.CD.DT NY.GDP.MKTP.CD NY.GDP.PCAP.CD SP.POP.TOTL".split()

eu = {
    "median": ("ilc_di03", "age=TOTAL&sex=T&statinfo=MED_EI&unit=PPS"),
    "aic": ("prc_ppp_ind_1", "ppp_cat18=A01&indic_ppp=VI_PPS_EU27_2020_HAB"),
    "net": ("nasa_10_nf_tr", "na_item=B5N&unit=CP_MEUR&sector=S1&direct=RECV"),
    "disposable": (
        "nasa_10_nf_tr",
        "na_item=B6N&unit=CP_MEUR&sector=S14_S15&direct=RECV",
    ),
    "earn_ses_pub2s": ("earn_ses_pub2s", "sex=T"),
}
urls = {
    k: "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/"
    + t
    + "?"
    + p
    for k, (t, p) in eu.items()
}

import wealth

extra = [
    l.split("|")
    for l in pathlib.Path(__file__).with_name("metrics.txt").read_text().splitlines()
]
wb.extend(k for k, *_ in extra)
jobs = {
    k: f"https://api.worldbank.org/v2/en/indicator/{k}?downloadformat=csv" for k in wb
}
jobs.update(urls)
jobs.update(
    {
        "housing": "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/ilc_lvho07a?age=TOTAL&sex=T&rskpovth=TOTAL&unit=PC",
        "property": "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/ilc_lvho02?rskpovth=TOTAL&hhcomp=TOTAL&tenure=OWN_L&unit=PC",
        "bis": "https://data.bis.org/static/bulk/WS_TC_csv_flat.zip",
        "idd": "https://sdmx.oecd.org/public/rest/data/OECD.WISE.INE,DSD_WISE_IDD@DF_IDD,/.A.INC_DISP.MEDIAN.XDC_HH_EQ._T.METH2012.D_CUR.?startPeriod=2010&format=csvfile",
        "icp21": "https://api.worldbank.org/v2/sources/90/country/all/series/9020000/time/yr2021/classification/PCAP.PP/data?format=json&per_page=500",
    }
)
jobs["reporters"] = "https://comtradeapi.un.org/files/v1/app/reference/Reporters.json"
for k, code in [("hours", "GDP_2HRW_NOC_NB"), ("labour", "SDG_1041_NOC_RT")]:
    jobs[k] = f"https://rplumber.ilo.org/data/indicator/?id={code}_A&format=.csv"
for k in [
    "GGXCNL_NGDP",
    "GGXWDG_NGDP",
    "NGDPD",
    "NGDPDPC",
    "LP",
    "LUR",
    "NGDP_RPCH",
    "GGR_G01_GDP_PT",
    "G_X_G01_GDP_PT",
    "BCA",
    "PCPIPCH",
    "indicators",
]:
    jobs[k] = "https://www.imf.org/external/datamapper/api/v1/" + k


def fetch(k):
    p = base / k
    if p.exists():
        return
    tmp = p.with_suffix(p.suffix + ".part")
    subprocess.run(
        ["curl", "-fsSL", "--retry", "3", "--max-time", "90", jobs[k], "-o", str(tmp)],
        check=True,
    )
    tmp.replace(p)


with cf.ThreadPoolExecutor(3) as pool:
    list(pool.map(fetch, jobs))
reporters = json.load(open(base / "reporters"))["results"]

import io, csv

D = {}
titles = {}
dates = {}
for k in wb:
    z = zipfile.ZipFile(base / k)
    lines = list(
        csv.reader(
            io.TextIOWrapper(
                z.open(next(x for x in z.namelist() if x.startswith("API_"))),
                encoding="utf-8-sig",
            )
        )
    )
    dates[k] = lines[2][1]
    titles[k] = lines[5][2]
    D[k] = {
        x[1]: {y: float(v) for y, v in zip(lines[4][4:], x[4:]) if v}
        for x in lines[5:]
        if x
    }
for k in ["GGXCNL_NGDP", "GGXWDG_NGDP", "NGDPD", "NGDPDPC", "LP", "LUR", "NGDP_RPCH"]:
    D[k] = json.load(open(base / k))["values"][k]

from datetime import date
from pathlib import Path
from functools import lru_cache

data = Path("src/data")


def save(p, o):
    p.parent.mkdir(exist_ok=True, parents=True)
    p.write_text(json.dumps(o, ensure_ascii=False, indent=2, allow_nan=False) + "\n")


def slug(t):
    return t.lower().replace(" ", "-")


countries = {
    x.stem: json.load(open(x))["iso"] for x in sorted((data / "history").glob("*.json"))
}
countries.update({slug(t): i for i, n, t in new})
series = dict(list(json.load(open(data / "indicators.json")).items())[:10])
for code, m in series.items():
    m["vintage"] = dates[code]
    m["url"] = jobs[code]
assert len(set(dates.values())) == 1, "World Bank release dates differ"
groups = ["output", "income", "living", "trade"]


def add(k, title, unit, g, definition, vintage, url):
    series[k] = dict(
        title=title,
        unit=unit,
        group=groups[g],
        definition=definition,
        vintage=vintage,
        url=url,
    )


for k, m in series.items():
    m["group"] = groups[
        3
        if k.startswith(("NE.EXP", "NE.IMP"))
        else 2
        if k.startswith(("SL.", "NE.CON.PR"))
        else 0
    ]
for k, t, u, g in [
    ("BX.GSR.FCTY.CD", "Primary income received", "USD", 1),
    ("BX.GSR.ROYL.CD", "Intellectual property fees received", "USD", 3),
    ("BX.GSR.TRVL.ZS", "Travel", "% of service exports", 3),
    ("BX.GSR.TRAN.ZS", "Transport", "% of service exports", 3),
    ("BX.GSR.INSF.ZS", "Financial and insurance services", "% of service exports", 3),
    ("BM.GSR.FCTY.CD", "Primary income paid abroad", "USD", 1),
    ("BM.GSR.ROYL.CD", "Intellectual property fees paid", "USD", 3),
    ("BM.GSR.TRVL.ZS", "Travel", "% of service imports", 3),
    ("BM.GSR.TRAN.ZS", "Transport", "% of service imports", 3),
    ("BM.GSR.INSF.ZS", "Financial and insurance services", "% of service imports", 3),
    ("FD.AST.PRVT.GD.ZS", "Bank credit to private sector", "% of GDP", 0),
    ("FM.LBL.BMNY.GD.ZS", "Broad money", "% of GDP", 0),
    ("FP.CPI.TOTL.ZG", "Consumer price inflation", "% change", 2),
    ("NV.AGR.TOTL.CD", "Agricultural value added", "USD", 0),
    ("NV.IND.TOTL.CD", "Industrial value added", "USD", 0),
    ("NV.SRV.TOTL.CD", "Services value added", "USD", 0),
    ("NV.IND.MANF.CD", "Manufacturing value added", "USD", 0),
    ("BX.KLT.DINV.CD.WD", "Direct investment inflows, net", "USD", 3),
    ("BM.KLT.DINV.CD.WD", "Direct investment outflows, net", "USD", 3),
    ("BX.GSR.GNFS.CD", "Export receipts (BoP)", "USD", 3),
    ("BM.GSR.GNFS.CD", "Import payments (BoP)", "USD", 3),
    ("NY.GNP.MKTP.CD", "Gross national income", "USD", 1),
    ("NY.GSR.NFCY.CD", "Net primary income from abroad", "USD", 1),
    ("NY.GDP.PCAP.PP.CD", "GDP per person at purchasing power parity", "Intl $", 0),
    ("NY.GNP.PCAP.PP.CD", "GNI per person at purchasing power parity", "Intl $", 1),
    ("NY.ADJ.NNTY.PC.CD", "Adjusted net income per person", "USD/person", 1),
    ("SL.GDP.PCAP.EM.KD", "Output per worker", "2021 PPP $", 0),
    ("BX.GSR.NFSV.CD", "Service exports", "USD", 3),
    ("BM.GSR.NFSV.CD", "Service imports", "USD", 3),
    ("TX.VAL.FUEL.ZS.UN", "Fuels", "% of goods exports", 3),
    ("TX.VAL.FOOD.ZS.UN", "Food", "% of goods exports", 3),
    ("TX.VAL.MANF.ZS.UN", "Manufactures", "% of goods exports", 3),
    ("TX.VAL.MMTL.ZS.UN", "Ores and metals", "% of goods exports", 3),
    ("TX.VAL.AGRI.ZS.UN", "Agricultural raw materials", "% of goods exports", 3),
    ("BM.TRF.PWKR.CD.DT", "Personal remittances paid", "USD", 1),
    ("BX.TRF.PWKR.CD.DT", "Personal remittances received", "USD", 1),
]:
    add(k, t, u, g, titles[k], dates[k], jobs[k])
add(
    "gni",
    "GNI per person",
    "USD/person",
    1,
    "Derived from current-dollar GNI divided by population",
    dates["NY.GNP.MKTP.CD"],
    series["NY.GNP.MKTP.CD"]["url"],
)
for k, t, u, g, d in [
    (
        "median",
        "Median disposable income",
        "PPS",
        2,
        "Annual equivalised disposable income, survey year",
    ),
    (
        "net",
        "Net national income",
        "€ million",
        1,
        "All sectors, after consumption of fixed capital",
    ),
    (
        "disposable",
        "Household disposable income",
        "€ million",
        2,
        "Net disposable income including nonprofits serving households",
    ),
    (
        "aic",
        "Actual individual consumption per person",
        "EU = 100",
        2,
        "Volume index at purchasing power parity, EU27 = 100",
    ),
    (
        "earn_ses_pub2s",
        "Median hourly earnings",
        "PPS/hour",
        2,
        "Employees excluding apprentices, firms with at least ten employees",
    ),
]:
    x = json.load(open(base / k))
    add(k, t, u, g, "Eurostat · " + d, x["updated"][:10], urls[k])
    assert x["id"][-2:] == ["geo", "time"]
    D[k] = {}
    for iso in countries.values():
        cc = next(
            (
                r["reporterCodeIsoAlpha2"]
                for r in reporters
                if r["reporterCodeIsoAlpha3"] == iso
            ),
            None,
        )
        cc = {"GR": "EL", "GB": "UK"}.get(cc, cc)
        geo = x["dimension"]["geo"]["category"]["index"].get(cc)
        if geo == None:
            continue
        index = (
            x["dimension"]["unit"]["category"]["index"]["PPS"]
            if k == "earn_ses_pub2s"
            else 0
        )
        D[k][iso] = {
            y: x["value"].get(str((index * x["size"][-2] + geo) * x["size"][-1] + j))
            for y, j in x["dimension"]["time"]["category"]["index"].items()
        }
for k, t, u, g, code in [
    ("labour", "Labour income share", "% of GDP", 1, "SDG_1041_NOC_RT"),
    ("hours", "Output per hour worked", "2021 PPP $", 0, "GDP_2HRW_NOC_NB"),
]:
    add(
        k,
        t,
        u,
        g,
        "ILOSTAT modelled estimate · " + t,
        str(date.today()),
        f"https://rplumber.ilo.org/data/indicator/?id={code}_A&format=.csv",
    )
    D[k] = {}
    for row in csv.DictReader(open(base / k)):
        if row["source"].startswith("XA:") and row["obs_value"]:
            D[k].setdefault(row["ref_area"], {})[row["time"]] = float(row["obs_value"])
regions = json.loads((data / "regions.json").read_text())
for k, t, u, g in extra:
    add(k, t, u, int(g), titles[k], dates[k], jobs[k])
for k, title, group, definition in [
    (
        "housing",
        "Housing cost overburden",
        2,
        "Eurostat · People in households spending over 40% of disposable income on housing, after housing allowances",
    ),
    (
        "property",
        "Owners with a mortgage or loan",
        2,
        "Eurostat · People living in owner-occupied housing with an outstanding mortgage or housing loan",
    ),
]:
    x = json.load(open(base / k))
    assert all(v == 1 for v in x["size"][:-2])
    add(k, title, "% of people", group, definition, x["updated"][:10], jobs[k])
    D[k] = {}
    for i, cc in regions.items():
        n = x["dimension"]["geo"]["category"]["index"].get(
            {"GR": "EL", "GB": "UK"}.get(cc, cc)
        )
        if n != None:
            D[k][i] = {
                y: x["value"].get(str(n * x["size"][-1] + j))
                for y, j in x["dimension"]["time"]["category"]["index"].items()
            }
add(
    "wealth",
    "Top tenth wealth share",
    "% of net wealth",
    2,
    "WID estimates · net personal wealth of the top 10% of equal-split adults, including extrapolated years. shweal992j, p90p100.",
    str(date.today()),
    "https://wid.world/bulk_download/",
)
D["wealth"] = {
    i: {y: v[0] for y, v in json.load(open(base / ("wealth-" + cc))).items()}
    for i, cc in regions.items()
}
add(
    "debt",
    "Household and nonprofit debt",
    "% of GDP",
    2,
    "BIS · total credit from all lenders to households and nonprofits, market value, adjusted for breaks, Q4",
    str(date.today()),
    jobs["bis"],
)
D["debt"] = {}
with zipfile.ZipFile(base / "bis") as z:
    for r in csv.reader(
        io.TextIOWrapper(z.open("WS_TC_csv_flat.csv"), encoding="utf8")
    ):
        if (
            len(r) > 11
            and [a.split(":")[0] for a in r[5:10]] == ["H", "A", "M", "770", "A"]
            and r[10].endswith("Q4")
            and r[11]
        ):
            for i, cc in regions.items():
                if r[4].startswith(cc + ":"):
                    D["debt"].setdefault(i, {})[r[10][:4]] = float(r[11])
add(
    "oecd",
    "Median disposable income (OECD)",
    "USD/person",
    2,
    "OECD IDD · median annual equivalised disposable income. Converted from national currency using World Bank local and USD GDP ratio. Nominal, not purchasing power adjusted.",
    str(date.today()),
    jobs["idd"],
)
D["oecd"] = {}
for r in csv.DictReader(open(base / "idd")):
    i = r["REF_AREA"]
    y = r["TIME_PERIOD"]
    local = D["NY.GDP.MKTP.CN"].get(i, {}).get(y)
    if local and r["OBS_VALUE"] and r["CURRENCY"] and r["UNIT_MULT"] in ("", "0"):
        D["oecd"].setdefault(i, {})[y] = (
            float(r["OBS_VALUE"]) * D["NY.GDP.MKTP.CD"][i][y] / local
        )
x = json.load(open(base / "icp21"))
add(
    "icp",
    "Actual individual consumption (ICP)",
    "PPP $/person",
    2,
    "World Bank ICP 2021 · individual consumption including publicly funded services at purchasing power parity",
    x["lastupdated"],
    jobs["icp21"],
)
D["icp"] = {
    r["variable"][0]["id"]: {"2021": float(r["value"])}
    for r in x["source"]["data"]
    if r["value"] != None
}

save(data / "indicators.json", series)
imf = {
    "NY.GDP.MKTP.CD": ("NGDPD", 1e9),
    "SP.POP.TOTL": ("LP", 1e6),
    "NY.GDP.PCAP.CD": ("NGDPDPC", 1),
    "NY.GDP.MKTP.KD.ZG": ("NGDP_RPCH", 1),
    "SL.UEM.TOTL.ZS": ("LUR", 1),
}
for s, i in countries.items():
    years = {}
    for year in map(str, range(2010, 2026)):
        row = {k: D.get(k, {}).get(i, {}).get(year) for k in series}
        if i == "TWN":
            for k, (code, scale) in imf.items():
                v = D[code][i].get(year)
                row[k] = None if v is None else v * scale
        if row["NY.GNP.MKTP.CD"] != None and row["SP.POP.TOTL"]:
            row["gni"] = row["NY.GNP.MKTP.CD"] / row["SP.POP.TOTL"]
        years[year] = row
    save(data / "history" / (s + ".json"), dict(iso=i, years=years))
