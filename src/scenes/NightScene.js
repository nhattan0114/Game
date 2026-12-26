// Ban đêm: phòng thủ ngôi nhà trước lũ cây đột biến cho tới bình minh.
import Phaser from 'phaser';
import { GS, OPENING_MAX, OPENING_NAMES, MAX_DAYS } from '../systems/GameState.js';
import { T, TS, SOLID_TILES } from '../art/sprites.js';
import { Player, updateProjectiles } from '../systems/Player.js';
import { hitPlant, killPlant, drawPlantBars, goldOf } from '../systems/Plant.js';
import { ENEMIES, bossFor, evolvedOn, lateMul, nextBossDay } from '../data/enemies.js';
import { drawBossBar } from '../systems/Bosses.js';
import { isEndless } from '../data/difficulty.js';
import { recordNights } from '../systems/Records.js';
import { bulletHit } from '../systems/WeaponTraits.js';
import { allyMul, hasSpec, repairWait } from '../systems/Growth.js';
import { addCores } from '../systems/Cores.js';
import { clearStage } from '../systems/Stages.js';
import { NIGHT_MS, W, H, LANE_TOP, LANE_BOT, HOUSE_X1, OPENINGS } from '../data/night.js';
import { NightTeam } from '../systems/NightTeam.js';
import { NightDog } from '../systems/NightDog.js';
import { NightFamily } from '../systems/NightFamily.js';
import { NightGuards } from '../systems/NightGuards.js';
import { NightLamps, FLOOD_DMG } from '../systems/NightLamps.js';
import { NightEnemies } from '../systems/NightEnemies.js';
import { matesAfterNight, debugTeam } from '../systems/Team.js';
import { Sfx } from '../systems/Sfx.js';
import { fxExplosion, fxWeather } from '../systems/PixelFx.js';
import { isFullMoon } from '../systems/Schedule.js';

const WEATHER_NAMES = { rain: 'Trời đổ mưa', fog: 'Sương mù giăng kín', storm: 'Mưa giông, sương mù dày đặc' };
const WEATHER_CYCLE = ['rain', 'fog', 'storm', 'clear'];
import { workMul, household } from '../systems/Condition.js';
import { addXp, repairAmount, trapMul } from '../systems/Perks.js';
import { COOLDOWN, cdLeft, cdSec, onCd, resetCd, startCd } from '../systems/Cooldown.js';
import { toast, floatText, txt } from '../ui/Panel.js';
import { bindPause } from './PauseScene.js';

/** KN gia đình cho mỗi quái hạ được (không theo vàng, để vợ/chó không lên cấp quá nhanh). */
function famKillXp(e) {
  if (e.def.boss) return 20;
  return e.def.heavy ? 5 : 2;
}

const HOUSE_RECT = { x: 0, y: 32, w: HOUSE_X1, h: 208 }; // cả tường: mưa/sương không rơi vào đây
const CENTER = { x: 48, y: 144 };

export class NightScene extends Phaser.Scene {
  constructor() { super('Night'); }

