// 더보기: 나머지 화면으로 가는 길
import { register } from './app';

register('more', {
  title: '더보기',
  render: () => `<header class="top"><h1>더보기</h1></header>
    ${[['book', '도감'], ['league', '리그 순위'], ['races', '경기 일정'], ['genes', '유전자 보관함 · 대기 명단'], ['market', '거래소'], ['coaches', '코치 배치'], ['shop', '코인 상점'], ['settings', '설정 · 백업'], ['credits', '만든 사람']]
      .map(([k, t]) => `<a class="line" href="#${k}">${t}</a>`).join('')}`,
});
