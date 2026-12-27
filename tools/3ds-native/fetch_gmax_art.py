#!/usr/bin/env python3
"""Get the 208 Gigantamax sheets for the build, exactly as the Web release does: from the pinned origin, into a folder that is
never committed, and only when size and SHA-256 match data/gmax-art-v1.json. PKMSVV_GMAX_CACHE may name a local game folder
(the one that holds assets/pokemon) to read them from instead of the network.
Usage: fetch_gmax_art.py <out dir>"""
import hashlib, json, os, sys, time, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

man = json.loads((Path(__file__).resolve().parent / 'data/gmax-art-v1.json').read_text(encoding='utf8'))
out, cache = Path(sys.argv[1]), os.environ.get('PKMSVV_GMAX_CACHE', '')

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k): return None
opener = urllib.request.build_opener(NoRedirect)

def get(f):
    if cache:
        return (Path(cache) / f['path'].lstrip('/')).read_bytes()
    req = urllib.request.Request(man['origin'] + f['path'], headers={'User-Agent': 'Mozilla/5.0 (compatible; asset-fetch)'})
    for attempt in range(1, 5):
        try:
            with opener.open(req, timeout=20) as r:
                return r.read(f['bytes'] + 1)
        except urllib.error.HTTPError as e:
            if e.code not in (429, 502, 503, 504) or attempt == 4:
                raise
        except OSError:
            if attempt == 4:
                raise
        time.sleep(attempt * 1.5)

def one(f):
    b = get(f)
    if len(b) != f['bytes'] or hashlib.sha256(b).hexdigest() != f['sha256']:
        raise SystemExit('G-Max sheet changed: ' + f['path'])
    p = out / f['file']
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_bytes(b)

files = [f for form in man['forms'] for f in form['files']]
with ThreadPoolExecutor(4) as ex:
    list(ex.map(one, files))
(out / 'manifest.json').write_text(json.dumps(man), encoding='utf8')
print('PKMSVV_GMAX_ART_PASS files=%d source=%s' % (len(files), 'local copy' if cache else man['origin']))
