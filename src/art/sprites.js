// Định nghĩa toàn bộ sprite pixel của game và tạo texture lúc khởi động.
import { makeTex, makeCanvasTex, px, pxCircle, rng } from './PixelArt.js';

/** Luồng đèn pin của con: tầm chiếu (px) và nửa góc mở (rad). Dùng chung cho hình vẽ lẫn vùng tác dụng. */
export const BEAM = { range: 200, half: 0.44 };
export const TS = 16; // kích thước ô

// ---------- Nhân vật (mẫu dùng chung, đổi màu bằng bảng màu) ----------
// Ký hiệu: K viền, H/h tóc (tối/sáng), S/s da (sáng/bóng), E mắt, m râu lún phún,
// J/j áo khoác (sáng/bóng), T áo trong, L thắt lưng, P/p quần, F giày.
const ADULT_TOP = [
  '.....KKKKKK.....',
  '....KHHhhHHK....',
  '...KHHHHHHhHK...',
  '...KHSSSSSSHK...',
  '...KHSESSESHK...',
  '....KSSSSSsK....',
  '....KSmmmmsK....',
  '...KJJKTTKJJK...',
  '..KJJjTTTTjJJK..',
  '..KJjJTTTTJjJK..',
  '..KSKJTTTTJKSK..',
  '...KKLLLLLLKK...',
];
const ADULT_LEGS_A = ['....KPPKKPPK....', '....KPpKKPpK....', '....KFFKKFFK....', '....KKK..KKK....'];
const ADULT_LEGS_B = ['....KPPKKPPK....', '...KPpK..KPpK...', '...KFFK...KFFK..', '...KKK.....KKK..'];

// lính đội mũ sắt, áo trận có túi
const SOLDIER_TOP = [
  '.....KKKKKK.....',
  '....KAAaAAAK....',
  '...KAAAAAAAAK...',
  '...KaSSSSSSaK...',
  '....KSESSESK....',
  '....KSSSSSsK....',
  '.....KSSSSK.....',
  '...KAAKAAKAAK...',
  '..KAAaAAAAaAAK..',
  '..KAaAYAAYAaAK..',
  '..KSKAAAAAAKSK..',
  '...KKnnnnnnKK...',
];

const BUILDER_TOP = SOLDIER_TOP.map((r, i) => ({ 0: '......KKKK......', 1: '....KKHffHKK....', 2: '...KHHHffHHHK...', 3: '..KhhhhhhhhhhK..' }[i] || r)); // mũ bảo hộ có gờ giữa và vành

// vợ: tóc buộc đuôi ngựa, áo cổ trắng, váy
const WIFE_TOP = [
  '.....KKKKKK.....',
  '....KHHhhHHK....',
  '...KHHHHHHHHK...',
  '...KHSSSSSSHK...',
  '...KHSESSESHKK..',
  '...KHSSRRSSHKHK.',
  '...KHHSSSSHHKHK.',
  '....KBBWWBBK.K..',
  '...KBBbWWbBBK...',
  '..KSBBbBBbBBSK..',
  '..KSKBBBBBBKSK..',
  '...KbbbbbbbbK...',
];
const NURSE_TOP = WIFE_TOP.map((r, i) => ({ 1: '....KWWRRWWK....', 2: '...KHWRRRRWHK...' }[i] || r));
const WIFE_LEGS_A = ['...KQQQQQQQQK...', '....KSSKKSSK....', '....KFFKKFFK....', '....KKK..KKK....'];
const WIFE_LEGS_B = ['...KQQQQQQQQK...', '...KSSK..KSSK...', '...KFFK..KFFK...', '...KKK....KKK...'];

// con: đầu to, mũ lưỡi trai, áo thun kẻ sọc, quần short, giày trắng
const CHILD_A = [
  '................', '................', '................', '................',
  '.....KKKKKK.....',
  '....KCCCCCCKK...',
  '....KCCcCCCCCK..',
  '....KHSSSSHK....',
  '....KSESSESK....',
  '.....KSSRSK.....',
  '....KYYYYYYK....',
  '...KSYOOOOYSK...',
  '....KYYYYYYK....',
  '....KUUKKUUK....',
  '....KSSKKSSK....',
  '....KFFKKFFK....',
];
const CHILD_B = [...CHILD_A.slice(0, 13), '....KUUKKUUK....', '...KSSK..KSSK...', '...KFFK..KFFK...'];

const DOG_A = [
  '................', '................', '................', '................',
  '..........KK....',
  '.........KNNK...',
  '.........KNKNKK.',
  '..KK....KNNNNNKK',
  '..KNK..KNNNNKKK.',
  '...KNKKNNNNNK...',
  '...KNNNNNNNNK...',
  '...KNNWWNNNNK...',
  '...KNNNNNNNNK...',
  '....KNKKKKNK....',
  '....KNK..KNK....',
  '....KK....KK....',
];
const DOG_B = [...DOG_A.slice(0, 13), '....KNKKKKNK....', '...KNK....KNK...', '...KK......KK...'];

// Mực cắn: há miệng nhe răng
const DOG_BITE = DOG_A.map((r, i) => ({ 7: '..KK....KNNNNNNK', 8: '..KNK..KNNNWRWK.', 9: '...KNKKNNNNNKK..' }[i] || r));
/** Đè trang bị lên sprite Mực: c = vòng cổ gai, a = áo giáp. */
function dogGear(rows, collar, armor) {
  const g = rows.map((r) => [...r]);
  const put = (x, y, str) => [...str].forEach((c, i) => { if (c !== '.') g[y][x + i] = c; });
  if (armor) {
    put(4, 10, 'WwwDw'); // tấm thép ốp lưng và sườn, có đinh tán và dây đai
    put(4, 11, 'wDwDwD');
    put(4, 12, 'DdDdDd');
  }
  if (collar) {
    put(6, 8, 'W'); // gai chĩa ra sau gáy
    put(7, 9, 'RWRWR');
    put(10, 10, 'Y'); // thẻ tên
  }
  return g.map((r) => r.join(''));
}

const BASE_PAL = { S: '#f4c49c', s: '#d9a07a', E: '#1a1c2c', L: '#6a4a2a', F: '#4a2f1f', m: '#c99a76', p: '#2c3140' };
const CHAR_PALS = {
  player: { ...BASE_PAL, H: '#3a2a1a', h: '#6a4a2a', J: '#3b5dc9', j: '#29366f', T: '#e8e8e8', P: '#41485d' },
  wife: { ...BASE_PAL, H: '#7b3f1a', h: '#b06a32', B: '#d0577a', b: '#9a3456', W: '#f4f4f4', R: '#b13e53', Q: '#5d3a7a', F: '#7a2134' },
  child: { ...BASE_PAL, H: '#2a1a10', C: '#d04040', c: '#ff8080', R: '#b13e53', Y: '#ffcd75', O: '#3b5dc9', U: '#4a6a8a', F: '#f4f4f4' },
  soldier: { ...BASE_PAL, A: '#4b692f', a: '#323c1f', Y: '#6a8a3a', n: '#5a3a1f', P: '#323c1f', p: '#232a16', F: '#1a1a1a' },
  cashier: { ...BASE_PAL, H: '#222222', h: '#444444', m: '#f4c49c', J: '#ef7d57', j: '#b05030', T: '#f4f4f4', P: '#41485d' },
  medic: { ...BASE_PAL, H: '#2a1a10', h: '#4a2f1f', m: '#f4c49c', J: '#f4f4f4', j: '#c8d0d8', T: '#d04040', P: '#566c86', F: '#f4f4f4' },
  scientist: { ...BASE_PAL, H: '#c8c8c8', h: '#f4f4f4', J: '#f4f4f4', j: '#c8d0d8', T: '#73eff7', P: '#333c57', E: '#3b5dc9' },
  refugee: { ...BASE_PAL, H: '#5a3a1f', h: '#8a5a2b', J: '#8a6a44', j: '#5e4529', T: '#94b0c2', P: '#566c86' },
  // thợ xây: mũ bảo hộ vàng, áo phản quang cam. y tá: áo trắng, mũ chữ thập đỏ
  builder: { ...BASE_PAL, H: '#ffcf33', h: '#c98a1e', f: '#fff0a0', A: '#ef7d57', a: '#b05030', Y: '#f4f4f4', n: '#5a3a1f', P: '#3b4a6a', p: '#29344a', F: '#4a2f1f' },
  nurse: { ...BASE_PAL, H: '#2a1a10', h: '#4a2f1f', B: '#e8f0f4', b: '#a8bcc8', W: '#f4f4f4', R: '#d04040', Q: '#c8d8e0', F: '#f4f4f4' },
  refugee2: { ...BASE_PAL, H: '#1a1a1a', h: '#3a3a3a', m: '#f4c49c', J: '#5d275d', j: '#3a1a3a', T: '#ffcd75', P: '#41485d' },
};

