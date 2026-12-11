#!/usr/bin/env python3
"""Xuất PDF Kỹ thuật + Quy trình cho mọi hồ sơ cây từ bản in của app.
Cần: pip install playwright; trình duyệt Chrome. Chạy máy chủ tĩnh ở thư mục app trước:
    python3 -m http.server 8765
    python3 tools/build_pdf.py http://localhost:8765/index.html pdf [LET-ROM-001 ...]
"""
import asyncio, json, sys, os, urllib.request
from playwright.async_api import async_playwright
async def main(base, out, ids):
    os.makedirs(out, exist_ok=True)
    if not ids:
        idx = json.load(urllib.request.urlopen(base.rsplit('/', 1)[0] + '/data/crops/index.json'))
        ids = [c['variety_id'] for c in idx['crops']]
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
        pg = await br.new_page(viewport={'width': 800, 'height': 1100})
        for i in ids:
            await pg.goto(base + '#in-' + i); await pg.wait_for_selector('article.print'); await pg.wait_for_timeout(400)
            await pg.emulate_media(media='print')
            await pg.pdf(path=os.path.join(out, i + '_KyThuat_QuyTrinh.pdf'), format='A4', print_background=True,
                         margin={'top': '14mm', 'bottom': '14mm', 'left': '12mm', 'right': '12mm'},
                         display_header_footer=True, header_template='<span></span>',
                         footer_template='<div style="font-size:8px;width:100%;text-align:center;color:#666">BAO LOC SMART FARM · ' + i + ' · trang <span class="pageNumber"></span>/<span class="totalPages"></span></div>')
            print('PDF', i)
        await br.close()
asyncio.run(main(sys.argv[1], sys.argv[2], sys.argv[3:]))
