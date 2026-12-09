import json,subprocess,os
from playwright.sync_api import sync_playwright
L=json.load(open('vo/lines.json'))
html=open('video.html').read().replace('__LINES__',json.dumps(L,ensure_ascii=False))
open('built.html','w').write(html)
FPS=30; cuts=json.load(open('cuts.json'))
os.makedirs('parts',exist_ok=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome')
    pg=b.new_page(viewport={'width':720,'height':1280},device_scale_factor=1.5)
    pg.goto('file:///home/claude/vid4/built.html'); pg.wait_for_timeout(800); pg.evaluate('prewarm()')
    for si in [int(x) for x in os.environ.get("ONLY","").split(",")] if os.environ.get("ONLY") else range(len(cuts)-1):
        f0=round(cuts[si]*FPS); f1=round(cuts[si+1]*FPS)
        tmp=f'parts/tmp_{si:02d}.mp4'
        ff=subprocess.Popen(['ffmpeg','-y','-v','error','-f','image2pipe','-framerate',str(FPS),'-c:v','mjpeg','-i','-',
            '-c:v','libx264','-preset','veryfast','-crf','18','-pix_fmt','yuv420p','-r',str(FPS),tmp],stdin=subprocess.PIPE)
        for f in range(f0,f1):
            pg.evaluate(f'render({f/FPS})')
            ff.stdin.write(pg.screenshot(type='jpeg',quality=92))
        ff.stdin.close(); rc=ff.wait()
        if rc==0: os.rename(tmp,f'parts/p_{si:02d}.mp4')
        print(si,rc,flush=True)
    b.close()
