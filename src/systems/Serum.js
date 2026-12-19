// Huyết thanh: nhà khoa học ở trạm tiếp tế chế từ nhựa cây đột biến (+ vàng). Hiệu lực vĩnh viễn.
import { GS } from './GameState.js';

// cost[i]: giá cho lần tiêm thứ i+1
export const SERUMS = {
  vigor: {
    name: 'Huyết thanh sinh lực',
    desc: '+15 máu tối đa cho bạn',
    cost: [{ sap: 3, gold: 15 }, { sap: 5, gold: 25 }, { sap: 7, gold: 35 }],
  },
  resist: {
    name: 'Huyết thanh kháng bào tử',
    desc: (r) => (r >= 2 ? 'Miễn nhiễm bào tử hoàn toàn' : 'Giảm 60% nguy cơ bị ốm vì bào tử'),
    cost: [{ sap: 4, gold: 20 }, { sap: 6, gold: 35 }],
  },
  kin: {
    name: 'Huyết thanh cho gia đình',
    desc: '+10 máu tối đa cho vợ, con và chó',
    cost: [{ sap: 4, gold: 25 }, { sap: 6, gold: 40 }],
  },
};
export const SERUM_ORDER = ['vigor', 'resist', 'kin'];

export function serumRank(id) {
  return GS.s.serums?.[id] || 0;
}

export function serumDesc(id, r) {
  const d = SERUMS[id].desc;
  return typeof d === 'function' ? d(r) : d;
}

/** Hệ số nhân xác suất bị ốm vì bào tử. */
export function sickMul() {
  const r = serumRank('resist');
  return r >= 2 ? 0 : r === 1 ? 0.4 : 1;
}
