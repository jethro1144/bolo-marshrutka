// All numbers and names of the game in one place. No drawing and no rules here.

// The people. hp, v: how fast; q and e: their two skills (cd = seconds until q is ready again)
export const HEROES = {
  nana: { name: 'ნანა', job: 'ექიმი', hp: 100, v: 1, col: '#e9f1f2', q: { n: 'მედპუნქტი', cd: 20, d: 'დგამს ჩანთას, რომელიც ახლოს მყოფებს კურნავს.' }, e: { n: 'ყველა ფეხზე!', d: 'აყენებს დაცემულებს და მთელ გუნდს სრულად კურნავს.' } },
  gia: { name: 'გია', job: 'მძღოლი', hp: 110, v: 1, col: '#ffc531', q: { n: 'სიგნალი', cd: 14, d: 'საყვირით უკან ყრის და აბრუებს ახლოს მყოფ ზომბებს.' }, e: { n: 'გზა მომეცი!', d: 'მარშრუტკა გადაუვლის ყველას, ვინც შენ წინ დგას.' } },
  daro: { name: 'დარო', job: 'მზარეული', hp: 100, v: 1, col: '#e2572b', q: { n: 'ნაკვერჩხალი', cd: 15, d: 'წინ ცეცხლის ზოლს ყრის.' }, e: { n: 'მაყალი', d: '9 წამი ცეცხლის რგოლი თან დაგყვება და ახლოს მოსულს წვავს.' } },
  zaza: { name: 'ზაზა', job: 'ელექტრიკოსი', hp: 100, v: 1, col: '#4c8dff', q: { n: 'მოკლე ჩართვა', cd: 13, d: 'დენი ზომბიდან ზომბზე ხტება, რვამდე.' }, e: { n: 'ავარია', d: '7 წამი შენ ირგვლივ ელვა ეცემა ზომბებს.' } },
  vazha: { name: 'ვაჟა', job: 'დარაჯი', hp: 145, v: .95, col: '#5f7d4a', q: { n: 'ჯებირი', cd: 18, d: 'დგამს კედელს, რომელსაც ზომბი ვერ გადადის. შენ ზემოდან ისვრი.' }, e: { n: 'აქ ვერ გაივლით!', d: '8 წამი ზიანს ვერ გაყენებენ, ზომბები შენკენ მოდიან და უკან ცვივიან.' } },
  lia: { name: 'ლია', job: 'მენაყინე', hp: 100, v: 1.05, col: '#ff9fc0', q: { n: 'პლომბირი', cd: 15, d: 'წინ მდგომებს 3 წამით ყინავს.' }, e: { n: 'თოვლი ივლისში', d: '10 წამი თოვს: ზომბები ძლივს დადიან და იყინებიან.' } },
};
export const HERO_IDS = Object.keys(HEROES);

// dmg: one bullet; rpm: shots a minute; spr: how wide it scatters (rad), from the hip and aimed; far: full damage up to here (m); mv: how fast one walks with it
export const GUNS = {
  bziki: { name: 'ბზიკი', kind: 'მოკლე ავტომატი', dmg: 17, rpm: 800, mag: 34, rel: 1.6, spr: [.034, .014], far: 16, mv: 1.05, kick: .0055, auto: 1, zoom: 1.35 },
  artsivi: { name: 'არწივი', kind: 'ავტომატი', dmg: 27, rpm: 560, mag: 30, rel: 2, spr: [.03, .007], far: 32, mv: 1, kick: .009, auto: 1, zoom: 1.6 },
  cheka: { name: 'ჭექა', kind: 'თოფი', dmg: 15, pel: 9, rpm: 88, mag: 7, rel: 2.3, spr: [.085, .062], far: 9, mv: 1, kick: .035, auto: 0, zoom: 1.25, push: 1 },
  guguna: { name: 'გუგუნა', kind: 'ტყვიამფრქვევი', dmg: 25, rpm: 640, mag: 100, rel: 4, spr: [.045, .02], far: 30, mv: .86, kick: .008, auto: 1, zoom: 1.35 },
  isari: { name: 'ისარი', kind: 'შორსმსროლელი', dmg: 125, rpm: 84, mag: 8, rel: 2.2, spr: [.05, .0008], far: 80, mv: .97, kick: .032, auto: 0, zoom: 2.9, pierce: 3 },
};
export const GUN_IDS = Object.keys(GUNS);

