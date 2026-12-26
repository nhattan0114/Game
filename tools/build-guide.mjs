// Tạo bang-thong-so.html: trang tra cứu mọi thông số của game, đọc thẳng từ mã nguồn trong src/.
// Chạy lại sau mỗi lần chỉnh cân bằng: node tools/build-guide.mjs
import { createServer } from 'vite';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Img } from './guide/canvas.mjs';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const ROOT = here('..');

// hằng số riêng của từng file mà trang cần đọc: được xuất thêm lúc nạp, không sửa file gốc
const EXPOSE = {
  'scenes/NightPrepScene.js': ['WIFE_WEAPONS', 'CHILD_ROLES', 'UPGRADE', 'SPIKE_COST', 'GAS_COST', 'KENNEL_COST'],
  'scenes/CityScene.js': ['KIND_NAMES', 'LOOT_NOISE', 'DAY_MS'],
  'systems/Bosses.js': ['BRAINS', 'DIVE'],
  'systems/Player.js': ['HIT_CAP'],
  'systems/Radio.js': ['WALL_PRICE', 'REPAIR'],
  'systems/Family.js': ['HP_PER_LVL'],
  'systems/NightGuards.js': ['RANGE', 'RATE', 'BURST'],
  'systems/NightTeam.js': ['WOOD_WORTH', 'NAIL_PATCH', 'FAR_HEAL'],
  'systems/Condition.js': ['PENALTY', 'SICK'],
  'systems/Stages.js': ['ITEMS'],
};

// vài file game chạm tới trình duyệt ngay lúc nạp
globalThis.document = { hidden: false, addEventListener() {} };
globalThis.window = globalThis;

const vite = await createServer({
  root: ROOT, configFile: false, logLevel: 'error', appType: 'custom',
  server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true },
  resolve: { alias: { phaser: here('guide/phaser-stub.js') } },
  plugins: [{
    name: 'expose', enforce: 'pre',
    transform(code, id) {
      const k = Object.keys(EXPOSE).find((f) => id.split('?')[0].endsWith(`/src/${f}`));
      return k ? `${code}\nexport const __x = { ${EXPOSE[k].join(', ')} };` : null;
    },
  }],
});
const load = (f) => vite.ssrLoadModule(`/src/${f}`);

const [D, E, I, N, S, W, GSm, P, G, C, St, Su, Te, Fa, Co, Cd, Ra, Se, Pl, La, CM, Pre, City, Bo, Player, Gu, NT, Tr, Art, Fi, Td] = await Promise.all([
  'data/difficulty.js', 'data/enemies.js', 'data/items.js', 'data/night.js', 'data/shop.js', 'data/weapons.js',
  'systems/GameState.js', 'systems/Perks.js', 'systems/Growth.js', 'systems/Cores.js', 'systems/Stages.js', 'systems/Survival.js',
  'systems/Team.js', 'systems/Family.js', 'systems/Condition.js', 'systems/Cooldown.js', 'systems/Radio.js', 'systems/Serum.js',
  'systems/Plant.js', 'systems/NightLamps.js', 'systems/CityMap.js', 'scenes/NightPrepScene.js', 'scenes/CityScene.js',
  'systems/Bosses.js', 'systems/Player.js', 'systems/NightGuards.js', 'systems/NightTeam.js', 'systems/WeaponTraits.js', 'art/sprites.js', 'systems/Finds.js', 'systems/Trader.js',
].map(load));

const { GS } = GSm;
const MODES = Object.keys(D.DIFFS);
const LAST = 150; // số ngày tính sẵn cho Sinh tồn
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const r2 = (v) => Math.round(v * 1000) / 1000;
const fresh = (mode, day = 1) => { GS.newGame(mode); GS.s.seed = 12345; GS.s.day = day; return GS.s; };

// ---------- hình ----------
const tex = {};
Art.buildAllTextures({
  textures: {
    exists: (k) => !!tex[k], remove: (k) => delete tex[k],
    createCanvas: (k, w, h) => { const img = tex[k] = new Img(w, h); return { getContext: () => img, refresh() {} }; },
  },
  anims: { exists: () => true, create() {} },
});
const images = {};
for (const [k, img] of Object.entries(tex)) {
  if (img.gradient || ['beam', 'light', 'tiles', 'pixel', 'house_night'].includes(k) || k.startsWith('fx_')) continue;
  images[k] = { w: img.w, h: img.h, src: `data:image/png;base64,${img.png().toString('base64')}` };
}
for (const f of readdirSync(`${ROOT}/src/art/bosses`)) {
  const buf = readFileSync(`${ROOT}/src/art/bosses/${f}`);
  images[f.replace('.png', '')] = { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20), src: `data:image/png;base64,${buf.toString('base64')}` };
}
const uri = (img) => `data:image/png;base64,${img.png().toString('base64')}`;
const { T, TS } = Art;
const tile = (img, t, x, y) => img.draw(tex.tiles, x * TS, y * TS, t * TS, 0, TS, TS);

