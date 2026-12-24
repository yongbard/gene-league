# 화면 재료 그림 (계획 25, 12-24 사용자가 고른 견본): 질감, 9칸 틀, 등급 틀, 배경, 카드 뒷면 → src/assets/ui/*.png
# 1 도트 = 화면 2px. 도트 크기로 그린 뒤 2배로 저장. 색은 src/tokens.css 의 색 22개와 같음
# 실행(몇 초): PYTHONUTF8=1 C:\Users\USER\anaconda3\envs\audio_1\python.exe src/tools/pixel_ui.py
import random
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
OUT = Path(__file__).resolve().parents[1] / 'assets' / 'ui'
P = dict(k='#0b1020', n1='#141c33', n2='#1f2a48', n3='#2e3d63', n4='#48598a', n5='#7c8db8', n6='#b9c4dc',
         c1='#f4ecd8', c2='#d6c9aa', c3='#94866a', g1='#ffd970', g2='#f0b134', g3='#b06d1b', g4='#663a14',
         t1='#c9573a', t2='#a9432f', t3='#7f2f28', t4='#54201f', e1='#7fce6e', e2='#3f9157', e3='#28583d', e4='#1b3b30')
rgb = lambda h: tuple(int(h[i:i+2], 16) for i in (1, 3, 5))
C = {k: rgb(v) + (255,) for k, v in P.items()}
B4 = np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]]) / 16