  create() {
    const s = GS.s;
    this.registry.set('mode', 'night');
    this.registry.set('prompt', '');
    this.registry.set('tint', { color: 0x101040, alpha: 0.12 });
    this.elapsed = 0;
    this.fullMoon = isFullMoon();
    this.registry.set('fullMoon', this.fullMoon);
    this.ending = false;
    this.uiBlocking = false;
    this.killsTonight = 0;
    this.goldTonight = 0;
    resetCd();
    this.wallSaved = 0; // hư hại mà tường gia cố đã đỡ đêm nay

    // ---- bản đồ sân ----
    const cols = Math.ceil(W / TS);
    const rows = Math.ceil(H / TS);
    const data = [];
    for (let y = 0; y < rows; y++) {
      const row = [];
      for (let x = 0; x < cols; x++) {
        let t = Math.random() < 0.15 ? T.GRASS_DARK : T.GRASS;
        // bờ bụi rậm trên/dưới tạo thành hành lang
        if (y <= 1 || y >= rows - 2) t = T.BUSH;
        else if (y === 2 || y === rows - 3) t = Math.random() < 0.7 ? T.FENCE : T.GRASS_DARK;
        // lối đất trước cửa chính
        if ((y === 8 || y === 9) && x >= 6 && x <= 12) t = Math.random() < 0.85 ? T.DIRT : t;
        // ngôi nhà áp mép trái, cao hết hành lang
        if (x <= 5 && y >= 2 && y <= rows - 3) {
          const edge = x === 0 || x === 5 || y === 2 || y === rows - 3;
          t = edge ? T.WALL : T.FLOOR;
          // 3 lỗ thủ trên mặt tiền
          if (x === 5 && (y === 4 || y === 5 || y === 8 || y === 9 || y === 12 || y === 13)) t = T.FLOOR;
        }
        row.push(t);
      }
      data.push(row);
    }
    const map = this.make.tilemap({ data, tileWidth: TS, tileHeight: TS });
    this.layer = map.createLayer(0, map.addTilesetImage('tiles'), 0, 0);
    this.layer.setCollision(SOLID_TILES);
    // hình ngôi nhà: mái, tường, mặt tiền, hiên, nội thất (chỉ trang trí, va chạm vẫn theo ô)
    this.add.image(0, 0, 'house_night').setOrigin(0).setDepth(1);
    if (s.house.wall) this.add.image(88, 32, `wall_${s.house.wall}`).setOrigin(0).setDepth(2);
    this.physics.world.setBounds(4, 4, W - 8, H - 8);

    this.leafFx = this.add.particles(0, 0, 'fx_leaf', { speed: { min: 20, max: 80 }, lifespan: 500, scale: { start: 1, end: 0 }, emitting: false }).setDepth(9500);
    this.dirtFx = this.add.particles(0, 0, 'fx_dirt', { speed: { min: 20, max: 60 }, lifespan: 500, emitting: false }).setDepth(9500);
    this.boomFx = this.add.particles(0, 0, 'b_flame', { speed: { min: 40, max: 160 }, lifespan: 500, scale: { start: 2, end: 0 }, emitting: false }).setDepth(9600);

    // ---- rào chắn ----
    this.barricades = this.physics.add.staticGroup();
    this.openSpr = {};
    for (const [k, o] of Object.entries(OPENINGS)) {
      const spr = this.barricades.create(o.x, o.y, `bar_${o.horiz ? 'h' : 'v'}${s.house.openings[k].lvl}`);
      spr.refreshBody();
      spr.setDepth(o.y + 8);
      this.openSpr[k] = spr;
    }
    this.refreshBarricades();

    // ---- gia đình ----
    this.team = null; // scene dùng lại qua các đêm: bỏ đội hình đêm trước (sprite đã hủy)
    this.family = new NightFamily(this);
    this.lamps = new NightLamps(this); // sau gia đình: đèn pin của con lấy pin trước
    this.guards = new NightGuards(this);
    this.dog = new NightDog(this, OPENINGS);

    // ---- bẫy ----
    this.traps = [];
    // bẫy gai rải ở sân trước, bình gas đặt trước các lỗ thủ
    for (let i = 0; i < s.house.spikes; i++) {
      const x = 140 + Math.random() * 280;
      const y = LANE_TOP + 10 + Math.random() * (LANE_BOT - LANE_TOP - 20);
      this.traps.push({ kind: 'spike', spr: this.add.image(x, y, 'trap_spike').setDepth(2), dur: 12, next: 0 });
    }
    const gasAt = ['door', 'top', 'bottom'];
    for (let i = 0; i < s.house.gas; i++) {
      const o = OPENINGS[gasAt[i % 3]];
      const x = o.ax + 26 + Math.random() * 18;
      const y = o.ay + (Math.random() - 0.5) * 20;
      this.traps.push({ kind: 'gas', spr: this.add.image(x, y, 'trap_gas').setDepth(y), armed: true });
    }

    // ---- nhóm vật thể ----
    this.enemies = this.physics.add.group();
    this.bullets = this.physics.add.group();
    this.allyShots = this.physics.add.group();
    this.spores = this.physics.add.group();

    this.player = new Player(this, 140, 144);
    this.physics.add.collider(this.player.spr, this.layer);
    this.physics.add.collider(this.enemies, this.layer);
    this.physics.add.collider(this.enemies, this.barricades);
    const grounded = (a, b) => !a.flying && !b.flying; // Hạt dù bay trên đầu bầy quái
    this.physics.add.collider(this.enemies, this.enemies, null, grounded);
    this.physics.add.collider(this.dog.spr, this.layer);
    this.physics.add.collider(this.dog.spr, this.barricades);
    this.physics.add.collider(this.player.spr, this.enemies);
    this.physics.add.collider(this.bullets, this.layer, (b) => b.destroy());
    // đạn của người chơi bay qua rào chắn (bắn từ trong nhà ra được)
    const onShot = (src) => (b, e) => bulletHit(this, b, e, { src, burns: true });
    this.physics.add.overlap(this.bullets, this.enemies, onShot('player'));
    this.physics.add.overlap(this.allyShots, this.enemies, onShot('ally'));
    // bào tử: va chạm xử lý chung ở NightEnemies.sporeHits

    // ---- đồng đội & hàng rào ngoài sân ----
    this.team = new NightTeam(this, OPENINGS);

    // ---- lịch xuất hiện quái ----
    this.foes = new NightEnemies(this);
    const { wave } = this.foes;
    this.fastDawn = false;

    // ---- ánh sáng ----
    this.dark = this.add.renderTexture(0, 0, W, H).setOrigin(0).setDepth(10000);
    this.lightImg = this.make.image({ key: 'light', add: false });
    this.barG = this.add.graphics().setDepth(19000);

    const cam = this.cameras.main;
    cam.setZoom(2).centerOn(W / 2, 136).setRoundPixels(true);
    cam.fadeIn(600);

    const kb = this.input.keyboard;
    kb.on('keydown-F', (ev) => this.tryRepair(ev));
    kb.on('keydown-C', () => this.dog.toggleMode());
    bindPause(this);
    if (this.onResume) this.events.off('resume', this.onResume, this);
    this.onResume = () => kb.resetKeys();
    this.events.on('resume', this.onResume, this);
    if (GS.debug) {
      kb.on('keydown-N', () => { this.elapsed = NIGHT_MS; });
      kb.on('keydown-G', () => GS.addGold(100));
      kb.on('keydown-H', () => Object.assign(s.player, { hp: s.player.maxHp, sick: false, bleeding: false, hungry: 0, thirsty: 0 }));
      kb.on('keydown-K', () => { s.day = isEndless() ? s.day + 10 : MAX_DAYS; toast(this, `DEBUG: ngày ${s.day}`); });
      // mỗi lần bấm ra boss kế tiếp theo lịch (Sinh tồn), không thì MẸ CÂY
      let bossDay = nextBossDay(s.day);
      kb.on('keydown-B', () => {
        this.foes.spawn(isEndless() ? bossFor(bossDay) : 'mother');
        bossDay += 5;
      });
      kb.on('keydown-X', () => ['puff', 'glider', 'matron'].forEach((t) => this.foes.spawn(t)));
      kb.on('keydown-J', () => { debugTeam(); this.scene.restart(); });
      kb.on('keydown-U', () => { s.forceMoon = s.forceMoon === s.day ? 0 : s.day; this.scene.restart(); });
      kb.on('keydown-Y', () => {
        const next = WEATHER_CYCLE[(WEATHER_CYCLE.indexOf(this.weatherKind) + 1) % WEATHER_CYCLE.length];
        s.nightWeather = { day: s.day, kind: next };
        this.setWeather(next);
        toast(this, `DEBUG: thời tiết ${next}`);
      });
    }
    if (this.fullMoon) {
      this.startMoon();
      s.nightWeather = { day: s.day, kind: 'clear' }; // trời quang để thấy trăng
    }
    // thời tiết của đêm (giữ nguyên nếu tải lại cùng đêm); đêm có boss luôn mưa giông
    if (s.nightWeather?.day !== s.day) {
      const r = Math.random();
      s.nightWeather = { day: s.day, kind: wave.boss ? 'storm' : r < 0.45 ? 'rain' : r < 0.8 ? 'fog' : 'storm' };
    }
    this.setWeather(s.nightWeather.kind);
    this.events.once('shutdown', () => Sfx.ambience(null));
    Sfx.night();
    toast(this, `Đêm thứ ${s.day} bắt đầu. Bảo vệ ngôi nhà tới bình minh!`, '#c8d8ff');
    if (WEATHER_NAMES[this.weatherKind]) toast(this, `${WEATHER_NAMES[this.weatherKind]}…`, '#9ab4d8');
    toast(this, 'Lũ cây tràn tới từ bên phải. Giữ 3 lỗ thủ: cửa sổ trên, cửa chính, cửa sổ dưới.', '#94b0c2');
    toast(this, 'F: sửa rào chắn gần bạn (tốn 1 gỗ). Hạ hết quái thì trời sẽ sáng sớm.', '#94b0c2');
    for (const t of evolvedOn(s.day)) toast(this, `Tiến hóa! ${t}.`, '#ff9a6a');
    this.bossUi = null;
    this.bossWarned = !wave.boss;
    this.skipping = false;
    const weak = household().filter(({ m }) => !m.down && (m.hungry || m.thirsty)).map(({ name }) => name);
    if (weak.length) toast(this, `Đang đói/khát, làm việc kém đi: ${weak.join(', ')}.`, '#ef7d57');
  }

