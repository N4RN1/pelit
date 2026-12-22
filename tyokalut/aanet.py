"""Ruskamaan äänet: kaikki syntyy laskemalla, ei äänitteitä eikä lisenssejä.
Puu = vaimenevia värähtelyjä + kosketuskohina, kantele = Karplus–Strong-kieli + kaikukoppa.
Aja: python3 tyokalut/aanet.py   (vaatii numpy, scipy, ffmpeg)"""
import numpy as np, subprocess, os, sys
from scipy.signal import lfilter, butter, sosfilt, fftconvolve
SR = 44100; OUT = os.path.join(os.path.dirname(__file__), '../ruskamaa/aanet'); R = np.random.default_rng(1722)
n = lambda s: int(s * SR); T = lambda s: np.arange(n(s)) / SR
def filt(x, lo=None, hi=None, o=2):
    if lo and hi: return sosfilt(butter(o, [lo, hi], 'band', fs=SR, output='sos'), x)
    return sosfilt(butter(o, lo or hi, 'high' if lo else 'low', fs=SR, output='sos'), x)
def put(buf, x, at, g=1.):
    i = n(at); m = min(len(x), len(buf) - i)
    if m > 0: buf[i:i + m] += x[:m] * g
    return buf
def modes(dur, fs, ds, gs, att=.0006):  # lyödyn kappaleen ominaisvärähtelyt
    t = T(dur); y = sum(g * np.sin(2 * np.pi * f * t + R.uniform(0, .6)) * np.exp(-t / d) for f, d, g in zip(fs, ds, gs)); return y * np.minimum(1, t / att)
def noise(dur, d, lo, hi, att=.0004): t = T(dur); return filt(R.standard_normal(len(t)), lo, hi) * np.exp(-t / d) * np.minimum(1, t / att)
def room(x, wet=.12, size=.35, bright=5200, tail=None, pre=.008):  # pieni puinen huone, stereo
    L = n(tail or size * 2.2); t = np.arange(L) / SR; out = []
    for ch in range(2):
        ir = R.standard_normal(L) * np.exp(-t / (size / 2.6)); ir = filt(ir, 180, bright); ir[:n(pre)] = 0
        for d, g in ((.011, .5), (.017, .4), (.023, .32), (.031, .22)): ir[n(d * (1 + ch * .13))] += g * 9
        ir /= np.sqrt((ir ** 2).sum()); w = fftconvolve(np.concatenate([x, np.zeros(L)]), ir)[:len(x) + L]; out.append(w)
    dry = np.concatenate([x, np.zeros(L)]); return np.stack([dry * (1 - wet) + o * wet for o in out])

# --- Puu ---
def tile(p=1., hard=1.):  # paksu puulaatta pöytään: runko, sointi, kosketus ja pieni jälkikosketus
    b = np.zeros(n(.34)); body = modes(.3, np.array([118, 236, 411, 668, 1040, 1630, 2480]) * p, [.05, .042, .030, .021, .014, .009, .005], [.6, .85, 1, .95, .75, .45, .2 * hard])
    put(b, body, 0); put(b, noise(.05, .006, 700, 6200), 0, .55 * hard); put(b, body * np.exp(-T(.3) / .03), .021 + R.uniform(0, .006), .27); put(b, noise(.03, .004, 1200, 7000), .022, .16); put(b, noise(.16, .045, 160, 900), 0, .22); return b
def peg(p=1.):  # sorvattu nappula laatalle
    b = np.zeros(n(.26)); m = modes(.22, np.array([610, 1130, 1790, 2710, 4020]) * p, [.034, .026, .016, .010, .006], [.8, 1, .55, .3, .15]); put(b, m, 0); put(b, noise(.02, .003, 2000, 9000), 0, .3); put(b, m, .052, .3); put(b, modes(.12, [205 * p], [.03], [1]), 0, .45); return b
def tick(p=1., d=1.): return modes(.16, np.array([1240, 2090, 3370, 5100]) * p, np.array([.022, .014, .008, .004]) * d, [1, .6, .3, .15]) + noise(.16, .002, 2500, 9000) * .25
def slide():
    t = T(.11); x = filt(R.standard_normal(len(t)), 900, 4200) * np.sin(np.pi * np.minimum(1, t / .1)) ** 1.6 * .35; b = np.zeros(n(.2)); put(b, x, 0); put(b, peg(.82)[:n(.1)], .085, .5); return b

