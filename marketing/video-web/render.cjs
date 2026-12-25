// Renderiza video.html cuadro por cuadro y lo codifica con ffmpeg.
// Uso: node render.cjs [salida.mp4] [fps]
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');

const out = process.argv[2] || 'video-sin-audio.mp4';
const FPS = Number(process.argv[3] || 30);
const PART = Number(process.argv[4] || 0), PARTS = Number(process.argv[5] || 1);

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await page.goto('file://' + path.join(__dirname, 'video.html'));
  await page.waitForTimeout(1500);
  const DUR = await page.evaluate(() => window.DUR);
  const total = Math.round(DUR * FPS);
  const fA = Math.floor(total * PART / PARTS), fB = Math.floor(total * (PART + 1) / PARTS);

  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });

  const t0 = Date.now();
  for (let f = fA; f < fB; f++) {
    await page.evaluate(t => window.render(t), f / FPS);
    const buf = await page.screenshot({ type: 'jpeg', quality: 95 });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (f % 150 === 0) console.log(`[${PART}] cuadro ${f}/${fB} · ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  }
  ff.stdin.end();
  await new Promise(r => ff.on('close', r));
  await browser.close();
  console.log('listo:', out);
})();