// The zombies. r: half width; tall: height; v: slowest and fastest; reach: from here it can hit; wind: seconds from raising the arm to the blow
export const FOES = {
  walker: { i: 0, name: 'მოხეტიალე', hp: 62, v: [1.5, 2.3], dmg: 10, reach: 1.25, wind: .5, r: .36, sc: 1, w: 10 },
  runner: { i: 1, name: 'მორბენალი', hp: 40, v: [4.5, 5.3], dmg: 8, reach: 1.2, wind: .32, r: .34, sc: .96, w: 5 },
  bloat: { i: 2, name: 'გაბერილი', hp: 150, v: [1.35, 1.6], dmg: 12, reach: 1.5, wind: .6, r: .55, sc: 1.12, w: 2 },
  spit: { i: 3, name: 'მფურთხავი', hp: 75, v: [2, 2.4], dmg: 8, reach: 1.2, wind: .5, r: .36, sc: 1.04, w: 2 },
  pot: { i: 4, name: 'ქვაბიანი', hp: 105, v: [1.8, 2.2], dmg: 13, reach: 1.25, wind: .5, r: .38, sc: 1.05, w: 2.4, pot: 160 },
  bull: { i: 5, name: 'ბუღა', hp: 330, v: [2.1, 2.4], dmg: 22, reach: 1.7, wind: .6, r: .6, sc: 1.42, w: 1 },
  neigh: { i: 6, name: 'მეზობელი', hp: 3100, v: [2.2, 2.2], dmg: 22, reach: 2.7, wind: .75, r: 1, sc: 2.5, boss: ['slam', 'throw', 'call'], cry: 'ჩუმად! ხალხს სძინავს!' },
  butch: { i: 7, name: 'ყასაბი', hp: 3800, v: [2.5, 2.5], dmg: 26, reach: 2.6, wind: .6, r: .95, sc: 2.35, boss: ['dash', 'spin', 'throw'], cry: 'ახალი ხორცი მოვიდა!' },
  boss: { i: 8, name: 'დირექტორი', hp: 4400, v: [2.2, 2.2], dmg: 24, reach: 2.6, wind: .7, r: .9, sc: 2.4, boss: ['call', 'rain', 'throw', 'slam'], cry: 'თათბირია! ყველა აქ!' },
};
export const FOE_IDS = Object.keys(FOES), BOSSES = ['neigh', 'butch', 'boss'];

// n: how many zombies, hp and hit: how strong, bleed: seconds on the ground, self: how many times one may get up alone, elite: share of the strong ones
export const DIFF = {
  norm: { name: 'ჩვეულებრივი', n: 1, hp: 1, hit: 1, bleed: 24, self: 1, elite: .02, d: 'ერთხელ თვითონაც ადგები' },
  hard: { name: 'რთული', n: 1.3, hp: 1.25, hit: 1.4, bleed: 18, self: 0, elite: .08, d: 'მეტი და ძლიერი ზომბი' },
  mare: { name: 'კოშმარი', n: 1.6, hp: 1.6, hit: 1.9, bleed: 13, self: 0, elite: .18, d: 'მხოლოდ შეთამაშებული გუნდისთვის' },
};

