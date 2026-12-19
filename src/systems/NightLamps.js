// Đèn pha ngoài sân: chạy bằng pin, tự quét qua lại. Dùng song song với đèn pin của con.
import Phaser from 'phaser';
import { GS } from './GameState.js';
import { BEAM } from '../art/sprites.js';
import { NIGHT_MS, HOUSE_X1 } from '../data/night.js';
import { toast } from '../ui/Panel.js';

export const FLOOD_MAX = 2;
export const FLOOD_COST = { parts: 2, nails: 4 };
export const FLOOD_BATTERY = 2; // pin mỗi đèn mỗi đêm
export const FLOOD_SLOW = 0.75; // tốc độ quái khi bị đèn pha rọi
export const FLOOD_DMG = 1.15; // sát thương quái phải nhận thêm
// mỗi đèn canh một nửa sân, gắn ở hai đầu mặt tiền nhà
const SPOTS = [{ x: 98, y: 52, mid: 0.3 }, { x: 98, y: 224, mid: -0.3 }];
const SWEEP = 0.3;

/** Quái có chạm vào luồng sáng gốc `src`, góc `ang` không (tính cả thân quái). */
export function beamHits(src, ang, e) {
  const dx = e.x - src.x;
  const dy = e.y - src.y;
  const d = Math.hypot(dx, dy);
  if (d > BEAM.range + e.def.r) return false;
  return Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(dy, dx) - ang)) < BEAM.half + Math.atan2(e.def.r, d);
}

export class NightLamps {
  /** Tạo sau NightFamily: đèn pin của con được lấy pin trước. */
  constructor(scene) {
    this.scene = scene;
    const { house, inv } = GS.s;
    const built = house.flood || 0;
    const want = house.floodOff ? 0 : built;
    const lit = Math.min(want, Math.floor(inv.battery / FLOOD_BATTERY));
    inv.battery -= lit * FLOOD_BATTERY;
    if (lit < want) toast(scene, lit ? 'Thiếu pin — chỉ bật được 1 đèn pha.' : 'Hết pin — đèn pha ngoài sân không sáng.', '#ef7d57');
    this.lamps = SPOTS.slice(0, built).map((p, i) => {
      const l = { ...p, on: i < lit, ang: p.mid };
      l.img = scene.add.image(p.x - 3, p.y, 'lamp_hand').setDepth(p.y + 20).setRotation(p.mid).setAlpha(l.on ? 1 : 0.6);
      if (!l.on) return l;
      l.eraser = scene.make.image({ key: 'beam', add: false }).setOrigin(0, 0.5).setPosition(p.x, p.y);
      l.beam = scene.add.image(p.x, p.y, 'beam').setOrigin(0, 0.5).setTint(0xbfe4ff).setBlendMode('ADD').setDepth(10000.1);
      return l;
    });
  }

  covers(e) {
    if (e.dying || e.emerging || e.x <= HOUSE_X1) return false;
    return this.lamps.some((l) => l.on && beamHits(l, l.ang, e));
  }

  update(time) {
    const day = Phaser.Math.Clamp((1 - this.scene.elapsed / NIGHT_MS) / 0.1, 0, 1);
    this.lamps.forEach((l, i) => {
      if (!l.on) return;
      l.ang = l.mid + Math.sin(time / 1700 + i * Math.PI) * SWEEP;
      l.img.setRotation(l.ang);
      l.eraser.setRotation(l.ang);
      l.beam.setRotation(l.ang).setAlpha(0.2 * day);
    });
  }

  /** Khoét vùng sáng trên lớp bóng tối. */
  erase(dark) {
    for (const l of this.lamps) if (l.on) dark.erase(l.eraser);
  }
}
