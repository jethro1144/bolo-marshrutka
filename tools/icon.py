# The icon: the front of the yellow minibus, its board says 51, two red eyes look through the glass. -> web/icon-*.png
from playwright.sync_api import sync_playwright
D = {'5': ['11111','10000','11110','00001','00001','10001','01110'], '1': ['00100','01100','00100','00100','00100','00100','01110']}
dots = ''.join(f'<circle cx="{181+(k*6+i)*15}" cy="{74+j*13.5}" r="{5.6}" fill="{"#ffb000" if c == "1" else "#33250a"}"/>' for k, ch in enumerate('51') for j, r in enumerate(D[ch]) for i, c in enumerate(r))
H = f"""<style>*{{margin:0}}body{{background:#12303a}}</style><svg width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" fill="#12303a"/><path d="M84 512V150Q84 40 180 40H332Q428 40 428 150V512Z" fill="#ffc531"/><rect x="150" y="56" width="212" height="116" rx="8" fill="#0c0d0f"/>{dots}<path d="M118 196H394L410 330H102Z" fill="#10181c"/><path d="M130 206H220L160 322H112Z" fill="#fff" opacity=".07"/><rect x="186" y="258" width="44" height="26" fill="#ff3b2a"/><rect x="282" y="258" width="44" height="26" fill="#ff3b2a"/><rect x="84" y="352" width="344" height="22" fill="#fbf8ef"/><rect x="112" y="396" width="70" height="44" rx="8" fill="#fff6d8"/><rect x="330" y="396" width="70" height="44" rx="8" fill="#fff6d8"/><rect x="204" y="396" width="104" height="44" rx="4" fill="#10181c"/><rect x="70" y="462" width="372" height="50" fill="#10181c"/><rect x="48" y="222" width="36" height="66" rx="6" fill="#10181c"/><rect x="428" y="222" width="36" height="66" rx="6" fill="#10181c"/></svg>"""
with sync_playwright() as p:
    b = p.chromium.launch()
    for n in (180, 192, 512): pg = b.new_page(viewport={'width': 512, 'height': 512}, device_scale_factor=n / 512); pg.set_content(H); pg.screenshot(path=f'web/icon-{n}.png'); pg.close()
    b.close()
