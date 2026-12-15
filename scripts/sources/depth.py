"""Extend international comparison editions with sourced household and industry cards."""

import csv, json
from collections import defaultdict
from refresh import data, series, base, fetch, jobs, regions

industries = dict(
    zip(
        "ABCDEFGHIJKLMNOPQRSTU",
        [
            "Agriculture",
            "Mining",
            "Manufacturing",
            "Electricity and gas",
            "Water and waste",
            "Construction",
            "Wholesale and retail",
            "Transport and storage",
            "Hotels and dining",
            "Information and communication",
            "Finance and insurance",
            "Real estate",
            "Professional services",
            "Administrative support",
            "Public administration",
            "Education",
            "Health and social work",
            "Arts and recreation",
            "Other services",
            "Households as employers",
            "International organizations",
        ],
    )
)


def observations(code):
    jobs[code] = "https://rplumber.ilo.org/data/indicator/?id=" + code + "&format=.csv"
    fetch(code)
    surveys = defaultdict(lambda: defaultdict(dict))
    for r in csv.DictReader(open(base / code)):
        cat = r["classif1"]
        if not (
            "2021" <= r["time"] <= "2024"
            and r["sex"] == "SEX_T"
            and r.get("classif2", "CUR_TYPE_USD") == "CUR_TYPE_USD"
            and cat.startswith("ECO_ISIC4_")
            and cat[10:] in industries
            and r["obs_value"]
            and r["obs_status"] not in ("U", "C", "B", "X")
        ):
            continue
        surveys[r["ref_area"]][(r["time"], r["source"])][cat[10:]] = float(
            r["obs_value"]
        )
    return surveys


emp = "EMP_TEMP_SEX_ECO_NB_A"
pay = "EAR_EMTA_SEX_ECO_CUR_NB_A"
surveys = {k: observations(k) for k in [emp, pay]}
jobs["adop"] = (
    "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/isoc_eb_ai?time=2024&indic_is=E_AI_TANY&size_emp=GE10&unit=PC_ENT"
)
fetch("adop")
adop = json.load(open(base / "adop"))