/** Bản đồ mẫu của một khu, vẽ đúng cách CityScene đặt vật thể. */
function zoneImage(z) {
  const img = new Img(CM.MW * TS, CM.MH * TS);
  z.data.forEach((row, y) => row.forEach((t, x) => tile(img, t, x, y)));
  img.fillStyle = 'rgba(150,60,170,0.28)';
  for (const s of z.spores) for (let y = -s.r; y <= s.r; y++) { const half = Math.floor(Math.sqrt(s.r * s.r - y * y)); img.fillRect(s.x - half, s.y + y, half * 2, 1); }
  for (const b of z.buds) img.center(tex.e_bud, b.x, b.y);
  for (const o of z.objects) {
    const v = o.tex.startsWith('c_carv');
    img.center(tex[o.tex], o.x + (!v && o.tex.startsWith('c_car') ? 8 : 0), o.y + (v ? 8 : 0));
  }
  for (const d of z.deco) img.center(tex[d.tex], d.x, d.y);
  for (const n of z.npcs) img.center(tex[`${n.type}_0`], n.x, n.y);
  return uri(img);
}

/** Sân nhà ban đêm: bố cục lỗ thủ, rào, bẫy theo tọa độ thật. */
function yardImage() {
  const img = new Img(N.W, N.H);
  const rows = Math.ceil(N.H / TS);
  let n = 7;
  const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < rows; y++) for (let x = 0; x < N.W / TS; x++) {
    let t = rnd() < 0.15 ? T.GRASS_DARK : T.GRASS;
    if (y <= 1 || y >= rows - 2) t = T.BUSH;
    else if (y === 2 || y === rows - 3) t = T.FENCE;
    else if ((y === 8 || y === 9) && x <= 12) t = T.DIRT;
    tile(img, t, x, y);
  }
  img.draw(tex.house_night, 0, 0);
  for (const o of Object.values(N.OPENINGS)) img.center(tex.bar_v1, o.x, o.y);
  for (const y of NT.SEG_Y) img.center(tex.fence_s, Te.FENCE_X, y);
  img.center(tex.kennel, 124, 54);
  for (const [k, x, y] of [['wife_0', 70, 104], ['child_0', 40, 160], ['player_0', 140, 144], ['dog_0', 126, 176], ['builder_0', 183, 120], ['nurse_0', 32, 126],
    ['trap_gas', 138, 208], ['trap_spike', 250, 110], ['trap_spike', 300, 180], ['trap_spike', 350, 90],
    ['e_vine', 222, 150], ['e_vine', 290, 130], ['e_spitter', 275, 70], ['e_root', 320, 205], ['e_brute', 385, 140], ['e_vine', 420, 190], ['e_vine', 440, 90]]) img.center(tex[k], x, y);
  return uri(img);
}

// ---------- vật phẩm, vũ khí ----------
const maxLevel = (m) => D.DIFFS[m].weaponMax;
const weapons = W.WEAPON_ORDER.map((id) => {
  const levels = {};
  for (const m of MODES) {
    fresh(m);
    levels[m] = range(1, maxLevel(m)).map((lvl) => {
      GS.s.weapons = { [id]: { lvl, mag: 0 } };
      const s = Tr.heldStats(id);
      return {
        dmg: r2(s.dmg), rate: r2(s.rate), mag: s.mag ?? null, reload: s.reload ? r2(s.reload) : null, pellets: s.pellets || 1,
        range: s.range ?? null, arc: s.arc ? r2(s.arc) : null, knock: s.knock ? r2(s.knock) : (s.knockShot || null), pierce: s.pierce || 0, bounce: s.bounce || 0, crit: s.crit || 0, tier: s.tier,
      };
    });
  }
  const w = W.WEAPONS[id];
  return { id, name: w.name, type: w.type, ammo: w.ammo || null, reach: w.range || Math.round((w.speed * w.life) / 1000), traits: W.TRAITS[id], levels };
});
const upgrade = Object.fromEntries(MODES.map((m) => [m, range(2, maxLevel(m)).map((l) => (D.DIFFS[m].endless ? W.endlessCost(l) : W.UPGRADE_COST[l]))]));

const prices = (gold) => Object.fromEntries(MODES.map((m) => { fresh(m); return [m, D.priceOf(gold)]; }));

