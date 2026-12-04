# Code-made music bed for the Wrapped video. A major I-V-vi-IV, no samples.
# Usage: python3 synth.py out.wav --beats 44 --last 38 [--bpm 128]
#   --beats: total length in beats (sum of all card beats)
#   --last:  beat where the last card (the share grid) starts; the finale lands there
# With --beats 44 --last 38 --bpm 128 this is byte-identical to the v2 bed.
import numpy as np, wave, sys, argparse, math
ap=argparse.ArgumentParser(); ap.add_argument('out'); ap.add_argument('--beats',type=float,default=44); ap.add_argument('--last',type=float,default=38); ap.add_argument('--bpm',type=float,default=128)
A=ap.parse_args()
SR=44100; BPM=A.bpm; B=60/BPM; DUR=A.beats*B; TOTAL=A.beats; LAST=A.last
N=int(SR*(DUR+0.05)); L=np.zeros(N); R=np.zeros(N)
rng=np.random.default_rng(7)
def at(beat): return int(round(beat*B*SR))
def add(sig, beat, pan=0.0, g=1.0):
    s=at(beat); e=min(N, s+len(sig)); seg=sig[:e-s]*g
    L[s:e]+=seg*(1-pan)**0.5 if pan>0 else seg; R[s:e]+=seg*(1+pan)**0.5 if pan<0 else seg
def t(sec): return np.arange(int(sec*SR))/SR
def hp(x): return np.diff(np.concatenate([[0],x]))
def midi(n): return 440*2**((n-69)/12)
def saw(f,tt,maxh=None):
    h=int(min(40,(SR/2.2)//f)); y=np.zeros_like(tt)
    for k in range(1,h+1): y+=np.sin(2*np.pi*f*k*tt)/k*(-1)**(k+1)
    return y*0.6
# kick
def kick():
    tt=t(0.45); f=48+120*np.exp(-tt*28); ph=2*np.cumsum(f)/SR*np.pi
    return np.sin(ph)*np.exp(-tt*6.5)*1.0 + rng.normal(0,1,len(tt))*np.exp(-tt*300)*0.15
K=kick()
def clap():
    tt=t(0.25); n=rng.normal(0,1,len(tt)); n=hp(hp(n))*0.5
    env=np.zeros_like(tt)
    for d in (0,0.011,0.022): env+=np.where(tt>=d,np.exp(-(tt-d)*(60 if d<0.02 else 14)),0)
    return n*env*0.55
C=clap()
def hat(dec=45):
    tt=t(0.2); n=hp(hp(rng.normal(0,1,len(tt))))
    return n*np.exp(-tt*dec)*0.16
HC=hat(55); HO=hat(12)
def crash():
    tt=t(2.2); n=hp(rng.normal(0,1,len(tt)))
    return n*np.exp(-tt*2.2)*0.22
CR=crash()
chords=[[57,61,64,69],[52,56,59,64],[54,57,61,66],[50,54,57,62]]  # A E F#m D (with octave)
roots=[45,40,42,38]
def stab(notes,length=0.32,bright=1.0):
    tt=t(length); y=np.zeros_like(tt)
    for n in notes:
        for d in (-0.12,-0.05,0,0.06,0.13):
            y+=saw(midi(n+12)*2**(d/12),tt+rng.uniform(0,0.01))
    env=np.exp(-tt*9)*np.minimum(1,tt*400)
    return y*env*0.05*bright
def bass(n,length):
    tt=t(length); f=midi(n)
    y=saw(f,tt)+0.6*np.sin(2*np.pi*f/2*tt)
    env=np.minimum(1,tt*300)*np.exp(-tt*5)
    return np.tanh(y*1.4)*env*0.32
def pluck(n,length=0.18):
    tt=t(length); f=midi(n)
    y=np.sign(np.sin(2*np.pi*f*tt))*0.5+np.sin(2*np.pi*f*2*tt)*0.3
    return y*np.exp(-tt*22)*0.07
END=int(TOTAL-2)
duck=np.ones(N)
for b in range(0,END):
    add(K,b,g=0.95)
    s=at(b); e=min(N,s+int(0.3*SR)); x=np.arange(e-s)/SR
    duck[s:e]=np.minimum(duck[s:e],1-0.65*np.exp(-x*14))
    if b%2==1: add(C,b,g=1.0)
    add(HC,b+0.5,pan=0.25 if b%2 else -0.25)
    if b>=16: add(HC,b+0.25,pan=-0.3,g=0.5); add(HC,b+0.75,pan=0.3,g=0.5)
    if b%4==3 and b>=8: add(HO,b+0.5,g=0.8)
# music layers (ducked bus)
ML=np.zeros(N); MR=np.zeros(N)
def addm(sig,beat,pan=0,g=1.0):
    s=at(beat); e=min(N,s+len(sig)); seg=sig[:e-s]*g
    ML[s:e]+=seg*(1-max(pan,0)); MR[s:e]+=seg*(1+min(pan,0))
for bar in range(math.ceil(END/4)):
    ci=bar%4; base=bar*4
    if base>=END: break
    for pos in (0,0.75,1.5,2.5,3.0,3.5):
        bb=base+pos
        if bb>=END: continue
        bright=1.0 if bar>=1 else 0.75
        addm(stab(chords[ci],bright=bright),bb,pan=0)
    for e8 in range(8):
        bb=base+e8*0.5
        if bb>=END: continue
        if e8%2==1 or bar>=4: addm(bass(roots[ci],0.22),bb,g=1.0 if e8%2 else 0.6)
    if base>=16:
        arp=[chords[ci][k]+12 for k in (0,1,2,3,2,1,3,2)]
        for s16 in range(16):
            bb=base+s16*0.25
            if bb>=END: continue
            addm(pluck(arp[s16%8]),bb,pan=0.35 if s16%2 else -0.35)
# finale: big chord when the last card lands, final stab 2 beats before the end
def bigchord(notes,length):
    tt=t(length); y=np.zeros_like(tt)
    for n in notes+[notes[0]-12]:
        for d in (-0.15,-0.07,0,0.07,0.15): y+=saw(midi(n+12)*2**(d/12),tt)
    return y*np.exp(-tt*1.6)*np.minimum(1,tt*300)*0.035
addm(bigchord(chords[0],1.6),LAST)
add(bigchord(chords[0],1.9)*1.3,END)
add(K,END,g=1.1); add(CR,END,g=1.0); add(bass(33,1.2)*1.2,END)
ML*=duck; MR*=duck
L+=ML; R+=MR
# crashes + reverse riser into the last card
add(CR,0,g=1.0)
if LAST>20: add(CR,16,g=0.8)
add(CR,LAST,g=1.1)
rs=t(2*B); n=hp(rng.normal(0,1,len(rs)))*(rs/rs[-1])**2.5*0.25
add(n,LAST-2)
mix=np.stack([L,R],1)
mix=mix/np.max(np.abs(mix))*1.4; mix=np.tanh(mix)*0.8
fade=int(0.12*SR); mix[-fade:]*=np.linspace(1,0,fade)[:,None]
mix=mix[:int(DUR*SR)]
pcm=(np.clip(mix,-1,1)*32000).astype('<i2')
with wave.open(A.out,'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print('ok',len(pcm)/SR)