  /** Bật lớp mưa / sương mù pixelfx (clear = tắt). */
  setWeather(kind) {
    this.weather?.stop();
    this.weather = null;
    this.weatherKind = kind;
    if (kind && kind !== 'clear') this.weather = fxWeather(this, kind, HOUSE_RECT);
    this.nextThunder = this.time.now + 3000 + Math.random() * 5000;
  }

  /** Tiếng mưa / gió theo thời tiết, nhỏ và đục đi khi đứng trong nhà, tan dần lúc rạng sáng. */
  updateWeatherSound(time, level) {
    const p = this.player;
    const R = HOUSE_RECT;
    const indoor = p.x < R.x + R.w && p.y > R.y && p.y < R.y + R.h;
    Sfx.ambience(this.weatherKind, level, indoor);
    if (this.weatherKind === 'storm' && level === 1 && time > this.nextThunder) {
      this.nextThunder = time + 9000 + Math.random() * 14000;
      Sfx.thunder(indoor);
    }
  }

  // ---------- tiện ích ----------
  openingState(k) { return GS.s.house.openings[k]; }

  refreshBarricades() {
    for (const [k, o] of Object.entries(OPENINGS)) {
      const st = this.openingState(k);
      const lvl = st.hp <= 0 ? 0 : st.lvl;
      this.openSpr[k].setTexture(`bar_${o.horiz ? 'h' : 'v'}${lvl}`);
      this.openSpr[k].setAlpha(st.hp <= 0 ? 0.5 : 1);
    }
  }