// ---------- quái ----------
/** Tỉ lệ các loài của một đêm: gọi hàm thật với dãy số rải đều thay cho Math.random. */
function waveMix(day) {
  const real = Math.random;
  let i = 0;
  Math.random = () => (i = (i + 0.6180339887498949) % 1);
  const n = {};
  let total = 0;
  let wave;
  for (let k = 0; k < 60; k++) {
    wave = E.nightWaveFor(day);
    for (const t of wave.list) { n[t] = (n[t] || 0) + 1; total++; }
  }
  Math.random = real;
  return { total: wave.list.length, boss: wave.boss, surges: wave.surges, mix: Object.fromEntries(Object.entries(n).map(([k, v]) => [k, r2(v / total)])) };
}
fresh('survival');
const days = range(1, LAST).map((day) => {
  const sc = E.dayScale(day);
  return { day, hp: r2(sc.hp), dmg: r2(sc.dmg), ...waveMix(day), bossHp: E.isBossNight(day) ? r2(E.bossHp(day)) : null, stage: E.isStageNight(day), elite: r2(E.eliteChance(day)), late: r2(E.lateMul(day)), care: r2(E.careMul(day)), news: E.evolvedOn(day) };
});

// đêm cuối của các mức có trực thăng ít quái hơn Sinh tồn, mỗi mức một số
const finaleTotal = Object.fromEntries(MODES.map((m) => { fresh(m); return [m, waveMix(GSm.MAX_DAYS).total]; }));
const moonOf = Object.fromEntries(MODES.map((m) => { fresh(m); return [m, Object.fromEntries(['hp', 'dmg', 'speed'].map((k) => [k, r2(Pl.moonMul(k))]))]; }));

const bosses = Object.entries(E.ENEMIES).filter(([, d]) => d.boss).map(([id, d]) => {
  const b = Bo.__x.BRAINS[id];
  const every = (m, mode) => { fresh(mode, 10); return typeof m.every === 'function' ? m.every() : m.every; };
  return {
    id, ...d, phases: b.phases || [], forms: [d.tex, `${d.tex}2`, `${d.tex}3`].filter((k) => images[k]),
    moves: b.moves.map((m) => ({ every: every(m, 'survival'), everyNormal: every(m, 'hard'), first: m.first, from: m.from || 0 })),
  };
});

// ---------- thành phố ----------
const SEEDS = 60;
const zones = Object.entries(CM.ZONES).map(([id, z]) => {
  const kinds = {};
  const specials = new Set();
  let buds = 0;
  let spores = 0;
  for (let i = 0; i < SEEDS; i++) {
    const g = CM.generateZone(1000 + i * 7919, id);
    for (const o of g.objects) { kinds[o.kind] = (kinds[o.kind] || 0) + 1 / SEEDS; if (o.special) specials.add(o.special); }
    buds += g.buds.length / SEEDS;
    spores += g.spores.length / SEEDS;
  }
  return { id, name: z.name, gx: z.gx, gy: z.gy, danger: z.danger, exits: z.exits, kinds: Object.fromEntries(Object.entries(kinds).map(([k, v]) => [k, Math.round(v * 10) / 10])), specials: [...specials], buds: Math.round(buds * 10) / 10, spores: Math.round(spores), img: zoneImage(CM.generateZone(12345, id)) };
});
const hunt = range(0, 3).map((danger) => [8, 12, 15, 17].map((h) => [1, 5, 10, 30].map((day) => {
  fresh('survival', day);
  const self = Object.assign(Object.create(City.CityScene.prototype), { Z: { danger }, hourNow: () => h });
  return { max: self.maxHunters(), every: Math.round(self.huntInterval() / 100) / 10 };
})));

// ---------- radio ----------
const radio = Ra.RADIO.map((g) => ({
  id: g.id, name: g.name, icon: g.icon, give: g.give || null,
  price: g.id === 'wall' ? null : Object.fromEntries(MODES.map((m) => [m, range(1, D.DIFFS[m].endless ? LAST : 10).map((d) => { fresh(m, d); return g.price(); })])),
}));
const wall = Object.fromEntries(MODES.map((m) => [m, range(0, Ra.WALL_MAX - 1).map((l) => { fresh(m); GS.s.house.wall = l; return Ra.RADIO.find((g) => g.id === 'wall').price(); })]));

fresh('easy');
const start = structuredClone(GS.s);
const xp = Object.fromEntries(['easy', 'survival'].map((m) => { fresh(m); return [m, range(1, 40).map((l) => P.xpNeed(l))]; }));
fresh('easy');
const lv = range(1, Fa.FAM_MAX_LVL);

