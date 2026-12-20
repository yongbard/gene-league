// 카드 그림 재료 (계획 4 작업 2): 명단 모습 → LPC 부품 목록 + 그림 글(영어). 게임에서는 안 씀
import { CHARACTERS, type CharLook } from '../data/characters';
import { COACHES } from '../data/coaches';
import { lookFromChar } from '../core/race';
import type { Grade } from '../core/grades';
import { layersFor } from '../race/sprites';

const ACC_WORDS: Record<string, string> = { bandana: 'bandana', tiara: 'small silver tiara', horns: 'small horns', shades: 'dark visor shades', scarf: 'scarf' };
const w = (s: string) => s.replace(/_/g, ' ');

export function describe(e: { kind: 'character' | 'coach'; look: CharLook; expression?: string; flavor?: string }): string {
  const l = e.look;
  return [
    `${e.kind === 'coach' ? 'middle-aged' : 'young'} ${l.female ? 'woman' : 'man'} with ${w(l.skin)} skin and ${w(l.hairStyle)} ${w(l.hairColor)} hair`,
    ...l.acc.map((a) => ACC_WORDS[a]),
    ...(l.parts.wing ? [`large ${w(l.wings ?? l.hairColor)} feathered wings`] : []),
    ...(l.parts.fin ? ['fish fins on ears and a fish tail'] : []),
    ...(l.parts.muscle ? ['muscular build'] : []),
    `${w(l.shirt)} ${l.top === 'tank' ? 'sleeveless top' : 't-shirt'}`, `${w(l.shorts)} shorts`, `${w(l.shoes)} sneakers`,
    e.kind === 'coach' ? `veteran coach, warm but strict expression, ${e.flavor}` : e.expression,
  ].join(', ');
}

export interface RosterEntry { id: string; kind: 'character' | 'coach'; grade: Grade; name: string; layers: ReturnType<typeof layersFor>; desc: string }

export function roster(): RosterEntry[] {
  return [
    ...CHARACTERS.map((c) => ({ id: c.id, kind: 'character' as const, grade: c.grade, name: c.name, layers: layersFor(lookFromChar(c.look, '')),
      desc: describe({ kind: 'character', look: c.look, expression: c.expression }) })),
    ...COACHES.map((c) => ({ id: c.id, kind: 'coach' as const, grade: c.grade, name: c.name, layers: layersFor(lookFromChar(c.look, '')),
      desc: describe({ kind: 'coach', look: c.look, flavor: c.flavor }) })),
  ];
}
