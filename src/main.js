import Phaser from 'phaser';
import { GS } from './systems/GameState.js';
import { BootScene } from './scenes/BootScene.js';
import { MenuScene } from './scenes/MenuScene.js';
import { HomeScene } from './scenes/HomeScene.js';
import { CityScene } from './scenes/CityScene.js';
import { ShopScene } from './scenes/ShopScene.js';
import { NightPrepScene } from './scenes/NightPrepScene.js';
import { NightScene } from './scenes/NightScene.js';
import { EndScene } from './scenes/EndScene.js';
import { HudScene } from './scenes/HudScene.js';
import { BagScene } from './scenes/BagScene.js';
import { TradeScene } from './scenes/TradeScene.js';
import { PauseScene } from './scenes/PauseScene.js';

GS.debug = new URLSearchParams(window.location.search).get('debug') === '1';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: 960,
  height: 540,
  pixelArt: true,
  backgroundColor: '#0b0d12',
  physics: { default: 'arcade', arcade: { debug: false } },
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  input: { mouse: { preventDefaultWheel: true } },
  scene: [BootScene, MenuScene, HomeScene, CityScene, NightPrepScene, NightScene, EndScene, ShopScene, HudScene, BagScene, TradeScene, PauseScene],
});

// chặn menu chuột phải để chơi thoải mái
game.canvas?.addEventListener('contextmenu', (e) => e.preventDefault());
window.__game = game;
window.__GS = GS;