# --- Kantele ---
NOTE = {k: i for i, k in enumerate(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'])}
hz = lambda s: 440 * 2 ** ((NOTE[s[:-1]] + 12 * int(s[-1]) - 57) / 12)
def string(note, dur=2.6, vel=1., t60=None, pick=.17, mute=False):
    f = hz(note) if isinstance(note, str) else note; N = SR / f; t60 = t60 or np.clip(3.4 * (330 / f) ** .45, 1.0, 4.6); t60 = .16 if mute else t60
    s = float(np.clip(.26 * (330 / f) ** 1.1, .05, .3)) if not mute else .5; g = 10 ** (-3 / (f * t60)); D = N - s; k = int(D); fr = D - k; L = n(dur)
    ex = np.zeros(L); m = int(N) + 1; burst = R.uniform(-1, 1, m); burst = lfilter([1 - .55 * (1 - .5 * vel)], [1, -.55 * (1 - .5 * vel)], burst); burst = filt(np.tile(burst, 3), None, min(12000, max(1700, f * 3.6)), 1)[m:2 * m]; ex[:m] = burst - burst.mean()
    P = max(1, int(N * pick)); ex = ex - np.concatenate([np.zeros(P), ex[:-P]])          # näppäyskohta
    a = np.zeros(k + 3); a[0] = 1; h = np.convolve([1 - s, s], [1 - fr, fr]) * g; a[k:k + 3] -= h; y = lfilter([1], a, ex)
    y2 = np.concatenate([np.zeros(3), lfilter([1], a, ex)[:-3]]); y = y * .8 + y2 * .2
    y = filt(y, 70); body = sum(filt(y, c * .86, c * 1.16) * q for c, q in ((196, .5), (330, .55), (560, .4), (1150, .22))); y = y * .72 + body
    y += np.pad(noise(.03, .004, 1500, 6000), (0, L - n(.03))) * .05 * np.abs(y).max() / .3; return y / np.abs(y).max() * vel * np.minimum(1, T(dur)[:L] / .0008)
def play(notes, dur, wet=.2, size=1.1):  # (kieli, hetki, voima[, vaimennettu])
    b = np.zeros(n(dur))
    for q in notes: x = string(q[0], min(3.6, dur - q[1]), q[2], mute=len(q) > 3); k = min(len(x) // 2, n(.35)); x[-k:] *= np.linspace(1, 0, k) ** 2; put(b, x, q[1])
    x = room(b, wet, size, 6500, tail=1.2); return x
def bell(f, dur, g=1.): return modes(dur, np.array([1, 2.005, 2.76, 5.4, 8.9]) * f, np.array([.9, .55, .4, .16, .07]) * (900 / f) ** .5, np.array([1, .3, .42, .2, .1]) * g, .001)

# --- Laava ---
def crackle(dur, rate, lo=900, hi=7000, amp=1.):
    b = np.zeros(n(dur) + n(.05))
    for t in np.cumsum(R.exponential(1 / rate, int(dur * rate * 2) + 4)):
        if t < dur: put(b, noise(.03, R.uniform(.0008, .005), lo, hi), t, amp * R.pareto(2.6) * .35 + .03)
    return np.clip(b[:n(dur)], -1.2, 1.2)
def rumble(dur, hi=95): x = filt(np.cumsum(R.standard_normal(n(dur))) * .02, 28, hi, 2); return x / np.abs(x).max()
def bubble(f, d=.09): t = T(d * 1.6); return np.sin(2 * np.pi * np.cumsum(f * (1 + 1.1 * (t / d) ** 2)) / SR) * np.exp(-t / (d * .45)) * np.minimum(1, t / .004)

def stereo(x): return x if x.ndim == 2 else np.stack([x, x])
def save(name, x, level=-20., kbps=112, loop=None):
    x = stereo(np.asarray(x, float)); x = np.stack([filt(c, 32) for c in x])
    if loop is None:  # tasaa äänekkyys: kovimman 50 ms:n korvapainotettu teho
        w = np.stack([filt(c, 250) for c in x]).mean(0); e = np.sqrt(np.convolve(w ** 2, np.ones(n(.05)) / n(.05), 'same').max()); x = x * 10 ** (level / 20) / e
        k = np.where(np.abs(x).max(0) > 10 ** (-62 / 20))[0][-1] + 1; x = x[:, :k]; f = min(n(.04), k // 4); x[:, -f:] *= np.linspace(1, 0, f)
    else: x = x * 10 ** (level / 20) / np.sqrt((x ** 2).mean())
    pk = np.abs(x).max(); x = np.where(np.abs(x) > .7, np.sign(x) * (.7 + .28 * np.tanh((np.abs(x) - .7) / .28)), x) if pk > .7 else x
    raw = (x.T * 32767).astype('<i2').tobytes(); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', '-joint_stereo', '1', os.path.join(OUT, name + '.mp3')], input=raw, check=True)
    print(f'{name:12s} {x.shape[1] / SR:5.2f} s  huippu {np.abs(x).max():.2f}  {os.path.getsize(os.path.join(OUT, name + ".mp3")) // 1024} kt')

# --- Äänimaisemat: 24 s silmukka, johon alku jatkuu saumatta ---
LOOP, X = 24., .8
def loopify(x):  # ristihäivytys silmukan saumaan, ja 0,3 s jatkoa loppuun
    L, k = n(LOOP), n(X); a = x[:, :L].copy(); f = np.sin(np.linspace(0, np.pi / 2, k)); a[:, :k] = a[:, :k] * f + x[:, L:L + k] * f[::-1]; return np.concatenate([a, a[:, :n(.3)]], 1)
D_ = LOOP + X
def slow(lo, hi, per): t = T(D_); y = sum(np.sin(2 * np.pi * t / (LOOP / k) + R.uniform(0, 6.3)) / (i + 1) for i, k in enumerate(per)); y = (y - y.min()) / (y.max() - y.min()); return lo + (hi - lo) * y
def pink(): w = R.standard_normal(n(D_)); return lfilter([.049922, -.095993, .050612, -.004408], [1, -2.494956, 2.017265, -.522189], w)
def wind(lo, hi, per, a=.35): return np.stack([filt(pink(), lo, hi) * slow(a, 1, per) for _ in range(2)])
def sweep(x, fc, q):  # liikkuva resonanssi (tuulen ulina)
    y = np.zeros(len(x)); lp = bp = 0.; f = 2 * np.sin(np.pi * fc / SR)
    for i in range(len(x)): lp += f[i] * bp; h = x[i] - lp - q * bp; bp += f[i] * h; y[i] = bp
    return y
def place(st, x, at, g, pan): put(st[0], x, at, g * np.cos((pan + 1) * np.pi / 4)); put(st[1], x, at, g * np.sin((pan + 1) * np.pi / 4))
def far(x, wet=.5): r = room(filt(x, None, 5200), wet, 1.6, 3800, tail=1.6, pre=.03); return r.mean(0)
def chirp(fs, d, vib=0): t = T(d); f = np.interp(t / d, np.linspace(0, 1, len(fs)), fs) * (1 + vib * np.sin(2 * np.pi * 38 * t)); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / d) ** .8
def warbler():  # pajulintu: laskeva, pehmeä säe
    b = np.zeros(n(3.2)); f = 5100.; t = 0
    for i in range(15): d = .075 + .006 * i; put(b, chirp([f * 1.1, f, f * .93], d), t, .35 + .65 * np.sin(np.pi * (i + 1) / 16)); t += d + .045 + .004 * i; f *= .957 if i % 3 else .93
    return b
def tit(): b = np.zeros(n(1.5)); [put(b, chirp([4300, 4250] if i % 2 else [5600, 5500], .11), i * .17, .8) for i in range(6)]; return b
def cuckoo(): b = np.zeros(n(.9)); [put(b, chirp([f * .97, f, f * .985], d) + .16 * chirp([2 * f, 2 * f], d), at) for f, d, at in ((655, .2, 0), (532, .3, .36))]; return b
def lap(d=1.3):  # laine rantakiveen
    t = T(d); x = filt(R.standard_normal(len(t)), 260, 1700) * (np.sin(np.pi * (t / d) ** .6) ** 2.4); b = x * .5
    for _ in range(9): put(b, bubble(R.uniform(420, 1300), R.uniform(.02, .06)), R.uniform(.15, d * .8), R.uniform(.05, .22))
    return b

if __name__ == '__main__':
    only = sys.argv[1:]; do = lambda k: not only or k in only
    if do('puu'):
        for i, p in enumerate((1, .94, 1.07)): save(f'laatta{i + 1}', room(tile(p), .13, .3), -17)
        for i, p in enumerate((1, 1.08)): save(f'nappula{i + 1}', room(peg(p), .14, .3), -21)
        save('kaanto', room(slide(), .1, .25), -27); save('napautus', room(tick(.62, 1.1), .1, .25), -30)
        b = np.zeros(n(.4)); put(b, peg(.9), 0); put(b, peg(1.2), .09); save('viesti', room(b, .16, .3), -23)
        save('kello', room(tick(.8, 1.4), .12, .3), -19)
        b = np.zeros(n(1.5)); [put(b, tick(.95, 1.5), t, 1.) for t in (0, .13, .26)]; put(b, bell(1318.5, 1.1), .26, .5); put(b, bell(1760, 1.), .4, .4); save('halytys', room(b, .16, .5), -16)
    if do('kantele'):
        save('vuoro', play([('A4', 0, .75), ('D5', .13, .9)], 2.2), -21)
        save('pisteet1', play([('D5', 0, .7), ('F#5', .085, .8)], 2.), -22)
        save('pisteet2', play([('D4', 0, .6), ('F#4', .075, .7), ('A4', .15, .8), ('D5', .225, .95)], 2.4), -20)
        save('pisteet3', play([('D3', 0, .7), ('A3', .03, .6), ('D4', .08, .7), ('F#4', .13, .75), ('A4', .18, .8), ('D5', .24, .9), ('F#5', .32, .95), ('A5', .42, 1)], 3.), -18.5)
        save('oikein', play([('A4', 0, .75), ('D5', .09, .85), ('E5', .18, .85), ('A5', .27, 1)], 2.4), -19)
        save('vaarin', play([('E4', 0, .8, 1), ('E4', .012, .3), ('C4', .19, .8, 1), ('C4', .2, .35)], 1.5, .16, .7), -22)
        b = play([('D5', 0, .6), ('A5', .07, .8), ('D6', .14, .9)], 2.4); s = np.zeros(b.shape[1]); [put(s, bell(f, 1.3), t, g) for f, t, g in ((2349, .16, .1), (2960, .23, .08), (3520, .3, .07))]; save('tahti', b + s, -20)
        b = play([('D4', 0, .7), ('A4', .09, .75), ('D5', .18, .8), ('G4', .42, .6), ('B4', .47, .7), ('D5', .52, .8), ('G5', .57, .85), ('A4', .84, .7), ('D5', .89, .8), ('F#5', .94, .85), ('A5', .99, 1)], 3.4); s = np.zeros(b.shape[1]); [put(s, bell(f, 1.4), t, g) for f, t, g in ((1760, 1., .1), (2349, 1.08, .08))]; save('saavutus', b + s, -19.5)
        # voitto: viisikielisen sävelmä, omaa tekoa
        mel = [('D4', 0), ('F#4', .16), ('A4', .32), ('G4', .48), ('F#4', .64), ('E4', .8), ('A4', .96), ('D5', 1.28), ('E5', 1.44), ('F#5', 1.6), ('A5', 1.92)]
        ch = [('D3', 0, .6), ('A3', .02, .5), ('G3', .48, .5), ('A3', .96, .6), ('E4', .98, .4), ('D3', 1.28, .7), ('A3', 1.3, .6), ('D4', 1.32, .6), ('D3', 1.92, .8), ('A3', 1.945, .7), ('D4', 1.97, .7), ('F#4', 1.995, .7), ('A4', 2.02, .75), ('D5', 2.045, .8)]
        save('voitto', play([(a, t, .85 if t < 1.9 else 1) for a, t in mel] + ch, 5., .24, 1.3), -18.5)
        save('havio', play([('A4', 0, .7), ('F4', .26, .65), ('E4', .52, .6), ('D4', .84, .7), ('A3', .86, .5), ('D3', .88, .5)], 3.6, .26, 1.4), -21)
    if do('varoitus'):  # aikaa jäljellä 20 %
        k = play([('A5', .0, .95), ('E5', .17, .95), ('A4', .175, .5)], 1.5, .16, .7); w = np.zeros(k.shape[1]); put(w, tick(.9, 1.4), 0, .55); put(w, tick(.7, 1.4), .17, .55); save('varoitus', k + w, -17)
    if do('laava'):
        d = 1.6; t = T(d); save('savu', room(filt(R.standard_normal(len(t)), 350, 2600) * np.sin(np.pi * (t / d) ** .5) ** 3 * .5 + rumble(d) * np.exp(-t / .5) * .5, .2, .8), -25)
        d = 2.2; t = T(d); b = rumble(d, 110) * np.exp(-t / .62) * 1.1 + crackle(d, 40, 500, 5200) * np.exp(-t / .5) * 2.2 + filt(R.standard_normal(n(d)), 260, 900) * np.exp(-t / .4) * .5; b[-n(.3):] *= np.linspace(1, 0, n(.3)); put(b, tile(.5, 1.5), 0, .9); put(b, tile(.62, 1.5), .09, .5); save('laava', room(b, .2, .9), -17)
        d = 1.7; t = T(d); h = filt(R.standard_normal(len(t)), 2400, 9500) * (np.exp(-t / .3) * .55 + np.exp(-t / .05)) * .4; b = room(h, .16, .6); k = play([('A4', .12, .7), ('D5', .2, .8), ('A5', .28, .9)], 2.2); m = max(b.shape[1], k.shape[1]); b = np.pad(b, ((0, 0), (0, m - b.shape[1]))) + np.pad(k, ((0, 0), (0, m - k.shape[1]))) * .8; save('pelastus', b, -19)
    if do('metsa'):
        s = wind(180, 1100, (1, 3, 5)) * 1.; s += wind(2200, 6500, (2, 3, 7), .2) * .28
        for g, at, a, p in ((warbler, 2.2, .055, -.5), (tit, 7.6, .03, .6), (warbler, 12.4, .04, .35), (tit, 17.2, .025, -.7), (warbler, 19.4, .022, .8)): place(s, far(g()), at, a * 1.6, p)
        save('metsa', loopify(s), -31, 72, True)
    if do('jarvi'):
        s = wind(150, 700, (1, 2, 5)) * .55
        for i in range(17): place(s, lap(R.uniform(1., 1.8)), .2 + i * 1.36 + R.uniform(-.25, .25), R.uniform(.05, .12), R.uniform(-.9, .9))
        for i in range(5): place(s, far(cuckoo(), .62), 4.2 + i * 1.32, .036, .45)
        for at, a, p in ((14.2, .026, -.6), (19.6, .016, .1)): place(s, far(warbler()), at, a, p)
        save('jarvi', loopify(s), -31, 72, True)
    if do('aavikko'):
        s = wind(90, 420, (1, 2, 3), .3) * .8
        for ch in range(2): s[ch] += sweep(R.standard_normal(n(D_)) * slow(.15, 1, (1, 3, 4)), slow(290, 640, (1, 2, 5)), .05) * .012; s[ch] += filt(R.standard_normal(n(D_)), 3800, 9000) * slow(0, 1, (2, 3, 5)) ** 2 * .03
        for at, f, a in ((6.1, 740, .02), (6.75, 698, .013), (16.4, 740, .012), (17.1, 698, .009)): place(s, far(bell(f, 1.8), .6), at, a, -.4)
        save('aavikko', loopify(s), -31, 72, True)
    if do('tulivuori'):
        s = np.stack([rumble(D_, 90) * slow(.4, 1, (1, 3, 4)) for _ in range(2)]) * .5 + wind(110, 380, (1, 2, 4)) * .35
        for ch in range(2): s[ch] += crackle(D_, 9, 500, 4200, .8) * .3 + filt(pink(), 260, 800) * slow(.3, 1, (2, 3, 5)) * .5
        for _ in range(46): place(s, bubble(R.uniform(110, 330), R.uniform(.06, .15)), R.uniform(.1, 24), R.uniform(.1, .3), R.uniform(-.8, .8))
        save('tulivuori', loopify(s), -30, 72, True)
