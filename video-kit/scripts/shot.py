import json,sys
from playwright.sync_api import sync_playwright
L=json.load(open('vo/lines.json'))
open('built.html','w').write(open('video.html').read().replace('__LINES__',json.dumps(L,ensure_ascii=False)))
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome')
    pg=b.new_page(viewport={'width':720,'height':1280})
    errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('file:///home/claude/vid4/built.html'); pg.wait_for_timeout(600)
    pg.evaluate('prewarm()'); cuts=pg.evaluate('CUTS'); json.dump(cuts,open('cuts.json','w')); print([round(c,2) for c in cuts])
    for t in [float(x) for x in sys.argv[1:]]:
        pg.evaluate(f'render({t})'); pg.screenshot(path=f'chk_{t:05.2f}.jpg',type='jpeg',quality=80)
    print(errs); b.close()
from PIL import Image; import glob
fs=sorted(glob.glob('chk_*.jpg')); n=len(fs); cols=5; rows=(n+cols-1)//cols
s=Image.new('RGB',(288*cols,512*rows))
for i,f in enumerate(fs): s.paste(Image.open(f).resize((288,512)),((i%cols)*288,(i//cols)*512))
s.save('sheet.jpg',quality=85)
