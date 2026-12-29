// What this browser remembers: the name, the choices, the stamps. Nothing leaves the computer.
const K = 'marshrutka', BASE = { name: '', hero: 'gia', gun: 'artsivi', set: { map: 'uban', diff: 'norm', endless: false, bots: 2 }, opt: { sens: 1, vol: .7, music: true, gfx: 'auto', auto: true, fps: false }, stamps: {}, best: {}, seen: false };
export const store = (() => { let o = {}; try { o = JSON.parse(localStorage.getItem(K) || '{}'); } catch {} return { ...structuredClone(BASE), ...o, set: { ...BASE.set, ...o.set }, opt: { ...BASE.opt, ...o.opt }, stamps: { ...o.stamps }, best: { ...o.best } }; })();
export const save = () => { try { localStorage.setItem(K, JSON.stringify(store)); } catch {} };
