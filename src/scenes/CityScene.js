// Ban ngày ở thành phố: đi qua các khu lục soát đồ, mua bán, né cây săn mồi, về nhà trước 18:00.
import { diff, isEndless, thinLoot } from '../data/difficulty.js';
import { resetCd } from '../systems/Cooldown.js';
import Phaser from 'phaser';
import { GS } from '../systems/GameState.js';
import { generateZone, entryPoint, zoneMapInfo, ZONES, MW, MH, OPPOSITE } from '../systems/CityMap.js';
import { SOLID_TILES, TS } from '../art/sprites.js';
import { Player, updateProjectiles } from '../systems/Player.js';
import { Plant, hitPlant, drawPlantBars, rootStrike, sporeTouches } from '../systems/Plant.js';
import { Bag } from '../systems/Inventory.js';
import { ITEMS, rollLoot } from '../data/items.js';
import { WEAPONS } from '../data/weapons.js';
import { Sfx } from '../systems/Sfx.js';
import { fxAcid, fxCampfire, fxCollect } from '../systems/PixelFx.js';
import { bulletHit, tickDots } from '../systems/WeaponTraits.js';
import { vineWhip, bruteSlam, WHIP_RANGE } from '../systems/Skills.js';
import { MATES, mate, joinMate, debugTeam, teamSize } from '../systems/Team.js';
import { takeItem, countItem } from '../systems/Inventory.js';
import { convoyOpen, nextConvoy, convoyNotice } from '../systems/Schedule.js';
import { placeFinds, findRumor } from '../systems/Finds.js';
import { traderToday } from '../systems/Trader.js';
import { addXp, noiseMul, rank } from '../systems/Perks.js';
import { sickMul } from '../systems/Serum.js';
import { toast, floatText, FONT } from '../ui/Panel.js';
import { bindPause, justResumed } from './PauseScene.js';

const DAY_MS = 180000; // 06:00 -> 18:00 trong 3 phút
const NOISE_MAX = 100;
const KIND_NAMES = {
  trash: 'Thùng rác', cabinet: 'Tủ đồ', fridge: 'Tủ lạnh', car: 'Xe bỏ hoang', shelf: 'Kệ hàng',
  medcab: 'Tủ thuốc', hardware: 'Kệ vật liệu', police: 'Tủ tang vật', labcrate: 'Thùng thí nghiệm', crate: 'Thùng tiếp tế', pallet: 'Chồng pallet gỗ',
};
// tiếng động khi lục soát từng loại vật chứa
const LOOT_NOISE = { trash: 10, cabinet: 14, fridge: 14, car: 18, shelf: 12, medcab: 12, hardware: 16, police: 14, labcrate: 20, crate: 16, pallet: 14 };

const SHOP_PROMPT = {
  supply: '[E] Quầy hậu cần — đạn, vũ khí, đồ nghề',
  medic: '[E] Lều quân y — chữa thương, mua thuốc',
  science: '[E] Nhà khoa học — bán nhựa cây, đổi linh kiện',
  market: '[E] Mua hàng ở siêu thị',
};
// lời thoại của người trong trại (gợi ý lối chơi)
const TALK = {
  guard: [
    'Ồn ào ngoài phố là tụi cây kéo tới cả bầy đấy.',
    'Khu phòng thí nghiệm phía đông nguy hiểm nhất.',
    () => findRumor('shotgun', (z) => `Toán tuần tra bảo còn khẩu shotgun ở ${z}.`),
    'Đánh bằng gậy thì êm, nổ súng là cả khu nghe thấy.',
    'Sau 4 giờ chiều đừng la cà, tụi nó thức dậy cả đàn.',
  ],
  refugee: [
    'Nhà tôi bị phá mất cửa sổ dưới… gia cố đều cả ba lỗ nhé.',
    'Bẫy gas đặt ngay trước cửa là lũ cây nổ tung cả cụm.',
    'Thằng bé nhà tôi xịt súng nước là tụi cây bật lùi, hụt cả đòn.',
    () => findRumor('pistol', (z) => `${z} còn khẩu súng lục, nghe nói vậy.`),
    () => findRumor('axe', (z) => `Hình như có cây rìu cứu hỏa bỏ lại ở ${z}.`),
    'Lạnh quá… may còn đống lửa này.',
    'Bác thợ xây hay làm ở Khu xưởng, không biết còn sống không…',
    'Cô y tá ở nhà thuốc Khu chợ nhất quyết ở lại với người bệnh đấy.',
  ],
};

export class CityScene extends Phaser.Scene {
  constructor() { super('City'); }

  init(data) {
    this.zoneId = data?.zone || 'street';
    this.fromSide = data?.from || 'left';
    this.carry = data?.carry || null;
    if (this.carry && this.carry.elapsed >= DAY_MS) this.carry = null; // phòng hờ dữ liệu ngày cũ
  }

  create() {
    const s = GS.s;
    const Z = ZONES[this.zoneId];
    this.Z = Z;
    this.registry.set('mode', 'city');
    this.registry.set('prompt', '');
    this.registry.set('zoneMap', zoneMapInfo(this.zoneId));
    this.uiBlocking = false;
    this.ending = false;
    this.transit = false;
    // trạng thái giữ nguyên khi chuyển khu trong cùng một ngày
    const c = this.carry || { elapsed: 0, warned: {}, noise: 0, killed: {}, bag: new Bag(s.bagCap), visited: {} };
    this.carry = c;
    this.bag = c.bag;
    this.elapsed = c.elapsed;
    this.warned = c.warned;
    this.noise = c.noise;
    const firstVisit = !c.visited[this.zoneId];
    c.visited[this.zoneId] = true;

    const city = generateZone(s.seed, this.zoneId);
    this.city = city;
    placeFinds(city.objects, this.zoneId);
    if (this.zoneId === 'avenue' && !convoyOpen()) {
      // hôm nay đoàn xe không tới: trạm chỉ còn một lính gác và người tị nạn
      city.npcs = city.npcs.filter((n) => !['supply', 'medic', 'science'].includes(n.shop))
        .map((n) => (n.talk === 'guard' ? { ...n, talk: 'closed' } : n));
      city.deco = city.deco.filter((d) => d.tex !== 'truck');
      for (const l of city.labels) if (l.text === 'TRẠM TIẾP TẾ') Object.assign(l, { text: 'TRẠM TIẾP TẾ (chờ đoàn xe)', color: '#94b0c2' });
    }
    const map = this.make.tilemap({ data: city.data, tileWidth: TS, tileHeight: TS });
    const tiles = map.addTilesetImage('tiles');
    this.layer = map.createLayer(0, tiles, 0, 0);
    this.layer.setCollision(SOLID_TILES);
    this.physics.world.setBounds(0, 0, MW * TS, MH * TS);
    // lưới ô cứng cho tìm đường của cây săn mồi
    this.solidGrid = new Uint8Array(MW * MH);
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) this.solidGrid[y * MW + x] = SOLID_TILES.includes(city.data[y][x]) ? 1 : 0;
    this.flow = null;
    this.flowAt = 0;

