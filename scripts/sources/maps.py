"""Regenerate the 2024 international editions after downloading the annual sources."""

from refresh import (
    jobs,
    base,
    new,
    D,
    titles,
    save,
    slug,
    data,
    json,
    Path,
    subprocess,
    dates,
)
import sys
from depth import deepen

currencies = "AED EUR CNY INR BRL MXN IDR SAR TRY ZAR TWD ISK CZK RON HUF EUR EUR EUR EUR EUR BGN EUR EUR UAH VND THB MYR PHP ARS CLP COP PEN EGP MAD KES NGN PKR BDT CRC PAB RUB NZD IRR ETB KZT UZS OMR KWD BHD HKD RSD GEL AMD".split()
year = "2024"
meta = json.load(open(base / "indicators"))["indicators"]
for k in ["GGR_G01_GDP_PT", "G_X_G01_GDP_PT", "BCA", "PCPIPCH"]:
    D[k] = json.load(open(base / k))["values"][k]


def generate(i, n, t, cur):
    s = slug(t)
    f = {}
    raw = {}

    def put(key, k, label, unit="USD_bn", measure="flow", scale=1e9):
        v = D[k].get(i, {}).get(year)
        if v is None:
            return
        imf = k in meta and k not in titles
        url = (
            f"https://www.imf.org/external/datamapper/api/v1/{k}/{i}"
            if imf
            else jobs[k]
        )
        src = "IMF · " + meta[k]["source"] if imf else "World Bank WDI · " + dates[k]
        note = (
            meta[k]["label"]
            if imf
            else f"{titles[k]} · World Bank CSV, row {i}, column {year}"
        )
        raw[k] = dict(value=v, source=src, url=url, definition=note)
        f[key] = dict(
            label=label,
            value=v / scale,
            unit=unit,
            period=year,
            measure=measure,
            url=url,
            source=src,
            note=note,
        )

    def pct(k, code, label):
        put(k, code, label, "percent", "ratio", 1)

    for k, code, label in [
        ("gdp_nominal", "NY.GDP.MKTP.CD", "GDP"),
        ("gni", "NY.GNP.MKTP.CD", "Gross national income"),
        ("primary", "NY.GSR.NFCY.CD", "Net primary income from abroad"),
        ("private_consumption", "NE.CON.PRVT.CD", "Households and nonprofits"),
        ("government_consumption", "NE.CON.GOVT.CD", "Government consumption"),
        ("investment", "NE.GDI.FTOT.CD", "Fixed capital formation"),
        ("agriculture", "NV.AGR.TOTL.CD", "Agriculture, forestry and fishing"),
        ("industry", "NV.IND.TOTL.CD", "Industry and construction"),
        ("services", "NV.SRV.TOTL.CD", "Services"),
        ("manufacturing", "NV.IND.MANF.CD", "Manufacturing"),
        ("exports", "BX.GSR.GNFS.CD", "Exports of goods and services"),
        ("imports", "BM.GSR.GNFS.CD", "Imports of goods and services"),
        ("x_services", "BX.GSR.NFSV.CD", "Services sold abroad"),
        ("m_services", "BM.GSR.NFSV.CD", "Services bought abroad"),
        ("x_goods", "TX.VAL.MRCH.CD.WT", "Merchandise exports"),
        ("m_goods", "TM.VAL.MRCH.CD.WT", "Merchandise imports"),
        ("sent", "BM.TRF.PWKR.CD.DT", "Personal remittances sent"),
        ("received", "BX.TRF.PWKR.CD.DT", "Personal remittances received"),
        ("inward", "BX.KLT.DINV.CD.WD", "Direct investment inflows, net"),
        ("outward", "BM.KLT.DINV.CD.WD", "Direct investment outflows, net"),
    ]:
        put(k, code, label, measure="balance" if k == "primary" else "flow")
    for k, code, label in [
        ("credit", "FD.AST.PRVT.GD.ZS", "Private credit by banks / GDP"),
        ("money", "FM.LBL.BMNY.GD.ZS", "Broad money / GDP"),
        ("inflation", "FP.CPI.TOTL.ZG", "Consumer price inflation"),
        ("growth", "NY.GDP.MKTP.KD.ZG", "Real GDP growth"),
        ("unemployment", "SL.UEM.TOTL.ZS", "Unemployment"),
        ("fuel", "TX.VAL.FUEL.ZS.UN", "Fuel share of goods exports"),
        ("food", "TX.VAL.FOOD.ZS.UN", "Food share of goods exports"),
        ("manufactures", "TX.VAL.MANF.ZS.UN", "Manufactures share of goods exports"),
        ("debt", "GGXWDG_NGDP", "Gross public debt / GDP"),
        ("revenue", "GGR_G01_GDP_PT", "Government revenue / GDP"),
        ("spending", "G_X_G01_GDP_PT", "Government spending / GDP"),
    ]:
        pct(k, code, label)
    put("population", "SP.POP.TOTL", "Population", "persons_millions", "other", 1e6)
    put("workers", "SL.TLF.TOTL.IN", "Labour force", "persons_millions", "other", 1e6)
    put("current", "BCA", "Current account balance", "USD_bn", "balance", 1)
    if i == "TWN":
        rate = 32.1064
        rateurl = "https://fred.stlouisfed.org/data/AEXTAUS"
        basis = "Federal Reserve annual exchange rate for 2024"
        put("gdp_nominal", "NGDPD", "GDP", "USD_bn", "flow", 1)
        put("population", "LP", "Population", "persons_millions", "other", 1)
        for k, c, l in [
            ("growth", "NGDP_RPCH", "Real GDP growth"),
            ("unemployment", "LUR", "Unemployment"),
            ("inflation", "PCPIPCH", "Consumer price inflation"),
        ]:
            pct(k, c, l)
        for k, v, l in [
            ("x_goods", 475, "Merchandise exports"),
            ("m_goods", 394.4, "Merchandise imports"),
        ]:
            f[k] = dict(
                value=v,
                label=l,
                period=year,
                unit="USD_bn",
                measure="flow",
                source="Taiwan Ministry of Finance · Annual External Trade Report 2024, p. 1",
                url="https://service.mof.gov.tw/public/Data/statistic/bulletin/114/2024%E8%8B%B1%E6%96%87%E5%88%86%E6%9E%90.pdf#page=1",
            )
            raw[k] = f[k]
    else:
        local = D["NY.GDP.MKTP.CN"][i][year]
        rate = local / D["NY.GDP.MKTP.CD"][i][year]
        rateurl = jobs["NY.GDP.MKTP.CN"]
        basis = "World Bank 2024 GDP in local currency divided by GDP in US dollars, an implied conversion rate"
        raw["NY.GDP.MKTP.CN"] = dict(value=local, url=rateurl)
    for key, source, label in [
        ("general_government_total_revenue", "revenue", "Government revenue"),
        ("general_government_total_expenditure", "spending", "Government expenditure"),
    ]:
        put(key, "NGDPD", label, scale=1)
        f[key].update(
            value=f[key]["value"] * f[source]["value"] / 100,
            derived=True,
            tier="estimate",
            note="IMF WEO GDP × Fiscal Monitor "
            + source
            + " as a share of GDP. "
            + f[source]["url"],
        )
    bal = (
        f["general_government_total_revenue"]["value"]
        - f["general_government_total_expenditure"]["value"]
    )
    for key, v, l in [
        ("government_net_lending", bal, "Net lending (+) or borrowing (−)"),
        (
            "general_government_surplus" if bal >= 0 else "general_government_deficit",
            abs(bal),
            "Surplus" if bal >= 0 else "Deficit",
        ),
    ]:
        f[key] = dict(
            f["general_government_total_revenue"],
            value=v,
            label=l,
            measure="balance",
            note="Derived government revenue less expenditure, shown as an absolute amount for surplus or deficit. Inputs use IMF fiscal ratios and IMF GDP.",
        )
    caveats = [
        "2024 comparison edition. Fiscal values are estimates using IMF GDP and Fiscal Monitor ratios. IMF and World Bank revisions and accounting periods can differ. Fiscal years may differ from calendar years.",
        "Bank credit is a position relative to GDP. Merchandise totals use trade statistics and cannot be added to balance-of-payments services to reconstruct total exports. Manufacturing is part of industry.",
        "Missing observations are omitted. The accounts do not identify all counterparties, so no bilateral sector flows are inferred from national totals.",
    ]
    if i == "ARE":
        caveats.append(
            "World Bank and IMF GDP differ. The headline uses the World Bank series for consistency with other maps. No expenditure split was available in the selected WDI series."
        )
    if i == "TWN":
        caveats.append(
            "Taiwan uses IMF accounts and national customs data. The map has no domestic banking series or detailed industry breakdown."
        )
    extensions = deepen(s, i, f, raw)
    save(
        Path("research") / (s + "-data-2024.json"),
        dict(country=t, iso=i, period=year, observations=raw, caveats=caveats),
    )
    save(
        data / "datasets" / (s + "-2024.json"),
        dict(
            year=2024,
            currency=dict(code=cur, name=cur, symbol="€" if cur == "EUR" else cur),
            usdRate=rate,
            usdRateSource=basis + " · " + rateurl,
            usdRateBasis=basis,
            figures=f,
            caveats=caveats,
        ),
    )
    nodes = []
    edges = []
    groups = []

    def fmt(k):
        return "{" + k + "}"

    def sector(id, title, icon, x, y, keys, summary, tone):
        stats = [dict(label=f[k]["label"], value=fmt(k)) for k in keys if k in f]
        nodes.append(
            dict(
                id=id,
                title=title,
                icon=icon,
                x=x,
                y=y,
                tone=tone,
                summary=summary,
                stats=stats,
                **(dict(value=stats[0]["value"]) if stats else {}),
            )
        )

    sector(
        "government",
        "Government",
        "landmark",
        700,
        0,
        [
            "government_net_lending",
            "general_government_total_revenue",
            "general_government_total_expenditure",
            "debt",
        ],
        "Estimated balance · revenue {revenue} and spending {spending} of IMF GDP",
        "accent",
    )
    sector(
        "households",
        "Households",
        "users",
        0,
        420,
        [
            "population",
            "workers",
            "unemployment",
            "inflation",
            "private_consumption",
            "sent",
            "received",
        ],
        "Residents · consumer prices changed by {inflation}",
        "medium",
    )
    sector(
        "businesses",
        "Domestic output",
        "factory",
        1400,
        420,
        ["gdp_nominal", "growth", "investment", "industry", "services", "agriculture"],
        "Economy-wide GDP · real growth {growth}",
        "strong",
    )
    sector(
        "banks",
        "Money and credit",
        "vault",
        700,
        860,
        ["credit", "money"],
        "Bank credit to the private sector relative to GDP"
        if "credit" in f
        else "Bank lending is unavailable in this edition.",
        "soft",
    )
    sector(
        "rest-of-world",
        "Rest of the world",
        "globe",
        1400,
        860,
        ["current", "exports", "imports", "primary", "inward", "outward"],
        "Current account balance · merchandise exports {x_goods}",
        "accent",
    )

    def group(id, title, side, tone, keys, anchor):
        keys = [k for k in keys if k in f]
        if not keys:
            return
        groups.append(
            dict(
                id=id,
                title=title,
                tone=tone,
                layout=dict(side=side, cols=min(3, len(keys))),
            )
        )
        for k in keys:
            nodes.append(
                dict(
                    id="item-" + k.replace("_", "-"),
                    title=f[k]["label"],
                    summary=f[k]["note"].split(" http")[0]
                    if "note" in f[k]
                    else f[k]["source"],
                    variant="item",
                    group=id,
                    tone=tone,
                    value=fmt(k),
                    body=[f[k]["label"] + " · " + f[k]["period"] + " · " + fmt(k)],
                )
            )
        edges.append({"from": anchor, "to": id, "kind": "detail"})

    group(
        "budget",
        "Public finances",
        "top",
        "accent",
        [
            "revenue",
            "spending",
            "debt",
            "general_government_surplus",
            "general_government_deficit",
            "government_consumption",
        ],
        "government",
    )
    group(
        "people",
        "Residents and income",
        "left",
        "medium",
        [
            "gni",
            "primary",
            "private_consumption",
            "inflation",
            "unemployment",
            "workers",
            "sent",
            "received",
        ],
        "households",
    )
    group(
        "production",
        "Production and investment",
        "right",
        "strong",
        [
            "agriculture",
            "industry",
            "manufacturing",
            "services",
            "investment",
            "growth",
            "inward",
            "outward",
        ],
        "businesses",
    )
    group(
        "exports",
        "Exports",
        "bottom",
        "accent",
        ["x_goods", "x_services", "fuel", "food", "manufactures"],
        "rest-of-world",
    )
    group(
        "imports",
        "Imports",
        "bottom",
        "soft",
        ["m_goods", "m_services"],
        "rest-of-world",
    )
    # The money flows between the five sectors that the indicators support (all in current US dollars).
    def has(*keys):
        return all(k in f and f[k].get("value") is not None for k in keys)

    if has("private_consumption"):
        edges.append({"id": "spend", "from": "households:right@0.3", "to": "businesses:left@0.3",
                      "value": "private_consumption", "label": "spending {private_consumption}"})
    if has("government_consumption"):
        edges.append({"id": "gov-buys", "from": "government:right@0.65", "to": "businesses:top@0.25",
                      "value": "government_consumption", "label": "government consumption {government_consumption}"})
    if has("general_government_total_revenue"):
        edges.append({"id": "revenue", "from": "businesses:top@0.75", "to": "government:right@0.3",
                      "value": "general_government_total_revenue", "label": "government revenue {general_government_total_revenue}"})
    if has("exports", "imports"):
        edges.append({"id": "trade", "from": "businesses:bottom@0.5", "to": "rest-of-world:top@0.55", "both": True,
                      "value": "exports", "valueBack": "imports", "label": ["exports {exports}", "imports {imports}"]})
    if "sent" in f and f["sent"]["value"] > 0:
        edges.append(
            dict(
                id="remit",
                to="rest-of-world:top@0.15",
                value="sent",
                label=["remittances {sent}"],
                **{"from": "households:right@0.8"},
            )
        )
    if "received" in f and f["received"]["value"] > 0:
        if edges[-1].get("id") == "remit":
            edges[-1].update(both=True, valueBack="received")
            edges[-1]["label"].append("received {received}")
        else:
            edges.append(
                {
                    "from": "rest-of-world",
                    "to": "households",
                    "value": "received",
                    "label": "remittances {received}",
                }
            )
    for gid, title, side, tone, keys in extensions:
        group(
            gid,
            title,
            side,
            tone,
            keys,
            {
                "top": "government",
                "bottom": "banks",
                "left": "households",
                "right": "businesses",
            }[side],
        )
        edges.pop()  # Adjacent breakdowns need no implied counterparty.
    choices = ["industry", "services", "agriculture"]
    lead = max(choices, key=lambda k: f.get(k, {}).get("value", 0))
    stop = "item-" + lead if lead in f else "businesses"
    tour = dict(title=tour_title(f), nodes=[stop, "item-x-goods", "households"])
    p = data / "canvases" / (s + ".json")
    save(
        p,
        dict(
            slug=s,
            title=t,
            dataset=s + "-2024",
            caption="2024 · GDP {gdp_nominal}",
            description=f"Explore {t} in 2024 through output, population, government finances and international trade.",
            tour=tour,
            nodes=nodes,
            groups=groups,
            edges=edges,
            about=dict(
                intro=[
                    "A 2024 overview of "
                    + t
                    + ". Open each measure for the source and definition."
                ],
                sources=[
                    dict(name=f[k]["source"], url=f[k]["url"])
                    for k in ["gdp_nominal", "revenue", "x_goods"]
                ],
            ),
        ),
    )
    subprocess.run(
        [sys.executable, "scripts/layout_groups.py", str(p)],
        check=True,
        stdout=subprocess.DEVNULL,
    )


for item, cur in zip(new, currencies, strict=True):
    generate(*item, cur)


def tour_title(f):
    """A tour title stated by the data: the largest branch's share of GDP, then the largest goods-export category."""
    gdp = f.get("gdp_nominal", {}).get("value")
    parts = []
    lead = max(["industry", "services", "agriculture"], key=lambda k: f.get(k, {}).get("value") or 0)
    if gdp and f.get(lead, {}).get("value"):
        parts.append(f"{f[lead]['label']} {round(f[lead]['value'] / gdp * 100)}% of GDP")
    cats = [(k, f[k]["value"]) for k in ("fuel", "food", "manufactures") if f.get(k, {}).get("value") is not None]
    if cats:
        k, v = max(cats, key=lambda kv: kv[1])
        parts.append(f"{k} {round(v)}% of goods exports")
    elif gdp and f.get("exports", {}).get("value"):
        parts.append(f"exports {round(f['exports']['value'] / gdp * 100)}% of GDP")
    return " · ".join(parts) or "GDP, trade and residents"