// ---------- Quái cây ----------
const E_VINE = [
  '................',
  '..K.......K.....',
  '.KGK.....KGK....',
  '..KGK...KGK.....',
  '...KGKKKGK..K...',
  '...KGGGGGGK.KGK.',
  '..KGGLGGGGGKGK..',
  '.KGGGRRGGGGGK...',
  '.KGGRYRGGLGGK...',
  '.KGGGRRGGGGGK...',
  '..KGGGGGGGGK....',
  '..KgGgGGgGgK....',
  '.KgK.KgK.KgK....',
  'KgK..KgK..KgK...',
  '.K....K....K....',
  '................',
];
const E_SPITTER = [
  '....KK..KK......',
  '...KppKKppK.....',
  '..KppppppppK....',
  '.KpppKKKKpppK...',
  'KppKRRRRRRKppK..',
  'KppKRWRRWRKppK..',
  '.KppKRRRRKppK...',
  '..KppKKKKppK....',
  '...KppppppK.....',
  '....KKGGKK......',
  '......KGK.......',
  '....KKKGKKK.....',
  '...KLGKGKGLK....',
  '....KK.G.KK.....',
  '......KGK.......',
  '....KKgggKK.....',
];
const E_BRUTE = [
  '........KK..KK..........',
  '.......KNNKKNNK..KK.....',
  '..KK..KNnNNNNnNKKGGK....',
  '.KGGKKNNNNNNNNNNKGLGK...',
  '.KGLGKNnNNNNNNnNNKGGK...',
  '..KGGKNNNNNNNNNNNNKK....',
  '...KKNNNKKNNNNKKNNNK....',
  '....KNNKRYKNNKYRKNNK....',
  '....KNNKRRKNNKRRKNNK....',
  '....KNNNKKNNNNKKNNNK....',
  '....KNNNNNNNNNNNNNNK....',
  '....KNnNKKKKKKKKNnNK....',
  '...KNNNKWKWKWKWKNNNNK...',
  '..KNNNNNKKKKKKKKNNNNNK..',
  '..KNnNNNNNNNNNNNNNnNNK..',
  '..KNNNNnNNNNNNNnNNNNNK..',
  '...KNNNNNNNNNNNNNNNNK...',
  '...KNNNnNNNNNNNNnNNNK...',
  '...KNNNNNNNNNNNNNNNNK...',
  '..KNNNNKNNNNNNNNKNNNNK..',
  '.KNnNNKKNNNNNNNKKNNnNK..',
  '.KNNNK.KNNNNNNNK.KNNNK..',
  'KnnnK..KnnnKnnnK..KnnnK.',
  '.KKK....KKK.KKK....KKK..',
];
const E_ROOT = [
  '................',
  '................',
  '......K....K....',
  '.....KnK..KnK...',
  '..K..KnK..KnK.K.',
  '.KnK.KnnKKnnKKnK',
  '.KnnKKnRnnnnKnK.',
  '..KnnnRYRnnnnK..',
  '...KnnnRnnnnnK..',
  '..KnnnnnnnnnnnK.',
  '.KTTnTTTTnTTTTK.',
  'KTTTTTTnTTTTTTTK',
  'KTTTnTTTTTTTnTTK',
  '.KKKKKKKKKKKKKK.',
  '................',
  '................',
];
const E_BUD = [
  '................',
  '......KK........',
  '.....KGGK.......',
  '....KGLGGK......',
  '....KGGGGK..K...',
  '...KGGgGGGK.KGK.',
  '...KGgGgGGK.KG..',
  '...KGGGGGgKKGK..',
  '....KGgGGGK.K...',
  '.....KGGGK......',
  '......KGK.......',
  '...KK.KGK.KK....',
  '..KGGKKGKKGGK...',
  '...KKgKGKgKK....',
  '....KgggggK.....',
  '.....KKKKK......',
];

// quái của chế độ Sinh tồn
const E_PUFF = [
  '................',
  '.....KKKKKK.....',
  '...KKRRRRRRKK...',
  '..KRRWWRRRRRRK..',
  '.KRRRWWRRRWWRRK.',
  '.KRRRRRRRRWWRRK.',
  'KRWRRRRYYRRRRRRK',
  'KRRRRRRYYRRRRWRK',
  'KrrrrrrrrrrrrrrK',
  '.KKKKSSSSSSKKKK.',
  '....KSKSSKSK....',
  '....KSKSSKSK....',
  '....KSSSSSSK....',
  '....KSsKKsSK....',
  '....KssSSssK....',
  '.....KKKKKK.....',
];
const E_GLIDER = [
  '..W..W..W..W....',
  '...W.WW.WW.W....',
  '.W..WWWWWWW..W..',
  '..WWwWWWWWwWW...',
  '.W.WWwWWWwWW.W..',
  '...WWWwWwWWW....',
  '....W.WwW.W.....',
  '.......w........',
  '.......w........',
  '.......w........',
  '......KKK.......',
  '.....KGGGK......',
  '.....KRGRK......',
  '.....KGGGK......',
  '......KGK.......',
  '.......K........',
];
const E_GLIDER_LAND = E_GLIDER.map((r, i) => (i < 7 ? '................' : i === 7 ? '....W.WwW.W.....' : r));
const E_MATRON = [
  '.....KK.KK......',
  '...KKPPKPPKK....',
  '..KPPpPPPpPPK...',
  '.KPPpPKKKPpPPK..',
  '.KPPKKYYYKKPPK..',
  'KPPPKYYYYYKPPPK.',
  'KPpKYKYYYKYKpPK.',
  'KPPKYYYYYYYKPPK.',
  '.KPPKYRRRYKPPK..',
  '.KPPpKKKKKpPPK..',
  '..KKPPpPpPPKK...',
  '....KKKGKKK.....',
  '..KK..KGK..KK...',
  '.KGGKKKGKKKGGK..',
  '..KKGGGGGGGKK...',
  '....KKKKKKK.....',
];

// ---------- Biểu tượng vật phẩm 8x8 ----------
export const ICONS = {
  food: ['.KKKKKK.', 'KwwwwwwK', 'KRRRRRRK', 'KRYYYYRK', 'KRYYYYRK', 'KRRRRRRK', 'KwwwwwwK', '.KKKKKK.'],
  water: ['...KK...', '..KWWK..', '..KCCK..', '.KCCCCK.', '.KCWCCK.', '.KCCCCK.', '.KCCCCK.', '..KKKK..'],
  medicine: ['.KKKKKK.', 'KWWWWWWK', 'KWWRRWWK', 'KWRRRRWK', 'KWRRRRWK', 'KWWRRWWK', 'KWWWWWWK', '.KKKKKK.'],
  bandage: ['........', '.KKKKKK.', 'KTWWWWTK', 'KWWTTWWK', 'KWWTTWWK', 'KTWWWWTK', '.KKKKKK.', '........'],
  wood: ['........', 'KKKKKKK.', 'KNNNNNNK', 'KnnnnnnK', 'KKKKKKKK', 'KNNNNNNK', 'KnnnnnnK', '.KKKKKKK'],
  metal: ['........', '..KKKKK.', '.KwwwwwK', 'KwWwwwDK', 'KwwwwDDK', 'KDwwDDK.', 'KDDDDK..', '.KKKK...'],
  nails: ['www.www.', '.D...D..', '.D...D..', '.D.www..', '.D..D...', '.D..D...', '....D...', '........'],
  parts: ['..K..K..', '.KDKKDK.', 'KDwwwwDK', '.KwKKwK.', '.KwKKwK.', 'KDwwwwDK', '.KDKKDK.', '..K..K..'],
  ammo: ['........', '.Y.Y.Y..', 'KYKYKYK.', 'KOKOKOK.', 'KOKOKOK.', 'KOKOKOK.', 'KKKKKKK.', '........'],
  shell: ['........', '.RR.RR..', 'KRRKRRK.', 'KRRKRRK.', 'KRRKRRK.', 'KYYKYYK.', 'KKKKKKK.', '........'],
  fuel: ['.KKK....', 'KDDKKKK.', 'KRRRRRRK', 'KRWRRRRK', 'KRRWRRRK', 'KRRRWRRK', 'KRRRRRRK', '.KKKKKK.'],
  battery: ['...KK...', '..KDDK..', '.KYYYYK.', '.KYKKYK.', '.KDDDDK.', '.KDDDDK.', '.KDDDDK.', '.KKKKKK.'],
  sap: ['...K....', '..KLK...', '..KLK...', '.KLGGK..', 'KLGGGGK.', 'KGGGGgK.', '.KGggK..', '..KKK...'],
  gold: ['..KKKK..', '.KYYYYK.', 'KYYOOYYK', 'KYOYYYYK', 'KYOYYYYK', 'KYYOOYYK', '.KYYYYK.', '..KKKK..'],
  collar: ['........', '..KKKK..', '.KRWRWK.', 'KR....RK', 'KR....RK', '.KRWRWK.', '..KKKK..', '........'],
  armor: ['.KK..KK.', 'KAAKKAAK', 'KAAAAAAK', 'KAaAAaAK', 'KAAAAAAK', 'KAaAAaAK', '.KAAAAK.', '..KKKK..'],
  backpack: ['..KKKK..', '.KN..NK.', 'KNNNNNNK', 'KNnnnnNK', 'KNNYYNNK', 'KNNNNNNK', 'KnnnnnnK', '.KKKKKK.'],
  heart: ['........', '.KK.KK..', 'KRRKRRK.', 'KRWRRRK.', 'KRRRRRK.', '.KRRRK..', '..KRK...', '...K....'],
};

