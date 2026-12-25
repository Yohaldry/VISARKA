"""Pista original para el video (síntesis por código, sin samples ni derechos de terceros).

Electro-pop / future bass a 118 BPM en La menor (Am - F - C - G), con golpes de impacto
en cada corte de escena del video y subidas (risers) antes de los cambios grandes.
Uso:  python3 musica.py  ->  musica.wav (79 s, estéreo, 44.1 kHz)
"""
import wave
import numpy as np

SR = 44100
DUR = 79.0
BPM = 118
BEAT = 60 / BPM
N = int(SR * DUR)
rng = np.random.default_rng(7)

L = np.zeros(N)
R = np.zeros(N)

# Cortes del video (deben coincidir con video.html)
CORTES = [0, 5.0, 19.0, 28.0, 31.0, 45.5, 60.5, 68.5]
SUBIDAS = [(3.6, 5.0), (17.4, 19.0), (29.2, 31.0), (66.0, 68.5)]
# Tramos sin bombo (respiros)
SIN_BOMBO = [(28.0, 31.0), (60.5, 66.5), (77.6, DUR)]
SIN_ARPEGIO = [(0, 5.0), (28.0, 31.0), (60.5, 68.5), (77.6, DUR)]


def en(t, tramos):
    return any(a <= t < b for a, b in tramos)


def add(sig, t0, gl=1.0, gr=1.0):
    i = int(t0 * SR)
    if i >= N:
        return
    j = min(N, i + len(sig))
    L[i:j] += sig[: j - i] * gl
    R[i:j] += sig[: j - i] * gr


def fft_filtro(x, lo=None, hi=None):
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    m = np.ones_like(f)
    if lo:
        m *= 1 / (1 + (lo / np.maximum(f, 1)) ** 4)
    if hi:
        m *= 1 / (1 + (f / hi) ** 4)
    return np.fft.irfft(X * m, len(x))


def nota(n):  # n en semitonos MIDI
    return 440 * 2 ** ((n - 69) / 12)


def saw(freq, t, armonicos=14, brillo=None):
    """Sierra de banda limitada; brillo(k) da la caída de cada armónico en el tiempo."""
    out = np.zeros_like(t)
    for k in range(1, armonicos + 1):
        if freq * k > 16000:
            break
        amp = 1 / k
        if brillo is not None:
            amp = amp * brillo(k)
        out += amp * np.sin(2 * np.pi * freq * k * t)
    return out


# ---------- instrumentos ----------
def bombo():
    t = np.arange(int(.42 * SR)) / SR
    f = 45 + 110 * np.exp(-t * 32)
    fase = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(fase) * np.exp(-t * 7.5)
    s += .5 * np.exp(-t * 300) * rng.standard_normal(len(t)) * .3  # clic
    return np.tanh(s * 1.6) * .9


def palmada():
    t = np.arange(int(.32 * SR)) / SR
    ruido = fft_filtro(rng.standard_normal(len(t)), lo=900, hi=5500)
    env = np.exp(-t * 18)
    for d in (.0, .011, .022):  # tres golpes cortos
        env += .6 * np.exp(-np.maximum(t - d, 0) * 120) * (t >= d)
    return ruido / np.abs(ruido).max() * env * .42


def platillo(largo=.06):
    t = np.arange(int(largo * SR)) / SR
    ruido = fft_filtro(rng.standard_normal(len(t)), lo=7000)
    return ruido / np.abs(ruido).max() * np.exp(-t * 60) * .16


def impacto():
    t = np.arange(int(2.6 * SR)) / SR
    f = 28 + 70 * np.exp(-t * 6)
    boom = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 2.2)
    crash = fft_filtro(rng.standard_normal(len(t)), lo=300, hi=9000)
    crash = crash / np.abs(crash).max() * np.exp(-t * 3.2) * .35
    return np.tanh(boom * 1.4) * .8 + crash


def subida(dur):
    t = np.arange(int(dur * SR)) / SR
    k = t / dur
    ruido = rng.standard_normal(len(t))
    # barrido aproximado: mezcla de ruido grave y agudo según avanza
    grave = fft_filtro(ruido, hi=1200)
    agudo = fft_filtro(ruido, lo=2500)
    s = (grave * (1 - k) + agudo * k * 1.6)
    s = s / np.abs(s).max()
    tono = np.sin(2 * np.pi * np.cumsum(200 + 1400 * k ** 2) / SR) * .25
    return (s * .5 + tono) * k ** 2.2 * .55


# ---------- armonía ----------
# Am, F, C, G (un compás cada uno)
ACORDES = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]
RAICES = [45, 41, 48, 43]
COMPAS = 4 * BEAT

