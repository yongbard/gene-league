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
import './ui/market';
import { getState, start } from './ui/app';
import { demoWatch } from './ui/turn';

start();
// 스크린숏·브라우저 확인용: ?demo=1#watch 는 경기 세 종목을 바로 재생 (데모는 저장 안 함)
if (new URLSearchParams(location.search).has('demo') && location.hash === '#watch') demoWatch(getState());