    this.leafFx = this.add.particles(0, 0, 'fx_leaf', {
      speed: { min: 20, max: 70 }, lifespan: 450, scale: { start: 1, end: 0 }, emitting: false,
    }).setDepth(9500);
    this.dirtFx = this.add.particles(0, 0, 'fx_dirt', { speed: { min: 20, max: 60 }, lifespan: 500, emitting: false }).setDepth(9500);

    // vật chứa
    this.solids = this.physics.add.staticGroup();
    this.interactables = [];
    for (const o of city.objects) {
      const img = this.solids.create(o.x, o.y, o.tex);
      if (o.tex.startsWith('c_car') && !o.tex.startsWith('c_carv')) img.setPosition(o.x + 8, o.y);
      if (o.tex.startsWith('c_carv')) img.setPosition(o.x, o.y + 8);
      img.refreshBody();
      img.setDepth(img.y);
      if (o.tint) img.setTint(o.tint);
      img.meta = o;
      this.interactables.push({ type: 'loot', img, o });
      this.updateContainerLook(img);
    }
    // lối về nhà (cổng bên trái khu "Phố nhà mình")
    if (Object.values(city.exits).includes('home')) {
      const side = Object.keys(city.exits).find((k) => city.exits[k] === 'home');
      const e = entryPoint(side);
      const gate = this.add.image(e.x - 22, e.y, 'homedoor').setAngle(90).setDepth(e.y);
      this.interactables.push({ type: 'home', img: { x: e.x - 12, y: e.y, width: 32 }, gate });
    }
    // người bán
    // đồ trang trí (lều, xe tải, lửa trại…)
    for (const d of city.deco || []) {
      const img = d.solid ? this.solids.create(d.x, d.y, d.tex) : this.add.image(d.x, d.y, d.tex);
      if (d.solid) img.refreshBody();
      img.setDepth(d.y + img.height / 2 - 4);
      if (d.anim === 'campfire') {
        // lửa trại pixelfx (củi, lưỡi lửa, tàn lửa, khói) thay cho 2 khung hình cũ
        img.setVisible(false);
        fxCampfire(this, d.x, d.y + 6, img.depth + 1);
      }
    }
    // người bán & người trong trại
    const SHOP_ICON = { supply: '$', market: '$', medic: '+', science: '⚗' };
    for (const n of city.npcs) {
      const npc = this.solids.create(n.x, n.y, `${n.type}_0`);
      npc.refreshBody();
      npc.setDepth(n.y);
      if (n.flip) npc.setFlipX(true);
      this.tweens.add({ targets: npc, y: n.y - 1, duration: 600 + Math.random() * 300, yoyo: true, repeat: -1 });
      if (n.shop) {
        this.interactables.push({ type: 'shop', img: npc, shop: n.shop });
        const t = this.add.text(n.x, n.y - 14, SHOP_ICON[n.shop] || '$', { fontFamily: FONT, fontSize: '10px', color: n.shop === 'medic' ? '#ff7a9a' : n.shop === 'science' ? '#73eff7' : '#ffcd75', stroke: '#000', strokeThickness: 2, resolution: 4 }).setOrigin(0.5).setDepth(20000);
        this.tweens.add({ targets: t, y: t.y - 3, duration: 500, yoyo: true, repeat: -1 });
      } else {
        this.interactables.push({ type: 'talk', img: npc, talk: n.talk });
      }
    }
    // nhãn tòa nhà
    for (const l of city.labels) {
      this.add.text(l.x, l.y, l.text, { fontFamily: FONT, fontSize: '9px', color: l.color, stroke: '#000', strokeThickness: 3, resolution: 4 }).setOrigin(0.5).setDepth(15000);
    }
    // biển chỉ đường ở ngã rẽ và đầu đường
    for (const sg of city.signs) {
      const t = this.add.text(sg.x, sg.y, sg.text, {
        fontFamily: FONT, fontSize: '9px', color: sg.home ? '#a7f070' : '#ffffff', fontStyle: 'bold',
        backgroundColor: sg.home ? '#1d3a24' : '#2b3a55', padding: { x: 3, y: 1 }, resolution: 4,
      }).setOrigin(0.5).setDepth(15001);
      this.add.rectangle(sg.x, sg.y + 6, 2, 8, 0x5a4a3a).setOrigin(0.5, 0).setDepth(15000);
      this.tweens.add({ targets: t, scale: 1.06, duration: 700, yoyo: true, repeat: -1 });
    }

    // vùng bào tử
    this.spores = city.spores;
    for (const z of this.spores) {
      this.add.circle(z.x, z.y, z.r, 0x7a2a8a, 0.22).setDepth(1);
      this.add.particles(z.x, z.y, 'fx_spore', {
        emitZone: { type: 'random', source: new Phaser.Geom.Circle(0, 0, z.r) },
        speedY: { min: -12, max: -4 }, speedX: { min: -4, max: 4 }, lifespan: 1800, frequency: 90,
        alpha: { start: 0.9, end: 0 }, scale: { start: 1.5, end: 0.5 },
      }).setDepth(9000);
    }
    this.sporeExposure = 0;
    this.inSpore = false;

    // quái: nụ cây ngủ (đứng yên) + cây săn mồi đi lang thang
    this.enemies = this.physics.add.group();
    city.buds.forEach((b, i) => {
      const key = `${this.zoneId}_${i}`;
      if (c.killed[key]) return;
      const e = new Plant(this, b.x, b.y, 'bud', s.day);
      e.budKey = key;
      this.enemies.add(e);
      e.body.setImmovable(true);
      e.body.moves = false;
    });
    this.setupMate(city);
    this.setupDrop(city);
    this.setupTrader(city);
    this.barG = this.add.graphics().setDepth(19000);
    this.sporeShots = this.physics.add.group();

    // người chơi
    const ep = entryPoint(this.fromSide);
    this.player = new Player(this, ep.x, ep.y);
    this.bullets = this.physics.add.group();
    this.physics.add.collider(this.player.spr, this.layer);
    this.physics.add.collider(this.player.spr, this.solids);
    this.physics.add.collider(this.player.spr, this.enemies);
    this.physics.add.collider(this.enemies, this.layer);
    this.physics.add.collider(this.enemies, this.solids);
    this.physics.add.collider(this.enemies, this.enemies);
    this.physics.add.collider(this.bullets, this.layer, (b) => b.destroy());
    this.physics.add.collider(this.bullets, this.solids, (b) => b.destroy());
    this.physics.add.collider(this.sporeShots, this.layer, (b) => { fxAcid(this, b.x, b.y); b.destroy(); });
    this.physics.add.overlap(this.bullets, this.enemies, (b, e) => bulletHit(this, b, e));

    const cam = this.cameras.main;
    cam.setZoom(2).setBounds(0, 0, MW * TS, MH * TS).startFollow(this.player.spr, true, 0.15, 0.15);
    cam.setRoundPixels(true);
    cam.fadeIn(250);