# envolvente de "sidechain": la música respira con el bombo
side = np.ones(N)
t_all = np.arange(N) / SR

beat_n = 0
while beat_n * BEAT < DUR:
    tb = beat_n * BEAT
    if not en(tb, SIN_BOMBO) and tb >= .25:
        add(bombo(), tb)
        i = int(tb * SR)
        j = min(N, i + int(.3 * SR))
        side[i:j] = np.minimum(side[i:j], .35 + .65 * (np.arange(j - i) / (j - i)) ** .6)
        if beat_n % 2 == 1:
            add(palmada(), tb, .9, 1.0)
    # platillos en contratiempo (y en semicorcheas en las partes fuertes)
    if tb >= .25 and not en(tb, [(77.6, DUR)]):
        add(platillo(.09), tb + BEAT / 2, .8, 1.0)
        if not en(tb, SIN_ARPEGIO):
            add(platillo(.04) * .6, tb + BEAT / 4, 1.0, .7)
            add(platillo(.04) * .6, tb + 3 * BEAT / 4, .7, 1.0)
    beat_n += 1

# pads (acordes sostenidos, abiertos en estéreo)
pad_L = np.zeros(N)
pad_R = np.zeros(N)
c = 0
while c * COMPAS < DUR:
    t0 = c * COMPAS
    i = int(t0 * SR)
    largo = int(COMPAS * SR) + int(.3 * SR)
    t = np.arange(largo) / SR
    env = np.minimum(1, t / .08) * np.exp(-np.maximum(t - COMPAS, 0) * 12)
    sl = np.zeros(largo)
    sr = np.zeros(largo)
    for n in ACORDES[c % 4]:
        f = nota(n)
        sl += saw(f * .997, t, 8) + saw(f * 2 * 1.003, t, 4) * .3
        sr += saw(f * 1.003, t, 8) + saw(f * 2 * .997, t, 4) * .3
    j = min(N, i + largo)
    pad_L[i:j] += (sl * env)[: j - i]
    pad_R[i:j] += (sr * env)[: j - i]
    # bajo: raíz en corcheas con octava
    for e in range(8):
        tb = t0 + e * BEAT / 2
        if tb >= DUR or tb < .25:
            continue
        tt = np.arange(int(BEAT / 2 * SR)) / SR
        f = nota(RAICES[c % 4] - 12 + (12 if e % 2 else 0))
        b = (np.sin(2 * np.pi * f * tt) + .35 * np.sin(4 * np.pi * f * tt)) * np.minimum(1, tt / .005) * np.exp(-tt * 4)
        g = .0 if en(tb, [(28.0, 30.2), (77.6, DUR)]) else .38
        add(b * g, tb)
    # arpegio "pluck"
    patron = [0, 1, 2, 1, 2, 0, 1, 2]
    for e in range(8):
        tb = t0 + e * BEAT / 2
        if tb >= DUR or en(tb, SIN_ARPEGIO):
            continue
        tt = np.arange(int(.38 * SR)) / SR
        n = ACORDES[c % 4][patron[e]] + 12
        p = saw(nota(n), tt, 12, brillo=lambda k: np.exp(-tt * (6 + k * 5))) * np.exp(-tt * 7)
        pan = .65 if e % 2 else 1.0
        add(p * .2, tb, pan, 1.65 - pan)
        add(p * .07, tb + .19, 1.65 - pan, pan)  # eco
    c += 1

pad_g = np.where(np.array([en(x, [(28.0, 31.0), (60.5, 68.5)]) for x in t_all[::SR // 10]]), 1.25, .8)
pad_g = np.repeat(pad_g, SR // 10)[:N]
if len(pad_g) < N:
    pad_g = np.pad(pad_g, (0, N - len(pad_g)), mode='edge')
L += pad_L * .05 * pad_g
R += pad_R * .05 * pad_g

for c0 in CORTES:
    add(impacto() * (1.0 if c0 == 0 else .55), c0)
add(impacto() * .9, 77.6)
for a, b in SUBIDAS:
    s = subida(b - a)
    add(s, a, .9, 1.0)

# sidechain, mezcla y salida suave
L *= side ** .8
R *= side ** .8
fade = np.minimum(1, (DUR - t_all) / 1.2)
L *= fade
R *= fade
mx = max(np.abs(L).max(), np.abs(R).max())
L = np.tanh(L / mx * 1.25) * .89
R = np.tanh(R / mx * 1.25) * .89

st = np.empty(N * 2, dtype=np.int16)
st[0::2] = (L * 32767).astype(np.int16)
st[1::2] = (R * 32767).astype(np.int16)
with wave.open('musica.wav', 'wb') as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(st.tobytes())
print('musica.wav listo')
