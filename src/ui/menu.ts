// 메뉴 화면 (계획 19): 하단 메뉴에 없는 화면으로 가는 아이콘 격자. 예전 #more 도 여기로
import { attendReady, missionsReady } from '../core/daily';
import { register } from './app';
import { menuHtml } from './hud';
import { today } from './missions';

register('menu', {
  title: '메뉴',
  fit: true,
  render: (s) => menuHtml({ missions: missionsReady(s, today()) + (attendReady(s, today()) ? 1 : 0) }),
});
