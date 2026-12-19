import Phaser from 'phaser';
import { buildAllTextures } from '../art/sprites.js';

export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }

  create() {
    buildAllTextures(this);
    this.scene.launch('Hud');
    this.scene.start('Menu');
  }
}
