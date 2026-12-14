import csv, json, numpy as np, os
from pathlib import Path
import subprocess

root = Path.cwd()
os.chdir(os.environ["ECONOMY_CACHE"])
urls = {
    "ATinput": "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/naio_10_fcp_ii4?time=2024&c_dest=AT&unit=MIO_EUR",
    "AToutput": "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/naio_10_fcp_ii4?time=2024&c_orig=AT&unit=MIO_EUR",
    "ATrate": "https://data-api.ecb.europa.eu/service/data/MIR/M.AT.B.A2C.A.R.A.2250.EUR.N?startPeriod=2025-01&endPeriod=2025-12&format=csvdata",
    "ATbalance": "https://data-api.ecb.europa.eu/service/data/BSI/M.AT.N.A.A22.A.1.U2.2250.Z01.E?startPeriod=2025-01&endPeriod=2025-12&format=csvdata",
    "ATloans": "https://data-api.ecb.europa.eu/service/data/MIR/M.AT.B.A2C.A.B.A.2250.EUR.N?startPeriod=2025-01&endPeriod=2025-12&format=csvdata",
    "BEinput": "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/naio_10_fcp_ii4?time=2024&c_dest=BE&unit=MIO_EUR",
    "BEoutput": "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/naio_10_fcp_ii4?time=2024&c_orig=BE&unit=MIO_EUR",
    "BErate": "https://data-api.ecb.europa.eu/service/data/MIR/M.BE.B.A2C.A.R.A.2250.EUR.N?startPeriod=2025-01&endPeriod=2025-12&format=csvdata",
    "BEbalance": "https://data-api.ecb.europa.eu/service/data/BSI/M.BE.N.A.A22.A.1.U2.2250.Z01.E?startPeriod=2025-01&endPeriod=2025-12&format=csvdata",
    "BEloans": "https://data-api.ecb.europa.eu/service/data/MIR/M.BE.B.A2C.A.B.A.2250.EUR.N?startPeriod=2025-01&endPeriod=2025-12&format=csvdata",
    "FIinput": "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/naio_10_fcp_ii4?time=2024&c_dest=FI&unit=MIO_EUR",
    "FIoutput": "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/naio_10_fcp_ii4?time=2024&c_orig=FI&unit=MIO_EUR",
    "FIrate": "https://data-api.ecb.europa.eu/service/data/MIR/M.FI.B.A2C.A.R.A.2250.EUR.N?startPeriod=2025-01&endPeriod=2025-12&format=csvdata",
    "FIbalance": "https://data-api.ecb.europa.eu/service/data/BSI/M.FI.N.A.A22.A.1.U2.2250.Z01.E?startPeriod=2025-01&endPeriod=2025-12&format=csvdata",
    "FIloans": "https://data-api.ecb.europa.eu/service/data/MIR/M.FI.B.A2C.A.B.A.2250.EUR.N?startPeriod=2025-01&endPeriod=2025-12&format=csvdata",
}
urls["tax"] = (
    "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/gov_10a_taxag?time=2025&unit=MIO_EUR&sector=S13"
)
urls["ain"] = (
    "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/isoc_eb_ain2?time=2025&indic_is=E_AI_TANY&size_emp=GE10&unit=PC_ENT"
)
for key, url in urls.items():
    if not Path(key).exists():
        subprocess.run(["curl", "-fsSL", "--retry", "3", url, "-o", key], check=True)


def save(p, o):
    p.write_text(json.dumps(o, indent=2, ensure_ascii=False) + "\n")


def read(file, **keys):
    x = json.load(open(file))
    pos = 0
    for k, n in zip(x["id"], x["size"]):
        pos = pos * n + (
            x["dimension"][k]["category"]["index"][keys[k]] if n > 1 else 0
        )
    return x["value"][str(pos)]


