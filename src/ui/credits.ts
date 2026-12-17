// 만든 사람: 게임에 들어간 남의 그림·코드의 출처 (LPC 라이선스가 게임 안 표시를 요구함). 고유 캐릭터 카드 그림 출처는 계획 4 에서 더함
import credits from '../assets/lpc/credits.json';
import { esc, register } from './app';

type Credit = { file: string; path: string; authors: string[]; licenses: string[]; urls: string[] };

export function creditSummary(list: Credit[]): { authors: string[]; licenses: string[]; files: number } {
  const uniq = (xs: string[]) => [...new Set(xs)];
  return { authors: uniq(list.flatMap((c) => c.authors)), licenses: uniq(list.flatMap((c) => c.licenses)), files: list.length };
}

register('credits', {
  title: '만든 사람',
  render() {
    const sum = creditSummary(credits);
    return `<header class="top"><a class="back" href="#more">← 더보기</a><h1>만든 사람</h1></header>
    <h2>경기 선수 그림</h2>
    <p>Liberated Pixel Cup(LPC) 캐릭터 그림 ${sum.files}장을 잘라 겹치고 색을 바꿔 씀. 원본: OpenGameArt.org, Universal LPC Spritesheet Character Generator</p>
    <p class="sub">라이선스: ${sum.licenses.map(esc).join(', ')}</p>
    <p class="sub">그린 사람: ${sum.authors.map(esc).join(', ')}</p>
    <h2>3D 엔진</h2>
    <p class="sub">Babylon.js (Apache License 2.0)</p>
    <h2>그림 파일마다</h2>
    ${credits.map((c) => `<p class="sub"><b>${esc(c.path)}</b><br>${c.authors.map(esc).join(', ')} · ${c.licenses.map(esc).join(', ')}<br>${c.urls.map(esc).join('<br>')}</p>`).join('')}`;
  },
});
