"""Lay out the item cards inside each group of a canvas config and place the groups around the core diagram.

Usage: python3 scripts/layout_groups.py src/data/canvases/israel.json
Card order inside a group follows the order of the nodes in the file (except where ORDER overrides it).
"""
import json, sys

W, H, GAP, PADX, TOP, PADB = 300, 196, 24, 32, 100, 32   # card size, gap, group padding
COLS = {'budget': 4, 'industries': 2, 'exports': 5, 'imports': 5, 'spending': 3, 'mortgages': 2}
ORDER = {
    'exports': ['x-hightech-services', 'x-electronics', 'x-chemicals', 'x-defense', 'x-diamonds', 'x-services', 'x-goods', 'x-tourism'],
    'imports': ['m-consumer', 'm-raw', 'm-investment', 'm-fuel', 'm-defense', 'm-goods', 'm-services', 'm-diamonds'],
}
MARGIN = 180  # space between the core diagram and a group

path = sys.argv[1]
c = json.load(open(path))
nodes = {n['id']: n for n in c['nodes']}
groups = {g['id']: g for g in c['groups']}
core = [n for n in c['nodes'] if n.get('variant', 'sector') == 'sector']
cx0 = min(n['x'] for n in core); cx1 = max(n['x'] + n.get('w', 450) for n in core)
cy0 = min(n['y'] for n in core); cy1 = max(n['y'] + n.get('h', 205) for n in core)
mid_x = (cx0 + cx1) / 2; mid_y = (cy0 + cy1) / 2

order = {g: ORDER.get(g) or [n['id'] for n in c['nodes'] if n.get('group') == g] for g in groups}
for g, ids in order.items():
    k = COLS.get(g, 3); r = (len(ids) + k - 1) // k
    groups[g]['w'] = PADX * 2 + k * W + (k - 1) * GAP
    groups[g]['h'] = TOP + r * H + (r - 1) * GAP + PADB

G = groups
G['budget']['x'] = round(mid_x - G['budget']['w'] / 2); G['budget']['y'] = cy0 - MARGIN - G['budget']['h']
G['industries']['x'] = cx1 + MARGIN; G['industries']['y'] = round(mid_y - G['industries']['h'] / 2)
G['spending']['x'] = cx0 - MARGIN - G['spending']['w']; G['spending']['y'] = round(mid_y - G['spending']['h'] / 2)
trade_w = G['exports']['w'] + 48 + G['imports']['w']
right = G['industries']['x'] + G['industries']['w']
G['exports']['x'] = round((cx0 + right) / 2 - trade_w / 2); G['imports']['x'] = G['exports']['x'] + G['exports']['w'] + 48
G['exports']['y'] = G['imports']['y'] = max(cy1 + MARGIN, G['industries']['y'] + G['industries']['h'] + 80)
G['mortgages']['x'] = min(G['exports']['x'], G['spending']['x'] + G['spending']['w']) - 96 - G['mortgages']['w']
G['mortgages']['y'] = G['spending']['y'] + G['spending']['h'] + 96

for g, ids in order.items():
    k = COLS.get(g, 3)
    for i, nid in enumerate(ids):
        r, col = divmod(i, k)
        n = nodes[nid]
        n['x'] = G[g]['x'] + PADX + col * (W + GAP); n['y'] = G[g]['y'] + TOP + r * (H + GAP)
        n['w'] = W; n['h'] = H

json.dump(c, open(path, 'w'), indent=2, ensure_ascii=False)
print({g: (v['x'], v['y'], v['w'], v['h']) for g, v in G.items()})
