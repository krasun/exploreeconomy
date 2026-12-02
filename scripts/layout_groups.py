"""Lay out the item cards inside each group of a canvas config and place the groups around the core diagram.

Usage: python3 scripts/layout_groups.py src/data/canvases/<slug>.json

Each group says where it goes in its "layout": {"side": "top" | "right" | "bottom" | "left", "cols": 3, "order": [...]}.
- top:    one row of groups, centred above the core (the big sector cards).
- right:  the first is centred on the core's middle; later ones stack below it.
- bottom: one row of groups below the core and the right-side groups, centred under them.
- left:   the first is centred on the core's middle; later ones tuck in below it, clear of the bottom row.
Card order inside a group follows "order" if given, else the order of the nodes in the file.
Groups without "layout" and nodes without a group are left where they are.
"""
import json, sys

W, H, GAP, PADX, TOP, PADB = 300, 196, 24, 32, 100, 32   # card size, gap, group padding
MARGIN = 180      # space between the core diagram and a group
ROW_GAP = 48      # between groups side by side
STACK_GAP = 96    # between groups stacked on one side

path = sys.argv[1]
c = json.load(open(path))
nodes = {n['id']: n for n in c['nodes']}
groups = [g for g in c['groups'] if g.get('layout')]
core = [n for n in c['nodes'] if n.get('variant', 'sector') == 'sector' and not n.get('group') and not n.get('lens')]
cx0 = min(n['x'] for n in core); cx1 = max(n['x'] + n.get('w', 470) for n in core)
cy0 = min(n['y'] for n in core); cy1 = max(n['y'] + n.get('h', 220) for n in core)
mid_x = (cx0 + cx1) / 2; mid_y = (cy0 + cy1) / 2

# size every group from its cards
order = {}
for g in groups:
    ids = g['layout'].get('order') or [n['id'] for n in c['nodes'] if n.get('group') == g['id']]
    order[g['id']] = ids
    k = g['layout'].get('cols', 3); r = (len(ids) + k - 1) // k
    g['w'] = PADX * 2 + k * W + (k - 1) * GAP
    g['h'] = TOP + r * H + (r - 1) * GAP + PADB

side = lambda s: [g for g in groups if g['layout']['side'] == s]
top, right, bottom, left = side('top'), side('right'), side('bottom'), side('left')

def row(gs, centre_x, y):
    total = sum(g['w'] for g in gs) + ROW_GAP * (len(gs) - 1)
    x = round(centre_x - total / 2)
    for g in gs:
        g['x'] = x; g['y'] = y; x += g['w'] + ROW_GAP

if top:
    row(top, mid_x, cy0 - MARGIN - max(g['h'] for g in top))
for i, g in enumerate(right):
    g['x'] = cx1 + MARGIN
    g['y'] = round(mid_y - g['h'] / 2) if i == 0 else right[i - 1]['y'] + right[i - 1]['h'] + STACK_GAP
if bottom:
    right_edge = max([g['x'] + g['w'] for g in right] or [cx1])
    below = max([cy1 + MARGIN] + [g['y'] + g['h'] + 80 for g in right])
    row(bottom, (cx0 + right_edge) / 2, below)
for i, g in enumerate(left):
    if i == 0:
        g['x'] = cx0 - MARGIN - g['w']; g['y'] = round(mid_y - g['h'] / 2)
    else:
        prev = left[i - 1]
        edge = min([prev['x'] + prev['w']] + [b['x'] for b in bottom[:1]])
        g['x'] = edge - STACK_GAP - g['w']; g['y'] = prev['y'] + prev['h'] + STACK_GAP

for g in groups:
    k = g['layout'].get('cols', 3)
    for i, nid in enumerate(order[g['id']]):
        r, col = divmod(i, k)
        n = nodes[nid]
        n['x'] = g['x'] + PADX + col * (W + GAP); n['y'] = g['y'] + TOP + r * (H + GAP)
        n['w'] = W; n['h'] = H

json.dump(c, open(path, 'w'), indent=2, ensure_ascii=False)
open(path, 'a').write('\n')
print({g['id']: (g['x'], g['y'], g['w'], g['h']) for g in groups})