const DATA = {
  built: new Date().toISOString().slice(0, 10), modes: D.DIFFS, maxDays: GSm.MAX_DAYS, last: LAST, start,
  items: I.ITEMS, itemOrder: I.ITEM_ORDER, loot: I.LOOT_TABLES, rolls: I.LOOT_ROLLS, ammoGun: I.AMMO_GUN, kindNames: City.__x.KIND_NAMES, lootNoise: City.__x.LOOT_NOISE,
  weapons, upgrade, traitLevels: W.TRAIT_LEVELS, recipes: W.RECIPES,
  harden: E.HARDEN, forge: range(0, 5).map((n) => C.forgePrice(n)),
  cores: Object.entries(C.CORES).map(([id, c]) => ({ id, name: c.name, color: c.color, desc: range(1, C.CORE_MAX).map(c.desc) })),
  enemies: E.ENEMIES, skills: E.SKILLS, debuts: E.DEBUTS, puff: E.PUFF, matron: E.MATRON, elites: E.ELITES, eliteDay: E.ELITE_DAY, eliteGold: E.ELITE_GOLD, siege: E.SIEGE, maxLive: E.MAX_LIVE, stageDays: E.STAGE_DAYS, moon: Pl.MOON, moonOf, days, finaleTotal, bosses,
  shops: Object.fromEntries(Object.entries(S.SHOPS).map(([k, s]) => [k, { ...s, goods: s.goods.map((g) => ({ ...g, prices: prices(g.price) })) }])),
  serums: Se.SERUM_ORDER.map((id) => ({ id, name: Se.SERUMS[id].name, steps: Se.SERUMS[id].cost.map((c, i) => ({ sap: c.sap, gold: prices(c.gold), desc: Se.serumDesc(id, i + 1) })) })),
  radio, wall, guardMax: Ra.GUARD_MAX, guard: Gu.__x, radioRepair: Ra.__x.REPAIR,
  branches: P.BRANCHES, perks: Object.entries(P.PERKS).map(([id, p]) => ({ id, name: p.name, branch: p.branch, desc: range(1, p.max).map(p.desc) })),
  masteries: Object.entries(G.MASTERIES).map(([id, p]) => ({ id, name: p.name, desc: [1, 4, 9, 16, 25].map(p.desc) })), specs: G.SPECS, xp,
  cooldown: Cd.COOLDOWN, hitCap: Player.__x.HIT_CAP, penalty: Co.__x.PENALTY, sick: Co.__x.SICK, missHp: Co.MISS_HP, bandage: Su.BANDAGE_HEAL, medicine: Su.MEDICINE_HEAL,
  family: Object.entries(Fa.FAM_INFO).map(([id, f]) => ({ id, name: f.name, how: f.how, ab3: f.ab3, ab5: f.ab5, levels: lv.map((l) => ({ hp: Fa.FAM_BASE_HP[id] + Fa.__x.HP_PER_LVL[id] * (l - 1), xp: l < Fa.FAM_MAX_LVL ? Fa.famXpNeed(l) : null, stat: f.stat(l) })) })),
  wifeWeapons: Pre.__x.WIFE_WEAPONS, childRoles: Pre.__x.CHILD_ROLES,
  mates: Object.entries(Te.MATES).map(([id, m]) => ({ id, name: m.name, job: m.job, tex: m.tex, zone: m.zoneText, role: m.role, gift: m.gift, needs: m.needs || null, levels: range(1, Te.MATE_MAX_LVL).map((l) => ({ hp: m.hp + m.perLvl * (l - 1), stat: m.stat(l) })) })),
  house: { openingMax: GSm.OPENING_MAX, openings: GSm.OPENING_NAMES, upgrade: Pre.__x.UPGRADE, spike: Pre.__x.SPIKE_COST, gas: Pre.__x.GAS_COST, kennel: Pre.__x.KENNEL_COST, flood: La.FLOOD_COST, floodMax: La.FLOOD_MAX, floodBattery: La.FLOOD_BATTERY, floodSlow: La.FLOOD_SLOW, floodDmg: La.FLOOD_DMG, wallMax: Ra.WALL_MAX },
  fence: { max: Te.FENCE_MAX, names: Te.FENCE_LVL, cost: Te.FENCE_COST, gnaw: Te.FENCE_GNAW, thorn: Te.STEEL_THORN, ...NT.__x },
  stageItems: St.__x.ITEMS, nightMs: N.NIGHT_MS, dayMs: City.__x.DAY_MS,
  finds: Fi.FIND_POOLS, barter: { value: Td.VALUE, markup: Td.MARKUP, lot: Td.LOT, stock: Td.STOCK }, traderZones: Td.TRADER_ZONES, traderWindows: Td.TRADER_WINDOWS,
  zones, hunt, yard: yardImage(), images,
};

