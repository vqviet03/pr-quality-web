#!/usr/bin/env python3
"""Lists hard-coded Vietnamese UI strings (outside comments) in TS/TSX sources. Exit 1 if any."""
import re, sys, pathlib
VI = re.compile(r"[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹĂÂĐÊÔƠƯ]|[àáèéìíòóùúýÀÁÈÉÌÍÒÓÙÚ]")
ALLOW = ('Tiếng Việt',)
hits = 0
for f in sorted(pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.').rglob('*.ts*')):
    if 'node_modules' in f.parts or f.suffix not in ('.ts', '.tsx'): continue
    for n, line in enumerate(f.read_text().splitlines(), 1):
        code = re.sub(r"//.*$", "", line)
        if code.strip().startswith(('*', '/*', '/**')): continue
        code = re.sub(r"/\*.*?\*/", "", code)
        if VI.search(code) and not any(a in code for a in ALLOW):
            hits += 1; print(f"{f}:{n}: {line.strip()[:140]}")
sys.exit(1 if hits else 0)
