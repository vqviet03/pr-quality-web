#!/usr/bin/env python3
"""Merge a namespace into messages/vi.json and en.json. Input JSON: {"key": ["vi", "en"], "nested": {...}}."""
import json, sys, pathlib
root = pathlib.Path(__file__).resolve().parent.parent / 'packages/i18n/src/messages'
ns, src = sys.argv[1], json.load(open(sys.argv[2]))
def split(d, i):
    return {k: (split(v, i) if isinstance(v, dict) else v[i]) for k, v in d.items()}
for i, lang in enumerate(['vi', 'en']):
    p = root / f'{lang}.json'
    data = json.loads(p.read_text()) if p.exists() else {}
    data[ns] = split(src, i)
    p.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')
print(f'{ns}: {len(src)} keys')
