# PROTOTYPE - NOT FOR PRODUCTION
"""Deterministically synthesize DUSTLINE's original offline sound effects."""
import base64
import math
import random
import struct
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "audio"
RATE = 22050
SEED = 384710


def build(name, duration, synth, seed):
    count = round(duration * RATE)
    rng = random.Random(seed)
    samples = [0.0] * count
    synth(samples, rng)
    peak = max((abs(x) for x in samples), default=0.0)
    gain = min(1.0, 0.88 / peak) if peak else 1.0
    pcm = bytearray()
    for sample in samples:
        # A soft ceiling keeps transients from clipping while retaining impact.
        value = math.tanh(sample * gain * 1.12) / math.tanh(1.12)
        pcm.extend(struct.pack("<h", round(max(-0.95, min(0.95, value)) * 32767)))
    path = OUT / f"{name}.wav"
    with wave.open(str(path), "wb") as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(RATE)
        wav.writeframes(pcm)
    return path


def add(samples, at, length, fn):
    end = min(len(samples), at + length)
    for i in range(at, end):
        samples[i] += fn(i - at, (i - at) / RATE)


def env(t, attack, decay):
    if t < 0 or t > decay:
        return 0.0
    return min(1.0, t / max(attack, 1e-5)) * math.exp(-t * 7.5 / decay)


def pistol(s, r):
    add(s, 0, len(s), lambda i,t: (0.82 * r.uniform(-1,1) * math.exp(-t*82)
        + 0.44 * math.sin(2*math.pi*(104 - 42*t)*t) * math.exp(-t*17)
        + 0.16 * math.sin(2*math.pi*740*t) * math.exp(-t*42)))
    add(s, 1900, len(s)-1900, lambda i,t: 0.055 * r.uniform(-1,1) * math.exp(-t*11))


def knife(s, r):
    add(s, 0, len(s), lambda i,t: (0.48 * r.uniform(-1,1) * (t/0.11) * math.exp(-t*15)
        + 0.20 * math.sin(2*math.pi*(950-470*t)*t) * math.exp(-t*9)
        + 0.11 * math.sin(2*math.pi*155*t) * math.exp(-t*10)))


def hit(s, r):
    add(s, 0, len(s), lambda i,t: (0.50 * r.uniform(-1,1) * math.exp(-t*68)
        + 0.36 * math.sin(2*math.pi*(245-95*t)*t) * math.exp(-t*18)
        + 0.15 * math.sin(2*math.pi*590*t) * math.exp(-t*27)))


def kill(s, r):
    add(s, 0, len(s), lambda i,t: (0.19 * math.sin(2*math.pi*(520-190*t)*t) * math.exp(-t*7)
        + 0.16 * math.sin(2*math.pi*(780-300*t)*t) * math.exp(-t*8)
        + 0.08 * r.uniform(-1,1) * math.exp(-t*30)))
    add(s, round(.10*RATE), len(s)-round(.10*RATE), lambda i,t:
        0.13 * math.sin(2*math.pi*(680-230*t)*t) * math.exp(-t*5))


def reload(s, r):
    for start, freq, amp, length in ((.035,1100,.38,.035),(.24,520,.34,.065),(.43,1650,.36,.025),(.66,720,.32,.045)):
        at=round(start*RATE)
        add(s, at, min(round(length*RATE),len(s)-at), lambda i,t,f=freq,a=amp,d=length:
            a * math.sin(2*math.pi*(f-200*t/d)*t) * math.exp(-t*42/d)
            + a*.24*r.uniform(-1,1)*math.exp(-t*55/d))
    add(s, round(.29*RATE), len(s)-round(.29*RATE), lambda i,t: .075*r.uniform(-1,1)*math.exp(-t*16))


def empty(s, r):
    for start in (0, .145):
        at=round(start*RATE)
        add(s, at, min(round(.09*RATE),len(s)-at), lambda i,t:
            .31*math.sin(2*math.pi*(620-180*t)*t)*math.exp(-t*45)
            + .09*r.uniform(-1,1)*math.exp(-t*55))


def footstep(s, r):
    add(s, 0, len(s), lambda i,t: (.43*r.uniform(-1,1)*math.exp(-t*58)
        + .29*math.sin(2*math.pi*(78-22*t)*t)*math.exp(-t*24)
        + .11*math.sin(2*math.pi*310*t)*math.exp(-t*38)))
    add(s, round(.042*RATE), len(s)-round(.042*RATE), lambda i,t: .10*r.uniform(-1,1)*math.exp(-t*45))


def hurt(s, r):
    add(s, 0, len(s), lambda i,t: (.40*r.uniform(-1,1)*math.exp(-t*24)
        + .34*math.sin(2*math.pi*(195-75*t)*t)*math.exp(-t*7)
        + .16*math.sin(2*math.pi*330*t)*math.exp(-t*8)))


def respawn(s, r):
    add(s, 0, len(s), lambda i,t: .13*r.uniform(-1,1)*math.exp(-t*8))
    for start, f0, f1 in ((0.0,170,290),(.22,290,430),(.46,430,700)):
        at=round(start*RATE)
        add(s, at, len(s)-at, lambda i,t,a=f0,b=f1:
            .25*math.sin(2*math.pi*(a+(b-a)*min(t/.31,1))*t)*env(t,.025,.31))


def win(s, r):
    for start, freq in ((0,392),(.13,494),(.27,587),(.43,784)):
        at=round(start*RATE)
        add(s, at, len(s)-at, lambda i,t,f=freq:
            .22*(math.sin(2*math.pi*f*t)+.18*math.sin(2*math.pi*f*2.01*t))*env(t,.025,.40))
    add(s, 0, len(s), lambda i,t: .035*r.uniform(-1,1)*math.exp(-t*3))


def lose(s, r):
    for start, freq in ((0,330),(.16,277),(.34,220)):
        at=round(start*RATE)
        add(s, at, len(s)-at, lambda i,t,f=freq:
            .28*(math.sin(2*math.pi*f*t)+.12*math.sin(2*math.pi*f*1.49*t))*env(t,.02,.43))
    add(s, 0, len(s), lambda i,t: .045*r.uniform(-1,1)*math.exp(-t*4))


SOUNDS = [
    ("pistol", .34, pistol), ("knife", .36, knife), ("hit", .18, hit),
    ("kill", .48, kill), ("reload", .82, reload), ("empty", .30, empty),
    ("footstep", .17, footstep), ("hurt", .30, hurt), ("respawn", .78, respawn),
    ("win", .90, win), ("lose", .90, lose),
]


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    entries = []
    for i, (name, duration, synth) in enumerate(SOUNDS):
        path = build(name, duration, synth, SEED + i * 997)
        data = base64.b64encode(path.read_bytes()).decode("ascii")
        entries.append(f'  {name}: "{data}"')
    target = ROOT / "audio-data.js"
    target.write_text(
        "// PROTOTYPE - NOT FOR PRODUCTION\n"
        "// Generated by tools/generate-audio.py; embedded WAVs keep file:// play offline.\n"
        "window.DUST_AUDIO_DATA = {\n" + ",\n".join(entries) + "\n};\n",
        encoding="utf-8",
    )
    print(f"Generated {len(SOUNDS)} sounds in {OUT} and {target}")


if __name__ == "__main__":
    main()
