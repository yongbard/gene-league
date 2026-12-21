# 고유 캐릭터 자동 명단 (계획 15, 설계 7 "300명이면 자동화"). 264명을 씨앗으로 늘 같게 만들고, 앞에서 COUNT 명만 src/data/characters_gen.ts 에 씀.
# 44명 묶음마다 유니크 24 · 전설 13 · 신화 7 (6묶음 = 264, 1단계 36명과 합쳐 300).
# 실행: PYTHONUTF8=1 C:\Users\USER\anaconda3\python.exe src/tools/gen_roster.py {COUNT}
import json
import random
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
COUNT = int(sys.argv[1]) if len(sys.argv) > 1 else 44
TOTAL, BATCH = 264, 44
rng = random.Random(20261221)

existing = {'도르간', '세린', '카라', '바론', '리아', '토마', '미오', '가렉', '하나', '쥬드', '오렌', '세나', '니엘', '아스트라', '볼칸', '네레아',
            '카이엔', '피오', '라그나', '실피아', '마루', '에테르', '오르도', '제네시스', '레온', '유리', '타오', '보라', '진', '한별', '카산',
            '세라', '루크', '미르', '아론', '이브'}
FIRST = list('가나다라마바사아자차카타파하세레리미유시지도로루보소수주해은별솔윤현태호연서이우재민준채도린')
SECOND = ['온', '린', '아', '나', '리', '로', '하', '윤', '진', '별', '솔', '빈', '율', '안', '오', '희', '란', '엘', '든', '후', '우', '결', '담', '새', '현', '건', '람', '이', '울', '인']
names: list[str] = []
pool = [a + b for a in FIRST for b in SECOND if a != b]
rng.shuffle(pool)
for n in pool:
    if n not in existing and n not in names:
        names.append(n)
    if len(names) == TOTAL:
        break

# 기술: 앞말(어떻게) x 뒷말(무엇을). 이름은 겹치지 않게
PRE = {'질풍': '질풍처럼', '번개': '번개처럼', '강철': '강철 같은 다리로', '황금': '눈부시게', '새벽': '아무도 깨기 전에', '불꽃': '불꽃처럼 타오르며',
       '은빛': '은빛 궤적을 그리며', '천둥': '천둥 같은 발소리로', '무한': '끝없이', '유성': '유성처럼', '태양': '한낮의 태양처럼', '달빛': '조용히',
       '그림자': '그림자처럼 붙어서', '돌풍': '돌풍처럼', '거인': '땅을 울리며', '비수': '날카롭게', '정밀': '한 치 오차 없이', '침묵': '말없이',
       '광속': '눈에 보이지 않게', '야수': '사납게', '얼음': '차갑고 침착하게', '전격': '단숨에', '폭풍': '폭풍처럼'}
SUF = {'스퍼트': '마지막 직선을 치고 나간다', '스타트': '출발선을 박차고 나간다', '추월': '앞 선수를 제친다', '코너링': '코너를 빠져나간다',
       '페이스': '끝까지 같은 속도를 지킨다', '질주': '트랙을 내달린다', '돌파': '무리를 뚫고 나간다', '역전': '마지막에 순위를 뒤집는다',
       '가속': '속도를 끌어올린다', '도약': '허들을 넘는다', '피니시': '결승선을 가른다', '인코스': '안쪽 레인을 파고든다'}
TAKEN_SKILLS = {'번개 질주'}  # 1단계 고유 기술과 겹치는 것
skills = [(p, s) for p in PRE for s in SUF if f'{p} {s}' not in TAKEN_SKILLS]
rng.shuffle(skills)

HAIR = ['afro', 'bangs', 'bob', 'buzzcut', 'curly_short', 'idol', 'long', 'long_messy', 'messy1', 'pigtails', 'pixie', 'spiked', 'swoop']
HAIR_F = ['bangs', 'bob', 'idol', 'long', 'long_messy', 'pigtails', 'pixie', 'curly_short', 'swoop']
HAIR_M = ['afro', 'buzzcut', 'curly_short', 'messy1', 'spiked', 'swoop', 'bob', 'long_messy']
HAIR_C = ['ash', 'black', 'blonde', 'blue', 'carrot', 'chestnut', 'dark_brown', 'dark_gray', 'ginger', 'gold', 'gray', 'green', 'light_brown', 'navy',
          'orange', 'pink', 'platinum', 'purple', 'raven', 'red', 'redhead', 'rose', 'sandy', 'strawberry', 'violet', 'white']
SKIN = ['amber', 'black', 'blue', 'bronze', 'brown', 'lavender', 'light', 'olive', 'pale_green', 'taupe']
CLOTH = ['black', 'blue', 'bluegray', 'brown', 'charcoal', 'forest', 'gray', 'green', 'lavender', 'maroon', 'navy', 'orange', 'pink', 'purple', 'red',
         'rose', 'sky', 'slate', 'tan', 'teal', 'white', 'yellow']