// ---------- Vũ khí 16x8 (hướng sang phải, tay cầm bên trái) ----------
export const WEAPON_ART = {
  // ống thép nước gãy khúc: tay cầm quấn băng đỏ, thân sáng phía trên, đầu gập lên
  pipe: ['............KKKK', '............KwDK', '............KwDK', '.KKKKKKKKKKKKwDK', 'KRrRrwWWwwwwwwDK', 'KrRrRDDDDDDDDDK.', '.KKKKKKKKKKKKK..', '................'],
  bat: ['................', '...........KKKK.', '......KKKKKNNNNK', 'KKKKKKNNNNNNNNNK', 'KnnnnnNNNNNNNNNK', 'KKKKKKKKKKKNNNNK', '...........KKKK.', '................'],
  axe: ['..........KKK...', '.........KwwwK..', 'KKKKKKKKKKwwWwK.', 'KRRRRRRRRKwwwwK.', 'KrrrrrrrrKwwwwK.', 'KKKKKKKKKKwwDwK.', '.........KwwwK..', '..........KKK...'],
  // súng cao su: chạc gỗ chữ Y, dây cao su đỏ kéo về miếng da
  slingshot: ['........KKKKK..', '.......KTNNNRK.', '......KTNKKKRK.', '.....KTNK..R...', 'KKKKKTNK..R....', 'KTNNNNNKKsS....', 'KKKKKNnK..R....', '.....KNnK..R...', '......KNnKKKRK.', '.......KnnnnRK.', '........KKKKK..'],
  pistol: ['................', '..KKKKKKKKKKKK..', '.KDdddddddddddK.', '.KDDDDDDDDDDDK..', '.KdddK.KKKKKK...', '.KddK...........', '.KddK...........', '..KK............'],
  shotgun: ['................', '................', 'KKKK.KKKKKKKKKKK', 'KNNNKKDDDDDDDDDK', 'KNNNNKdddddddddK', 'KKKNNKKKKKKKKKKK', '...KKK..........', '................'],
  // súng trường của lính gác
  rifle: ['.......KKK........', 'KKKKKKKKKKKKKKKK..', 'KnnNKDdddddddddKKK', 'KnnNKDDDDDDDDDDwwK', 'KnnKKKKDDKKKKKKKKK', 'KKK...KddK........', '......KddK........', '.......KK.........'],
  flamer: ['................', '......KKK.......', 'KKKKKKRRRKKKKKK.', 'KDDDDKRRRKwwwwwK', 'KdddDKRRRKDDDDDO', 'KKKKKKKKKKKKKKK.', '..KDK...........', '..KKK...........'],
  // chảo gang nhìn từ trên: cán gỗ, vành thép sáng, lòng chảo đen
  pan: ['..........KKKKK....', '........KKwwwDDKK..', '.......KwwdddddDDK.', '.......KwddFFFddDK.', 'KKKKKKKwddFwFFFddDK', 'KTNNNnDDddFFFFFddDK', 'KKKKKKKDddFFFFFddDK', '.......KDddFFFddDK.', '.......KDDdddddDDK.', '........KKDDDDDKK..', '..........KKKKK....'],
};

// ---------- Tiles ----------
// chỉ số ô trong tileset
export const T = {
  GRASS: 0, ROAD: 1, LINE_H: 2, LINE_V: 3, SIDEWALK: 4, FLOOR: 5, WALL: 6, WALL_VINE: 7,
  RUBBLE: 8, TENT: 9, LAB_FLOOR: 10, SHOP_FLOOR: 11, DIRT: 12, FENCE: 13, BUSH: 14,
  GRASS_DARK: 15, LAB_WALL: 16, CRACK: 17, SANDBAG: 18, WATER: 19,
};
export const SOLID_TILES = [T.WALL, T.WALL_VINE, T.RUBBLE, T.BUSH, T.LAB_WALL, T.SANDBAG, T.WATER];
const TILE_COUNT = 20;

function drawTiles(ctx) {
  const r = rng(1234);
  const noise = (ox, base, cols, density) => {
    px(ctx, ox, 0, TS, TS, base);
    for (let i = 0; i < TS * TS * density; i++) {
      px(ctx, ox + Math.floor(r() * TS), Math.floor(r() * TS), 1, 1, cols[Math.floor(r() * cols.length)]);
    }
  };
  const o = (i) => i * TS;
  // cỏ
  noise(o(T.GRASS), '#3f7a3a', ['#4f8f45', '#356a31', '#5fa04f'], 0.35);
  // đường nhựa
  noise(o(T.ROAD), '#3a3d46', ['#44474f', '#32353d', '#4d505a'], 0.3);
  noise(o(T.LINE_H), '#3a3d46', ['#44474f', '#32353d'], 0.3);
  px(ctx, o(T.LINE_H) + 3, 7, 10, 2, '#d8c25a');
  noise(o(T.LINE_V), '#3a3d46', ['#44474f', '#32353d'], 0.3);
  px(ctx, o(T.LINE_V) + 7, 3, 2, 10, '#d8c25a');
  // vỉa hè
  noise(o(T.SIDEWALK), '#8d8a84', ['#9a978f', '#7f7c77'], 0.2);
  px(ctx, o(T.SIDEWALK), 0, TS, 1, '#6f6c67');
  px(ctx, o(T.SIDEWALK), 8, TS, 1, '#6f6c67');
  px(ctx, o(T.SIDEWALK) + 8, 0, 1, 8, '#6f6c67');
  px(ctx, o(T.SIDEWALK), 8, 1, 8, '#6f6c67');
  // sàn gỗ
  noise(o(T.FLOOR), '#8a6a44', ['#94744c', '#7d5f3c'], 0.2);
  for (let y = 0; y < TS; y += 4) px(ctx, o(T.FLOOR), y, TS, 1, '#5e4529');
  // tường gạch
  px(ctx, o(T.WALL), 0, TS, TS, '#8a4a3a');
  for (let y = 0; y < TS; y += 4) {
    px(ctx, o(T.WALL), y, TS, 1, '#5a2e24');
    const off = (y / 4) % 2 ? 4 : 0;
    for (let x = off; x < TS; x += 8) px(ctx, o(T.WALL) + x, y, 1, 4, '#5a2e24');
  }
  px(ctx, o(T.WALL), 0, TS, 2, '#a86050');
  // tường dây leo
  ctx.drawImage(ctx.canvas, o(T.WALL), 0, TS, TS, o(T.WALL_VINE), 0, TS, TS);
  for (let i = 0; i < 40; i++) {
    const x = Math.floor(r() * TS);
    const y = Math.floor(r() * TS);
    px(ctx, o(T.WALL_VINE) + x, y, 1, 2, r() < 0.5 ? '#38b764' : '#257d4a');
  }
  px(ctx, o(T.WALL_VINE) + 3, 2, 2, 2, '#e07ab0');
  // gạch vụn
  noise(o(T.RUBBLE), '#3a3d46', ['#44474f'], 0.2);
  pxCircle(ctx, o(T.RUBBLE) + 6, 9, 5, '#6e6a66');
  pxCircle(ctx, o(T.RUBBLE) + 11, 6, 4, '#8a857f');
  pxCircle(ctx, o(T.RUBBLE) + 10, 12, 3, '#5a5652');
  px(ctx, o(T.RUBBLE) + 4, 6, 2, 1, '#a8a29a');
  // nền lều
  noise(o(T.TENT), '#7d7a52', ['#88855c', '#6f6c48'], 0.3);
  // sàn phòng thí nghiệm
  px(ctx, o(T.LAB_FLOOR), 0, TS, TS, '#c9d3d6');
  px(ctx, o(T.LAB_FLOOR), 0, TS, 1, '#9aa6aa');
  px(ctx, o(T.LAB_FLOOR), 0, 1, TS, '#9aa6aa');
  px(ctx, o(T.LAB_FLOOR) + 9, 5, 3, 2, '#7cc47a');
  // sàn siêu thị (caro)
  for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) px(ctx, o(T.SHOP_FLOOR) + x * 8, y * 8, 8, 8, (x + y) % 2 ? '#d8d2c0' : '#b8b2a0');
  // đất
  noise(o(T.DIRT), '#6b5236', ['#7a5f40', '#5a442c', '#846a4a'], 0.35);
  // hàng rào
  noise(o(T.FENCE), '#3f7a3a', ['#4f8f45'], 0.3);
  px(ctx, o(T.FENCE), 5, TS, 2, '#8a6a44');
  px(ctx, o(T.FENCE), 10, TS, 2, '#8a6a44');
  for (let x = 1; x < TS; x += 5) px(ctx, o(T.FENCE) + x, 2, 2, 12, '#a07d52');
  // bụi rậm
  noise(o(T.BUSH), '#3f7a3a', ['#4f8f45'], 0.3);
  pxCircle(ctx, o(T.BUSH) + 8, 8, 7, '#1f5a2c');
  pxCircle(ctx, o(T.BUSH) + 7, 7, 5, '#2d7a3a');
  px(ctx, o(T.BUSH) + 5, 5, 2, 2, '#58b060');
  // cỏ rậm
  noise(o(T.GRASS_DARK), '#2f5e2c', ['#3f7a3a', '#254a22', '#5d2f5d'], 0.4);
  // tường phòng thí nghiệm
  px(ctx, o(T.LAB_WALL), 0, TS, TS, '#8e9ca3');
  px(ctx, o(T.LAB_WALL), 0, TS, 3, '#b8c6cc');
  px(ctx, o(T.LAB_WALL), 0, TS, 1, '#dfe8ea');
  px(ctx, o(T.LAB_WALL), 7, 6, 2, 6, '#5d6a70');
  // đường nứt
  noise(o(T.CRACK), '#3a3d46', ['#44474f', '#32353d'], 0.3);
  for (let i = 0; i < 12; i++) px(ctx, o(T.CRACK) + 2 + i, 4 + Math.round(Math.sin(i) * 2) + i / 2, 1, 1, '#1d1f25');
  px(ctx, o(T.CRACK) + 9, 9, 2, 1, '#38b764');
  // bao cát
  noise(o(T.SANDBAG), '#7d7a52', ['#88855c'], 0.3);
  for (let y = 2; y < TS; y += 5) for (let x = (y % 2) * 3; x < TS; x += 7) {
    px(ctx, o(T.SANDBAG) + x, y, 6, 4, '#c2b27a');
    px(ctx, o(T.SANDBAG) + x, y + 3, 6, 1, '#8f8256');
  }
  // nước hồ (có rêu xanh đột biến)
  noise(o(T.WATER), '#2a5a8a', ['#326a9e', '#234c78', '#3a78b0'], 0.3);
  px(ctx, o(T.WATER) + 3, 4, 4, 1, '#73a8d8'); px(ctx, o(T.WATER) + 9, 10, 4, 1, '#73a8d8');
  px(ctx, o(T.WATER) + 11, 3, 2, 2, '#38b764');
}

