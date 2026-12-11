#!/usr/bin/env python3
"""Sinh sw.js với danh sách file cần lưu offline và mã phiên bản theo nội dung.
Chạy mỗi khi sửa file: python3 -I tools/build_sw.py ."""
import hashlib, json, os, sys
root = sys.argv[1] if len(sys.argv) > 1 else '.'
skip_dirs = {'tools', 'pdf', '.git', 'docs', 'test'}
files = []
for d, dirs, fs in os.walk(root):
    dirs[:] = [x for x in dirs if x not in skip_dirs and not x.startswith('.')]
    for f in fs:
        rel = os.path.relpath(os.path.join(d, f), root).replace(os.sep, '/')
        if rel in ('sw.js',) or rel.endswith(('.md', '.zip', '.py')) or rel.startswith('icons/splash-') or f.startswith('.'):
            continue
        files.append(rel)
files.sort()
h = hashlib.sha256()
for f in files:
    h.update(f.encode()); h.update(open(os.path.join(root, f), 'rb').read())
version = '0.1.0-' + h.hexdigest()[:10]
tpl = open(os.path.join(root, 'tools', 'sw.template.js'), encoding='utf-8').read()
out = tpl.replace('__VERSION__', version).replace('__PRECACHE__', json.dumps(['./'] + files, ensure_ascii=False, indent=1))
open(os.path.join(root, 'sw.js'), 'w', encoding='utf-8').write(out)
print('sw.js', version, len(files), 'files')