WING_C = ['white', 'ash', 'gold', 'blue', 'pink', 'rose', 'violet', 'gray', 'black', 'platinum']
ACC = ['bandana', 'tiara', 'horns', 'shades', 'scarf']
PERS = ['competitive', 'calm', 'diligent', 'social', 'timid', 'lazy', 'moody', 'stubborn']
STRAT = ['front', 'stalker', 'mid', 'closer']
TRAITS = ['secondWind', 'steadyPace', 'ironLung', 'deepBreath', 'coolBlood', 'quickStart', 'longStride', 'burstStep', 'lightFeet', 'sharpEyes',
          'ironFrame', 'powerKick', 'thickHide', 'springTendon', 'lowCenter', 'bigStage', 'cornerSense', 'focus', 'clearMind', 'lateBloomer',
          'quickRecovery', 'sturdy', 'longPrime', 'painTolerance', 'growthSpurt', 'windRider', 'waterSense', 'rainLover', 'crowdFuel', 'nightOwl']
MUTATION = ['endlessHeart', 'lightning', 'titanBlood', 'prodigy', 'ageless', 'stormBorn']
EXPR = ['confident grin', 'calm smile', 'fierce determined eyes', 'bright cheerful smile', 'shy nervous look', 'cool composed look',
        'playful wink', 'serious focused face', 'sleepy relaxed smile', 'proud smile', 'gentle smile', 'wild toothy grin', 'stoic face',
        'excited sparkling eyes', 'mysterious smile', 'determined frown', 'friendly grin', 'dreamy gaze', 'smug smirk', 'earnest look']
PARTS = ['-', '-', '-', 'm', 'w', 'f', 'm', 'w', 'f', 'mw', 'wf', 'mf']  # 부위 없음이 조금 더 많게

out = []
for i in range(TOTAL):
    b = i % BATCH
    grade = 4 if b < 24 else 5 if b < 37 else 6
    female = rng.random() < 0.5
    parts = rng.choice(PARTS if grade < 6 else ['mw', 'wf', 'mf', 'mwf', 'w', 'm'])
    pre, suf = skills[i]
    top = 'tank' if ('m' in parts and rng.random() < 0.7) else rng.choice(['shirt', 'shirt', 'tank'])
    acc = [a for a in rng.sample(ACC, rng.choice([0, 1, 1, 2])) if not (a == 'tiara' and not female and rng.random() < 0.7)]
    look = ' '.join([
        'f' if female else 'm', parts, rng.choice(SKIN), rng.choice(HAIR_F if female else HAIR_M), rng.choice(HAIR_C), top,
        rng.choice(CLOTH), rng.choice(CLOTH), rng.choice(['white', 'black', 'red', 'blue', 'yellow', 'gray', 'sky', 'pink', 'orange']),
        rng.choice(WING_C) if 'w' in parts else '-', ','.join(acc) or '-'])
    trait = rng.choice(MUTATION) if grade == 6 and rng.random() < 0.4 else rng.choice(TRAITS)
    out.append([f'u{37 + i}', names[i], grade, rng.choice(PERS), rng.choice(STRAT), trait, pre + ' ' + suf, f'{PRE[pre]} {SUF[suf]}', look, rng.choice(EXPR)])

# 12-22 검토: 낱말로 읽히거나 어색한 이름, 앞뒤가 안 맞는 기술 설명은 다 만든 뒤 덮어씀 (난수 순서를 안 바꾸려고)
NAME_FIX = {'u40': '한결', 'u64': '이든', 'u76': '미루', 'u85': '지호', 'u97': '수호', 'u128': '서하', 'u172': '우진', 'u181': '자민',
            'u182': '호연', 'u254': '해람', 'u262': '파랑', 'u269': '다윤'}
DESC_FIX = {'강철 페이스': '강철 같은 다리로 끝까지 속도를 지킨다', '전격 페이스': '단숨에 올린 속도를 끝까지 지킨다',
            '무한 스타트': '지치지 않는 다리로 출발선을 박차고 나간다', '무한 피니시': '끝없는 힘으로 결승선을 가른다',
            '그림자 스타트': '그림자처럼 소리 없이 출발선을 박차고 나간다'}
for r in out:
    r[1] = NAME_FIX.get(r[0], r[1])
    r[7] = DESC_FIX.get(r[6], r[7])
assert len({r[1] for r in out} | existing) == len(out) + len(existing), '이름 겹침'

rows = '\n'.join('  ' + json.dumps(r, ensure_ascii=False) + ',' for r in out[:COUNT])
(ROOT / 'src/data/characters_gen.ts').write_text(
    '// 자동으로 만든 고유 캐릭터 (계획 15, src/tools/gen_roster.py 가 씀 — 손으로 고치지 말고 도구를 고쳐 다시 만듦)\n'
    '// [id, 이름, 등급, 성격, 작전, 대표 특성, 고유 기술, 기술 설명, 모습, 표정]\n'
    'export const GEN_CHARACTERS: [string, string, number, string, string, string, string, string, string, string][] = [\n'
    + rows + '\n];\n', encoding='utf-8', newline='\n')
print(COUNT, 'of', TOTAL, '->', 'src/data/characters_gen.ts')