    // bản đồ nhỏ của khu hiện tại
    const size = 120;
    const mm = this.cameras.add(960 - 12 - size - 20, 330, size, size).setZoom(size / (MW * TS)).setBounds(0, 0, MW * TS, MH * TS);
    mm.setBackgroundColor(0x0b0d12);
    mm.centerOn((MW * TS) / 2, (MH * TS) / 2);
    this.minimap = mm;
    this.mmRect = { x: mm.x, y: mm.y, w: size, h: size };
    if (this.mateNpc) city.markers.push({ x: this.mateNpc.img.x, y: this.mateNpc.img.y, color: 0xff9a3c });
    const marks = city.markers.map((m) => this.add.circle(m.x, m.y, 30, m.color, 0.9).setDepth(30000));
    this.playerMark = this.add.circle(0, 0, 28, 0xffffff).setDepth(30001).setStrokeStyle(8, 0x000000);
    cam.ignore([...marks, this.playerMark]);
    this.threatMarks = this.add.graphics().setDepth(30002);
    cam.ignore(this.threatMarks);

    // nhịp sinh cây săn mồi
    this.nextHunt = this.time.now + this.huntInterval() * 0.6;

    // phím
    const kb = this.input.keyboard;
    kb.on('keydown-E', () => this.interact());
    kb.on('keydown-X', () => this.openBag());
    kb.on('keydown-F', () => this.stash());
    bindPause(this);
    if (this.onResume) this.events.off('resume', this.onResume, this);
    this.onResume = () => {
      kb.resetKeys();
      this.uiBlocking = false;
      this.registry.set('mode', 'city');
      // vừa mua vũ khí mới trong cửa hàng thì cầm lên luôn
      if (this.player.weaponImg.texture.key !== `w_${s.current}`) this.player.switchTo(s.current, true);
    };
    this.events.on('resume', this.onResume, this);
    if (GS.debug) {
      kb.on('keydown-N', () => this.goHome(false));
      kb.on('keydown-G', () => { GS.addGold(100); });
      kb.on('keydown-H', () => { Object.assign(s.player, { hp: s.player.maxHp, sick: false, bleeding: false, hungry: 0, thirsty: 0 }); });
      kb.on('keydown-K', () => { s.day = isEndless() ? s.day + 10 : 10; toast(this, `DEBUG: nhảy tới ngày ${s.day}`); });
      kb.on('keydown-L', () => { for (const k of Object.keys(ITEMS)) GS.add(k, 5); toast(this, 'DEBUG: +5 mọi thứ vào kho'); });
      kb.on('keydown-T', () => { this.elapsed += 30000; });
      kb.on('keydown-B', () => this.spawnHunter(true));
      kb.on('keydown-J', () => { debugTeam(); toast(this, 'DEBUG: đủ đồng đội + hàng rào thép'); });
    }
    if (!this.carry.started) {
      this.carry.started = true;
      resetCd();
      this.game.events.emit('banner', convoyNotice());
      const trader = traderToday();
      if (trader) toast(this, `Hôm nay có người buôn dạo ở ${trader.zoneName}. Bấm X ngay ở cổng nhà để lấy đồ mang đi đổi.`, '#ffb84a');
      toast(this, 'Lục soát thùng, tủ, xe (phím E). Về nhà trước 18:00!', '#ffcd75');
      toast(this, 'Đi theo biển chỉ đường để sang khu khác. Tiếng động sẽ thu hút cây săn mồi!', '#c8d8ff');
    } else {
      const dz = ['an toàn', 'có nguy hiểm', 'nguy hiểm', 'RẤT NGUY HIỂM'][Z.danger];
      toast(this, `${Z.name} — ${dz}${firstVisit ? ' (lần đầu tới)' : ''}`, Z.danger >= 2 ? '#ef7d57' : '#c8d8ff');
      if (this.zoneId === 'avenue') {
        const n = convoyNotice();
        this.game.events.emit('banner', n.open ? { ...n, text: 'Trạm ở ngay khu này. Hàng có hạn!' } : n);
      }
    }
  }

  // ---------- người sống sót có thể mời về đội ----------
  setupMate(city) {
    this.mateNpc = null;
    this.mateGuards = null;
    const id = Object.keys(MATES).find((k) => MATES[k].zone === this.zoneId);
    if (!id || mate(id).joined) return;
    const m = mate(id);
    if (m.stage === 1) m.stage = 0; // bỏ đi giữa chừng thì bầy cây lại vây tiếp
    // ô trống gần vị trí định sẵn nhất (bản đồ mỗi ván có xe, thùng khác nhau)
    const best = this.freeSpot(city, ...MATES[id].cell);
    if (!best) return;
    const img = this.solids.create(best.x, best.y, `${MATES[id].tex}_0`);
    img.refreshBody();
    img.setDepth(best.y);
    const mark = this.add.text(best.x, best.y - 15, '!', { fontFamily: FONT, fontSize: '13px', color: '#ff9a3c', fontStyle: 'bold', stroke: '#000', strokeThickness: 3, resolution: 4 }).setOrigin(0.5).setDepth(20000);
    this.tweens.add({ targets: mark, y: mark.y - 4, duration: 400, yoyo: true, repeat: -1 });
    this.mateNpc = { type: 'mate', id, img, mark };
    this.interactables.push(this.mateNpc);
    this.time.delayedCall(900, () => { if (!this.transit) toast(this, 'Có tiếng người kêu cứu quanh đây! (dấu cam trên bản đồ nhỏ)', '#ff9a3c'); });
  }

  /** Ô trống gần ô (cx, cy) nhất, không sát vật thể nào; null nếu không có. */
  freeSpot(city, cx, cy) {
    const taken = [...city.objects, ...city.npcs, ...(city.deco || []), ...city.signs];
    let best = null;
    for (let y = cy - 5; y <= cy + 5; y++) for (let x = cx - 5; x <= cx + 5; x++) {
      const px = x * TS + 8;
      const py = y * TS + 8;
      if (!this.walkable(px, py) || taken.some((o) => Math.abs(o.x - px) < 36 && Math.abs(o.y - py) < 28)) continue;
      const d = Math.hypot(x - cx, y - cy);
      if (!best || d < best.d) best = { x: px, y: py, d };
    }
    return best;
  }

  // ---------- người buôn dạo ----------
  setupTrader(city) {
    const today = traderToday();
    if (today?.zone !== this.zoneId) return;
    const at = this.freeSpot(city, 21, 15) || this.freeSpot(city, 15, 21) || this.freeSpot(city, 18, 18);
    if (!at) return;
    const img = this.solids.create(at.x, at.y, 'trader_0');
    img.refreshBody();
    img.setDepth(at.y);
    this.tweens.add({ targets: img, y: at.y - 1, duration: 700, yoyo: true, repeat: -1 });
    const t = this.add.text(at.x, at.y - 14, '⇄', { fontFamily: FONT, fontSize: '11px', color: '#ffb84a', stroke: '#000', strokeThickness: 2, resolution: 4 }).setOrigin(0.5).setDepth(20000);
    this.tweens.add({ targets: t, y: t.y - 3, duration: 500, yoyo: true, repeat: -1 });
    this.interactables.push({ type: 'trade', img });
    city.markers.push({ x: at.x, y: at.y, color: 0xffb84a });
    this.time.delayedCall(1200, () => { if (!this.transit) toast(this, 'Người buôn dạo đang ở khu này (dấu vàng cam trên bản đồ nhỏ).', '#ffb84a'); });
  }

  // ---------- thùng hàng gọi qua radio ----------
  setupDrop(city) {
    this.dropCrate = null;
    if (this.zoneId !== 'street' || !Object.keys(GS.s.drops || {}).length) return;
    const at = this.freeSpot(city, 9, 18) || entryPoint('left');
    const img = this.add.image(at.x, at.y, 'c_crate').setDepth(at.y).setTint(0xffd0a0);
    this.dropCrate = { type: 'drop', img };
    this.interactables.push(this.dropCrate);
    city.markers.push({ x: at.x, y: at.y, color: 0xef7d57 });
    if (this.carry.dropSeen) return;
    this.carry.dropSeen = true;
    // rơi xuống ngay lúc bạn vừa ra khỏi nhà
    const chute = this.add.image(at.x, at.y - 20, 'parachute').setDepth(20000);
    const y = at.y;
    this.dropCrate.falling = true;
    img.y = y - 130;
    this.tweens.add({
      targets: img, y, duration: 2400, delay: 500, ease: 'Sine.easeOut',
      onUpdate: () => chute.setPosition(img.x, img.y - 20),
      onComplete: () => {
        this.dropCrate.falling = false;
        this.dirtFx.explode(12, img.x, img.y + 6);
        Sfx.clang();
        this.tweens.add({ targets: chute, alpha: 0, scaleY: 0.2, y: img.y, duration: 500, onComplete: () => chute.destroy() });
      },
    });
    toast(this, 'Thùng hàng thả dù đang rơi xuống gần nhà! (dấu cam trên bản đồ nhỏ)', '#ffcd75');
  }

  /** Nhặt thùng thả dù: sát nhà nên hàng chuyển thẳng về kho, không tốn chỗ balo. */
  takeDrop(it) {
    if (it.falling) return;
    let y = it.img.y - 10;
    for (const [k, n] of Object.entries(GS.s.drops)) {
      GS.add(k, n);
      floatText(this, it.img.x, y, `+${n} ${ITEMS[k].name} (về kho)`, '#a7f070');
      y -= 9;
    }
    GS.s.drops = {};
    Sfx.pickup();
    fxCollect(this, it.img.x, it.img.y + 4, 'gold');
    this.interactables = this.interactables.filter((o) => o !== it);
    it.img.destroy();
    this.dropCrate = null;
  }

  say(img, line, ms = 3200) {
    this.bubble?.destroy();
    const t = this.add.text(img.x, img.y - 14, line, {
      fontFamily: FONT, fontSize: '8px', color: '#1a1c2c', backgroundColor: '#f4f4f4', padding: { x: 3, y: 2 },
      resolution: 4, wordWrap: { width: 150 }, align: 'center',
    }).setOrigin(0.5, 1).setDepth(21000);
    const view = this.cameras.main.worldView; // đứng sát mép bản đồ thì đẩy lời thoại vào trong màn hình
    t.x = Phaser.Math.Clamp(t.x, view.x + t.width / 2 + 4, Math.max(view.x + t.width / 2 + 4, view.right - t.width / 2 - 4));
    this.bubble = t;
    this.tweens.add({ targets: t, alpha: 0, delay: ms, duration: 400, onComplete: () => t.destroy() });
  }

  needText(needs) {
    return Object.entries(needs).map(([k, n]) => `${n} ${ITEMS[k].name.toLowerCase()}`).join(', ');
  }

  matePrompt(it) {
    const d = MATES[it.id];
    const m = mate(it.id);
    if (m.stage === 2) return `[E] Mời ${d.name} (${d.job.toLowerCase()}) về đội — thêm 1 đồ hộp mỗi ngày`;
    if (m.stage === 1) return `Hạ hết cây quái đang vây ${d.name}! (còn ${this.guardsLeft()})`;
    return d.needs ? `[E] Giúp ${d.name} (${d.job.toLowerCase()}): đưa ${this.needText(d.needs)}` : `[E] Nói chuyện với người mắc kẹt`;
  }

  guardsLeft() { return (this.mateGuards || []).filter((e) => e.active && !e.dying).length; }

  talkMate(it) {
    const d = MATES[it.id];
    const m = mate(it.id);
    Sfx.click();
    if (m.stage === 2) {
      joinMate(it.id); // không lưu giữa ngày: đồ trong balo chưa về kho, tải lại sẽ mất
      Sfx.dawn();
      this.say(it.img, 'Đi thôi! Tôi về nhà anh trước, gặp lại ở đó nhé.');
      toast(this, `★ ${d.name} (${d.job.toLowerCase()}) đã vào đội! Đồng đội: ${teamSize()}/${Object.keys(MATES).length}`, '#a7f070');
      toast(this, it.id === 'builder' ? 'Dựng hàng rào ở nút ĐỒNG ĐỘI, màn chuẩn bị đêm.' : 'Cô Lan sẽ chăm người bị thương mỗi đêm.', '#c8d8ff');
      addXp(this, 15);
      fxCollect(this, it.img.x, it.img.y + 6, 'heal');
      this.interactables = this.interactables.filter((o) => o !== it);
      it.mark.destroy();
      it.img.body.enable = false;
      this.tweens.add({ targets: it.img, alpha: 0, y: it.img.y - 6, delay: 1800, duration: 700, onComplete: () => it.img.destroy() });
      this.mateNpc = null;
      return;
    }
    if (m.stage === 1) { this.say(it.img, 'Cẩn thận! Chúng vẫn còn quanh đây!'); return; }
    if (d.needs) {
      const ok = Object.entries(d.needs).every(([k, n]) => countItem(this, k) >= n);
      if (!ok) { this.say(it.img, `Tôi đang chăm mấy người bị thương. Anh có ${this.needText(d.needs)} không?`); Sfx.deny(); return; }
      for (const [k, n] of Object.entries(d.needs)) takeItem(this, k, n);
      m.stage = 2;
      Sfx.pickup();
      this.say(it.img, 'Cảm ơn anh! Họ đỡ rồi, đoàn quân y sẽ đón đi. Tôi giúp được gì cho nhà anh không?', 4200);
      return;
    }
    // cứu người bị vây: cây chui lên quanh đó
    const n = 3 + (GS.s.day >= 5 ? 1 : 0) + (GS.s.day >= 8 ? 1 : 0);
    const guards = [];
    for (let i = 0; i < n; i++) {
      const e = this.spawnHunter(true, i === 0 && GS.s.day >= 4 ? 'brute' : i === 1 && GS.s.day >= 2 ? 'spitter' : 'vine');
      if (!e) continue;
      for (let k = 0; k < 20; k++) {
        const a = Math.random() * Math.PI * 2;
        const x = it.img.x + Math.cos(a) * (60 + Math.random() * 45);
        const y = it.img.y + Math.sin(a) * (60 + Math.random() * 45);
        if (!this.walkable(x, y) || !this.walkable(x + 8, y) || !this.walkable(x - 8, y)) continue;
        if (Phaser.Math.Distance.Between(x, y, this.player.x, this.player.y) < 40) continue;
        e.body.reset(x, y);
        this.dirtFx.explode(8, x, y);
        break;
      }
      e.alertUntil = this.time.now + 60000;
      guards.push(e);
    }
    this.say(it.img, 'Suỵt… chúng phát hiện ra ta rồi! Giúp tôi hạ chúng đi!');
    if (!guards.length) { m.stage = 2; return; }
    m.stage = 1;
    this.mateGuards = guards;
    Sfx.roots();
  }

  updateMate() {
    const it = this.mateNpc;
    if (!it || !this.mateGuards || mate(it.id).stage !== 1 || this.guardsLeft() > 0) return;
    mate(it.id).stage = 2;
    this.mateGuards = null;
    this.say(it.img, 'Thoát rồi! Tôi làm thợ xây hai mươi năm, để tôi dựng rào cho nhà anh nhé?', 4200);
    toast(this, `Đã cứu được ${MATES[it.id].name}. Lại gần bấm E để mời về đội.`, '#a7f070');
  }

  updateContainerLook(img) {
    const left = GS.s.containers[img.meta.id];
    const empty = left && Object.keys(left).length === 0;
    img.emptied = empty;
    if (empty) img.setTint(0x555555);
  }

  damageEnemy(e, dmg, angle, knock, src = 'player') {
    if (e.kind === 'bud' || e.hunter) e.alert = true;
    if (hitPlant(this, e, dmg, angle, knock, src)) {
      if (e.budKey) this.carry.killed[e.budKey] = true;
      GS.addGold(e.def.gold);
      addXp(this, e.def.gold);
      GS.s.stats.kills++;
      Sfx.coin();
      floatText(this, e.x, e.y - 14, `+${e.def.gold} vàng`);
      if (Math.random() < 0.3 && this.bag.addMax('sap', 1)) floatText(this, e.x, e.y + 2, '+1 nhựa cây', '#a7f070');
    }
  }

  // ---------- tiếng động & cây săn mồi ----------
  makeNoise(n) {
    if (this.ending || this.transit) return;
    n *= noiseMul();
    this.noise = Math.min(NOISE_MAX, this.noise + n);
    if (this.noise >= NOISE_MAX) {
      this.noise = 35;
      const count = 2 + Math.min(3, this.Z.danger + Math.floor(GS.s.day / 4));
      for (let i = 0; i < count; i++) this.time.delayedCall(i * 400, () => this.spawnHunter(true));
      toast(this, 'Tiếng động quá lớn — bầy cây săn mồi đang kéo tới!', '#ef7d57');
      Sfx.deny();
      this.cameras.main.shake(200, 0.004);
    }
  }

  /** Gọi từ Player mỗi lần tấn công: súng gây ồn, cận chiến thì êm. */
  onPlayerAttack(st) {
    if (st.type === 'melee') return;
    if (st.fire) this.makeNoise(0.6);
    else if (!st.ammo) this.makeNoise(2);
    else this.makeNoise(st.pellets ? 16 : 10);
  }

  hourNow() {
    return 6 + Math.min(1, this.elapsed / DAY_MS) * 12;
  }

  /** Khoảng cách giữa các lần cây săn mồi xuất hiện — ngắn dần về chiều tối. */
  huntInterval() {
    const h = this.hourNow();
    const tf = h < 10 ? 1.4 : h < 14 ? 1 : h < 16 ? 0.65 : 0.4;
    const base = Math.max(9000, 21000 - GS.s.day * 800);
    return Math.max(3500, (base * tf) / (1 + this.Z.danger * 0.45));
  }

  maxHunters() {
    const h = this.hourNow();
    if (this.Z.danger === 0 && h < 14) return 0;
    return 2 + this.Z.danger + Math.floor(Math.min(GS.s.day, 12) / 3) + (h >= 16 ? 2 : 0);
  }

  walkable(x, y) {
    const tx = Math.floor(x / TS);
    const ty = Math.floor(y / TS);
    if (tx < 1 || ty < 1 || tx >= MW - 1 || ty >= MH - 1) return false;
    const t = this.city.data[ty][tx];
    return !SOLID_TILES.includes(t);
  }

  pickType() {
    const day = GS.s.day;
    const r = Math.random();
    if (day >= 4 && this.Z.danger >= 2 && r < 0.12) return 'brute';
    if (day >= 3 && r < 0.3) return 'root';
    if (day >= 2 && r < 0.55) return 'spitter';
    return 'vine';
  }

  spawnHunter(alerted = false, type = this.pickType()) {
    if (this.ending || this.transit) return null;
    const p = this.player;
    let x;
    let y;
    let ok = false;
    for (let i = 0; i < 30 && !ok; i++) {
      if (type === 'root') {
        const a = Math.random() * Math.PI * 2;
        const r = 55 + Math.random() * 35;
        x = p.x + Math.cos(a) * r;
        y = p.y + Math.sin(a) * r;
      } else {
        x = 24 + Math.random() * (MW * TS - 48);
        y = 24 + Math.random() * (MH * TS - 48);
        if (Phaser.Math.Distance.Between(x, y, p.x, p.y) < 230) continue;
      }
      ok = this.walkable(x, y) && this.walkable(x + 6, y) && this.walkable(x - 6, y);
    }
    if (!ok) return null;
    const e = new Plant(this, x, y, type, GS.s.day);
    this.enemies.add(e);
    e.hunter = true;
    e.alert = alerted;
    e.alertUntil = alerted ? this.time.now + 15000 : 0; // bầy bị tiếng động gọi tới: truy đuổi ít nhất 15s
    e.wanderAt = 0;
    if (type === 'root') {
      e.emerging = true;
      e.alert = true;
      e.setAlpha(0).setScale(0.3);
      this.dirtFx.explode(10, x, y);
      this.tweens.add({ targets: e, alpha: 1, scale: 1, duration: 700, onComplete: () => { e.emerging = false; } });
      floatText(this, x, y - 10, '!', '#ef7d57');
    }
    return e;
  }

  /** Bản đồ khoảng cách (BFS) từ ô của người chơi — cây đi theo để vòng qua tường. */
  buildFlow() {
    const p = this.player;
    const dist = new Int16Array(MW * MH).fill(-1);
    const sx = Phaser.Math.Clamp(Math.floor(p.x / TS), 0, MW - 1);
    const sy = Phaser.Math.Clamp(Math.floor((p.y + 4) / TS), 0, MH - 1);
    const q = new Int32Array(MW * MH);
    let head = 0;
    let tail = 0;
    dist[sy * MW + sx] = 0;
    q[tail++] = sy * MW + sx;
    while (head < tail) {
      const i = q[head++];
      const x = i % MW;
      const y = (i - x) / MW;
      const d = dist[i] + 1;
      if (x > 0 && dist[i - 1] < 0 && !this.solidGrid[i - 1]) { dist[i - 1] = d; q[tail++] = i - 1; }
      if (x < MW - 1 && dist[i + 1] < 0 && !this.solidGrid[i + 1]) { dist[i + 1] = d; q[tail++] = i + 1; }
      if (y > 0 && dist[i - MW] < 0 && !this.solidGrid[i - MW]) { dist[i - MW] = d; q[tail++] = i - MW; }
      if (y < MH - 1 && dist[i + MW] < 0 && !this.solidGrid[i + MW]) { dist[i + MW] = d; q[tail++] = i + MW; }
    }
    this.flow = dist;
  }

  /** Điểm kế tiếp trên đường tới người chơi. */
  flowTarget(e) {
    const p = this.player;
    if (!this.flow) return { x: p.x, y: p.y };
    const tx = Math.floor(e.x / TS);
    const ty = Math.floor(e.y / TS);
    const here = this.flow[ty * MW + tx];
    if (here >= 0 && here <= 1) return { x: p.x, y: p.y };
    let best = null;
    let bd = here >= 0 ? here : 1e9;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = tx + dx;
      const ny = ty + dy;
      if (nx < 0 || ny < 0 || nx >= MW || ny >= MH) continue;
      const v = this.flow[ny * MW + nx];
      if (v >= 0 && v < bd) { bd = v; best = { x: nx * TS + 8, y: ny * TS + 8 }; }
    }
    return best || { x: p.x, y: p.y };
  }

  moveTo(e, x, y, speed) {
    const a = Math.atan2(y - e.y, x - e.x);
    e.setVelocity(Math.cos(a) * speed, Math.sin(a) * speed);
    e.setFlipX(Math.cos(a) < 0);
  }

  shootSpore(e, tx, ty) {
    const a = Math.atan2(ty - e.y, tx - e.x);
    const sp = this.sporeShots.create(e.x, e.y - 4, 'b_spore');
    sp.setDepth(9000);
    sp.body.setCircle(3);
    sp.setVelocity(Math.cos(a) * 95, Math.sin(a) * 95);
    sp.dmg = 5 * e.dmgMul;
    sp.dieAt = this.time.now + 2400;
  }

  updateHunter(e, time) {
    if (e.dying) return;
    if (e.emerging) { e.setVelocity(0, 0); return; }
    e.setDepth(e.y);
    if (time < e.stunUntil) return;
    if (time < e.castUntil) { e.setVelocity(0, 0); return; }
    const p = this.player;
    const def = e.def;
    const d = Phaser.Math.Distance.Between(e.x, e.y, p.x, p.y);
    const sense = 120 + this.noise * 0.8; // càng ồn càng dễ bị phát hiện
    if (!e.alert && d < sense) {
      e.alert = true;
      floatText(this, e.x, e.y - 12, '!', '#ef7d57');
    }
    if (e.alert && d > 320 && time > e.alertUntil) e.alert = false;
    const speed = def.speed * e.speedMul(time) * 1.1;
    if (!e.alert) {
      if (time > e.wanderAt) {
        e.wanderAt = time + 1200 + Math.random() * 1500;
        const a = Math.random() * Math.PI * 2;
        e.setVelocity(Math.cos(a) * speed * 0.4, Math.sin(a) * speed * 0.4);
        e.setFlipX(Math.cos(a) < 0);
      }
      return;
    }
    if (e.kind === 'spitter' && d < def.range) {
      e.setVelocity(0, 0);
      if (time - e.lastShot > def.shootRate) {
        e.lastShot = time;
        this.tweens.add({ targets: e, scaleY: 1.3, duration: 120, yoyo: true });
        this.shootSpore(e, p.x, p.y);
        if (e.tier >= 1 && e.shots++ % 2) {
          const a = Math.atan2(p.y - e.y, p.x - e.x);
          for (const o of [-0.32, 0.32]) this.shootSpore(e, e.x + Math.cos(a + o) * 100, e.y + Math.sin(a + o) * 100);
        }
      }
      return;
    }
    if (e.kind === 'root' && !p.dead && d < 62 && time > e.nextStrike) {
      const hit = (inArea) => {
        if (inArea(p.x, p.y + 6)) p.hurt(def.dmg * 1.3 * e.dmgMul, { bleed: 0.15 });
      };
      rootStrike(this, e, p.x, p.y + 6, hit);
      if (e.tier >= 2) {
        this.time.delayedCall(620, () => {
          if (e.active && !e.dying && !this.ending && !p.dead && Phaser.Math.Distance.Between(e.x, e.y, p.x, p.y) < 80) rootStrike(this, e, p.x, p.y + 6, hit);
        });
      }
      return;
    }
    if (e.kind === 'vine' && e.tier >= 1 && !p.dead && d < WHIP_RANGE && time > e.nextSkill) {
      vineWhip(this, e, () => (p.dead ? null : { x: p.x, y: p.y + 2 }), (inTip, i) => {
        if (!inTip(p.x, p.y + 2)) return;
        p.hurt(def.dmg * 0.5 * e.dmgMul, { light: true });
        if (i > 0) p.slowUntil = this.time.now + 700;
      });
      return;
    }
    if (e.kind === 'brute' && e.tier >= 1 && !p.dead && d < 30 && time > e.nextSkill) {
      bruteSlam(this, e, (inArea) => { if (inArea(p.x, p.y + 5)) p.hurt(def.dmg * 0.9 * e.dmgMul, { bleed: 0.2 }); });
      return;
    }
    const wp = d < 28 ? { x: p.x, y: p.y } : this.flowTarget(e);
    this.moveTo(e, wp.x, wp.y, speed);
    if (e.kind !== 'root' && !p.dead && d < def.r + 10 && time - e.lastHit > 850) {
      e.lastHit = time;
      p.hurt(def.dmg * e.dmgMul, { bleed: e.kind === 'brute' ? 0.3 : 0.05, sick: 0.05 });
    }
  }

  // ---------- tương tác ----------
  nearestInteractable() {
    const p = this.player;
    let best = null;
    let bd = 26;
    for (const it of this.interactables) {
      if (it.type === 'loot' && it.img.emptied) continue;
      const d = Phaser.Math.Distance.Between(p.x, p.y + 4, it.img.x, it.img.y);
      if (it.type === 'mate' && d < 24) return it; // ưu tiên người cần giúp
      const reach = it.type === 'home' ? 34 : it.img.width > 20 ? 30 : 24;
      if (d < Math.min(it.type === 'home' ? 40 : bd, reach)) { bd = d; best = it; }
    }
    return best;
  }

  interact() {
    if (this.ending || this.transit || this.uiBlocking || this.player.dead) return;
    if (justResumed(this)) return;
    const it = this.nearestInteractable();
    if (!it) return;
    if (it.type === 'loot') this.loot(it);
    else if (it.type === 'home') this.goHome(false);
    else if (it.type === 'drop') this.takeDrop(it);
    else if (it.type === 'talk') this.talk(it);
    else if (it.type === 'mate') this.talkMate(it);
    else if (it.type === 'trade') this.openOver('Trade', {});
    else if (it.type === 'shop') this.openOver('Shop', { shop: it.shop });
  }

  /** Mở một bảng đè lên thành phố, thành phố tạm dừng. */
  openOver(key, data) {
    this.uiBlocking = true;
    this.player.spr.setVelocity(0, 0);
    this.scene.pause();
    this.scene.launch(key, { ...data, bag: this.bag });
  }

  /** Ở cổng nhà: cất hết đồ trong balo vào kho rồi đi tiếp, mất thời gian theo mức độ. */
  stash() {
    if (this.ending || this.transit || this.uiBlocking || this.player.dead) return;
    if (this.nearestInteractable()?.type !== 'home' || this.bag.weight() <= 0) return;
    this.bag.unloadToHome();
    this.elapsed += diff().stashMin * (DAY_MS / 720); // ngày dài 12 tiếng = 720 phút
    Sfx.pickup();
    this.cameras.main.fadeIn(350);
    toast(this, 'Đã cất đồ vào kho. Balo trống, đi tiếp thôi!', '#a7f070');
  }

  openBag() {
    if (this.ending || this.transit || this.uiBlocking || this.player.dead || justResumed(this)) return;
    this.openOver('Bag', { pack: !!traderToday() && this.nearestInteractable()?.type === 'home' });
  }

  talk(it) {
    const n = nextConvoy();
    const closed = [
      n ? `Hôm nay đoàn xe không tới. Ngày ${n} quay lại nhé!` : 'Đoàn xe cuối đã rời đi rồi. Từ giờ phải tự lo thôi.',
      'Hết hàng rồi. Muốn có đồ thì đành đi lục soát mấy khu quanh đây.',
    ];
    const lines = (it.talk === 'closed' ? closed : TALK[it.talk] || ['…']).map((l) => (typeof l === 'function' ? l() : l)).filter(Boolean);
    const line = lines[Math.floor(Math.random() * lines.length)];
    const t = this.add.text(it.img.x, it.img.y - 14, line, {
      fontFamily: FONT, fontSize: '8px', color: '#1a1c2c', backgroundColor: '#f4f4f4', padding: { x: 3, y: 2 },
      resolution: 4, wordWrap: { width: 150 }, align: 'center',
    }).setOrigin(0.5, 1).setDepth(21000);
    this.tweens.add({ targets: t, alpha: 0, delay: 2600, duration: 400, onComplete: () => t.destroy() });
    Sfx.click();
  }

  loot(it) {
    const s = GS.s;
    const o = it.o;
    let contents = s.containers[o.id];
    const fresh = !contents;
    if (!contents) {
      contents = thinLoot(rollLoot(o.kind, Math.random, (id) => GS.ownsWeapon(id), diff().odds));
      if (o.special && !s.specials[o.special]) contents.weapon = o.special;
      // kỹ năng Mắt tinh: đôi khi tìm thêm một món
      if (Math.random() < 0.25 * rank('scavenger')) {
        const extra = ['wood', 'food', 'water', 'metal'][Math.floor(Math.random() * 4)];
        contents[extra] = (contents[extra] || 0) + 1;
      }
      addXp(this, 1);
    }
    let y = it.img.y - 10;
    const say = (str, col) => { floatText(this, it.img.x, y, str, col); y -= 9; };
    let full = false;
    let got = false;
    const order = Object.keys(contents).sort((a, b) => (b === 'weapon') - (a === 'weapon'));
    if (contents.weapon) for (const k of ['ammo', 'shell']) if (!order.includes(k)) order.push(k);
    for (const k of order) {
      const q = contents[k];
      if (!q) continue;
      if (k === 'weapon') {
        s.specials[q] = true;
        if (GS.ownsWeapon(q)) {
          GS.add(q === 'shotgun' ? 'shell' : 'ammo', 6);
          say('+đạn', '#ffcd75');
        } else {
          GS.giveWeapon(q);
          // súng mới kèm sẵn ít đạn, vì trước đó đạn loại này chưa hề rơi
          if (q === 'pistol') contents.ammo = (contents.ammo || 0) + 10;
          if (q === 'shotgun') contents.shell = (contents.shell || 0) + 4;
          this.player.switchTo(q, true);
          toast(this, `Tìm thấy vũ khí: ${WEAPONS[q].name}! (lăn chuột để đổi)`, '#ffcd75');
          say(WEAPONS[q].name, '#ffcd75');
        }
        delete contents[k];
        got = true;
        continue;
      }
      if (k === 'gold') {
        GS.addGold(q);
        say(`+${q} vàng`, '#ffcd75');
        delete contents[k];
        got = true;
        continue;
      }
      const n = this.bag.addMax(k, q);
      if (n > 0) { say(`+${n} ${ITEMS[k].name}`, '#ffffff'); got = true; }
      if (n < q) { contents[k] = q - n; full = true; } else delete contents[k];
    }
    s.containers[o.id] = contents;
    s.stats.looted++;
    if (got) { Sfx.pickup(); fxCollect(this, it.img.x, it.img.y + 4, 'gold'); } else if (!full) { say('Trống rỗng…', '#94b0c2'); Sfx.deny(); }
    if (full) toast(this, 'Balo đầy! Ghé cổng nhà cất đồ rồi đi tiếp, hoặc bấm X để bỏ bớt.', '#ef7d57');
    this.updateContainerLook(it.img);
    // lục lọi gây tiếng động; xe có thể hú còi báo động
    if (fresh) {
      if (o.kind === 'car' && Math.random() < 0.25) {
        toast(this, 'Còi báo động xe hú inh ỏi!', '#ef7d57');
        Sfx.carAlarm();
        this.cameras.main.shake(150, 0.003);
        this.makeNoise(60);
      } else this.makeNoise(LOOT_NOISE[o.kind] || 10);
    }
  }

  /** Đi tới mép khu → chuyển sang khu bên cạnh. */
  checkExit() {
    const p = this.player;
    const far = MW * TS;
    let side = null;
    if (p.x < 8) side = 'left';
    else if (p.x > far - 8) side = 'right';
    else if (p.y < 8) side = 'up';
    else if (p.y > MH * TS - 12) side = 'down'; // thân va chạm ở chân nên mép dưới cần ngưỡng rộng hơn
    if (!side) return;
    const to = this.city.exits[side];
    if (!to || to === 'home') return;
    this.transit = true;
    this.player.spr.setVelocity(0, 0);
    this.player.frozen = true;
    this.carry.elapsed = this.elapsed;
    this.carry.noise = Math.max(0, this.noise - 20);
    this.registry.set('prompt', '');
    this.cameras.main.fadeOut(220, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.scene.restart({ zone: to, from: OPPOSITE[side], carry: this.carry });
    });
  }

  goHome(late) {
    if (this.ending) return;
    this.ending = true;
    const s = GS.s;
    const report = [];
    if (late) {
      const lost = this.bag.loseFraction(0.35);
      const lostTxt = Object.entries(lost).map(([k, q]) => `${q} ${ITEMS[k].name.toLowerCase()}`).join(', ');
      const far = this.zoneId === 'street' ? 15 : 25;
      s.player.hp = Math.max(1, s.player.hp - far);
      report.push({ text: `Trời tối! Bạn bị cây quái đuổi theo trên đường về (-${far} máu).`, color: '#ef7d57' });
      if (lostTxt) report.push({ text: `Đánh rơi: ${lostTxt}`, color: '#ef7d57' });
    }
    const moved = this.bag.unloadToHome();
    const movedTxt = Object.entries(moved).filter(([, q]) => q > 0).map(([k, q]) => `${q} ${ITEMS[k].name.toLowerCase()}`).join(', ');
    report.push({ text: movedTxt ? `Mang về: ${movedTxt}` : 'Không mang về được gì…', color: movedTxt ? '#a7f070' : '#94b0c2' });
    this.registry.set('prompt', '');
    this.registry.set('zoneMap', null);
    this.registry.set('noise', null);
    this.cameras.main.fadeOut(500, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('NightPrep', { report }));
  }

  onPlayerDeath() {
    if (this.ending) return;
    this.ending = true;
    this.registry.set('zoneMap', null);
    this.registry.set('noise', null);
    this.time.delayedCall(1200, () => this.scene.start('End', { win: false, reason: 'Bạn đã gục ngã giữa thành phố đổ nát. Gia đình không còn ai che chở…' }));
  }

  update(time, delta) {
    const s = GS.s;
    if (!this.ending && !this.transit) this.elapsed += delta;
    const frac = Math.min(1, this.elapsed / DAY_MS);
    const mins = 6 * 60 + frac * 12 * 60;
    const hh = Math.floor(mins / 60);
    const mm = Math.floor(mins % 60);
    this.registry.set('clock', `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`);
    // màu trời
    let tint = { color: 0xffe0a0, alpha: 0.05 };
    if (mins > 15 * 60) tint = { color: 0xff7a30, alpha: 0.05 + ((mins - 900) / 180) * 0.25 };
    if (mins > 17 * 60) tint = { color: 0x60204a, alpha: 0.3 + ((mins - 1020) / 60) * 0.25 };
    this.registry.set('tint', tint);
    if (mins >= 14 * 60 && !this.warned.n) { this.warned.n = true; toast(this, '14:00 — Cây săn mồi bắt đầu đi lại nhiều hơn…', '#ffcd75'); }
    if (mins >= 16.5 * 60 && !this.warned.a) { this.warned.a = true; toast(this, '16:30 — Trời sắp tối, bầy cây đang thức giấc. Quay về nhà!', '#ffcd75'); Sfx.deny(); }
    if (mins >= 17.5 * 60 && !this.warned.b) { this.warned.b = true; toast(this, '17:30 — Chỉ còn 30 phút! Về nhà NGAY!', '#ef7d57'); Sfx.deny(); }
    if (frac >= 1 && !this.ending) this.goHome(true);

    if (this.ending || this.transit) { this.player.spr.setVelocity(0, 0); return; }
    this.player.update(time, delta);
    updateProjectiles(this.bullets, time);
    updateProjectiles(this.sporeShots, time);
    for (const sp of this.sporeShots.getChildren().slice()) {
      if (this.player.dead || !sporeTouches(sp, this.player)) continue;
      fxAcid(this, sp.x, sp.y);
      this.player.hurt(sp.dmg, { sick: 0.2 });
      sp.destroy();
    }
    this.playerMark.setPosition(this.player.x, this.player.y);
    this.noise = Math.max(0, this.noise - (delta / 1000) * 5);

    // sinh cây săn mồi theo nhịp
    if (time > this.nextHunt) {
      this.nextHunt = time + this.huntInterval() * (0.7 + Math.random() * 0.6);
      const alive = this.enemies.getChildren().filter((e) => e.hunter && !e.dying).length;
      if (alive < this.maxHunters()) this.spawnHunter(false);
    }

    // cháy, độc (ban ngày chỉ có từ mốc vũ khí và Lõi cây ở chế độ Sinh tồn)
    for (const e of this.enemies.getChildren().slice()) tickDots(e, time, (dmg, src) => this.damageEnemy(e, dmg, 0, 0, src));

    if (time > this.flowAt) { this.flowAt = time + 400; this.buildFlow(); }
    // quái
    const tm = this.threatMarks;
    tm.clear();
    for (const e of this.enemies.getChildren()) {
      if (e.dying) continue;
      if (e.hunter) {
        this.updateHunter(e, time);
        tm.fillStyle(e.alert ? 0xff4040 : 0xb13e53, 1).fillCircle(e.x, e.y, 18);
        continue;
      }
      e.setDepth(e.y);
      const d = Phaser.Math.Distance.Between(e.x, e.y, this.player.x, this.player.y + 4);
      if (d < e.def.aggro + 8 && time - e.lastHit > 1000) {
        e.lastHit = time;
        this.tweens.add({ targets: e, scaleX: 1.3, scaleY: 1.3, duration: 80, yoyo: true });
        this.player.hurt(e.def.dmg * e.dmgMul, { sick: 0.12 });
      }
    }
    drawPlantBars(this.barG, this.enemies);

    // vùng bào tử
    let inside = false;
    for (const z of this.spores) {
      if (Phaser.Math.Distance.Between(z.x, z.y, this.player.x, this.player.y) < z.r) inside = true;
    }
    if (inside) {
      if (!this.inSpore) toast(this, 'Vùng bào tử độc! Ở lâu sẽ bị ốm.', '#e07ab0');
      this.sporeExposure += delta;
      if (this.sporeExposure > 2500) {
        this.sporeExposure = 0;
        if (!s.player.sick && Math.random() < 0.3 * sickMul()) {
          s.player.sick = true;
          Sfx.hurt();
          toast(this, 'Bạn hít phải bào tử — bị ỐM! (Z: dùng thuốc)', '#e07ab0');
        }
      }
    }
    this.inSpore = inside;

    this.checkExit();

    // gợi ý tương tác
    const it = this.nearestInteractable();
    let prompt = '';
    if (it?.type === 'loot') prompt = `[E] Lục soát ${KIND_NAMES[it.o.kind]}`;
    else if (it?.type === 'drop') prompt = it.falling ? '' : '[E] Nhặt thùng hàng thả dù (chuyển thẳng về kho)';
    else if (it?.type === 'home') prompt = `[E] Kết thúc ngày, chuẩn bị cho đêm${this.bag.weight() > 0 ? `     [F] Cất đồ rồi đi tiếp (${diff().stashMin} phút)` : ''}${traderToday() ? '     [X] Lấy đồ đi đổi' : ''}`;
    else if (it?.type === 'shop') prompt = SHOP_PROMPT[it.shop] || '[E] Mua hàng';
    else if (it?.type === 'trade') prompt = '[E] Đổi đồ với người buôn dạo';
    else if (it?.type === 'talk') prompt = '[E] Nói chuyện';
    else if (it?.type === 'mate') prompt = this.matePrompt(it);
    this.updateMate();
    this.registry.set('prompt', prompt);
    this.registry.set('noise', this.noise / NOISE_MAX);
    this.updateMapOverlay();
    this.registry.set('extra', `Balo [X] ${this.bag.weight().toFixed(1)}/${this.bag.cap}   ·   ${this.registry.get('itemsHidden') ? '[V] Hiện vật phẩm' : 'Trắng: trong balo, vàng: ở nhà'}`);
  }

  /** Bản đồ góc phải: ẩn bằng Tab, tự làm mờ khi người chơi đi vào phía sau nó. */
  updateMapOverlay() {
    const cam = this.cameras.main;
    const sx = (this.player.spr.x - cam.worldView.x) * cam.zoom;
    const sy = (this.player.spr.y - cam.worldView.y) * cam.zoom;
    const hidden = !!this.registry.get('zoneHidden');
    const behind = !hidden && sx > 760 && sy > 200 && sy < 520;
    this.registry.set('zoneFade', behind);
    if (behind !== this.mmBehind) {
      this.mmBehind = behind;
      this.minimap.setAlpha(behind ? 0.18 : 1).setBackgroundColor(behind ? 'rgba(0,0,0,0)' : 0x0b0d12);
    }
    this.minimap.setVisible(!hidden);
  }
}