for g, s in [("AT", "austria"), ("BE", "belgium"), ("FI", "finland")]:
    cp = root / f"src/data/canvases/{s}.json"
    dp = root / f"src/data/datasets/{s}-2025.json"
    c = json.load(open(cp))
    ds = json.load(open(dp))
    f = ds["figures"]
    nodes = {x["id"]: x for x in c["nodes"]}

    def put(k, v, l, file, note, unit="percent", period="2025", **kw):
        f[k] = dict(
            label=l,
            value=v,
            unit=unit,
            period=period,
            url=urls[file],
            source=(
                "Eurostat"
                if file in ["tax", "ain"]
                else "Eurostat FIGARO"
                if period == "2024"
                else "ECB"
            )
            + " · "
            + urls[file].split("?")[0].split("/")[-1],
            note=note,
            **kw,
        )

    def stat(id, k):
        if any(r["value"] == "{" + k + "}" for r in nodes[id]["stats"]):
            return
        nodes[id]["stats"].append(dict(label=f[k]["label"], value="{" + k + "}"))

    for name, key, l in [
        ("rate", "mortgage_rate", "New house purchase rate · December"),
        ("loans", "mortgage_new", "House purchase business · 2025"),
        ("balance", "mortgage_stock", "Housing loans outstanding · December"),
    ]:
        rows = list(csv.DictReader(open(g + name)))
        assert [x["TIME_PERIOD"] for x in rows] == [
            f"2025-{j:02d}" for j in range(1, 13)
        ]
        val = (
            float(rows[-1]["OBS_VALUE"])
            if name != "loans"
            else sum(float(r["OBS_VALUE"]) for r in rows)
        )
        put(
            key,
            val if name == "rate" else val / 1000,
            l,
            g + name,
            rows[-1]["TITLE_COMPL"]
            + (
                ". Sum of monthly new business including renegotiations, million euros divided by 1,000."
                if name == "loans"
                else ". December observation."
                + (" Million euros divided by 1,000." if name == "balance" else "")
            ),
            unit="percent" if name == "rate" else "LCU_bn",
            measure={"rate": "ratio", "loans": "flow", "balance": "stock"}[name],
            derived=name != "rate",
        )
        stat("h-mortgaged", key)
        stat("banks", key)
    nodes["h-mortgaged"]["body"] = [
        "Lenders recorded {mortgage_new} of new housing business, including renegotiations. The December rate was {mortgage_rate}. The year-end balance of {mortgage_stock} covers euro-area households and nonprofits borrowing from these institutions. It uses a different perimeter from resident household debt."
    ]
    d = json.load(open(g + "input"))
    e = json.load(open(g + "output"))

    def mat(x):
        a = np.zeros(np.prod(x["size"]))
        for k, v in x["value"].items():
            a[int(k)] = v
        return a.reshape(69, 70, -1)

    a = mat(d)
    b = mat(e)
    orig = d["dimension"]["c_orig"]["category"]["index"]
    dest = e["dimension"]["c_dest"]["category"]["index"]
    dom = a[:, :, orig[g]]
    out = b[:, :64, :].sum(axis=(0, 2))
    assert np.allclose(out, a[:64, :, :].sum(axis=(1, 2))) and np.allclose(
        dom, b[:, :, dest[g]]
    )
    coefs = a.sum(axis=2)
    foreign = coefs[:, :64] - dom[:, :64]
    inv = np.linalg.inv(np.eye(64) - dom[:64, :64].T / np.where(out, out, 1))
    note = (
        "2024 FIGARO. For €1 of demand, multiply the domestic Leontief inverse by domestic final demand. Weight resulting output by imported inputs, gross value added or compensation per unit of output. Include direct imports. Industry shocks use domestic output weights. Supply table "
        + urls[g + "output"]
    )

    def effects(id, y, base, imports):
        q = inv @ y / np.where(out, out, 1) / base
        vals = {
            "imports": imports / base + foreign[:64].sum(axis=1) @ q,
            "value": coefs[:64, [64, 65, 67]].sum(axis=1) @ q,
            "labour": coefs[:64, 65] @ q,
        }
        assert 0 < vals["value"] < 1 and 0 < vals["imports"] < 1
        nodes[id]["effects"] = []
        nodes[id]["effectsNote"] = (
            "Per euro of demand in 2024, including supplier effects. Compensation is included in value added. Product taxes and subsidies can leave a gap."
        )
        for k, label in [
            ("imports", "Import content"),
            ("value", "Domestic value added"),
            ("labour", "Employee compensation"),
        ]:
            key = "io_" + id.replace("-", "_") + "_" + k
            put(
                key,
                100 * vals[k],
                label + " · " + nodes[id]["title"],
                g + "input",
                note,
                period="2024",
                derived=True,
            )
            nodes[id]["effects"].append(dict(label=label, value="{" + key + "}"))

    for id, j in [("households", [65, 66]), ("government", [64])]:
        effects(id, dom[j, :64].sum(axis=0), coefs[j, :67].sum(), foreign[j].sum())
    exp = b[:, :64, :].sum(axis=(0, 2)) - dom[:, :64].sum(axis=0)
    effects("rest-of-world", exp, exp.sum(), 0)
    for id, letters in zip(
        [
            "agriculture",
            "industry",
            "construction",
            "trade",
            "tech",
            "finance",
            "realestate",
            "business",
            "public",
            "other",
            "manufacturing",
        ],
        ["A", "BCDE", "F", "GHI", "J", "K", "L", "MN", "OPQ", "RSTU", "C"],
    ):
        y = out * np.array(
            [
                k[0] in letters
                for k in list(d["dimension"]["ind_ava"]["category"]["index"])[:64]
            ]
        )
        effects("i-" + id, y, y.sum(), 0)
    for k, code, l in [
        ("personal_tax", "D51A_C1", "Individual income taxes including holding gains"),
        ("profit_tax", "D51B_C2", "Corporate income taxes including holding gains"),
    ]:
        put(
            k,
            read("tax", geo=g, na_item=code) / 1000,
            l,
            "tax",
            g + " " + code + ", million euros divided by 1,000.",
            unit="LCU_bn",
            derived=True,
            measure="flow",
        )
        stat("government", k)
    f["non_compensation"] = dict(
        f["va_total"],
        label="Value added less employee compensation",
        value=f["va_total"]["value"] - f["compensation"]["value"],
        derived=True,
        note="Total gross value added less employee compensation. Includes mixed income and production taxes. Used only as a proxy in the simulation.",
        tier="estimate",
    )
    steps = []
    sectors = []
    overlays = {}
    for id, code in [("construction", "F"), ("tech", "J")]:
        k = "ai_" + id
        node = "i-" + id
        put(
            k,
            read("ain", geo=g, nace_r2=code),
            "Enterprises using AI · " + nodes[node]["title"],
            "ain",
            g
            + " · NACE "
            + code
            + ", enterprises with ten or more persons employed. This is an enterprise share, not an employment or value added share.",
        )
        overlays[node] = dict(bar=k, barText="{" + k + "} of firms use AI")
        steps.append(
            dict(
                id=id,
                title=nodes[node]["title"],
                focus=[node],
                body=[
                    "{"
                    + k
                    + "} of surveyed enterprises used AI. The whole sector produced {va_"
                    + id
                    + "} in value added."
                ],
            )
        )
        sectors.append(dict(node=node, va="va_" + id, wagebill="pay_" + id, exposure=k))
    c["lenses"] = [
        dict(
            id="ai",
            button="AI scenario",
            buttonShort="AI",
            title="AI adoption in two industries",
            intro=[
                "Eurostat measures adoption among enterprises with ten or more people employed. The slider tests a hypothetical gain in construction and information and communication only."
            ],
            highlight=dict(nodes=list(overlays)),
            steps=steps,
            overlays=overlays,
            scenario=dict(
                title="If adopting firms increase output",
                label="Output gain at adopters",
                max=5,
                step=0.25,
                body=[
                    "Assume adopters account for the same share of sector output as their share of surveyed enterprises. This strong assumption ignores firm size and smaller firms."
                ],
                sectors=sectors,
                incomeTaxRate=["personal_tax", "compensation"],
                corporateTaxRate=["profit_tax", "non_compensation"],
                importContent="io_i_tech_imports",
                domesticValueAdded="io_i_tech_value",
                targets=dict(
                    wages="households",
                    profits="businesses",
                    tax="government",
                    imports="rest-of-world",
                ),
                note="Illustration only. Wage shares split the gain. Tax proxies divide personal taxes by compensation and corporate taxes by remaining value added. Imports use 2024 information and communication input ratios for both industries.",
            ),
        )
    ]
    save(cp, c)
    save(dp, ds)
    save(
        root / f"research/{s}-data-extension.json",
        {k: v for k, v in f.items() if k.startswith(("mortgage_", "io_", "ai_"))},
    )
