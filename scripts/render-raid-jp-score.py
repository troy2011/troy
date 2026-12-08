import numpy as np, wave, sys
from pathlib import Path
rng=np.random.default_rng(172)
R=44100
out=Path(sys.argv[1])
def make(length):return np.zeros((round(length*R),2))
def add(b,x,at,pan=0):
 n=round(at*R)
 if n<0:
  x=x[-n:];n=0
 w=min(len(x),len(b)-n)
 if w>0:b[n:n+w]+=x[:w,None]*np.sqrt([(1-pan)/2,(1+pan)/2])
def bell(f,L=1.,v=.4):
 t=np.arange(round(L*R))/R
 e=(1-np.exp(-1000*t))*np.exp(-t/(L/4.7))
 return v*e*sum(np.sin(2*np.pi*f*r*t)*amp for r,amp in [(1,1),(2.01,.42),(2.78,.28),(4.24,.13),(6.8,.08)])
def strings(f,L=1.,v=.3):
 t=np.arange(round(L*R))/R
 env=np.minimum(1,t/.10)*np.minimum(1,(L-t)/.19)
 return v*env*(np.sin(2*np.pi*f*t+.14*np.sin(t*25))+ .40*np.sin(2*np.pi*f*2.001*t)+.18*np.sin(2*np.pi*f*3.006*t))
def thump(L=.65,v=.9):
 t=np.arange(round(L*R))/R
 trans=rng.standard_normal(len(t))
 return v*(np.sin(2*np.pi*(31*t+2.6*(1-np.exp(-t*25))))*np.exp(-t*11)+.19*trans*np.exp(-t*83))*np.minimum(1,t/.002)
def metal(L=.6,v=.32):
 t=np.arange(round(L*R))/R; n=rng.standard_normal(len(t))
 return v*(.18*n*np.exp(-t*23)+sum(np.sin(2*np.pi*f*t)*a*np.exp(-t*d) for f,a,d in [(235,.55,16),(679,.36,11),(1298,.24,15),(2337,.20,22),(3531,.19,25)]))*np.minimum(1,t/.002)
def hz(n):return 440*2**((n-69)/12)
def mixecho(b):
 dry=b.copy()
 for delay,g in [(.087,.085),(.139,.059),(.223,.043)]:
  d=int(R*delay);b[d:]+=dry[:-d,::-1]*g
 return b
def write(name,b):
 x=np.tanh(mixecho(b)*.78); x[-330:]*=np.linspace(1,0,330)[:,None];x[:110]*=np.linspace(0,1,110)[:,None]
 with wave.open(str(out/(name+'.wav')),'wb') as f:f.setparams((2,2,R,0,'NONE','not compressed'));f.writeframes((x*32767).astype('<i2').tobytes())
entry=make(2.8)
for i in range(6):add(entry,metal(.26,.17+i*.03),.46+i*.065,(-1)**i*.22)
add(entry,thump(.9,.72),.91)
for i,n in enumerate([38,50,57,62,65,69]):add(entry,bell(hz(n),1.45,.16 if i>1 else .26),.92+i*.039,(i-2)*.12)
write('jp-enter',entry)
win=make(3.1)
add(win,thump(1,.84),0)
add(win,metal(.85,.7),.018)
for i,n in enumerate([62,69,74,77,81,86]):
 add(win,bell(hz(n),1.4,.25-i*.018),.026+i*.071,(-1)**i*.3)
for i,n in enumerate([38,50,57,62,65,69]):
 add(win,strings(hz(n)*.999,1.8,.10 if i<3 else .069),.11+i*.075,(i-3)*.16)
for i in range(17):
 add(win,metal(.26,.11),.11+(i*.036)**1.12, rng.uniform(-.65,.65))
write('jp-payout',win)
coin=make(.35)
add(coin,bell(1450,.32,.27),0,-.12)
add(coin,bell(2189,.27,.13),.046,.16)
write('jp-drop',coin)
# 16 bars in 6/8; restrained strings, brushed timpani, glass against darker waves.
step=.245; cycle=step*96; loop=make(cycle+.1)
chords=[[38,50,53,57],[34,46,50,53],[41,48,53,57],[36,48,52,55]]
for j in range(-1,17):
 c=chords[(j//2)%4]; at=6*j*step
 for k,n in enumerate(c):
  add(loop,strings(hz(n),1.71,.054 if k==0 else .021),at-.08,(k-1.5)*.23)
 for k in [0,3]:
  add(loop,thump(.24,.085 if k==0 else .057),at+k*step)
 for k,tone in [(1,2),(2,3),(4,1),(5,2)]:
  add(loop,bell(hz(c[tone]+(24 if (j+k)%5==0 else 12)),.52,.075 if k%2 else .09),at+k*step,(k-3)*.15)
loop=loop[:round(cycle*R)];write('jp-tide',loop)
