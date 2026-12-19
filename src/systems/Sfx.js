// Âm thanh chip-tune bằng WebAudio, không cần file.
import { GS } from './GameState.js';

let ctx = null;
function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone({ freq = 440, dur = 0.1, type = 'square', vol = 0.06, slide = 0, delay = 0 }) {
  if (GS.muted) return;
  const a = ac();
  if (!a) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise({ dur = 0.15, vol = 0.08, delay = 0 }) {
  if (GS.muted) return;
  const a = ac();
  if (!a) return;
  const len = Math.floor(a.sampleRate * dur);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.createBufferSource();
  const g = a.createGain();
  g.gain.value = vol;
  src.buffer = buf;
  src.connect(g).connect(a.destination);
  src.start(a.currentTime + delay);
}

// ---------- âm nền thời tiết (lặp liên tục): tiếng mưa rào rào, giọt rơi lộp độp, gió ----------
const AMB = {
  rain: { rain: 0.05, drops: 0.1, wind: 0.03 },
  storm: { rain: 0.08, drops: 0.1, wind: 0.1 },
  fog: { rain: 0, drops: 0, wind: 0.12 },
};
let amb = null;
let ambKey = '';

/** Đoạn nhiễu lặp không bị "tách" ở chỗ nối: phần đuôi được trộn dần vào phần đầu. */
function loopSource(a, secs, fill) {
  const rate = a.sampleRate;
  const len = Math.floor(rate * secs);
  const fade = Math.floor(rate * 0.1);
  const raw = new Float32Array(len + fade);
  fill(raw, rate);
  const buf = a.createBuffer(1, len, rate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = raw[i];
  for (let i = 0; i < fade; i++) {
    const k = i / fade;
    d[i] = raw[i] * Math.sqrt(k) + raw[len + i] * Math.sqrt(1 - k);
  }
  const src = a.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  src.start();
  return src;
}

function filter(a, type, freq, q = 0.7) {
  const f = a.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  return f;
}

function buildAmbience(a) {
  const gain = (v = 0) => { const g = a.createGain(); g.gain.value = v; return g; };
  const white = (d) => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; };
  const n = { rain: gain(), drops: gain(), wind: gain(), master: gain(), muffle: filter(a, 'lowpass', 9000) };
  n.muffle.connect(n.master).connect(a.destination);
  loopSource(a, 4, white).connect(filter(a, 'highpass', 500)).connect(filter(a, 'lowpass', 5500)).connect(n.rain).connect(n.muffle);
  // giọt rơi: nhiều tiếng "tách" rất ngắn, cao độ và độ to ngẫu nhiên
  loopSource(a, 5, (d, rate) => {
    for (let k = 0; k < 260; k++) {
      const at = Math.floor(Math.random() * d.length);
      const f = 900 + Math.random() * 2200;
      const v = 0.15 + Math.random() ** 3 * 0.85;
      const dur = Math.floor(rate * 0.02);
      for (let i = 0; i < dur && at + i < d.length; i++) d[at + i] += Math.sin((i / rate) * f * 6.283) * v * Math.exp((-5 * i) / dur);
    }
  }).connect(n.drops).connect(n.muffle);
  // gió: nhiễu trầm, to nhỏ chậm rãi
  const gust = gain(0.65);
  const lfo = a.createOscillator();
  lfo.frequency.value = 0.13;
  lfo.connect(gain(0.35)).connect(gust.gain);
  lfo.start();
  loopSource(a, 6, white).connect(filter(a, 'bandpass', 320, 0.9)).connect(gust).connect(n.wind).connect(n.muffle);
  return n;
}

// chuyển sang tab khác thì vòng lặp game dừng, âm nền cũng phải im theo
document.addEventListener('visibilitychange', () => {
  if (!document.hidden || !amb) return;
  amb.master.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
  ambKey = ''; // lần gọi kế tiếp (khi quay lại) sẽ bật lại đúng mức
});

/**
 * Âm nền thời tiết; gọi mỗi khung hình cũng được (chỉ cập nhật khi có thay đổi).
 * kind: 'rain' | 'storm' | 'fog' | 'clear'/null (tắt). level 0–1. indoor: đứng trong nhà, nghe nhỏ và đục hơn.
 */
function ambience(kind, level = 1, indoor = false) {
  const mix = AMB[kind];
  const vol = mix && !GS.muted ? Math.round(level * 50) / 50 : 0;
  const key = vol ? `${kind}|${vol}|${indoor}` : 'off';
  if (key === ambKey || (!amb && !vol)) return;
  const a = ac();
  if (!a) return;
  amb = amb || buildAmbience(a);
  ambKey = key;
  const to = (param, v, t) => param.setTargetAtTime(v, a.currentTime, t);
  to(amb.master.gain, vol * (indoor ? 0.55 : 1), vol ? 0.3 : 0.15);
  if (!vol) return;
  to(amb.muffle.frequency, indoor ? 900 : 9000, 0.12);
  for (const k of ['rain', 'drops', 'wind']) to(amb[k].gain, mix[k], 0.5);
}

/** Sấm rền xa. */
function thunder(indoor = false) {
  if (GS.muted) return;
  const a = ac();
  if (!a) return;
  const dur = 3.5;
  const buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) {
    const t = i / a.sampleRate;
    d[i] = (Math.random() * 2 - 1) * Math.min(1, t / 0.08) * Math.exp(-1.3 * t) * (0.7 + 0.3 * Math.sin(t * 17 + Math.sin(t * 5) * 2));
  }
  const src = a.createBufferSource();
  const g = a.createGain();
  g.gain.value = indoor ? 0.7 : 1.1;
  src.buffer = buf;
  src.connect(filter(a, 'lowpass', indoor ? 180 : 320)).connect(g).connect(a.destination);
  src.start();
}