def deepen(slug, i, f, raw):
    rows = json.loads((data / "history" / (slug + ".json")).read_text())["years"]
    groups = []
    for group, title, side, tone, sourcekeys in [
        (
            "taxes",
            "Tax and spending structure",
            "top",
            "accent",
            [k for k in series if k.startswith("GC.")]
            + ["SE.XPD.TOTL.GD.ZS", "SH.XPD.GHED.GD.ZS"],
        ),
        (
            "credit",
            "Banks and financial stability",
            "bottom",
            "soft",
            [
                "debt",
                "FB.AST.NPER.ZS",
                "FB.BNK.CAPA.ZS",
                "FR.INR.DPST",
                "FR.INR.LEND",
                "FB.CBK.BRCH.P5",
                "FB.ATM.TOTL.P5",
                "FI.RES.TOTL.CD",
                "DT.DOD.DECT.CD",
            ],
        ),
        (
            "mortgages",
            "Household finances and housing",
            "left",
            "medium",
            [
                "housing",
                "property",
                "oecd",
                "median",
                "wealth",
                "SI.POV.GINI",
                "SI.DST.10TH.10",
                "SI.DST.FRST.10",
                "NE.CON.PRVT.PC.KD.ZG",
                "NY.GDP.PCAP.KD.ZG",
                "icp",
                "aic",
                "SH.XPD.OOPC.CH.ZS",
            ],
        ),
        (
            "jobs",
            "Work and productivity",
            "right",
            "strong",
            [
                "SL.AGR.EMPL.ZS",
                "SL.IND.EMPL.ZS",
                "SL.SRV.EMPL.ZS",
                "SL.EMP.TOTL.SP.ZS",
                "SL.EMP.WORK.ZS",
                "SL.TLF.CACT.FE.ZS",
                "SL.TLF.CACT.MA.ZS",
                "SL.UEM.1524.ZS",
                "labour",
                "hours",
                "NV.AGR.EMPL.KD",
                "NV.IND.EMPL.KD",
                "NV.SRV.EMPL.KD",
            ],
        ),
        (
            "capital",
            "Foreign income and capital",
            "bottom",
            "accent",
            [
                "BX.GSR.FCTY.CD",
                "BM.GSR.FCTY.CD",
                "BN.KLT.PTXL.CD",
                "BN.FIN.TOTL.CD",
                "BX.GSR.ROYL.CD",
                "BM.GSR.ROYL.CD",
            ],
        ),
        (
            "technology",
            "Technology and infrastructure",
            "top",
            "strong",
            [
                "IT.NET.USER.ZS",
                "IT.NET.BBND.P2",
                "GB.XPD.RSDV.GD.ZS",
                "TX.VAL.TECH.MF.ZS",
                "EG.ELC.RNEW.ZS",
                "SP.URB.TOTL.IN.ZS",
            ],
        ),
    ]:
        keys = []
        for k in sourcekeys:
            y = next(
                (str(y) for y in range(2024, 2020, -1) if rows[str(y)][k] != None), None
            )
            if not y:
                continue
            m = series[k]
            u = m["unit"]
            v = rows[y][k]
            name = "detail_" + k.lower().replace(".", "_")
            url = m["url"]
            if k == "wealth":
                url += "WID_data_" + regions[i] + ".csv"
            unit = "USD_bn" if u == "USD" else "percent" if "%" in u else u
            src = {
                "oecd": "OECD IDD",
                "wealth": "World Inequality Database",
                "labour": "ILOSTAT",
                "hours": "ILOSTAT",
                "debt": "BIS",
                "housing": "Eurostat",
                "property": "Eurostat",
                "median": "Eurostat",
                "aic": "Eurostat",
                "icp": "World Bank ICP",
            }.get(k, "World Bank WDI")
            extra = (
                " Central government coverage can differ from general government accounts."
                if k.startswith("GC.")
                else ""
            )
            f[name] = dict(
                value=v / 1e9 if u == "USD" else v,
                unit=unit,
                label=m["title"] + " · " + y,
                source=src + " · " + k,
                url=url,
                note=m["definition"] + extra + " " + i + ", " + y + ".",
                period=y,
                derived=k == "oecd",
                tier="estimate" if k == "wealth" else "official",
                measure="stock"
                if k in ["FI.RES.TOTL.CD", "DT.DOD.DECT.CD"]
                else "balance"
                if k.startswith("BN.")
                else "flow"
                if u == "USD"
                else "ratio",
            )
            keys.append(name)
        if group == "technology":
            geo = adop["dimension"]["geo"]["category"]["index"].get(regions[i])
            v = adop["value"].get(str(geo))
            if v != None:
                f["ai_use"] = dict(
                    label="Enterprises using AI · 2024",
                    value=v,
                    unit="percent",
                    period="2024",
                    source="Eurostat · isoc_eb_ai",
                    url=jobs["adop"],
                    note="Enterprises with at least ten persons employed in covered industries using one or more AI technologies. Does not measure job exposure.",
                )
                keys.append("ai_use")
        if keys:
            groups.append((group, title, side, tone, keys))
    for code in [emp, pay]:
        options = surveys[code].get(i, {})
        if not options:
            continue
        y, source = max(options, key=lambda p: (p[0], len(options[p]), p[1]))
        money = code == pay
        keys = []
        for cat, v in sorted(options[y, source].items()):
            key = ("earn_" if money else "jobs_") + cat.lower()
            f[key] = dict(
                value=v,
                unit="USD/month" if money else "persons_thousands",
                label=industries[cat],
                source="ILOSTAT · " + code,
                url=jobs[code],
                note=(
                    "Mean monthly earnings of employees, USD."
                    if money
                    else "Employment, thousands of people."
                )
                + " Both sexes, ISIC Rev. 4 "
                + cat
                + ", "
                + i
                + " survey "
                + source
                + ", "
                + y
                + ". Coverage may differ between surveys.",
                period=y,
            )
            keys.append(key)
        groups.append(
            (
                "earnings" if money else "employment",
                ("Monthly employee earnings" if money else "Employment by industry")
                + " · "
                + y,
                "right" if money else "left",
                "strong" if money else "medium",
                keys,
            )
        )
    if i == "TWN":
        keys = []
        for k, v, l, u in [
            ("employees", 8457, "Payroll employees", "persons_thousands"),
            ("mean", 46450, "Regular monthly pay · mean", "LCU_per_month"),
            ("median", 37274, "Regular monthly pay · median", "LCU_per_month"),
            ("total", 60984, "Total monthly earnings · mean", "LCU_per_month"),
            ("ft", 49060, "Regular pay · full-time nationals", "LCU_per_month"),
            ("ftmedian", 38689, "Median pay · full-time nationals", "LCU_per_month"),
            ("part", 20137, "Regular pay · part time", "LCU_per_month"),
            ("partmedian", 15583, "Median pay · part time", "LCU_per_month"),
        ]:
            key = "tw_" + k
            keys.append(key)
            f[key] = dict(
                label=l,
                value=v,
                unit=u,
                source="Taiwan DGBAS · 2024 industry and services earnings",
                url="https://eng.stat.gov.tw/News_Content.aspx?n=2377&s=234608",
                note="Industry and services payroll survey. Monthly averages for the indicated population. Full-time national employees exclude foreign and part-time employees. Earnings do not cover self-employment.",
                period="2024",
            )
        groups.append(("payroll", "Employment and earnings", "left", "medium", keys))
        for direction, items in [
            (
                "Exports",
                [
                    ("Electronic components", 177224),
                    ("Integrated circuits", 165042),
                    ("ICT and audiovisual goods", 132501),
                    ("Base metals and articles", 28527),
                    ("Machinery", 24114),
                    ("Plastics and rubber", 19586),
                    ("Chemicals", 18284),
                    ("Mineral products", 13951),
                    ("Electrical machinery", 13297),
                ],
            ),
            (
                "Imports",
                [
                    ("Electronic components", 104298),
                    ("Mineral products", 58260),
                    ("Petroleum", 23896),
                    ("Machinery", 35682),
                    ("ICT and audiovisual goods", 33523),
                    ("Chemicals", 29455),
                ],
            ),
        ]:
            keys = []
            for j, (name, v) in enumerate(items):
                key = "tw_" + direction.lower() + "_" + str(j)
                keys.append(key)
                f[key] = dict(
                    label=name,
                    value=v / 1000,
                    unit="USD_bn",
                    measure="flow",
                    period="2024",
                    source="Taiwan Ministry of Finance · annual external trade report, tables 2–3",
                    url=f["x_goods"]["url"].split("#")[0],
                    derived=True,
                    note=direction
                    + " in USD millions divided by 1,000. Integrated circuits are included in electronic components and petroleum in mineral products.",
                )
            groups.append(
                (
                    "tw-" + direction.lower(),
                    direction + " by product",
                    "right",
                    "strong",
                    keys,
                )
            )
    for _, _, _, _, keys in groups:
        for key in keys:
            raw[key] = f[key]
    return groups
