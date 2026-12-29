# A whole mission in a real browser: a pair of automatic hands plays, pictures are taken at every stage.  py -X utf8 tools/play_test.py uban|bazr|ofisi [speed] [tier] [url]
import sys, pathlib, time
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).parent.parent; OUT = ROOT/'tools/shots'; OUT.mkdir(exist_ok=True); m = sys.argv[1]; speed = float(sys.argv[2]) if len(sys.argv) > 2 else 3; tier = sys.argv[3] if len(sys.argv) > 3 else 'mid'
err = []
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--mute-audio']); pg = b.new_page(viewport={'width':1280,'height':720}); pg.set_default_timeout(15000)
    pg.on('console', lambda x: err.append(x.text[:300]) if x.type in ('error','warning') else None); pg.on('pageerror', lambda e: err.append((e.stack or str(e))[:600]))
    pg.goto(next((a for a in sys.argv if '://' in a), (ROOT/'dist/index.html').as_uri())); pg.wait_for_function('window.__game?.ready'); pg.fill('#who', 'ტესტი'); pg.click('#nameForm button')
    pg.evaluate("([m,t])=>{__game.store.opt.gfx=t;__game.ui.on.opt();__game.ui.on.set({map:m,bots:2})}", [m, tier]); pg.click('#play'); pg.wait_for_function('__game.screen==="play"'); pg.evaluate((ROOT/'tools/auto.js').read_text(encoding='utf8'))
    # the clock of the page runs faster: several steps of the rules for one picture
    pg.evaluate("""s=>{const g=__game,G=g.G,st=G.step.bind(G);window.__log=[];G.step=(dt)=>{const n=Math.max(1,Math.round(s));for(let i=0;i<n&&g.G?.M;i++){if(i)g.me.step(dt,g.inp.read());st(dt)}const S=g.G?.M?.S;if(S&&S.k+S.n!==window.__k){window.__k=S.k+S.n;__log.push([S.k,S.n,Math.round(S.time),g.G.M.P.map(p=>p.hp|0).join('/')])}}}""", speed)
    t0 = time.time(); seen = set(); t = 0
    while time.time() - t0 < 75:
        pg.wait_for_timeout(250); s = pg.evaluate("[__game.G?.M?.S.k,document.querySelector('#cards').hidden,document.querySelector('#end').hidden,__game.G?.M?.S.time]")
        if not s[1]:
            if 'cards' not in seen: seen.add('cards'); pg.wait_for_timeout(300); pg.screenshot(path=str(OUT/f'p-{m}-cards.png'))
            pg.keyboard.press('Digit2'); continue
        if not s[2]: pg.wait_for_timeout(400); pg.screenshot(path=str(OUT/f'p-{m}-end.png')); break
        if s[0] not in seen: seen.add(s[0]); t = time.time()
        elif t and time.time() - t > 1.4: pg.screenshot(path=str(OUT/f'p-{m}-{s[0]}.png')); t = 0
    r = pg.evaluate("[__log, __game.G.M.S.win, __game.me.shots, __game.me.met, __game.G.M.P.map(p=>[p.name,p.kills,Math.round(p.dmg),p.downs]), __game.pace.fps, __game.view.r.info.memory]"); b.close()
print(m, 'win' if r[1] else 'lost', 'in', round(time.time() - t0), 's'); [print('  ', *l) for l in r[0]]; print('  shots', r[2], 'met', r[3], r[4], 'fps', r[5] and round(r[5]), r[6]); print('  errors:', err[:6] or 'none')
