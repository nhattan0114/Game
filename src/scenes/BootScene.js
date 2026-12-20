import Phaser from 'phaser';
import { buildAllTextures } from '../art/sprites.js';

// Sprite boss: tên file là tên texture. no-inline: Phaser nạp qua đường dẫn, không qua data URI.
const BOSS_ART = import.meta.glob('../art/bosses/*.png', { eager: true, query: '?url&no-inline', import: 'default' });

export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }

  preload() {
    for (const [path, url] of Object.entries(BOSS_ART)) this.load.image(path.split('/').pop().replace('.png', ''), url);
  }

  create() {
    buildAllTextures(this);
    this.scene.launch('Hud');
    this.scene.start('Menu');
  }
}