// ---------- tự kiểm tra ----------
const checks = [];
const check = (name, bad) => checks.push({ name, bad });
const texOk = (k) => !!images[k];
check('Mọi vật phẩm, vũ khí, quái và boss đều có hình', [
  ...I.ITEM_ORDER.map((k) => `i_${k}`), ...W.WEAPON_ORDER.map((k) => `w_${k}`), ...Object.values(E.ENEMIES).map((e) => e.tex),
  ...Object.keys(E.SKILLS).map((k) => `${E.ENEMIES[k].tex}2`), ...W.WEAPON_ORDER.map((k) => W.WEAPONS[k].tex).filter(Boolean),
].filter((k) => !texOk(k)));
check('Bảng rơi đồ chỉ dùng vật phẩm có thật', Object.entries(I.LOOT_TABLES).flatMap(([k, t]) => t.filter(([i, w, a, b]) => (i && i !== 'gold' && !I.ITEMS[i]) || !(w > 0) || a > b).map(([i]) => `${k}: ${i}`)));
check('Mỗi loại vật chứa đều có bảng rơi, tên và mức tiếng động', Object.keys(I.LOOT_ROLLS).filter((k) => !I.LOOT_TABLES[k] || !DATA.kindNames[k] || !DATA.lootNoise[k]));
check('Hàng trong cửa hàng và chi phí nâng cấp dùng vật phẩm có thật', [
  ...Object.values(S.SHOPS).flatMap((s) => s.goods).flatMap((g) => [...Object.keys(g.give || {}), ...(g.weapon && !W.WEAPONS[g.weapon] ? [g.weapon] : [])].filter((k) => !I.ITEMS[k])),
  ...MODES.flatMap((m) => upgrade[m].flatMap((c) => Object.keys(c || { [`${m}: thiếu giá`]: 1 }))).filter((k) => !I.ITEMS[k]),
]);
check('Mỗi vũ khí có đủ mốc đặc biệt của Sinh tồn', W.WEAPON_ORDER.filter((k) => W.TRAITS[k]?.length !== W.TRAIT_LEVELS.length));
check('Mọi boss trong lịch đều có bộ chiêu', [...new Set(days.map((d) => d.boss).filter(Boolean))].filter((k) => !Bo.__x.BRAINS[k]));
check('Mọi vũ khí đều có cách kiếm được', W.WEAPON_ORDER.filter((k) => !GS.s.weapons[k] && !W.RECIPES[k] && !zones.some((z) => z.specials.includes(k)) && !Object.values(S.SHOPS).some((s) => s.goods.some((g) => g.weapon === k))));
check('Vũ khí lên cấp thì sát thương mỗi giây không bao giờ giảm', weapons.flatMap((w) => MODES.flatMap((m) => w.levels[m].flatMap((s, i, a) => (i && (s.dmg * s.pellets) / s.rate < (a[i - 1].dmg * a[i - 1].pellets) / a[i - 1].rate - 1e-6 ? [`${w.name} ${m} cấp ${i + 1}`] : [])))));
check('Các khu nối nhau hai chiều', Object.entries(CM.ZONES).flatMap(([id, z]) => Object.entries(z.exits).filter(([side, to]) => to !== 'home' && CM.ZONES[to].exits[CM.OPPOSITE[side]] !== id).map(([, to]) => `${id} → ${to}`)));
check('Người buôn dạo chỉ đổi vật phẩm có thật', [...Object.keys(Td.VALUE).filter((k) => !I.ITEMS[k]), ...I.ITEM_ORDER.filter((k) => !(Td.VALUE[k] > 0 && Td.STOCK[k] > 0))]);
check('Khu giấu vũ khí và khu người buôn đều có thật', [...Object.values(Fi.FIND_POOLS).flat(), ...Td.TRADER_ZONES].filter((z) => !CM.ZONES[z]));
DATA.checks = checks;

const html = readFileSync(here('guide/template.html'), 'utf8')
  .replace('/*DATA*/null', () => JSON.stringify(DATA).replace(/</g, '\\u003c'));
writeFileSync(`${ROOT}/bang-thong-so.html`, html);
await vite.close();
for (const c of checks) console.log(c.bad.length ? `✖ ${c.name}: ${c.bad.join(', ')}` : `✔ ${c.name}`);
console.log(`Đã tạo bang-thong-so.html (${Math.round(html.length / 1024)} KB)`);
