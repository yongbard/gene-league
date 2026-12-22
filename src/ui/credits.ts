// 만든 사람: 게임에 들어간 남의 그림·코드의 출처 (LPC 라이선스가 게임 안 표시를 요구함)
import credits from '../assets/lpc/credits.json';
import { esc, register } from './app';

// 카드 그림은 LPC 그림을 참고해 다시 그린 것이라 LPC 와 같은 CC-BY-SA 3.0 (계획 4)
export const CARD_ART_CREDIT = '고유 캐릭터·코치 카드: 아래 LPC 그림을 참고해 FLUX.2-klein-4B(Apache 2.0)로 다시 그림, 부위 나누기 SAM 2.1(Apache 2.0). 카드 그림은 LPC 를 바탕으로 하므로 CC-BY-SA 3.0';

export const FONT_CREDIT = '글꼴: Black Han Sans (Zess Type), Gowun Dodum (Yanghee Ryu). 둘 다 SIL Open Font License 1.1 (OFL)';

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
    <h2>카드 그림</h2>
    <p>${esc(CARD_ART_CREDIT)}</p>
    <h2>글꼴</h2>
    <p class="sub">${esc(FONT_CREDIT)}</p>
    <h2>3D 엔진</h2>
    <p class="sub">Babylon.js (Apache License 2.0)</p>
    <h2>그림 파일마다</h2>
    ${credits.map((c) => `<p class="sub"><b>${esc(c.path)}</b><br>${c.authors.map(esc).join(', ')} · ${c.licenses.map(esc).join(', ')}<br>${c.urls.map(esc).join('<br>')}</p>`).join('')}`;
  },
});
