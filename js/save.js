// 진행 상황 저장(브라우저 로컬). 저장이 막혀 있어도 게임은 그대로 동작한다.
import { SAVE_KEY } from './config.js';

const fresh = () => ({ unlocked: 1, records: {}, settings: { volume: 0.8, bright: 1, fx: 1, jump: 1, ui: 1, amb: 1, hb: 1 } });

export function load() {
  const d = fresh();
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (s) return { ...d, ...s, records: { ...(s.records || {}) }, settings: { ...d.settings, ...(s.settings || {}) } };
  } catch (e) { /* 저장소 사용 불가 */ }
  return d;
}
export function save(d) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(d)); } catch (e) { /* 무시 */ } }
