import '@fontsource/black-han-sans';
import '@fontsource/gowun-dodum';
import './tokens.css';
import './style.css';
import './ui/lab';
import './ui/athlete';
import './ui/menu';
import './ui/missions';
import './ui/turn';
import './ui/races';
import './ui/synth';
import './ui/genes';
import './ui/gacha';
import './ui/shop';
import './ui/coaches';
import './ui/settings';
import './ui/league';
import './ui/credits';
import './ui/book';
import './ui/hall';
import './ui/market';
import { commit, getState, start } from './ui/app';
import { demoWatch, resumeRace } from './ui/turn';

start();
// 경기 도중 앱을 닫았으면 스퍼트 없이 결과 (계획 21, 12-22 사용자 결정)
if (resumeRace(getState())) commit();
// 스크린숏·브라우저 확인용: ?demo=1#watch 는 경기 세 종목을 바로 재생 (데모는 저장 안 함)
if (new URLSearchParams(location.search).has('demo') && location.hash === '#watch') demoWatch(getState());
// 스크린숏용: ?demo=1&turn=3&go=1#turn 은 경기 시작을 바로 누름 (출전표·스퍼트 버튼 확인)
if (new URLSearchParams(location.search).has('demo') && new URLSearchParams(location.search).has('go')) setTimeout(() => document.querySelector<HTMLElement>('[data-act="end"]')?.click(), 300);
