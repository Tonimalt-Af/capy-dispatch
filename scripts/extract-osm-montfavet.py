#!/usr/bin/env python3
"""Montfavet extract for the map (map v3, the tender zone), run by hand, rarely; same output shape as extract-osm-ext.py.
Input: a Geofabrik extract (provence-alpes-cote-d-azur-latest.osm.pbf, ODbL, (c) les contributeurs d'OpenStreetMap).
Output: data/osm-montfavet.json — between the old east edge of the map (4.836) and Montfavet: the main roads everywhere
(trunk → tertiary, so the vans can drive there), and around the village (R metres from the Marché de Montfavet, OSM node):
the small streets, the real postal addresses (addr:housenumber + addr:street), water, parks, rail and place names.
Usage: python3 scripts/extract-osm-montfavet.py paca.osm.pbf  (needs `pip install osmium`)"""
import sys, json, datetime, re, math, osmium
S, W, N, E = 43.914, 4.836, 43.9575, 4.889
C = (43.9355801, 4.8713265)  # Marché de Montfavet (OSM, amenity=marketplace): the village centre
R = 1300  # metres
MAIN = re.compile(r'^(trunk|primary|secondary|tertiary|primary_link|secondary_link|tertiary_link)$')
SMALL = re.compile(r'^(unclassified|residential|living_street|pedestrian)$')
inb = lambda lat, lon: S <= lat <= N and W <= lon <= E
near = lambda lat, lon: math.hypot((lat - C[0]) * 110574, (lon - C[1]) * 111320 * math.cos(math.radians(C[0]))) <= R
M = 0.01
class Nodes(osmium.SimpleHandler):
    def __init__(s): super().__init__(); s.loc = {}; s.out = []
    def node(s, n):
        lat, lon = n.location.lat, n.location.lon
        if not (S - M <= lat <= N + M and W - M <= lon <= E + M): return
        s.loc[n.id] = (round(lat, 7), round(lon, 7))
        if inb(lat, lon) and len(n.tags):
            t = dict(n.tags)
            if ('addr:housenumber' in t and 'addr:street' in t and near(lat, lon)) or 'place' in t:
                s.out.append({'type': 'node', 'id': n.id, 'lat': round(lat, 7), 'lon': round(lon, 7), 'tags': {k: v for k, v in t.items() if k.startswith('addr:') or k in ('name', 'place')}})
class Ways(osmium.SimpleHandler):
    def __init__(s, loc, out): super().__init__(); s.loc = loc; s.out = out
    def way(s, w):
        t = dict(w.tags); hw = t.get('highway', '')
        refs = [n.ref for n in w.nodes]; pts = [(r, s.loc[r]) for r in refs if r in s.loc]
        if len(pts) < 2 or not any(inb(*p) for _, p in pts): return
        close = any(near(*p) for _, p in pts)
        addr = 'addr:housenumber' in t and 'addr:street' in t and not hw
        want = MAIN.match(hw) or (close and (SMALL.match(hw) or addr or t.get('leisure') in ('park', 'garden') or t.get('landuse') == 'cemetery')) or t.get('natural') == 'water' or t.get('railway') == 'rail' or t.get('waterway') == 'canal'
        if not want: return
        keep = {k: v for k, v in t.items() if k in ('highway', 'name', 'natural', 'leisure', 'railway', 'waterway', 'area', 'oneway', 'bridge', 'tunnel', 'building', 'amenity') or k.startswith('addr:')}
        e = {'type': 'way', 'id': w.id, 'tags': keep, 'nodes': [r for r, _ in pts], 'geometry': [{'lat': p[0], 'lon': p[1]} for _, p in pts]}
        if addr:
            e['center'] = {'lat': sum(p[0] for _, p in pts) / len(pts), 'lon': sum(p[1] for _, p in pts) / len(pts)}
            if not near(e['center']['lat'], e['center']['lon']): return
        s.out.append(e)
a = Nodes(); a.apply_file(sys.argv[1]); b = Ways(a.loc, a.out); b.apply_file(sys.argv[1])
json.dump({'fetched': datetime.date.today().isoformat(), 'source': 'Geofabrik ' + sys.argv[1].split('/')[-1], 'bbox': f'{S},{W},{N},{E}', 'centre': 'Marché de Montfavet (OSM amenity=marketplace) 43.9355801,4.8713265', 'radius_m': R, 'licence': 'ODbL 1.0 — © les contributeurs d\u2019OpenStreetMap — https://www.openstreetmap.org/copyright', 'elements': a.out}, open('data/osm-montfavet.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(a.out), 'elements', sum(1 for e in a.out if 'addr:housenumber' in e.get('tags', {})), 'addresses')
