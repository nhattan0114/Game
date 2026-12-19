// Chặng của chế độ Sinh tồn: cứ 30 đêm là hết một chặng (30, 60, 90…). Đêm cuối chặng MẸ CÂY trâu hơn,
// qua được thì nhận thưởng rồi chơi tiếp, ván không dừng lại.
import { GS } from './GameState.js';
import { STAGE_DAYS, isStageNight } from '../data/enemies.js';
import { refreshFamilyStats } from './Family.js';
import { addCores } from './Cores.js';

const ITEMS = { metal: 15, parts: 10, medicine: 3, bandage: 5 };

/** Ngày này thuộc chặng mấy, và là đêm thứ mấy của chặng. */
export const stageOf = (day = GS.s.day) => Math.ceil(day / STAGE_DAYS);
export const stageText = (day = GS.s.day) => `Chặng ${stageOf(day)}: đêm ${((day - 1) % STAGE_DAYS) + 1}/${STAGE_DAYS}`;

/** Vừa qua đêm `day`: nếu là đêm cuối chặng thì trao thưởng, trả về các dòng thông báo (null nếu không phải). */
export function clearStage(day) {
  if (!isStageNight(day)) return null;
  const s = GS.s;
  const n = stageOf(day);
  const gold = 200 + 100 * n;
  addCores(2);
  GS.addGold(gold);
  for (const [k, q] of Object.entries(ITEMS)) GS.add(k, q);
  refreshFamilyStats();
  for (const p of [s.player, s.family.wife, s.family.child, s.family.dog]) {
    p.down = false;
    p.hp = p.maxHp;
  }
  s.player.sick = false;
  s.player.bleeding = false;
  return { title: `QUA CHẶNG ${n}: ${day} ĐÊM!`, lines: [
    { text: `Nhận 2 Lõi cây và ${gold} vàng.`, color: '#73eff7' },
    { text: '15 sắt vụn, 10 linh kiện, 3 thuốc, 5 băng gạc đã vào kho.', color: '#a7f070' },
    { text: 'Cả nhà hồi đầy máu, hết ốm và hết trọng thương.' },
    { text: `Chặng ${n + 1} kết thúc ở đêm ${day + STAGE_DAYS}.`, color: '#ffcd75' },
  ] };
}