// ---------- Ngôi nhà ban đêm (vẽ đè lên ô tường/sàn, nhìn cắt ngang thấy nội thất) ----------
// Toạ độ trùng toạ độ thế giới của màn đêm: tường trái x0-16, mặt tiền x80-96,
// tường trên y32-48, tường dưới y224-240; lỗ thủ ở mặt tiền y64-96, 128-160, 192-224.
function drawNightHouse(ctx) {
  const r = rng(77);
  // sàn ván gỗ
  for (let y = 48; y < 224; y += 6) {
    px(ctx, 16, y, 64, 6, (y / 6) % 2 ? '#9a7650' : '#8c6a46');
    px(ctx, 16, y + 5, 64, 1, '#5e4529');
    const off = Math.floor(r() * 30);
    px(ctx, 16 + off, y, 1, 5, '#6e5234');
    px(ctx, 16 + ((off + 33) % 64), y, 1, 5, '#6e5234');
  }
  // bóng tường đổ lên sàn
  px(ctx, 16, 48, 64, 3, 'rgba(0,0,0,0.25)');
  px(ctx, 16, 48, 3, 176, 'rgba(0,0,0,0.2)');
  // thảm phòng khách
  px(ctx, 30, 122, 40, 46, '#7a2134');
  px(ctx, 32, 124, 36, 42, '#b13e53');
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
    const cx = 37 + i * 9;
    const cy = 131 + j * 13;
    px(ctx, cx, cy - 2, 1, 5, '#ffcd75');
    px(ctx, cx - 2, cy, 5, 1, '#ffcd75');
  }
  // giường
  px(ctx, 18, 50, 24, 30, '#3a2414');
  px(ctx, 19, 51, 22, 28, '#e8e8e8');
  px(ctx, 21, 52, 8, 5, '#ffffff'); px(ctx, 31, 52, 8, 5, '#ffffff');
  px(ctx, 19, 60, 22, 19, '#3b5dc9');
  px(ctx, 19, 60, 22, 2, '#5a7ae0');
  px(ctx, 19, 76, 22, 3, '#29366f');
  // tủ đầu giường + đèn ngủ
  px(ctx, 44, 50, 9, 9, '#3a2414'); px(ctx, 45, 51, 7, 7, '#7d5f3c');
  pxCircle(ctx, 48, 53, 2, '#ffcd75');
  // kệ sách sát tường trên
  px(ctx, 56, 48, 22, 9, '#3a2414'); px(ctx, 57, 49, 20, 7, '#5e3a22');
  const books = ['#b13e53', '#3b5dc9', '#38b764', '#ffcd75', '#e07ab0', '#73eff7', '#ef7d57'];
  for (let x = 58; x < 76; x += 2) px(ctx, x, 50, 2, 5, books[Math.floor(r() * books.length)]);
  // bàn ăn + ghế
  px(ctx, 22, 92, 4, 4, '#5e3a22'); px(ctx, 34, 92, 4, 4, '#5e3a22');
  px(ctx, 20, 96, 20, 12, '#3a2414'); px(ctx, 21, 97, 18, 10, '#94744c');
  px(ctx, 26, 99, 8, 5, '#f4f4f4'); pxCircle(ctx, 30, 101, 1, '#ef7d57');
  px(ctx, 22, 109, 4, 4, '#5e3a22'); px(ctx, 34, 109, 4, 4, '#5e3a22');
  // tủ quần áo (con trốn ở đây)
  px(ctx, 17, 140, 13, 30, '#3a2414'); px(ctx, 18, 141, 11, 28, '#7d5f3c');
  px(ctx, 23, 141, 1, 28, '#3a2414');
  px(ctx, 21, 154, 1, 3, '#ffcd75'); px(ctx, 25, 154, 1, 3, '#ffcd75');
  // ghế sofa
  px(ctx, 46, 176, 30, 14, '#1a1c2c');
  px(ctx, 47, 177, 28, 12, '#5d3a7a');
  px(ctx, 47, 177, 28, 4, '#7a52a0');
  px(ctx, 47, 177, 3, 12, '#4a2a62'); px(ctx, 72, 177, 3, 12, '#4a2a62');
  px(ctx, 52, 182, 9, 6, '#6a4890'); px(ctx, 62, 182, 9, 6, '#6a4890');
  // đệm của Mực
  pxCircle(ctx, 26, 202, 7, '#7a2134');
  pxCircle(ctx, 26, 202, 5, '#b13e53');
  // bếp: kệ bếp, bếp ga, bồn rửa, tủ lạnh
  px(ctx, 18, 210, 42, 13, '#4d5560');
  px(ctx, 18, 210, 42, 4, '#c8ccd0');
  pxCircle(ctx, 24, 216, 2, '#1a1c2c'); pxCircle(ctx, 31, 216, 2, '#1a1c2c');
  px(ctx, 40, 213, 10, 7, '#9cc6d6'); px(ctx, 41, 214, 8, 5, '#6f9aaa');
  px(ctx, 62, 198, 12, 25, '#1a1c2c'); px(ctx, 63, 199, 10, 23, '#e8e8e8');
  px(ctx, 63, 207, 10, 1, '#94b0c2'); px(ctx, 71, 201, 1, 4, '#94b0c2');
  // chậu cây trong nhà
  px(ctx, 72, 60, 6, 5, '#8a4a3a'); pxCircle(ctx, 75, 58, 4, '#38b764'); px(ctx, 74, 56, 2, 2, '#a7f070');

  // tường trái: gạch
  px(ctx, 0, 32, 16, 208, '#8a4a3a');
  for (let y = 32; y < 240; y += 4) {
    px(ctx, 0, y, 16, 1, '#5a2e24');
    for (let x = (y / 4) % 2 ? 4 : 0; x < 16; x += 8) px(ctx, x, y, 1, 4, '#5a2e24');
  }
  px(ctx, 14, 48, 2, 176, '#a86050');
  // tường dưới: ốp gỗ màu kem, có nền móng
  px(ctx, 0, 224, 96, 16, '#d8c8a0');
  for (let y = 226; y < 238; y += 3) px(ctx, 0, y, 96, 1, '#b8a880');
  px(ctx, 0, 236, 96, 4, '#6e6a66');
  px(ctx, 0, 240, 98, 3, 'rgba(0,0,0,0.3)');
  // mặt tiền: ốp gỗ kem, chừa 3 lỗ thủ
  const solid = [[48, 64], [96, 128], [160, 192]];
  for (const [a, b] of solid) {
    px(ctx, 80, a, 16, b - a, '#e0d2aa');
    for (let y = a + 2; y < b; y += 3) px(ctx, 80, y, 16, 1, '#bfae84');
    px(ctx, 80, a, 1, b - a, '#fff3cc');
  }
  // khung cửa sổ trên/dưới + bậu cửa có chậu hoa
  for (const [a, b] of [[64, 96], [192, 224]]) {
    px(ctx, 78, a - 3, 20, 3, '#5e3a22');
    px(ctx, 78, b, 20, 3, '#5e3a22');
    px(ctx, 96, b + 3, 6, 4, '#8a4a3a');
    px(ctx, 96, b + 1, 2, 2, '#ef7d57'); px(ctx, 99, b + 1, 2, 2, '#ffcd75');
  }
  // khung cửa chính
  px(ctx, 77, 124, 22, 4, '#5e3a22');
  px(ctx, 77, 160, 22, 4, '#5e3a22');
  px(ctx, 84, 116, 8, 5, '#1a1c2c'); px(ctx, 85, 117, 6, 3, '#ffcd75'); // biển số nhà
  // hiên trước cửa: sàn gỗ + bậc thềm + đèn hiên
  px(ctx, 96, 120, 16, 48, '#7d5f3c');
  for (let x = 96; x < 112; x += 4) px(ctx, x, 120, 1, 48, '#5e4529');
  px(ctx, 96, 120, 16, 2, '#a07d52');
  px(ctx, 108, 128, 4, 32, '#a8a29a'); px(ctx, 108, 128, 1, 32, '#6e6a66');
  px(ctx, 97, 118, 3, 3, '#ffcd75');
  // hộp thư
  px(ctx, 104, 100, 2, 14, '#3a2414');
  px(ctx, 101, 96, 8, 5, '#1a1c2c'); px(ctx, 102, 97, 6, 3, '#3b5dc9'); px(ctx, 107, 95, 1, 3, '#b13e53');
  // mái ngói (che tường trên) + ống khói
  px(ctx, 0, 18, 100, 30, '#5a2020');
  for (let y = 20; y < 46; y += 4) {
    px(ctx, 0, y, 100, 3, y % 8 ? '#8a3a32' : '#7a3030');
    for (let x = (y % 8) ? 0 : 5; x < 100; x += 10) px(ctx, x, y, 1, 3, '#4a1818');
  }
  px(ctx, 0, 18, 100, 2, '#a04a3a');
  px(ctx, 0, 45, 100, 3, '#3a1414');
  px(ctx, 22, 6, 12, 16, '#1a1c2c'); px(ctx, 23, 7, 10, 14, '#8a4a3a');
  for (let y = 9; y < 21; y += 3) px(ctx, 23, y, 10, 1, '#5a2e24');
  px(ctx, 21, 5, 14, 3, '#4d5560');
}

