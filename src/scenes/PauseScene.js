// Tạm dừng (Esc hoặc P) khi đang ở thành phố hoặc ban đêm.
import { diff } from '../data/difficulty.js';
import Phaser from 'phaser';
import { GS } from '../systems/GameState.js';
import { txt, button, panel } from '../ui/Panel.js';
import { Sfx } from '../systems/Sfx.js';

/**
 * Đồng hồ của màn chơi đứng yên khi màn bị dừng (tạm dừng, mở cửa hàng). Nếu không, các mốc thời gian
 * như nạp đạn, hồi chiêu, đạn bay sẽ trôi qua hết trong lúc dừng.
 */
function freezeClock(scene) {
  const { sys } = scene;
  sys.lostTime = 0; // create() chạy lại mỗi lần vào màn: đồng hồ bắt đầu khớp với vòng lặp game
  if (sys.frozenClock) return;
  sys.frozenClock = true;
  const step = sys.step;
  sys.step = (time, delta) => step.call(sys, time - sys.lostTime, delta);
  let at = 0;
  sys.events.on('pause', () => { at = sys.game.loop.time; });
  sys.events.on('resume', () => {
    sys.lostTime += sys.game.loop.time - at;
    sys.resumedAt = sys.game.loop.time;
  });
}

/** Vừa đóng một bảng xong: bỏ qua phím, vì chính lần bấm đóng bảng cũng tới được màn chơi. */
export const justResumed = (scene) => scene.game.loop.time - (scene.sys.resumedAt ?? -1e9) < 300;

/** Gắn phím tạm dừng cho một màn đang chơi. */
export function bindPause(scene) {
  freezeClock(scene);
  const open = () => {
    if (scene.ending || scene.transit || scene.uiBlocking || scene.player.dead || justResumed(scene)) return;
    scene.scene.pause();
    scene.scene.launch('Pause', { from: scene.scene.key });
  };
  scene.input.keyboard.on('keydown-ESC', open);
  scene.input.keyboard.on('keydown-P', open);
}

export class PauseScene extends Phaser.Scene {
  constructor() { super('Pause'); }

  init(data) { this.from = data.from; }

  create() {
    Sfx.ambience(null);
    this.add.rectangle(0, 0, 960, 540, 0x000000, 0.6).setOrigin(0).setInteractive();
    panel(this, 330, 150, 300, 240);
    txt(this, 480, 168, 'TẠM DỪNG', 26, '#ffcd75').setOrigin(0.5, 0);
    txt(this, 480, 199, `Mức ${diff().name}`, 12, diff().color).setOrigin(0.5, 0);
    button(this, 370, 220, 220, 42, 'Chơi tiếp (Esc)', () => this.close(), { size: 16, color: 0x2d6a3a, hover: 0x3d8a4a });
    button(this, 370, 274, 220, 36, 'Về menu', () => {
      this.scene.stop(this.from);
      this.scene.start('Menu');
    }, { size: 14, color: 0x5a2a3a, hover: 0x7a3a4a });
    const back = GS.s.phase === 'dusk' ? 'lúc chuẩn bị đêm nay' : 'buổi sáng hôm nay';
    txt(this, 480, 322, `Về menu thì lần sau chơi lại từ\n${back}.`, 12, '#94b0c2', { align: 'center' }).setOrigin(0.5, 0);
    this.input.keyboard.on('keydown-ESC', () => this.close());
    this.input.keyboard.on('keydown-P', () => this.close());
  }

  close() {
    this.scene.stop();
    this.scene.resume(this.from);
  }
}
