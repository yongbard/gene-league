// 아이콘 한 벌 (계획 18, 12-22 새 단장): 직접 그린 SVG, 24칸, 선 2.2. 돈 아이콘만 제 색, 나머지는 글자색(currentColor)
const S = (body: string, fill = false) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" class="ico" ${fill ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"'}>${body}</svg>`;

const ICONS = {
  // 하단 메뉴
  lab: S('<path d="M12 2.5 2.5 11H5v10.5h5.5v-6.5h3v6.5H19V11h2.5z"/>', true),
  train: S('<circle cx="14" cy="4.5" r="2.2"/><path d="M13 8.5 9.5 14l4 2.5 1 5M9.5 14 5 16M12 10l4.5 1.5 3-2.5M8 9.5l3.5-1"/>'),
  synth: S('<path d="M7 2.5c0 6 10 5 10 9.5S7 15.5 7 21.5M17 2.5c0 6-10 5-10 9.5s10 3.5 10 9.5M8 6.5h8M8 17.5h8"/>'),
  gacha: S('<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><circle cx="12" cy="12" r="2.6" fill="currentColor"/>'),
  more: S('<circle cx="5" cy="12" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="19" cy="12" r="2.2"/>', true),
  box: S('<path d="M3 8l9-5 9 5v9l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v9"/>'),
  menu: S('<path d="M4 6h16M4 12h16M4 18h16"/>'),
  // 메뉴 화면
  book: S('<path d="M4 4h7a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 4h-7a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h7z"/>'),
  trophy: S('<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 21h8M9 18h6"/>'),
  calendar: S('<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
  coach: S('<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M17 5l1.3 2.6 2.7.4-2 1.9.5 2.8-2.5-1.3"/>'),
  shop: S('<path d="M4 9h16l-1 11H5zM8 9V7a4 4 0 0 1 8 0v2"/>'),
  trade: S('<path d="M4 8h14l-3-3M20 16H6l3 3"/>'),
  mission: S('<path d="M9 5h10v15H5V9zM9 5v4H5M8.5 14l2 2 4-4"/>'),
  gift: S('<rect x="3.5" y="8" width="17" height="5" rx="1"/><path d="M5 13v7h14v-7M12 8v12M12 8c-2-4-6-3-5 0M12 8c2-4 6-3 5 0"/>'),
  settings: S('<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>'),
  info: S('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>'),
  // 돈 (제 색)
  funds: '<svg viewBox="0 0 24 24" aria-hidden="true" class="ico"><circle cx="12" cy="12" r="10" fill="#f5c04a" stroke="#8a5608" stroke-width="2"/><path d="M8 12h8M12 8v8" stroke="#8a5608" stroke-width="2.4" stroke-linecap="round"/></svg>',
  gems: '<svg viewBox="0 0 24 24" aria-hidden="true" class="ico"><path d="M12 2l8 7-8 13L4 9z" fill="#5ee0ff" stroke="#1a6b8a" stroke-width="1.6" stroke-linejoin="round"/><path d="M4 9h16M12 2 9 9l3 13 3-13z" fill="none" stroke="#1a6b8a" stroke-width="1"/></svg>',
  coins: '<svg viewBox="0 0 24 24" aria-hidden="true" class="ico"><circle cx="12" cy="12" r="10" fill="#c9d3e6" stroke="#5c6a85" stroke-width="2"/><path d="M12 6l1.8 3.8 4.2.5-3.1 2.9.8 4.1L12 15.3 8.3 17.3l.8-4.1L6 10.3l4.2-.5z" fill="#5c6a85"/></svg>',
  // 능력
  speed: S('<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>'),
  stamina: S('<path d="M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6-8 11-8 11z"/><path d="M7 12h3l1.5-3 2 6 1.5-3h2"/>'),
  power: S('<path d="M6.5 6v12M17.5 6v12M3.5 9v6M20.5 9v6M6.5 12h11"/>'),
  guts: S('<path d="M12 22c-4.5 0-7-3-7-6.5 0-4 3-6 3-9 2 1 3 3 3 4 1-2 2-5 1-8 4 2 7 6 7 12 0 4-2.5 7.5-7 7.5z"/>'),
  wits: S('<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>'),
  rest: S('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>'),
  explore: S('<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>'),
  // 경기장 모양
  run: S('<path d="M3 7h18M3 12h18M3 17h18"/><path d="M18 5v14" stroke-dasharray="2 2"/>'),
  swim: S('<rect x="2.5" y="6" width="19" height="12" rx="6"/><rect x="6.5" y="9.5" width="11" height="5" rx="2.5"/>'),
  fly: S('<path d="M3 18c5 0 4-12 9-12s4 12 9 12"/>'),
  hurdle: S('<path d="M5 20V9M19 20V9M3 9h18M3 12.5h18"/>'),
  mixed: S('<path d="M3 16h5c3 0 3-8 6.5-8H21"/><circle cx="19" cy="16" r="2.5"/>'),
  league: S('<path d="M12 2.5l8.5 3v6.5c0 5.5-3.8 8.8-8.5 10.5C7.3 20.8 3.5 17.5 3.5 12V5.5z"/><path d="m12 7 1.6 3.3 3.6.4-2.7 2.5.7 3.6-3.2-1.8-3.2 1.8.7-3.6-2.7-2.5 3.6-.4z" fill="currentColor" stroke="none"/>'),
};

export type IconName = keyof typeof ICONS;
export const ICON_NAMES = Object.keys(ICONS) as IconName[];
export const icon = (name: IconName): string => ICONS[name];
