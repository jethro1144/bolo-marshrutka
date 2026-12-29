# Every page at several sizes: does text fit, is it readable (contrast 4.5), are buttons large enough for a finger (44).  py -X utf8 tools/look.py [url]
import sys, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).parent.parent; OUT = ROOT/'tools/shots'; OUT.mkdir(exist_ok=True); url = next((a for a in sys.argv[1:] if '://' in a), (ROOT/'dist/index.html').as_uri()); part = [int(a) for a in sys.argv[1:] if a in '01']; bad = []
CHECK = r"""([t])=>{const R=[],vis=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>1&&r.height>1&&s.visibility!='hidden'&&+s.opacity>.1&&e.offsetParent!==null||s.position=='fixed'&&r.width>1},P=c=>{const m=c.match(/[\d.]+/g)||[0,0,0,0];return [+m[0],+m[1],+m[2],m[3]===undefined?1:+m[3]]},L=c=>{const f=c.slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*f[0]+.7152*f[1]+.0722*f[2]};
const top=[...document.querySelectorAll('.cover')].filter(e=>!e.hidden).pop()||document.querySelector('.screen:not([style])')&&document.body;for(const e of top.querySelectorAll('*')){if(!vis(e)||e.closest('#stage,svg,#hud'))continue;const own=[...e.childNodes].some(n=>n.nodeType==3&&n.textContent.trim()),r=e.getBoundingClientRect(),n=(e.id||e.className||e.tagName)+' "'+e.textContent.trim().slice(0,24)+'"';if(own){if(e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).display!='inline')R.push('too wide: '+n);let b=e,bg=[0,0,0,0];while(b&&bg[3]<.55){const c=P(getComputedStyle(b).backgroundColor);if(c[3]>=.55)bg=c;b=b.parentElement}const s=getComputedStyle(e);if(bg[3]>=.55&&!e.closest(':disabled')){const a=L(P(s.color)),c=L(bg),k=(Math.max(a,c)+.05)/(Math.min(a,c)+.05),big=parseFloat(s.fontSize)>=24||parseFloat(s.fontSize)>=18.6&&+s.fontWeight>=700;if(k<(big?3:4.5))R.push('contrast '+k.toFixed(1)+': '+n)}if(parseFloat(s.fontSize)<11.5)R.push('small text '+s.fontSize+': '+n)}if(t&&e.matches('button,input:not([type=checkbox]),select')&&(r.height<43.5||r.width<43.5))R.push('small button '+Math.round(r.width)+'x'+Math.round(r.height)+': '+n);if(r.right>innerWidth+2||r.left<-2)R.push('outside: '+n)}
if(document.documentElement.scrollWidth>innerWidth+1)R.push('the page is wider than the window');return [...new Set(R)]}"""
S = [(1920,1080,0),(1366,768,0),(1280,720,0),(1024,768,0),(844,390,1),(667,375,1),(390,844,1),(360,640,1)]
if part: S = S[part[0]::2] # py tools/look.py 0 and 1: two halves at the same time
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--mute-audio'])
    for w, h, t in S:
        pg = b.new_page(viewport={'width':w,'height':h}, has_touch=bool(t), is_mobile=bool(t)); pg.set_default_timeout(12000); pg.on('pageerror', lambda e: bad.append(str(e)[:200])); pg.goto(url); pg.wait_for_function('window.__game?.ready'); pg.wait_for_timeout(300)
        def look(n):
            for r in pg.evaluate(CHECK, [t]): bad.append(f'{w}x{h} {n}: {r}')
            pg.screenshot(path=str(OUT/f'v-{w}-{n}.png'))
        look('name'); pg.fill('#who', 'ნინო-ბარბარე შუა'); pg.click('#nameForm button'); pg.wait_for_timeout(500); look('home'); pg.evaluate("document.querySelector('#toOpt').click()"); look('opt'); pg.keyboard.press('Escape'); pg.evaluate("document.querySelector('#withFriends').click()"); look('friends'); pg.keyboard.press('Escape')
        if w > h:
            pg.evaluate("document.querySelector('#play').click()"); pg.wait_for_function('__game.screen==="play"'); pg.wait_for_timeout(300); pg.evaluate("__game.G.M.open(__game.me.p)"); pg.wait_for_timeout(250); look('cards'); pg.evaluate("__game.G.M.pick(__game.me.p,0);__game.pause(true)"); look('pause'); pg.evaluate("__game.pause(false)"); pg.wait_for_timeout(200); pg.screenshot(path=str(OUT/f'v-{w}-play.png')); pg.evaluate("(()=>{const M=__game.G.M;for(const p of M.P){p.self=0;p.st=2}M.lost()})()"); pg.wait_for_function("!document.querySelector('#end').hidden"); look('end')
        pg.close()
    b.close()
print('\n'.join(bad) or 'everything fits')