// The cards from a parcel. r: 0 common, 1 rare, 2 legendary; max: how many times one can take it
export const CARDS = {
  hp: { r: 0, n: 'სქელი ქურთუკი', d: '+25 სიცოცხლე', max: 4 },
  dmg: { r: 0, n: 'სქელკანიანი ტყვია', d: '+12% ზიანი', max: 5 },
  rel: { r: 0, n: 'მარდი თითები', d: 'გადატენვა 30%-ით სწრაფად', max: 2 },
  run: { r: 0, n: 'ახალი კედები', d: '+10% სიჩქარე', max: 3 },
  mag: { r: 0, n: 'ღრმა ჯიბე', d: '+35% ტყვია მჭიდში', max: 3 },
  nade: { r: 0, n: 'ქვევრის ყუმბარა', d: '+1 ყუმბარა და +30% აფეთქება', max: 3 },
  knife: { r: 0, n: 'მძიმე ტაფა', d: 'ტაფის დარტყმა ორჯერ ძლიერი', max: 2 },
  heal: { r: 0, n: 'ბებოს ჩაი', d: 'სიცოცხლე ორჯერ სწრაფად ბრუნდება', max: 2 },
  head: { r: 1, n: 'მახვილი თვალი', d: 'თავში მოხვედრა +40%', max: 3 },
  end: { r: 1, n: 'დაამთავრე', d: '+60% ზიანი, როცა ზომბს მესამედზე ნაკლები დარჩა', max: 2 },
  hot: { r: 1, n: 'ხელი გამიხურდა', d: 'ყოველი ზომბი +4% ზიანი 5 წამით, 40%-მდე', max: 2 },
  cool: { r: 1, n: 'ენერგეტიკული', d: 'პირველი უნარი 30%-ით ხშირად', max: 2 },
  ult: { r: 1, n: 'მთავარი როლი', d: 'მთავარი უნარი 40%-ით სწრაფად იტენება', max: 2 },
  blood: { r: 1, n: 'მწვადის სუნი', d: 'ყოველი ზომბი +3 სიცოცხლე', max: 2 },
  again: { r: 1, n: 'ჯიუტი', d: 'დაცემის მერე კიდევ ერთხელ თვითონ ადგები', max: 2 },
  fire: { r: 2, n: 'ცხარე აჯიკა', d: 'ყოველი მეექვსე ტყვია ცეცხლს უკიდებს', max: 2, el: 1 },
  ice: { r: 2, n: 'ყინვა', d: 'თავში მოხვედრა ზომბს ანელებს, ხანდახან ყინავს', max: 2, el: 1 },
  bolt: { r: 2, n: 'გაშიშვლებული სადენი', d: 'ყოველ 6 წამში ტყვიას ელვა მიჰყვება და სხვებზეც ხტება', max: 2, el: 1 },
  boom: { r: 2, n: 'გაზის ბალონი', d: 'მოკლული ზომბი ხანდახან ფეთქდება', max: 2, el: 1 },
};
export const CARD_IDS = Object.keys(CARDS), RARE = ['ჩვეულებრივი', 'იშვიათი', 'ლეგენდარული'];
// three different cards for somebody who already has `has`; better ones come more often later in the game
export function deal(has, level, rnd = Math.random) {
  const out = [], w = [10, 4 + level, 1 + level * .55]; while (out.length < 3) { const L = CARD_IDS.filter((c) => !out.includes(c) && (has[c] || 0) < CARDS[c].max); if (!L.length) break; let s = L.reduce((a, c) => a + w[CARDS[c].r], 0) * rnd(), c = L[L.length - 1]; for (const x of L) if ((s -= w[CARDS[x].r]) <= 0) { c = x; break; } out.push(c); } return out;
}
// what the cards of a player change
export const maxHp = (p) => HEROES[p.hero].hp + 25 * (p.c.hp || 0), magOf = (p) => Math.round(GUNS[p.gun].mag * (1 + .35 * (p.c.mag || 0))), reloadOf = (p) => GUNS[p.gun].rel * .7 ** (p.c.rel || 0), speedOf = (p) => HEROES[p.hero].v * GUNS[p.gun].mv * (1 + .1 * (p.c.run || 0)), coolOf = (p) => HEROES[p.hero].q.cd * .7 ** (p.c.cool || 0);

// who comes in a wave of this level (1, 2, 3 ...)
export function mixOf(n) { const M = [['walker', 10], ['runner', n < 2 ? 1.5 : 3 + n * .7]]; if (n > 1) M.push(['bloat', 1.2]); if (n > 2) M.push(['pot', 1.6], ['spit', 1.3]); if (n > 3) M.push(['bull', .5 + n * .06]); return M; }
export const waveSize = (n) => 9 + 5 * n;
// 125 seconds -> 2:05
export const clock = (s) => { s = Math.max(0, Math.round(s)); return (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0'); };
