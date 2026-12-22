// 처음 하는 사람 안내 (계획 19): 화면마다 처음 들어가면 말풍선 하나. 본 것은 기기 저장소 gl-guide
const KEY = 'gl-guide';
let mem: string[] = [];

export const GUIDES: Record<string, string> = {
  lab: '연구소예요. 키우는 선수 두 명이 서 있어요. 선수를 바꾸려면 보관함에서 골라요. "훈련하러 가기"로 이번 턴에 할 일을 골라요.',
  turn: '두 선수의 훈련을 하나씩 골라요. 칸 위 얼굴은 이번 턴 코치예요. 코치가 몰린 칸이 많이 올라요. 3턴마다 경기에 꼭 나가요.',
  synth: '유전자 두 개를 골라 새 선수를 만들어요. 부모를 닮고, 아주 가끔 돌연변이가 나와요.',
  gacha: '재화로 선수나 코치를 뽑아요. 카드 뒷면의 빛 색이 등급을 미리 알려 줘요.',
  box: '연구소 자리가 꽉 찼을 때 온 선수와 유전자가 여기 모여요. 카드를 누르면 할 일이 나와요.',
  missions: '매일 임무를 끝내고 출석하면 재화를 받아요.',
};

function seen(): string[] {
  try {
    const st = globalThis.localStorage, v: unknown = st ? JSON.parse(st.getItem(KEY) ?? '[]') : mem;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []; // 같은 주소의 다른 게임이 쓴 값일 수도
  } catch { return mem; }
}

export function guideHtml(name: string): string {
  const screen = name || 'lab'; // 주소가 비어 있는 첫 실행은 연구소
  const text = GUIDES[screen];
  if (!text || seen().includes(screen)) return '';
  return `<div class="guide" role="note"><p>${text}</p><button class="btn-sub" data-act="guideOk" data-screen="${screen}">알겠어요</button></div>`;
}

export function markGuide(screen: string): void {
  mem = [...new Set([...seen(), screen])];
  try { globalThis.localStorage?.setItem(KEY, JSON.stringify(mem)); } catch { /* 이번 실행만 */ }
}