export const Sfx = {
  ambience,
  thunder,
  click: () => tone({ freq: 660, dur: 0.05, vol: 0.04 }),
  swing: () => tone({ freq: 300, dur: 0.08, type: 'triangle', slide: -200, vol: 0.05 }),
  shoot: () => { noise({ dur: 0.08, vol: 0.06 }); tone({ freq: 220, dur: 0.06, slide: -150, vol: 0.04 }); },
  sling: () => tone({ freq: 500, dur: 0.07, type: 'triangle', slide: 300, vol: 0.04 }),
  flame: () => noise({ dur: 0.05, vol: 0.025 }),
  hit: () => tone({ freq: 180, dur: 0.06, type: 'sawtooth', slide: -80, vol: 0.04 }),
  kill: () => { tone({ freq: 140, dur: 0.15, type: 'sawtooth', slide: -100, vol: 0.05 }); noise({ dur: 0.1, vol: 0.03 }); },
  hurt: () => tone({ freq: 120, dur: 0.18, type: 'square', slide: -60, vol: 0.07 }),
  pickup: () => { tone({ freq: 700, dur: 0.06, vol: 0.04 }); tone({ freq: 1000, dur: 0.08, vol: 0.04, delay: 0.06 }); },
  coin: () => { tone({ freq: 988, dur: 0.05, vol: 0.035 }); tone({ freq: 1319, dur: 0.1, vol: 0.035, delay: 0.05 }); },
  deny: () => tone({ freq: 150, dur: 0.12, vol: 0.05 }),
  reload: () => { tone({ freq: 400, dur: 0.04, vol: 0.04 }); tone({ freq: 600, dur: 0.04, vol: 0.04, delay: 0.1 }); },
  explode: () => { noise({ dur: 0.5, vol: 0.15 }); tone({ freq: 80, dur: 0.4, slide: -50, vol: 0.08 }); },
  break: () => { noise({ dur: 0.25, vol: 0.1 }); tone({ freq: 90, dur: 0.2, type: 'sawtooth', vol: 0.06 }); },
  bite: () => { noise({ dur: 0.05, vol: 0.07 }); tone({ freq: 260, dur: 0.09, type: 'sawtooth', slide: -170, vol: 0.05 }); },
  squirt: () => { noise({ dur: 0.22, vol: 0.06 }); tone({ freq: 700, dur: 0.16, type: 'sine', slide: 500, vol: 0.03 }); },
  whip: () => { noise({ dur: 0.05, vol: 0.05 }); tone({ freq: 900, dur: 0.07, type: 'triangle', slide: -600, vol: 0.04 }); },
  slam: () => { noise({ dur: 0.3, vol: 0.13 }); tone({ freq: 75, dur: 0.3, type: 'sine', slide: -40, vol: 0.14 }); },
  clang: () => { tone({ freq: 1250, dur: 0.09, vol: 0.025 }); tone({ freq: 1870, dur: 0.12, type: 'triangle', vol: 0.03 }); },
  roots: () => { noise({ dur: 0.22, vol: 0.07 }); tone({ freq: 70, dur: 0.22, type: 'sawtooth', slide: 60, vol: 0.06 }); },
  howl: () => { tone({ freq: 210, dur: 0.9, type: 'sine', slide: 260, vol: 0.09 }); tone({ freq: 470, dur: 1.5, type: 'sine', slide: -230, vol: 0.09, delay: 0.75 }); },
  // còi báo động xe: hai nốt hú luân phiên, khoảng 3 giây
  carAlarm: () => { for (let i = 0; i < 10; i++) tone({ freq: i % 2 ? 760 : 1040, dur: 0.28, slide: i % 2 ? 120 : -120, vol: 0.09, delay: i * 0.3 }); },
  repair: () => { tone({ freq: 300, dur: 0.04, vol: 0.04 }); tone({ freq: 300, dur: 0.04, vol: 0.04, delay: 0.12 }); },
  night: () => [220, 185, 147].forEach((f, i) => tone({ freq: f, dur: 0.5, type: 'triangle', vol: 0.06, delay: i * 0.35 })),
  dawn: () => [392, 494, 587, 784].forEach((f, i) => tone({ freq: f, dur: 0.25, type: 'triangle', vol: 0.05, delay: i * 0.15 })),
  win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone({ freq: f, dur: 0.25, type: 'square', vol: 0.04, delay: i * 0.18 })),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone({ freq: f, dur: 0.4, type: 'triangle', vol: 0.06, delay: i * 0.3 })),
};
