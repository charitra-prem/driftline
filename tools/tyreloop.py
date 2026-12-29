"""Cuts a tyre recording into a loop without a seam: python3 tools/tyreloop.py in.mp3 out.mp3 start seconds low high [speed]
Keeps only the pitches between low and high (Hz), evens out the loudness, and folds the end over the beginning. The file is the loop plus 0.4 s
of it again, because mp3 adds a little silence at both ends: play it from 0.2 s to 0.2 s + seconds, as js/tyres.js does."""
import subprocess, sys, numpy as np
src, out, start, secs, lo, hi = sys.argv[1], sys.argv[2], *map(float, sys.argv[3:7]); speed = float(sys.argv[7]) if len(sys.argv) > 7 else 1; SR, X = 44100, .5
raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(start), '-t', str((secs + X + .1) * speed), '-i', src, '-ac', '2', '-af', f'aresample={SR},asetrate={round(SR * speed)},aresample={SR}', '-f', 'f32le', '-'], capture_output=True, check=True).stdout
d = np.frombuffer(raw, '<f4').reshape(-1, 2).astype(float); n, x = int(SR * secs), int(SR * X); assert len(d) >= n + x, 'the recording is too short there'; d = d[:n + x]
f = np.fft.rfftfreq(len(d), 1 / SR)[:, None]; gain = 1 / np.sqrt(1 + (lo / np.maximum(f, 1)) ** 6) / np.sqrt(1 + (f / hi) ** 4); d = np.fft.irfft(np.fft.rfft(d, axis=0) * gain, len(d), axis=0)
w = np.hanning(int(SR * .5)); w /= w.sum(); e = np.sqrt(np.convolve((d ** 2).mean(1), w, 'same') / np.convolve(np.ones(len(d)), w, 'same')); d *= (np.sqrt((e ** 2).mean()) / np.maximum(e, e.max() * .1))[:, None] ** .8
k = np.linspace(0, 1, x)[:, None]; o = d[:n].copy(); o[:x] = d[:x] * np.sqrt(k) + d[n:n + x] * np.sqrt(1 - k)
o *= .16 / np.sqrt((o ** 2).mean()); o = np.tanh(o * 1.2) / 1.2; o = np.concatenate([o, o[:int(SR * .4)]])
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-b:a', '112k', out], input=o.astype('<f4').tobytes(), check=True)
print(out, f'{secs} s, peak {abs(o).max():.2f}')