  damageEnemy(e, dmg, angle, knock, src = 'player', owner = null) {
    if (owner === 'wife') e.wifeHit = true; // vợ không nhân thêm: đã mạnh theo cấp súng của bạn
    else if (src === 'ally' || src === 'trap') dmg *= lateMul(GS.s.day);
    if (owner === 'dog') e.dogHit = true;
    if (owner === 'wife' || src === 'ally') dmg *= allyMul();
    const lit = this.family.inLamp(e);
    if (lit) dmg *= 1 + 0.25 * workMul(GS.s.family.child); // đèn soi lộ điểm yếu
    if (this.lamps.covers(e)) dmg *= FLOOD_DMG;
    if (hitPlant(this, e, dmg, angle, knock, src)) this.enemyKilled(e, owner, lit);
  }

  /** Thưởng khi hạ quái — mọi kiểu chết (đạn, bẫy, đồng đội, bỏng) đều phải qua đây. */
  enemyKilled(e, owner = null, lit = this.family.inLamp(e)) {
    const s = GS.s;
    const kx = famKillXp(e);
    if (owner) this.family.xp[owner] += kx;
    if (owner !== 'wife' && e.wifeHit) this.family.xp.wife += kx / 2; // vợ bắn trúng, người khác kết liễu
    if (owner !== 'dog' && e.dogHit) this.family.xp.dog += kx; // Mực có cắn trúng là được tính, không cần kết liễu
    if (lit) this.family.xp.child += kx;
    const gold = goldOf(e);
    GS.addGold(gold);
    addXp(this, gold);
    s.stats.kills++;
    this.killsTonight++;
    this.goldTonight += gold;
    Sfx.coin();
    floatText(this, e.x, e.y - 8, `+${gold}`);
    if (Math.random() < (e.def.boss ? 1 : e.moon ? 0.35 : 0.22)) {
      const n = e.def.boss ? 8 : 1;
      s.inv.sap += n;
      floatText(this, e.x, e.y + 2, `+${n} nhựa cây`, '#a7f070');
    }
    if (e.elite) {
      s.inv.sap++;
      floatText(this, e.x, e.y + 18, `${e.elite.name}: +1 nhựa cây`, '#73eff7');
    }
    // Sinh tồn về sau có hàng chục Gốc cây mỗi đêm: chỉ một phần rơi gỗ, kẻo gỗ chất đống
    if (e.kind === 'brute' && (!isEndless() || Math.random() < 0.3)) {
      s.inv.wood++;
      floatText(this, e.x, e.y + 10, '+1 gỗ', '#c8a070');
    }
    if (e.def.boss) {
      toast(this, `Bạn đã hạ gục ${e.def.name}!`, '#a7f070');
      if (isEndless()) {
        addCores(1);
        toast(this, '★ Nhận 1 Lõi cây! Gắn vào vũ khí ở bàn chế tạo.', '#73eff7');
      }
      this.cameras.main.shake(600, 0.015);
    }
  }

