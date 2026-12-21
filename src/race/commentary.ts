// 실황 자막 (설계 10-1): 재생 기록에서 출발, 선두 바뀜, 기술, 마지막 직선, 사진 판정, 우승
import type { Replay } from '../core/sim';
import { COURSE_SHAPES } from '../data/courses';
import type { RaceDef } from '../data/races';

export function commentary(rp: Replay, name: (i: number) => string, mine: boolean[], skillName: (id: string) => string, event?: RaceDef['event']): { t: number; text: string }[] {
  const out = [{ t: 0, text: '출발!' }];
  const w = rp.finish.indexOf(Math.min(...rp.finish)), wt = rp.finish[w];
  // 마지막 직선: 마지막 곧은 구간 시작(0.85 보다 앞이면 0.85). 커브로 끝나는 코스면 안 말함
  const [lastLen, lastTurn] = COURSE_SHAPES[event ?? 'run'].at(-1)!;
  const straightAt = lastTurn ? Infinity : Math.max(0.85, 1 - lastLen);
  let cur = -1, since = 0, said = -1, lastSaid = -Infinity, straight = false, leg = 0;
  for (let k = 0; k < rp.x.length; k++) {
    const t = k * rp.step, xs = rp.x[k];
    if (t > wt) break;
    const lead = xs.indexOf(Math.max(...xs));
    if (lead !== cur) { cur = lead; since = t; }
    // 1초 넘게 선두를 지키면, 3초에 한 번까지
    if (cur !== said && t - since >= 1 && t - lastSaid >= 3) { out.push({ t, text: `${name(cur)} 선두로!` }); said = cur; lastSaid = t; }
    // 혼합 코스(계획 7): 선두가 다음 구간에 들어설 때
    if (event === 'mixed' && leg < 2 && Math.max(...xs) >= (leg + 1) / 3 * rp.length) out.push({ t, text: ['원형 구간!', '굽은 구간!'][leg++] });
    if (!straight && Math.max(...xs) >= straightAt * rp.length) { out.push({ t, text: '마지막 직선!' }); straight = true; }
  }
  for (const k of rp.skills) out.push({ t: k.t, text: `${name(k.i)}, 「${skillName(k.skillId)}」!` });
  // 장애물 걸림: 내 선수만, 경기마다 2번까지 (자막이 넘치지 않게)
  for (const h of (rp.hits ?? []).filter((h) => mine[h.i]).slice(0, 2)) out.push({ t: h.t, text: `${name(h.i)} 장애물에 걸림!` });
  if (rp.photo) out.push({ t: wt, text: '사진 판정!' });
  out.push({ t: wt, text: `${mine[w] ? '우리 연구소 ' : ''}${name(w)} 우승!` });
  return out.sort((a, b) => a.t - b.t);
}