def save(im, name, s=2):
    im.resize((im.width*s, im.height*s), Image.NEAREST).save(OUT / f'{name}.png')


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    # ---------- 질감 ----------
    R = random.Random(7)
    def tile(w, h, base, spots, streak=0):
        im = Image.new('RGBA', (w, h), C[base]); d = im.load()
        for c, k in spots:
            for _ in range(k):
                x, y, L = R.randrange(w), R.randrange(h), R.randint(1, streak) if streak else 1
                for i in range(L): d[(x+i) % w, y] = C[c]
        return im
    T = dict(metal=tile(48, 48, 'n2', [('n3', 3), ('n1', 4)], 7), well=tile(48, 48, 'n1', [('k', 5)], 4),
             track=tile(48, 48, 't2', [('t1', 120), ('t3', 170)]), gold=tile(48, 48, 'g2', [('g1', 4)], 5), off=tile(48, 48, 'n3', [('n2', 10)], 8))
    cl = Image.new('RGBA', (4, 4), C['c1']); [cl.putpixel(p, C['c2']) for p in ((0, 0), (2, 2))]; T['cloth'] = cl
    led = Image.new('RGBA', (3, 3), C['k']); led.putpixel((1, 1), C['n1']); T['led'] = led
    for k, v in T.items(): save(v, 't_' + k)
    # 9칸 틀: 모서리 2도트 깎음, 위 밝고 아래 어두움, thick = 아래 두께
    def frame(name, fill, hi, lo, edge='k', thick=0, rivet=None, inset=False):
        N = 16; im = Image.new('RGBA', (N, N)); d = ImageDraw.Draw(im); b = N - 1 - thick
        def oct_(x0, y0, x1, y1, c, q): d.polygon([(x0+q,y0),(x1-q,y0),(x1,y0+q),(x1,y1-q),(x1-q,y1),(x0+q,y1),(x0,y1-q),(x0,y0+q)], fill=C[c])
        oct_(0, 0, N-1, N-1, edge, 2)
        if thick: oct_(1, 1, N-2, N-2, lo, 1)
        oct_(1, 1, N-2, b-1, fill, 1)
        d.line([(2, 1), (N-3, 1)], fill=C[lo if inset else hi]); d.line([(1, 2), (1, b-3)], fill=C[lo if inset else hi])
        if not thick: d.line([(2, N-2), (N-3, N-2)], fill=C[hi if inset else lo]); d.line([(N-2, 2), (N-2, N-3)], fill=C[hi if inset else lo])
        if rivet:
            for x, y in ((3, 3), (N-4, 3), (3, N-4), (N-4, N-4)): im.putpixel((x, y), C[rivet])
        save(im, 'f_' + name)
    frame('metal', 'n2', 'n4', 'n1', rivet='n5'); frame('well', 'n1', 'n3', 'k', inset=True); frame('cloth', 'c1', 'c1', 'c3', 'c3', rivet='c3')
    frame('track', 't2', 't1', 't4', thick=2); frame('gold', 'g2', 'g1', 'g3', thick=3); frame('off', 'n3', 'n4', 'n1', thick=2); frame('sel', 'n2', 'g3', 'g3', 'g2'); frame('led', 'k', 'n4', 'k', 'n4')
    # 등급 틀: 색 3단계, 아래 눈금이 등급 수
    GC = ['#8e97a8', '#4fae5a', '#3f86e0', '#9a5be0', '#f0b134', '#ee7a34', '#e0474c', '#e9edf5', '#9c7a2e', '#a78bfa']
    for g, h in enumerate(GC):
        c = rgb(h); hi = tuple(min(255, int(v*1.0 + 60)) for v in c) + (255,); lo = tuple(int(v*.5) for v in c) + (255,); bg = tuple(int(v*.28 + w*.72) for v, w in zip(c, rgb(P['n1']))) + (255,)
        im = Image.new('RGBA', (56, 60), C['k']); d = ImageDraw.Draw(im)
        d.rectangle((1, 1, 54, 58), fill=lo); d.rectangle((1, 1, 53, 57), fill=c + (255,)); d.line([(1, 1), (53, 1)], fill=hi); d.line([(1, 1), (1, 57)], fill=hi)
        d.rectangle((3, 3, 52, 52), fill=C['k']); d.rectangle((4, 4, 51, 51), fill=bg)
        bg2 = tuple(int(v*.45 + w*.55) for v, w in zip(c, rgb(P['n1']))) + (255,)
        for y in range(4, 52):
            for x in range(4, 52):
                if (y-4)/62 > B4[y % 4, x % 4] + .12: im.putpixel((x, y), bg2)
        if g == 9:
            for x in range(56):
                cc = rgb(['#e0474c', '#f0b134', '#4fae5a', '#3f86e0', '#9a5be0'][min(4, x * 5 // 56)]) + (255,)
                for y in range(60):
                    if not (3 <= x <= 52 and 3 <= y <= 52) and 0 < x < 55 and 0 < y < 59: im.putpixel((x, y), cc)
        for i in range(g + 1): d.rectangle((5 + i*4 + (i >= 5)*3, 54, 7 + i*4 + (i >= 5)*3, 55), fill=C['k'])
        for q in ((0,0),(55,0),(0,59),(55,59)): im.putpixel(q, (0,0,0,0))
        save(im, f'grade{g}')

    # ---------- 배경 (220 x 480 도트: 폭 440px 폰까지) ----------
    W, H = 220, 480
    def dith(im, y0, y1, a, b, x0=0, x1=W):
        for y in range(y0, y1):
            t = (y - y0) / max(1, y1 - y0)
            for x in range(x0, x1): im.putpixel((x, y), C[b if t > B4[y % 4, x % 4] else a])
    def stand(im, y0, y1, lit=.12):
        d = ImageDraw.Draw(im); d.rectangle((0, y0, W, y1), fill=C['n1'])
        for r, y in enumerate(range(y0 + 2, y1 - 2, 5)):
            d.line([(0, y + 4), (W, y + 4)], fill=C['k'])
            for x in range((r % 2) * 2, W, 4):
                if R.random() < .82:
                    h = R.random(); c = C['n4' if h < .5 else 'n3']; s = C[R.choice(['c3', 'g3', 't3', 'n5', 'e3']) if R.random() < lit*3 else 'n2']
                    d.rectangle((x, y, x + 1, y + 1), fill=c); d.rectangle((x - 1, y + 2, x + 2, y + 3), fill=s)
        for x in range(0, W, 48): d.rectangle((x, y0, x + 2, y1), fill=C['k'])
    def tower(im, x, y, base):
        d = ImageDraw.Draw(im); d.rectangle((x + 9, y + 16, x + 11, base), fill=C['n3']); d.line([(x + 9, y + 16), (x + 9, base)], fill=C['n4'])
        d.rectangle((x, y, x + 20, y + 15), fill=C['k'])
        for i in range(4):
            for j in range(3): d.rectangle((x + 2 + i*5, y + 2 + j*5, x + 4 + i*5, y + 4 + j*5), fill=C['c1']); im.putpixel((x + 4 + i*5, y + 4 + j*5), C['g1'])
    def cone(im, x, y, dx, L, c):
        for yy in range(y, y + L):
            t = (yy - y) / L; cx = x + dx * t; w = 9 + 34 * t
            for xx in range(max(0, int(cx - w)), min(W, int(cx + w))):
                if (1 - t) * .5 > B4[yy % 4, xx % 4]: im.putpixel((xx, yy), C[c])
    def ads(im, y, h=9):
        d = ImageDraw.Draw(im); d.rectangle((0, y, W, y + h), fill=C['k'])
        for i, x in enumerate(range(0, W, 39)):
            c = ['n4', 'c2', 't2', 'c2', 'n4'][i % 5]; d.rectangle((x + 1, y + 1, x + 37, y + h - 1), fill=C[c])
            for j in range(4): d.rectangle((x + 7 + j*7, y + 3, x + 10 + j*7, y + h - 3), fill=C['k' if c == 'c2' else 'n1' if c == 'n4' else 't4'])
    home = Image.new('RGBA', (W, H), C['k']); dith(home, 40, 125, 'k', 'n1')
    for _ in range(26): home.putpixel((R.randrange(W), R.randrange(45, 100)), C['n4'])
    cone(home, 24, 78, 50, 150, 'n3'); cone(home, W - 24, 78, -50, 150, 'n3')
    stand(home, 132, 172); tower(home, 14, 62, 134); tower(home, W - 34, 62, 134); ads(home, 172, 10)
    y0 = 183
    for y in range(y0, H):
        t = (y - y0) / 90 + .28
        for x in range(W):
            u = (x - W // 2) / t; lane = u / 34
            f = lane - np.floor(lane); edge = min(f, 1 - f) * 34 * t
            c = 't2' if abs(u) < 137 else 'e3'
            if c == 't2':
                r = R.random(); c = 't1' if r < .06 else 't3' if r < .06 + .10 + max(0, y - 270) / 300 else c
                if edge < .55 + t * .35 : c = 'c2'
            elif R.random() < .2: c = 'e4'
            home.putpixel((x, y), C[c])
    save(home, 'bg_home')
    # 입장 통로: 끝에서 등급 색 빛
    tun = Image.new('RGBA', (W, H), C['k']); lt = [rgb(x) + (255,) for x in ('#2a1420', '#54201f', '#8f2f35', '#e0474c', '#ffb0a0')]
    cx, cy = W // 2, 128
    for y in range(H):
        for x in range(W):
            r = max(abs(x - cx) / 40, (abs(y - cy) / 74)); v = 1.0 / max(r, .35) ** 1.25
            lv = v * 2.0 + (B4[y % 4, x % 4] - .5) * .9
            if y > cy + 74 * min(r, 1) and abs(x - cx) / 40 < (y - cy) / 74: lv += .25
            i = int(np.clip(lv, 0, 4)); wall = r > 1 and int(np.log(r) * 5) != int(np.log(max(r - .035 * r, .01)) * 5)
            tun.putpixel((x, y), C['k'] if wall or i == 0 and False else lt[max(0, i - (1 if wall else 0))])
    save(tun, 'bg_gacha')
    # 카드 뒷면 (56 x 75 도트): 철판에 유전자 두 줄. 테두리 등급 색은 CSS 가 칠함
    bk = Image.new('RGBA', (56, 75), C['n1']); d = ImageDraw.Draw(bk)
    for y in range(75):
        for x in range(56):
            if (x + y) % 8 == 0 or (x - y) % 8 == 0: bk.putpixel((x, y), C['n2'])
    d.rectangle((12, 14, 43, 60), fill=C['k']); d.rectangle((14, 16, 41, 58), fill=C['n2'])
    for y in range(18, 57):
        u = int(round(8 * np.sin((y - 18) / 38 * 2 * np.pi)))
        if (y - 18) % 4 == 2: d.line([(28 - abs(u), y), (28 + abs(u), y)], fill=C['n4'])
        for q, c in ((u, 'g2'), (-u, 'n6')): d.rectangle((27 + q, y, 29 + q, y), fill=C[c])
    save(bk, 'back')
