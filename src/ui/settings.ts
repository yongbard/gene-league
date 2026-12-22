// 설정: 내보내기, 가져오기, 새 게임 (계획 2 작업 11)
import { exportSave, importSave } from '../core/save';
import { newGame, type GameState } from '../core/state';
import { register, replaceState } from './app';
import { prefs, setPrefs, type Prefs } from './prefs';

let confirmNew = 0;

register('settings', {
  title: '설정',
  render: (s: GameState) => `<header class="top"><a class="back" href="#menu">← 메뉴</a><h1>설정 · 백업</h1></header>
    <h2>연출</h2>
    <p class="sub">뽑기 연출</p><div class="seg">${(['normal', 'fast', 'result'] as const).map((k) => `<button class="${prefs().reveal === k ? 'on' : ''}" data-act="pref" data-reveal="${k}">${{ normal: '보통', fast: '빠르게', result: '결과만' }[k]}</button>`).join('')}</div>
    <p class="sub">움직임 줄이기 (빛줄기·입자·화면 전환을 멈춰요)</p><div class="seg"><button class="${prefs().still ? '' : 'on'}" data-act="pref" data-still="0">끔</button><button class="${prefs().still ? 'on' : ''}" data-act="pref" data-still="1">켬</button></div>
    <h2>내보내기</h2><p class="sub">이 글을 메모장 등에 복사해 두면 다른 기기에서 이어서 할 수 있어요.</p>
    <textarea readonly onclick="this.select()">${exportSave(s)}</textarea>
    <h2>가져오기</h2><textarea id="importText" placeholder="내보낸 글을 붙여 넣으세요"></textarea>
    <div class="actions"><button data-act="import">가져오기</button></div>
    <h2>새 게임</h2><div class="actions"><button class="danger" data-act="new">${['새 게임', '지금 게임이 사라져요. 정말요?', '마지막 확인: 새 게임 시작'][confirmNew]}</button></div>`,
  act(_s, act, data) {
    if (act !== 'new') confirmNew = 0;
    if (act === 'pref') setPrefs(data.reveal ? { reveal: data.reveal as Prefs['reveal'] } : { still: data.still === '1' });
    if (act === 'import') {
      const text = (document.getElementById('importText') as HTMLTextAreaElement | null)?.value ?? '';
      const g = importSave(text);
      if (!g) return '가져오지 못했어요. 글이 잘렸거나 다른 게임의 글이에요';
      replaceState(g);
      return '가져왔어요';
    }
    if (act === 'new') {
      if (++confirmNew < 3) return;
      confirmNew = 0;
      replaceState(newGame(Date.now() % 2 ** 31));
      location.hash = '#lab';
      return '새 게임을 시작했어요';
    }
  },
});