// ---------- Đồ vật lớn vẽ tay ----------
function drawCar(ctx, color, dark) {
  px(ctx, 2, 1, 28, 14, '#1a1c2c');
  px(ctx, 3, 2, 26, 12, color);
  px(ctx, 9, 3, 6, 10, '#9cc6d6'); // kính trước
  px(ctx, 22, 4, 4, 8, '#6f9aaa');
  px(ctx, 15, 3, 7, 10, dark);
  px(ctx, 4, 0, 5, 2, '#111'); px(ctx, 22, 0, 5, 2, '#111');
  px(ctx, 4, 14, 5, 2, '#111'); px(ctx, 22, 14, 5, 2, '#111');
  px(ctx, 3, 3, 1, 2, '#ffcd75'); px(ctx, 3, 11, 1, 2, '#ffcd75');
  px(ctx, 17, 5, 3, 2, '#38b764'); // dây leo phủ
}

function drawBarricade(ctx, w, h, lvl) {
  if (lvl === 0) {
    px(ctx, 0, 0, w, h, '#1a1c2c');
    px(ctx, 1, 1, w - 2, h - 2, '#2a2230');
    px(ctx, 2, 2, 2, 2, '#4a3a4a');
    return;
  }
  if (lvl === 1) {
    px(ctx, 0, 0, w, h, '#2a2230');
    const horiz = w >= h;
    for (let i = 0; i < 3; i++) {
      if (horiz) {
        px(ctx, i * (w / 3) + 1, 0, w / 3 - 2, h, '#8a6a44');
        px(ctx, i * (w / 3) + 1, 0, 1, h, '#5e4529');
      } else {
        px(ctx, 0, i * (h / 3) + 1, w, h / 3 - 2, '#8a6a44');
        px(ctx, 0, i * (h / 3) + 1, w, 1, '#5e4529');
      }
    }
    // tấm chéo
    for (let i = 0; i < Math.max(w, h); i++) {
      const x = horiz ? i : Math.floor((i * w) / h);
      const y = horiz ? Math.floor((i * h) / w) : i;
      px(ctx, x, y, 2, 2, '#a07d52');
    }
    return;
  }
  px(ctx, 0, 0, w, h, '#4d5560');
  px(ctx, 1, 1, w - 2, h - 2, '#7d8894');
  px(ctx, 1, 1, w - 2, 1, '#aab4be');
  for (let x = 3; x < w - 2; x += 6) for (let y = 3; y < h - 2; y += 6) px(ctx, x, y, 1, 1, '#2f343a');
}

/** Một đoạn hàng rào chạy dọc sân (16x64). k: w cọc gỗ, s thép, _d hư hại, x đã đổ. */
function drawFence(ctx, k) {
  const r = rng(77);
  const dmg = k.endsWith('_d');
  if (k === 'x') {
    for (let y = 2; y < 62; y += 9) {
      px(ctx, 4, y + 2, 7, 5, '#1a1c2c');
      px(ctx, 5, y + 3, 5, 3, '#5e4529');
      px(ctx, 5 + Math.floor(r() * 3), y + 1, 2, 2, '#8a6a44');
      px(ctx, Math.floor(r() * 13), y + 6, 3, 1, '#8a6a44');
    }
    return;
  }
  const steel = k[0] === 's';
  const C = steel ? ['#8c98a6', '#c4ced8', '#566070'] : ['#9a7448', '#c09a64', '#6a4a2c'];
  if (!steel) { px(ctx, 11, 0, 2, 64, '#1a1c2c'); px(ctx, 11, 0, 1, 64, '#5e4529'); }
  for (let y = 0; y < 64; y += 8) {
    const gap = dmg && (y === 16 || y === 40);
    const lean = dmg ? Math.floor(r() * 3) - 1 : 0;
    const x = 3 + lean;
    if (gap) { px(ctx, x, y + 5, 8, 3, '#1a1c2c'); px(ctx, x + 1, y + 5, 6, 2, C[2]); continue; }
    // thân cọc nhọn đầu, cọc dưới che chân cọc trên
    px(ctx, x, y - 2, 8, 11, '#1a1c2c');
    px(ctx, x + 1, y - 1, 6, 9, C[0]);
    px(ctx, x + 1, y - 1, 2, 9, C[1]);
    px(ctx, x + 6, y - 1, 1, 9, C[2]);
    if (steel) {
      px(ctx, x + 3, y + 1, 1, 1, '#2f343a');
      px(ctx, x + 3, y + 5, 1, 1, '#2f343a');
      px(ctx, x + 8, y + 2, 4, 2, '#1a1c2c'); // gai thép chĩa ra ngoài
      px(ctx, x + 8, y + 2, 3, 1, '#e8eef4');
      if (dmg) px(ctx, x + 2, y + 3, 4, 1, '#a0583a');
    } else {
      px(ctx, x + 2, y - 2, 4, 1, C[1]);
      if (y % 16 === 0) px(ctx, x + 1, y + 4, 6, 1, '#d8c08a'); // dây buộc
      if (dmg) px(ctx, x + 2, y + 2, 3, 1, '#4a3018');
    }
  }
}

/** Boss của chế độ Sinh tồn. */
function buildBosses(scene) {
  const K = '#1a1c2c';
  const disc = (ctx, x, y, r, col) => { pxCircle(ctx, x, y, r + 1, K); pxCircle(ctx, x, y, r, col); };
  const eye = (ctx, x, y, col = '#ff5a3a') => { pxCircle(ctx, x, y, 3, K); pxCircle(ctx, x, y, 2, col); px(ctx, x, y - 1, 1, 1, '#ffffff'); };

  // Cổ Thụ: thân gỗ to, tán lá; e_elder2 là lúc vỏ đã vỡ
  for (const broken of [false, true]) {
    makeCanvasTex(scene, broken ? 'e_elder2' : 'e_elder', 60, 64, (ctx) => {
      const leaf = broken ? ['#7a4a1e', '#a8662a'] : ['#257d4a', '#38b764'];
      for (const [x, y, r] of [[14, 16, 10], [46, 16, 10], [30, 11, 10], [22, 20, 9], [39, 20, 9]]) disc(ctx, x, y, r, leaf[0]);
      for (const [x, y, r] of [[12, 13, 5], [44, 12, 5], [29, 8, 5], [22, 17, 4]]) pxCircle(ctx, x, y, r, leaf[1]);
      px(ctx, 14, 24, 32, 34, K);
      px(ctx, 16, 24, 28, 33, broken ? '#9a5a30' : '#6a4a2c');
      for (let x = 18; x < 44; x += 6) px(ctx, x, 26, 2, 29, broken ? '#c8843a' : '#8a6a3a');
      if (!broken) for (const y of [29, 45]) { px(ctx, 13, y, 34, 5, K); px(ctx, 14, y + 1, 32, 3, '#8c98a6'); }
      for (const [x, w] of [[8, 12], [24, 12], [41, 12]]) { px(ctx, x, 55, w, 8, K); px(ctx, x + 1, 56, w - 2, 6, '#5a3a1f'); }
      for (const x of [3, 47]) { px(ctx, x, 32, 10, 18, K); px(ctx, x + 1, 33, 8, 16, '#6a4a2c'); }
      eye(ctx, 24, 38); eye(ctx, 37, 38);
      px(ctx, 23, 49, 15, 4, K);
      for (let x = 24; x < 37; x += 4) px(ctx, x, 49, 2, 2, '#f4f4f4');
    });
  }

  // Rễ Chúa: búi rễ đội vương miện gai
  makeCanvasTex(scene, 'e_queen', 56, 52, (ctx) => {
    for (const [x, y, dx] of [[6, 30, 1], [12, 12, 1], [43, 12, -1], [49, 30, -1]]) {
      for (let i = 0; i < 7; i++) disc(ctx, x + dx * i * 2, y + i * 2, 3, '#3d3358');
      px(ctx, x - 1, y - 6, 3, 5, '#73eff7');
    }
    disc(ctx, 28, 32, 16, '#3d3358');
    pxCircle(ctx, 26, 29, 11, '#5a4a80');
    for (const x of [16, 22, 28, 34, 40]) { px(ctx, x - 2, 8 + Math.abs(x - 28) / 3, 5, 12, K); px(ctx, x - 1, 9 + Math.abs(x - 28) / 3, 3, 11, '#ffcd75'); }
    eye(ctx, 22, 30, '#73eff7'); eye(ctx, 34, 30, '#73eff7');
    px(ctx, 21, 39, 15, 4, K);
    for (let x = 22; x < 35; x += 4) px(ctx, x, 39, 2, 3, '#c8fff8');
  });

  // Nấm Chúa: mũ đỏ khổng lồ
  makeCanvasTex(scene, 'e_shroom', 60, 56, (ctx) => {
    px(ctx, 18, 28, 24, 26, K);
    px(ctx, 19, 28, 22, 25, '#e8d0a0');
    px(ctx, 36, 28, 5, 25, '#b08a5a');
    for (let y = -24; y <= 4; y++) {
      const w = Math.round(Math.sqrt(1 - (y / 25) ** 2) * 28);
      px(ctx, 30 - w - 1, 27 + y, w * 2 + 2, 1, K);
      if (y > -24 && y < 4) px(ctx, 30 - w, 27 + y, w * 2, 1, y > -1 ? '#8a2418' : '#d8482a');
    }
    for (const [x, y, r] of [[18, 14, 4], [36, 9, 3], [44, 19, 4], [29, 20, 3], [9, 22, 2]]) pxCircle(ctx, x, y, r, '#ffe9c0');
    eye(ctx, 25, 38); eye(ctx, 35, 38);
    px(ctx, 24, 45, 13, 5, K);
    for (let x = 25; x < 36; x += 4) px(ctx, x, 45, 2, 2, '#ffffff');
  });

  // Bão Hoa: hoa bồ công anh xoáy trên không
  makeCanvasTex(scene, 'e_storm', 56, 56, (ctx) => {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      for (let r = 12; r < 25; r += 2) pxCircle(ctx, Math.round(28 + Math.cos(a + r / 22) * r), Math.round(28 + Math.sin(a + r / 22) * r), 1, i % 2 ? '#9ad8ff' : '#f4f4f4');
      pxCircle(ctx, Math.round(28 + Math.cos(a + 1.1) * 25), Math.round(28 + Math.sin(a + 1.1) * 25), 2, '#ffffff');
    }
    disc(ctx, 28, 28, 13, '#3a6a9a');
    pxCircle(ctx, 26, 26, 9, '#5a9ad0');
    eye(ctx, 23, 27, '#ffe97a'); eye(ctx, 33, 27, '#ffe97a');
    pxCircle(ctx, 28, 35, 3, K);
  });

  // Cội Nguồn: hạt giống đầu tiên, một mắt lớn, rễ và cánh hoa quanh
  makeCanvasTex(scene, 'e_origin', 68, 68, (ctx) => {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const x = Math.round(34 + Math.cos(a) * 23);
      const y = Math.round(34 + Math.sin(a) * 23);
      disc(ctx, x, y, 7, ['#5d275d', '#b13e53', '#257d4a'][i % 3]);
      pxCircle(ctx, x, y, 2, '#ffcd75');
    }
    disc(ctx, 34, 34, 20, '#2a1a3a');
    pxCircle(ctx, 34, 34, 16, '#4a2a5a');
    pxCircle(ctx, 34, 34, 11, '#f4f4f4');
    pxCircle(ctx, 34, 34, 7, '#ffcd75');
    pxCircle(ctx, 34, 34, 4, '#b13e53');
    px(ctx, 33, 27, 3, 15, K);
    for (const [x, y] of [[20, 24], [48, 24], [20, 45], [48, 45]]) pxCircle(ctx, x, y, 2, '#ff5a3a');
  });
}

