// 선수·코치 뽑기와 코인 상점 (설계 6-1, 7, 8)
import { CHARACTERS, type CharacterDef } from '../data/characters';
import { COACHES, type CoachDef } from '../data/coaches';
import { applyCharacter } from './birth';
import { addDuplicate, MAX_BREAK } from './breakthrough';
import { randomGenome } from './genome';
import { GACHA_MAX, rollGachaGrade, UNIQUE_MIN, type Grade } from './grades';
import { rand, randInt } from './rng';
import { freeSeats, makeAthlete, placeAthlete, type GameState, type Result } from './state';

export const PULL_COST = 100;
export const PITY_MAX = 200;
export const PICKUP_RATE = 0.3; // 픽업 등급이 나오면 이 확률로 픽업 (12-22 사용자: 0.5 → 0.8 → "너무 그거만 뜸, 조금만" 0.3)
export const SHOP_PRICE: readonly number[] = [10, 20, 40, 80, 200, 400, 800];

export interface Banner { kind: 'athlete' | 'coach'; pickupIds: string[] }
export interface PullItem { grade: Grade; id?: string; result: 'new' | 'break' | 'coins' | 'athlete'; athleteId?: string; pity: boolean }

type Def = CharacterDef | CoachDef;

function chooseDef(s: GameState, pool: readonly Def[], grade: Grade, pickups: readonly Def[]): Def {
  const pickup = pickups.find((d) => d.grade === grade);
  if (pickup && rand(s.rng) < PICKUP_RATE) return pickup;
  const same = pool.filter((d) => d.grade === grade);
  return same[randInt(s.rng, same.length)];
}

// 고유 캐릭터를 처음 얻으면 선수도 생김(뽑기·상점 공통)
function grant(s: GameState, kind: 'char' | 'coach', d: Def): { result: 'new' | 'break' | 'coins'; athleteId?: string } {
  const result = addDuplicate(s, kind, d.id, d.grade);
  if (kind === 'coach' || result !== 'new') return { result };
  const a = makeAthlete(s, { grade: d.grade, genome: applyCharacter(randomGenome(s.rng), d as CharacterDef), characterId: d.id, origin: 'gacha' });
  placeAthlete(s, a);
  return { result, athleteId: a.id };
}

// 오늘의 픽업 (12-21 사용자: 하루에 한 번 바뀜, 12-22: 유니크·전설·신화 한 명씩 3명): 등급마다 명단 순서로 돌아가며. 기기 현지 0시 기준
export const dayNumber = (d: Date): number => Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000);
export function dailyPickups(kind: Banner['kind'], day: number): string[] {
  const ids: string[] = [];
  for (let g = UNIQUE_MIN; g <= GACHA_MAX; g++) {
    const c = (kind === 'athlete' ? CHARACTERS : COACHES).filter((d: Def) => d.grade === g);
    if (c.length) ids.push(c[((day % c.length) + c.length) % c.length].id);
  }
  return ids;
}

export function pull(s: GameState, b: Banner, count: 1 | 10): Result<PullItem[]> {
  const pool: readonly Def[] = b.kind === 'athlete' ? CHARACTERS : COACHES;
  const pickups = b.pickupIds.map((id) => pool.find((d) => d.id === id));
  // 픽업은 유니크 ~ 신화만: 낮은 등급이면 10번째 칸 천장이 '희귀 이상 확정'을 깰 수 있음
  if (!pickups.length || pickups.some((d) => !d || d.grade < UNIQUE_MIN || d.grade > GACHA_MAX)) return { ok: false, reason: '픽업 대상이 이 뽑기에 없음' };
  const picks = pickups as Def[];
  if (s.gems < count * PULL_COST) return { ok: false, reason: '재화 부족' };
  // 최악의 경우(모두 새 선수)를 기준으로 자리를 미리 확인
  if (b.kind === 'athlete' && freeSeats(s) < count) return { ok: false, reason: '연구소와 대기 명단 자리 부족' };

  s.gems -= count * PULL_COST;
  const items: PullItem[] = [];
  for (let i = 0; i < count; i++) {
    const gauge = ++s.pity[b.kind];
    const pity = gauge >= PITY_MAX;
    let grade: Grade;
    const pityDef = pity ? picks[randInt(s.rng, picks.length)] : undefined; // 천장: 픽업 중 하나
    if (pityDef) {
      s.pity[b.kind] = 0;
      grade = pityDef.grade;
    } else {
      const lastOfTen = count === 10 && i === 9 && items.every((x) => x.grade < 2);
      grade = rollGachaGrade(s.rng, lastOfTen ? 2 : undefined);
    }
    if (b.kind === 'athlete' && grade < UNIQUE_MIN) {
      const a = makeAthlete(s, { grade, genome: randomGenome(s.rng), origin: 'gacha' });
      placeAthlete(s, a);
      items.push({ grade, result: 'athlete', athleteId: a.id, pity });
      continue;
    }
    const d = pityDef ?? chooseDef(s, pool, grade, picks);
    items.push({ grade, id: d.id, pity, ...grant(s, b.kind === 'athlete' ? 'char' : 'coach', d) });
  }
  return { ok: true, value: items };
}

export function buy(s: GameState, kind: 'char' | 'coach', id: string): Result<'new' | 'break' | 'coins'> {
  const d = (kind === 'char' ? CHARACTERS : COACHES).find((x: Def) => x.id === id);
  if (!d) return { ok: false, reason: '없는 캐릭터' };
  if (d.grade > GACHA_MAX) return { ok: false, reason: '초월 이상은 합성으로만' };
  const owned = kind === 'char' ? s.charBreak : s.coachBreak;
  if (owned[id] === MAX_BREAK) return { ok: false, reason: '이미 다 돌파함' };
  if (s.coins < SHOP_PRICE[d.grade]) return { ok: false, reason: '코인 부족' };
  if (kind === 'char' && !(id in owned) && freeSeats(s) < 1) return { ok: false, reason: '연구소와 대기 명단이 꽉 참' };
  s.coins -= SHOP_PRICE[d.grade];
  return { ok: true, value: grant(s, kind, d).result };
}