  tryRepair(ev) {
    const s = GS.s;
    if (this.ending || this.player.dead) return;
    const fi = this.team.nearFence(this.player);
    if (fi >= 0) {
      if (s.inv.wood <= 0) { Sfx.deny(); toast(this, 'Hết gỗ để sửa!', '#ef7d57'); return; }
      if (onCd('repair', this, this.player, ev)) return;
      s.inv.wood--;
      startCd('repair', repairWait(COOLDOWN.repair));
      Sfx.repair();
      this.team.repairByPlayer(fi);
      return;
    }
    const k = this.nearOpening();
    if (!k) return;
    const st = this.openingState(k);
    const max = OPENING_MAX[st.lvl];
    if (st.hp >= max) return;
    if (s.inv.wood <= 0) { Sfx.deny(); toast(this, 'Hết gỗ để sửa!', '#ef7d57'); return; }
    if (onCd('repair', this, this.player, ev)) return;
    s.inv.wood--;
    const amt = repairAmount();
    st.hp = Math.min(max, st.hp + amt);
    startCd('repair', repairWait(COOLDOWN.repair));
    Sfx.repair();
    floatText(this, OPENINGS[k].x, OPENINGS[k].y - 10, `+${amt}`, '#c8a070');
    this.refreshBarricades();
  }