export function buildAllTextures(scene) {
  // nhân vật
  for (const [name, pal] of Object.entries(CHAR_PALS)) {
    if (['wife', 'child', 'nurse'].includes(name)) continue;
    const top = name === 'soldier' ? SOLDIER_TOP : name === 'builder' ? BUILDER_TOP : ADULT_TOP;
    makeTex(scene, `${name}_0`, [...top, ...ADULT_LEGS_A], pal);
    makeTex(scene, `${name}_1`, [...top, ...ADULT_LEGS_B], pal);
  }
  makeTex(scene, 'wife_0', [...WIFE_TOP, ...WIFE_LEGS_A], CHAR_PALS.wife);
  makeTex(scene, 'wife_1', [...WIFE_TOP, ...WIFE_LEGS_B], CHAR_PALS.wife);
  makeTex(scene, 'nurse_0', [...NURSE_TOP, ...WIFE_LEGS_A], CHAR_PALS.nurse);
  makeTex(scene, 'nurse_1', [...NURSE_TOP, ...WIFE_LEGS_B], CHAR_PALS.nurse);
  makeTex(scene, 'child_0', CHILD_A, CHAR_PALS.child);
  makeTex(scene, 'child_1', CHILD_B, CHAR_PALS.child);
  for (const [key, c, a] of [['dog', 0, 0], ['dogc', 1, 0], ['doga', 0, 1], ['dogca', 1, 1]]) {
    makeTex(scene, `${key}_0`, dogGear(DOG_A, c, a));
    makeTex(scene, `${key}_1`, dogGear(DOG_B, c, a));
    makeTex(scene, `${key}_bite`, dogGear(DOG_BITE, c, a));
  }

  // quái
  makeTex(scene, 'e_vine', E_VINE);
  makeTex(scene, 'e_spitter', E_SPITTER);
  makeTex(scene, 'e_brute', E_BRUTE);
  makeTex(scene, 'e_root', E_ROOT);
  makeTex(scene, 'e_bud', E_BUD);
  makeTex(scene, 'e_puff', E_PUFF, { R: '#d8482a', r: '#8a2418', W: '#ffe9c0', Y: '#ffcd75', S: '#e8d0a0', s: '#b08a5a' });
  makeTex(scene, 'e_glider', E_GLIDER, { W: '#f4f4f4', w: '#a8b8c8', G: '#8a6a3a', R: '#ff5a3a' });
  makeTex(scene, 'e_glider2', E_GLIDER_LAND, { W: '#f4f4f4', w: '#a8b8c8', G: '#8a6a3a', R: '#ff5a3a' });
  makeTex(scene, 'e_matron', E_MATRON, { P: '#f4d8ea', p: '#e07ab0', Y: '#ffe97a', R: '#b13e53', G: '#38b764' });
  // dạng tiến hóa (khi đã mở kỹ năng bậc cao): xem SKILLS trong data/enemies.js
  makeTex(scene, 'e_vine2', E_VINE, { G: '#9a3a5e', g: '#5a2140', L: '#f08ab8', R: '#ffcd75', Y: '#ffffff' });
  makeTex(scene, 'e_spitter2', E_SPITTER, { p: '#ef8a4a', R: '#7a1a2a', L: '#ffcd75' });
  makeTex(scene, 'e_root2', E_ROOT, { n: '#3d3358', R: '#73eff7', Y: '#ffffff' });
  makeTex(scene, 'e_brute2', E_BRUTE, { N: '#62606e', n: '#403e4c', G: '#c0483a', L: '#ff9a5a', Y: '#ffcd75', R: '#ff5a3a' });
  buildBosses(scene);
  makeCanvasTex(scene, 'e_mother', 56, 56, (ctx) => {
    // "Mẹ Cây": bông hoa thí nghiệm khổng lồ
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      pxCircle(ctx, 28 + Math.round(Math.cos(a) * 18), 28 + Math.round(Math.sin(a) * 18), 9, '#1a1c2c');
      pxCircle(ctx, 28 + Math.round(Math.cos(a) * 18), 28 + Math.round(Math.sin(a) * 18), 8, i % 2 ? '#b0407a' : '#e07ab0');
    }
    pxCircle(ctx, 28, 28, 17, '#1a1c2c');
    pxCircle(ctx, 28, 28, 16, '#257d4a');
    pxCircle(ctx, 28, 28, 12, '#38b764');
    pxCircle(ctx, 28, 30, 8, '#1a1c2c');
    pxCircle(ctx, 28, 30, 7, '#7a2134');
    for (let i = -6; i <= 6; i += 3) { px(ctx, 28 + i, 23, 2, 3, '#f4f4f4'); px(ctx, 28 + i, 35, 2, 3, '#f4f4f4'); }
    for (const [x, y] of [[18, 20], [38, 20], [28, 16], [20, 36], [36, 36]]) {
      pxCircle(ctx, x, y, 2, '#ffcd75'); px(ctx, x, y, 1, 1, '#b13e53');
    }
  });

  makeCanvasTex(scene, 'house_night', 112, 256, drawNightHouse);

  // tường gia cố (cấp 1 ốp ván, cấp 2 ốp thép, cấp 3 thép có gai), phủ các đoạn tường giữa 3 lỗ thủ
  for (const lvl of [1, 2, 3]) {
    makeCanvasTex(scene, `wall_${lvl}`, 14, 208, (ctx) => {
      const [base, dark, light] = lvl === 1 ? ['#9a7048', '#5e4529', '#c49a68'] : ['#7c8a9c', '#3d4757', '#c8dcec'];
      for (const [y0, y1] of [[2, 31], [66, 95], [130, 159], [194, 206]]) {
        px(ctx, 0, y0, 10, y1 - y0, '#1a1c2c');
        px(ctx, 1, y0 + 1, 8, y1 - y0 - 2, base);
        px(ctx, 1, y0 + 1, 1, y1 - y0 - 2, light);
        for (let y = y0 + 7; y < y1 - 2; y += 7) px(ctx, 1, y, 8, 1, dark);
        for (let y = y0 + 3; y < y1 - 2; y += 7) { px(ctx, 3, y, 1, 1, dark); px(ctx, 7, y, 1, 1, dark); }
        if (lvl === 3) for (let y = y0 + 3; y < y1 - 3; y += 5) { px(ctx, 10, y - 1, 1, 3, '#94b0c2'); px(ctx, 11, y, 2, 1, '#f4f4f4'); }
      }
    });
  }
  // thùng hàng thả dù
  makeCanvasTex(scene, 'parachute', 32, 30, (ctx) => {
    for (let y = 0; y < 12; y++) {
      const w = Math.round(Math.sqrt(1 - ((12 - y) / 13) ** 2) * 15);
      px(ctx, 16 - w, y, w * 2, 1, '#1a1c2c');
      for (let x = 17 - w; x < 15 + w; x++) px(ctx, x, y, 1, 1, Math.floor(x / 6) % 2 ? '#ef7d57' : '#f4f4f4');
    }
    for (let y = 12; y < 30; y++) for (const x of [2, 11, 20, 29]) px(ctx, Math.round(x + ((16 - x) * (y - 12)) / 22), y, 1, 1, '#c8d0d8');
  });

  // chuồng của Mực
  makeCanvasTex(scene, 'kennel', 24, 20, (ctx) => {
    // mái tam giác
    for (let y = 0; y < 8; y++) {
      px(ctx, 11 - y - 1, y, (y + 1) * 2 + 2, 1, '#1a1c2c');
      px(ctx, 11 - y, y, (y + 1) * 2, 1, y % 2 ? '#a83a32' : '#c24a3a');
    }
    px(ctx, 1, 8, 22, 1, '#1a1c2c');
    // thân gỗ
    px(ctx, 2, 9, 20, 10, '#1a1c2c');
    px(ctx, 3, 9, 18, 9, '#9a7048');
    for (let y = 11; y < 18; y += 3) px(ctx, 3, y, 18, 1, '#6e4e30');
    // cửa chuồng tối
    px(ctx, 8, 11, 8, 8, '#1a1c2c');
    px(ctx, 9, 12, 6, 7, '#2a2230');
    // bảng tên
    px(ctx, 9, 9, 6, 2, '#ffcd75');
  });

  // vật phẩm & vũ khí
  for (const [k, rows] of Object.entries(ICONS)) makeTex(scene, `i_${k}`, rows);
  for (const [k, rows] of Object.entries(WEAPON_ART)) makeTex(scene, `w_${k}`, rows);

  // tileset
  makeCanvasTex(scene, 'tiles', TS * TILE_COUNT, TS, drawTiles);

  // vật chứa để lục soát
  makeTex(scene, 'c_trash', [
    '..KKKKKKKK..', '.KDDDDDDDDK.', 'KwwwwwwwwwwK', 'KKKKKKKKKKKK', '.KDwDDwDDwK.', '.KDwDDwDDwK.',
    '.KDwDDwDDwK.', '.KDwDDwDDwK.', '.KDwDDwDDwK.', '.KDDDDDDDDK.', '..KKKKKKKK..',
  ]);
  makeTex(scene, 'c_shelf', [
    'KKKKKKKKKKKKKKKK', 'KNNNNNNNNNNNNNNK', 'KNKKKKKKKKKKKKNK', 'KNKRYKCKpKYRKKNK', 'KNKKKKKKKKKKKKNK',
    'KNNNNNNNNNNNNNNK', 'KNKKKKKKKKKKKKNK', 'KNKCKYRKKCKRYKNK', 'KNKKKKKKKKKKKKNK', 'KNNNNNNNNNNNNNNK', 'KKKKKKKKKKKKKKKK',
  ]);
  makeTex(scene, 'c_cabinet', [
    'KKKKKKKKKKKK', 'KNNNNNNNNNNK', 'KNnnnnKnnnnK', 'KNnnnnKnnnnK', 'KNnnYnKnYnnK', 'KNnnnnKnnnnK',
    'KNnnnnKnnnnK', 'KNNNNNNNNNNK', 'KNnnnnnnnnnK', 'KNnnnYYnnnnK', 'KNnnnnnnnnnK', 'KKKKKKKKKKKK',
  ]);
  makeTex(scene, 'c_fridge', [
    'KKKKKKKKKK', 'KWWWWWWWWK', 'KWWWWWWDWK', 'KWWWWWWDWK', 'KWWWWWWWWK', 'KKKKKKKKKK', 'KWWWWWWWWK',
    'KWWWWWWDWK', 'KWWWWWWDWK', 'KWWWWWWDWK', 'KWWWWWWWWK', 'KwwwwwwwwK', 'KKKKKKKKKK',
  ]);
  makeTex(scene, 'c_medcab', [
    'KKKKKKKKKKKK', 'KWWWWWWWWWWK', 'KWWWWRRWWWWK', 'KWWWRRRRWWWK', 'KWWWWRRWWWWK', 'KwwwwwwwwwwK',
    'KWWWWWWWWWWK', 'KWDWWWWWWDWK', 'KWWWWWWWWWWK', 'KKKKKKKKKKKK',
  ]);
  makeTex(scene, 'c_crate', [
    'KKKKKKKKKKKKKK', 'KNNNNNNNNNNNNK', 'KNnNNNNNNNNnNK', 'KNNnNNNNNNnNNK', 'KNNNnNNNNnNNNK', 'KNNNNnNNnNNNNK',
    'KNNNNNnnNNNNNK', 'KNNNNNnnNNNNNK', 'KNNNNnNNnNNNNK', 'KNNNnNNNNnNNNK', 'KNNnNNNNNNnNNK', 'KNnNNNNNNNNnNK',
    'KNNNNNNNNNNNNK', 'KKKKKKKKKKKKKK',
  ]);
  makeTex(scene, 'c_pallet', [
    '..............', 'KKKKKKKKKKKKKK', 'KNNNNNNNNNNNNK', 'KnnnnnnnnnnnnK', 'KKKKKKKKKKKKKK', 'KNNNNNNNNNNNNK',
    'KnnnnnnnnnnnnK', 'KKKKKKKKKKKKKK', 'KNNNNNNNNNNNNK', 'KnnnnnnnnnnnnK', 'KKKKKKKKKKKKKK', '.KnK..KnK.KnK.', '.KKK..KKK.KKK.',
  ]);
  makeTex(scene, 'c_labcrate', [
    'KKKKKKKKKKKKKK', 'KwwwwwwwwwwwwK', 'KwDDDDDDDDDDwK', 'KwDYYYYYYYYDwK', 'KwDYKKYYKKYDwK', 'KwDYYKKKKYYDwK',
    'KwDYYYKKYYYDwK', 'KwDYYYYYYYYDwK', 'KwDDDDDDDDDDwK', 'KwwwwwwwwwwwwK', 'KKKKKKKKKKKKKK',
  ]);
  const carCols = [['#b13e53', '#7a2134'], ['#3b5dc9', '#29366f'], ['#c8b060', '#8a7840'], ['#94b0c2', '#566c86']];
  carCols.forEach(([c, d], i) => {
    makeCanvasTex(scene, `c_car${i}`, 32, 16, (ctx) => drawCar(ctx, c, d));
    makeCanvasTex(scene, `c_carv${i}`, 16, 32, (ctx) => {
      ctx.translate(16, 0);
      ctx.rotate(Math.PI / 2);
      drawCar(ctx, c, d);
    });
  });

  // cửa nhà mình (trong thành phố)
  makeCanvasTex(scene, 'homedoor', 32, 16, (ctx) => {
    px(ctx, 0, 0, 32, 16, '#1a1c2c');
    px(ctx, 1, 1, 30, 14, '#8a6a44');
    px(ctx, 15, 1, 2, 14, '#5e4529');
    px(ctx, 12, 8, 2, 2, '#ffcd75'); px(ctx, 18, 8, 2, 2, '#ffcd75');
    px(ctx, 3, 3, 9, 3, '#a07d52'); px(ctx, 20, 3, 9, 3, '#a07d52');
  });


  // ---- trạm tiếp tế: lều, lửa trại, xe tải, cờ, thùng phuy, bàn ----
  makeCanvasTex(scene, 'tent', 40, 28, (ctx) => {
    const K = '#1a1c2c';
    for (let y = 0; y < 22; y++) {
      const half = Math.floor(4 + y * 0.75);
      px(ctx, 20 - half - 1, y + 2, half * 2 + 2, 1, K);
      px(ctx, 20 - half, y + 2, half, 1, '#5a7a36');
      px(ctx, 20, y + 2, half, 1, '#4b692f');
    }
    px(ctx, 19, 2, 2, 22, '#323c1f');
    px(ctx, 15, 14, 10, 10, K);
    px(ctx, 16, 15, 8, 9, '#1f2414');
    px(ctx, 2, 24, 36, 3, '#323c1f');
    px(ctx, 14, 6, 12, 5, '#f4f4f4');
    px(ctx, 18, 7, 4, 3, '#d04040');
    px(ctx, 19, 6, 2, 5, '#d04040');
  });
  makeCanvasTex(scene, 'tent_plain', 40, 28, (ctx) => {
    const K = '#1a1c2c';
    for (let y = 0; y < 22; y++) {
      const half = Math.floor(4 + y * 0.75);
      px(ctx, 20 - half - 1, y + 2, half * 2 + 2, 1, K);
      px(ctx, 20 - half, y + 2, half, 1, '#7a8a5a');
      px(ctx, 20, y + 2, half, 1, '#5e6e46');
    }
    px(ctx, 15, 14, 10, 10, K);
    px(ctx, 16, 15, 8, 9, '#2a2a1f');
    px(ctx, 2, 24, 36, 3, '#4a5236');
  });
  for (let f = 0; f < 2; f++) {
    makeCanvasTex(scene, `campfire_${f}`, 16, 16, (ctx) => {
      px(ctx, 2, 12, 12, 2, '#5a3a1f'); px(ctx, 4, 11, 8, 1, '#8a5a2b');
      px(ctx, 1, 13, 2, 2, '#566c86'); px(ctx, 13, 13, 2, 2, '#566c86'); px(ctx, 7, 14, 2, 2, '#566c86');
      const o = f ? 1 : 0;
      px(ctx, 5 + o, 6, 6, 6, '#ef7d57');
      px(ctx, 6, 3 + o, 4, 8, '#ef7d57');
      px(ctx, 6 + o, 7, 4, 4, '#ffcd75');
      px(ctx, 7, 5 + o, 2, 4, '#ffcd75');
      px(ctx, 7 + o, 9, 2, 2, '#f4f4f4');
    });
  }
  makeCanvasTex(scene, 'truck', 44, 22, (ctx) => {
    const K = '#1a1c2c';
    px(ctx, 0, 2, 30, 16, K); px(ctx, 1, 3, 28, 14, '#4b692f');
    for (let x = 3; x < 28; x += 5) px(ctx, x, 3, 1, 14, '#3a5426');
    px(ctx, 29, 5, 14, 13, K); px(ctx, 30, 6, 12, 11, '#5a7a36');
    px(ctx, 36, 7, 5, 5, '#9cc6d6');
    px(ctx, 4, 17, 7, 5, K); px(ctx, 20, 17, 7, 5, K); px(ctx, 33, 17, 7, 5, K);
    px(ctx, 6, 18, 3, 3, '#566c86'); px(ctx, 22, 18, 3, 3, '#566c86'); px(ctx, 35, 18, 3, 3, '#566c86');
    px(ctx, 10, 8, 10, 4, '#f4f4f4'); px(ctx, 13, 8, 4, 4, '#d04040');
  });
  makeCanvasTex(scene, 'flag', 12, 28, (ctx) => {
    px(ctx, 1, 0, 2, 28, '#1a1c2c'); px(ctx, 1, 0, 1, 27, '#94b0c2');
    px(ctx, 3, 1, 9, 7, '#1a1c2c'); px(ctx, 3, 2, 8, 5, '#d04040'); px(ctx, 6, 3, 2, 3, '#ffcd75');
    px(ctx, 0, 26, 4, 2, '#566c86');
  });
  makeTex(scene, 'barrel', [
    '.KKKKKK.', 'KAaAAaAK', 'KKKKKKKK', 'KAaAAaAK', 'KAaAAaAK', 'KKKKKKKK', 'KAaAAaAK', '.KKKKKK.',
  ]);
  makeTex(scene, 'table', [
    'KKKKKKKKKKKKKKKK', 'KTTTTTTTTTTTTTTK', 'KTCCKTTTTwwwTTTK', 'KTCCKTTpTwwwTTTK', 'KNNNNNNNNNNNNNNK', 'KKKKKKKKKKKKKKKK',
    '.Kn..........nK.', '.Kn..........nK.', '.KK..........KK.',
  ]);

  // rào chắn (ngang 32x16, dọc 16x32), 3 cấp
  for (let lvl = 0; lvl < 3; lvl++) {
    makeCanvasTex(scene, `bar_h${lvl}`, 32, 16, (ctx) => drawBarricade(ctx, 32, 16, lvl));
    makeCanvasTex(scene, `bar_v${lvl}`, 16, 32, (ctx) => drawBarricade(ctx, 16, 32, lvl));
  }

  // bẫy, đèn, bình gas
  makeTex(scene, 'trap_spike', [
    '............', '.K..K..K..K.', 'KwK.KwK.KwK.', 'KwK.KwK.KwK.', 'DDDDDDDDDDDD', 'DdDdDdDdDdDd',
    '.K..K..K..K.', 'KwK.KwK.KwK.', 'KwK.KwK.KwK.', 'DDDDDDDDDDDD', 'DdDdDdDdDdDd', '............',
  ]);
  makeTex(scene, 'trap_gas', [
    '...KKK....', '..KDDDK...', '.KKKKKKK..', 'KRRRRRRRK.', 'KRWRRRRRK.', 'KRWRRRRRK.', 'KRRRRRRRK.',
    'KRYYYYYRK.', 'KRYKYKYRK.', 'KRRRRRRRK.', 'KRRRRRRRK.', '.KKKKKKK..',
  ]);
  makeTex(scene, 'lamp', ['..KKK...', '.KYYYK..', '.KYWYK..', '..KKK...', '...K....', '...K....', '...K....', '..KKK...']);

  // đạn & hiệu ứng
  makeTex(scene, 'b_bullet', ['.Y.', 'YWY', '.Y.']);
  makeTex(scene, 'b_pebble', ['.w.', 'wDw', '.w.']);
  makeTex(scene, 'b_pellet', ['OY', 'YO']);
  makeTex(scene, 'b_flame', ['..OO..', '.OYYO.', 'OYWWYO', 'OYWWYO', '.OYYO.', '..OO..']);
  makeTex(scene, 'b_spore', ['..VV..', '.VppV.', 'VpLpLV', 'VppppV', '.VppV.', '..VV..']);
  makeTex(scene, 'w_watergun', ['.KKKK....', 'KCCCCKKK.', 'KOOOOOOWK', '.KOKKKKK.', '.KKK.....']);
  makeTex(scene, 'b_cracker', ['...Y.', '..W..', '.KKK.', 'KRRRK', 'KYYYK', 'KRRRK', '.KKK.']);
  makeTex(scene, 'b_pan', ['.....KKK.', '....KwDDK', 'KKKKwFFDK', 'KTNNDFFDK', 'KKKKDFFDK', '....KDDDK', '.....KKK.']);
  makeTex(scene, 'b_log', ['.KKKKKKKKKKK.', 'KTKNNnNNNNNTK', 'KnTKNNNNnNNnK', 'KTnKNnNNNNNTK', 'KnTKnnnnnnnnK', '.KKKKKKKKKKK.']);
  makeTex(scene, 'w_hammer', ['.......KKKK', '.......KwwK', 'KKKKKKKKwDK', 'KNNNNNNNwDK', 'KKKKKKKKwDK', '.......KDDK', '.......KKKK']);
  for (const k of ['w', 'w_d', 's', 's_d', 'x']) makeCanvasTex(scene, `fence_${k}`, 16, 64, (ctx) => drawFence(ctx, k));
  makeTex(scene, 'fx_moon', ['.p.', 'pWp', '.p.']);
  // đôi mắt đỏ rực của cây quái đêm trăng rằm
  makeTex(scene, 'moon_eyes', ['R...R', 'OR.RO', '.....'], { R: '#ff2a4a', O: '#ffd0a0' });
  // mặt trăng tròn
  makeCanvasTex(scene, 'moon', 44, 44, (ctx) => {
    pxCircle(ctx, 22, 22, 21, '#8a6a9a');
    pxCircle(ctx, 22, 22, 20, '#ffe9c0');
    pxCircle(ctx, 20, 20, 16, '#fff6dc');
    for (const [x, y, r] of [[14, 14, 4], [28, 17, 3], [20, 28, 5], [31, 29, 3], [12, 25, 2], [25, 10, 2]]) {
      pxCircle(ctx, x, y, r, '#e0c08a');
      pxCircle(ctx, x + 1, y + 1, Math.max(1, r - 1), '#edd3a4');
    }
  });
  makeTex(scene, 'fx_spark', ['W']);
  makeTex(scene, 'fx_leaf', ['GL', 'gG']);
  makeTex(scene, 'fx_dirt', ['nN', 'Nn']);
  makeTex(scene, 'fx_spore', ['p']);
  makeTex(scene, 'pixel', ['W']);

  // vùng sáng (gradient tròn)
  makeCanvasTex(scene, 'light', 128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.7)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  });

  // đèn pin cầm tay và luồng sáng hình nón (gốc ở giữa cạnh trái), sáng theo bậc cho hợp pixel art
  makeTex(scene, 'lamp_hand', ['.....KKK', 'KKKKKwYK', 'KRrRDwWK', 'KKKKKwYK', '.....KKK']);
  makeCanvasTex(scene, 'beam', BEAM.range, BEAM.range, (ctx) => {
    const c = BEAM.range / 2;
    for (let y = 0; y < BEAM.range; y += 2) {
      for (let x = 0; x < BEAM.range; x += 2) {
        const r = Math.hypot(x + 1, y + 1 - c) / BEAM.range;
        const a = Math.abs(Math.atan2(y + 1 - c, x + 1)) / BEAM.half;
        if (r > 1 || a > 1) continue;
        const k = (1 - 0.5 * r) * (a > 0.88 ? 0.6 : 1) * (r > 0.9 ? 0.55 : 1);
        ctx.fillStyle = `rgba(255,255,255,${Math.ceil(k * 6) / 6})`;
        ctx.fillRect(x, y, 2, 2);
      }
    }
  });

  // trực thăng cứu hộ
  makeCanvasTex(scene, 'heli', 64, 32, (ctx) => {
    px(ctx, 2, 3, 60, 2, '#1a1c2c');
    px(ctx, 30, 4, 4, 6, '#1a1c2c');
    px(ctx, 14, 9, 30, 14, '#1a1c2c');
    px(ctx, 15, 10, 28, 12, '#4b692f');
    px(ctx, 34, 11, 8, 6, '#9cc6d6');
    px(ctx, 40, 13, 14, 4, '#1a1c2c');
    px(ctx, 41, 14, 12, 2, '#4b692f');
    px(ctx, 52, 10, 4, 8, '#1a1c2c');
    px(ctx, 18, 13, 10, 5, '#f4f4f4');
    px(ctx, 21, 14, 4, 3, '#b13e53');
    px(ctx, 16, 24, 26, 2, '#1a1c2c');
    px(ctx, 20, 22, 2, 3, '#1a1c2c'); px(ctx, 36, 22, 2, 3, '#1a1c2c');
  });

  // hoạt ảnh đi bộ
  const anims = scene.anims;
  for (const name of ['player', 'wife', 'child', 'dog', 'dogc', 'doga', 'dogca', 'soldier', 'cashier', 'builder', 'nurse']) {
    if (!anims.exists(`${name}_walk`)) {
      anims.create({ key: `${name}_walk`, frames: [{ key: `${name}_0` }, { key: `${name}_1` }], frameRate: 6, repeat: -1 });
    }
  }
}