  nearOpening() {
    let best = null;
    let bd = 30;
    for (const [k, o] of Object.entries(OPENINGS)) {
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, o.ax, o.ay);
      if (d < bd) { bd = d; best = k; }
    }
    return best;
  }

  onPlayerDeath() {
    if (this.ending || this.team.tryRescue()) return; // y tá cứu được 1 lần mỗi đêm
    this.ending = true;
    Sfx.lose();
    this.time.delayedCall(1500, () => this.scene.start('End', { win: false, reason: 'Bạn đã gục ngã trước cửa nhà khi chống lại lũ cây quái…' }));
  }

  houseFallen() {
    if (this.ending) return;
    this.ending = true;
    Sfx.lose();
    this.cameras.main.shake(1000, 0.02);
    this.time.delayedCall(1500, () => this.scene.start('End', { win: false, reason: 'Lũ cây đột biến đã phá nát ngôi nhà và tràn vào trong…' }));
  }

  dawn() {
    if (this.ending) return;
    this.ending = true;
    const s = GS.s;
    Sfx.dawn();
    addXp(this, 10); // sống sót qua đêm
    for (const e of this.enemies.getChildren()) if (!e.dying) killPlant(this, e, true);
    this.spores.clear(true, true);
    this.player.spr.setVelocity(0, 0);
    toast(this, 'BÌNH MINH! Ánh nắng khiến lũ cây quái héo rũ và rút lui.', '#ffcd75');
    const lines = [
      { text: `Đêm qua: hạ ${this.killsTonight} cây quái, kiếm được ${this.goldTonight} vàng.`, color: '#ffcd75' },
    ];
    this.family.settleXp(lines);
    for (const l of lines.slice(1)) toast(this, l.text, l.color);
    if (this.wallSaved >= 1) lines.push({ text: `Tường gia cố cấp ${s.house.wall} đã đỡ ${Math.round(this.wallSaved)} hư hại.`, color: '#c8a070' });
    const broken = Object.keys(OPENING_NAMES).filter((k) => s.house.openings[k].hp <= 0).map((k) => OPENING_NAMES[k]);
    if (broken.length) lines.push({ text: `Rào chắn bị phá: ${broken.join(', ')}. Hãy sửa lại!`, color: '#ef7d57' });
    if (s.family.wife.down) lines.push({ text: 'Vợ bị thương nặng — cần thuốc.', color: '#ff7a9a' });
    if (s.family.child.down) lines.push({ text: 'Con bị thương nặng — cần thuốc.', color: '#ff7a9a' });
    if (s.family.dog.down) lines.push({ text: 'Chó Mực bị thương nặng — cần thuốc.', color: '#ff7a9a' });
    lines.push(...matesAfterNight());
    this.registry.set('nightReport', lines);
    this.time.delayedCall(3500, () => {
      this.cameras.main.fadeOut(800, 255, 230, 180);
      this.cameras.main.once('camerafadeoutcomplete', () => {
        if (isEndless() && recordNights(s.day) && s.day > 1) lines.push({ text: `Kỷ lục mới: trụ được ${s.day} đêm!`, color: '#73eff7' });
        if (isEndless()) this.registry.set('stageClear', clearStage(s.day));
        s.day++;
        s.morningDone = false;
        s.phase = 'morning';
        s.player.hp = Math.max(1, s.player.hp);
        if (s.day > MAX_DAYS && !isEndless()) {
          GS.clear();
          this.scene.start('End', { win: true });
        } else {
          GS.save();
          this.scene.start('Home');
        }
      });
    });
  }

  // ---------- đêm trăng rằm ----------
  startMoon() {
    this.moonFx = this.add.particles(0, 0, 'fx_moon', {
      speedY: { min: -26, max: -10 }, speedX: { min: -8, max: 8 }, lifespan: 800, alpha: { start: 0.9, end: 0 },
      scale: { start: 1, end: 0.3 }, tint: [0xff5a8a, 0xc070ff, 0xffb0e0], blendMode: 'ADD', emitting: false,
    }).setDepth(10004);
    this.moonTick = 0;
    Sfx.howl();
    // trăng mọc kèm tên đêm
    const c = this.add.container(W / 2, 92).setDepth(21000).setAlpha(0);
    const halo = this.add.image(0, 0, 'light').setTint(0xffe0a0).setBlendMode('ADD').setScale(1.1).setAlpha(0.5);
    c.add([halo, this.add.image(0, 0, 'moon'),
      txt(this, 0, 34, 'ĐÊM TRĂNG RẰM', 17, '#ffe9c0', { resolution: 4 }).setOrigin(0.5, 0),
      txt(this, 0, 56, 'Ánh trăng khiến lũ cây hóa cuồng: khỏe, nhanh và biết lao tới vồ', 8, '#e8b0ff', { resolution: 4 }).setOrigin(0.5, 0)]);
    this.tweens.chain({ targets: c, tweens: [
      { alpha: 1, y: 80, duration: 900, ease: 'Cubic.easeOut' },
      { alpha: 0, y: 66, delay: 1800, duration: 900, onComplete: () => c.destroy() },
    ] });
  }

  /** Hào quang, mắt đỏ, tàn trăng và bóng mờ khi lao của cây quái đêm trăng rằm (vẽ trên lớp bóng tối). */
  updateMoon(time) {
    const list = this.enemies.getChildren();
    for (const e of list) {
      if (!e.moon) continue;
      if (!e.aura) {
        e.aura = this.add.image(e.x, e.y, 'light').setBlendMode('ADD').setDepth(10001);
        e.eyes = this.add.image(e.x, e.y, 'moon_eyes').setDepth(10003);
        const { aura, eyes } = e;
        e.once('destroy', () => { aura.destroy(); eyes.destroy(); });
      }
      const dash = time < e.dashUntil;
      const k = (e.def.r / 6) * (0.34 + Math.sin(time / 180 + e.x) * 0.03) * (dash ? 1.4 : 1);
      e.aura.setPosition(e.x, e.y).setScale(k).setTint(dash ? 0xff3060 : 0xa040ff).setAlpha(e.alpha * (dash ? 0.6 : 0.42));
      e.eyes.setPosition(e.x, e.y - 1).setScale(e.def.r >= 10 ? 1.6 : 1).setAlpha(e.dying ? 0 : e.alpha);
      if (dash && time > (e.nextGhost || 0)) {
        e.nextGhost = time + 55;
        const gh = this.add.image(e.x, e.y, e.texture.key).setFlipX(e.flipX).setTint(0xff4080).setAlpha(0.55).setDepth(10000.5);
        this.tweens.add({ targets: gh, alpha: 0, duration: 260, onComplete: () => gh.destroy() });
      }
    }
    if (list.length && time > this.moonTick) {
      this.moonTick = time + 70;
      const e = list[Math.floor(Math.random() * list.length)];
      if (e.moon && !e.dying) this.moonFx.emitParticleAt(e.x + (Math.random() - 0.5) * e.def.r * 2, e.y);
    }
  }

  waypoint(e, tx, ty) {
    // hành lang thẳng: đi thẳng tới đích
    return { x: tx, y: ty };
  }

  nearestEnemyTo(x, y, range, filter = null) {
    let best = null;
    let bd = range;
    for (const e of this.enemies.getChildren()) {
      if (e.dying || e.emerging) continue;
      if (filter && !filter(e)) continue;
      const d = Phaser.Math.Distance.Between(x, y, e.x, e.y);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  updateTraps(time) {
    const s = GS.s;
    for (const tr of this.traps) {
      if (!tr.spr.active) continue;
      if (tr.kind === 'spike') {
        if (time < tr.next) continue;
        for (const e of this.enemies.getChildren()) {
          if (e.dying || e.emerging || e.def.boss || e.flying) continue;
          if (Phaser.Math.Distance.Between(e.x, e.y, tr.spr.x, tr.spr.y) < 10) {
            tr.next = time + 400;
            this.damageEnemy(e, 8 * trapMul(), 0, 0, 'trap');
            tr.dur--;
            if (tr.dur <= 0) {
              tr.spr.destroy();
              s.house.spikes = Math.max(0, s.house.spikes - 1);
            }
            break;
          }
        }
      } else if (tr.kind === 'gas' && tr.armed) {
        const e = this.nearestEnemyTo(tr.spr.x, tr.spr.y, 18, (o) => !o.flying);
        if (e) {
          tr.armed = false;
          this.tweens.add({ targets: tr.spr, scale: 1.4, duration: 100, yoyo: true, repeat: 1 });
          this.time.delayedCall(350, () => this.explode(tr));
        }
      }
    }
  }

  explode(tr) {
    const s = GS.s;
    const { x, y } = tr.spr;
    tr.spr.destroy();
    s.house.gas = Math.max(0, s.house.gas - 1);
    Sfx.explode();
    this.cameras.main.shake(300, 0.012);
    this.boomFx.explode(12, x, y);
    fxExplosion(this, x, y);
    this.flash = { x, y, until: this.time.now + 250 };
    for (const e of this.enemies.getChildren().slice()) {
      if (e.dying) continue;
      const d = Phaser.Math.Distance.Between(x, y, e.x, e.y);
      if (d < 50) this.damageEnemy(e, 70 * trapMul(), Math.atan2(e.y - y, e.x - x), 160, 'trap');
    }
    if (Phaser.Math.Distance.Between(x, y, this.player.x, this.player.y) < 40) this.player.hurt(15);
  }

  drawLights(time) {
    const frac = this.elapsed / NIGHT_MS;
    const full = this.fullMoon ? 0.54 : 0.66; // trăng rằm: sân sáng hơn, ngả tím
    let alpha = full;
    if (frac < 0.06) alpha = 0.4 + (frac / 0.06) * (full - 0.4);
    if (frac > 0.9) alpha = full * (1 - (frac - 0.9) / 0.1);
    // mưa / sương tan dần lúc rạng sáng
    const wet = frac > 0.9 ? Math.max(0, 1 - (frac - 0.9) / 0.1) : 1;
    this.weather?.setAlpha(wet);
    this.updateWeatherSound(time, wet);
    const dark = this.dark;
    dark.clear();
    dark.fill(this.fullMoon ? 0x1c0a3a : 0x04061a, Math.max(0, alpha));
    const L = this.lightImg;
    const light = (x, y, scale) => { L.setPosition(x, y).setScale(scale); dark.erase(L); };
    if (!this.player.dead) light(this.player.x, this.player.y, 1.6 + Math.sin(time / 200) * 0.03);
    light(CENTER.x, CENTER.y, 1.1);
    if (this.family.lampLit()) dark.erase(this.family.beamEraser);
    this.lamps.erase(dark);
    for (const o of Object.values(OPENINGS)) light(o.x, o.y, 0.45);
    let n = 0;
    for (const b of this.bullets.getChildren()) {
      if (b.fire && n++ < 12) light(b.x, b.y, 0.25);
    }
    if (this.flash && time < this.flash.until) light(this.flash.x, this.flash.y, 2.5);
    // ánh sáng từ hiệu ứng pixelfx (chớp nòng, vụ nổ, axit phát quang…)
    if (this.pxfx) for (const l of this.pxfx.lights()) if (l.k > 0.05) light(l.x, l.y, l.k);
  }

  update(time, delta) {
    const s = GS.s;
    const live = this.enemies.getChildren().filter((e) => !e.dying).length;
    if (!this.ending) {
      if (this.fastDawn) this.elapsed += Math.max(delta, (NIGHT_MS / 2500) * delta);
      else {
        // sân trống: tua đồng hồ ×15 tới sát đợt quái kế tiếp
        const skip = this.foes.idle(time, live);
        this.elapsed += skip ? Math.min(delta * 15, this.foes.queue[0].at - this.elapsed) : delta;
        this.skipping = skip;
      }
      if (!this.bossWarned && this.elapsed > NIGHT_MS * 0.3 - 3000) {
        this.bossWarned = true;
        toast(this, `Mặt đất rung chuyển… ${ENEMIES[this.foes.wave.boss].name} đang đến!`, '#ff7a9a');
      }
    }
    const frac = Math.min(1, this.elapsed / NIGHT_MS);
    const mins = (20 * 60 + frac * 9 * 60) % (24 * 60);
    this.registry.set('clock', `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(Math.floor(mins % 60)).padStart(2, '0')}`);
    this.family.updateLamp(time, delta);
    this.lamps.update(time);
    this.family.updateLit(time);
    this.drawLights(time);
    if (frac >= 1 && !this.ending) this.dawn();

    // sinh quái
    this.foes.spawnDue();

    this.player.update(time, delta);
    // chuyên môn Thầy thuốc: tự hồi 1 máu mỗi 3 giây
    if (!this.ending && s.player.hp > 0 && hasSpec('doctor')) s.player.hp = Math.min(s.player.maxHp, s.player.hp + delta / 3000);
    updateProjectiles(this.bullets, time);
    updateProjectiles(this.allyShots, time);
    this.foes.updateSpores(time);
    if (!this.ending) {
      this.foes.update(time, delta);
      this.team.update(time, delta);
      this.dog.update(time, delta);
      this.family.update(time, delta);
      this.guards.update(time);
      this.updateTraps(time);
    } else {
      for (const e of this.enemies.getChildren()) e.body && e.setVelocity(0, 0);
      this.dog.spr.setVelocity(0, 0);
    }
    if (this.fullMoon) this.updateMoon(time);
    drawPlantBars(this.barG, this.enemies);
    if (isEndless()) drawBossBar(this);
    this.family.drawBars();
    this.team.drawBars();
    // thanh máu rào chắn
    const g = this.barG;
    for (const [k, o] of Object.entries(OPENINGS)) {
      const st = this.openingState(k);
      const max = OPENING_MAX[st.lvl];
      const x = o.x - 12;
      const y = o.horiz ? o.y + (k === 'door' ? 10 : -12) : o.y - 20;
      g.fillStyle(0x1a1c2c, 1).fillRect(x, y, 24, 3);
      g.fillStyle(st.hp > 0 ? 0xc8a070 : 0xb13e53, 1).fillRect(x + 0.5, y + 0.5, st.hp > 0 ? 23 * (st.hp / max) : 23, 2);
    }

    const k = this.nearOpening();
    let prompt = '';
    const fKey = cdLeft('repair') > 0 ? `[F: chờ ${cdSec('repair')}s]` : '[F]';
    if (!this.ending && this.team.nearFence(this.player) >= 0) prompt = `${fKey} Sửa hàng rào (+${repairAmount()}, tốn 1 gỗ — còn ${s.inv.wood})`;
    else if (k && !this.ending) {
      const st = this.openingState(k);
      if (st.hp < OPENING_MAX[st.lvl]) prompt = `${fKey} Sửa ${OPENING_NAMES[k]} (+${repairAmount()}, tốn 1 gỗ — còn ${s.inv.wood})`;
    }
    this.registry.set('prompt', prompt);
    this.registry.set('resolve', this.family.resolve && (this.family.canStand(s.player) ? '♥ Còn gượng dậy' : '♥ Quyết tâm'));
    this.registry.set('extra', `Quái ${live} · sắp tới ${this.foes.queue.length}${this.skipping ? ' ▶▶' : ''}     ${this.dog.statusLine()}`);
    // hạ hết quái của đêm → tua nhanh tới bình minh thay vì chờ tới 05:00
    if (!this.ending && !this.fastDawn && this.foes.queue.length === 0 && live === 0 && this.elapsed > 5000) {
      this.fastDawn = true;
      toast(this, 'Lũ cây đã bị đẩy lùi hết — trời đang hửng sáng…', '#ffcd75');
    }
  }
}
