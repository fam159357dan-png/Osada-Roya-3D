// Правила игры. Файл общий: сервер считает по нему бой, браузер берёт карты и движение.
export const W = 3400, H = 2280, MAX_PLAYERS = 6, LAST_WAVE = 15, STOPS = 6, POINTS = 8, ZONE = 210, PVP_GOAL = 20, DEFEND_WAVES = 6, PR = 16, MAX_NADES = 4, MAX_SMOKES = 3, SPECIAL_TIME = 25, NV_TIME = 40;
// Способности: очки за убийства до полной шкалы, радиусы купола, дыма, лечения и ракетного удара
export const CHARGE = 25, DOME = 125, SMOKE = 200, PUFF = 140, AURA = 180, STRIKE = 210;
// Спартанец: радиус града стрел, число копий в шеренге и шаг между ними, доля урона сквозь щит и угол щита
export const RAIN = 150, RANK = 9, GAP = 26;
const GUARD = .15, GUARD_ARC = 1.25;
// Сложность: n во сколько раз больше врагов, cap сколько их может быть на карте сразу
export const LEVELS = [
  { name: 'Обычная', n: 1, cap: 50 },
  { name: 'Сложная (врагов в 1,5 раза больше)', n: 1.5, cap: 60 },
  { name: 'Кошмар (врагов в 2 раза больше)', n: 2, cap: 75 },
  { name: 'Безумие (врагов в 3 раза больше)', n: 3, cap: 90 },
];
// map - у миссии своя карта; about - описание в меню и в комнате
export const MODES = {
  power:  { name: '1. Тёмная станция',   about: 'Темно. Почините 3 щита: один держит F, остальные прикрывают. В конце выйдет босс.' },
  sector: { name: '2. Шлюзы',            about: '8 отсеков подряд. Зачищайте каждый и переходите все вместе. Два рычага держите вдвоём одновременно.', map: 'base' },
  keys:   { name: '3. Два ключа',        about: 'Отряд делится на два коридора. Ваш рычаг открывает дверь второй группе, а её рычаг вам.', map: 'twin' },
  defend: { name: '4. Последний рубеж',  about: 'Защитите реактор: 6 волн и 3 турели. Турели и реактор чините в бою на F.' },
  convoy: { name: '5. Конвой',           about: 'Ведите платформу через карту: едет, пока рядом двое. Берегите её. Завалы и ремонт на F.' },
  cargo:  { name: '6. Тяжёлый груз',     about: 'Принесите энергоблоки к лифту. Носильщик медленный и не стреляет, прикройте его.' },
  hunt:   { name: '7. Гнездо',           about: 'Матку лечат коконы. Разделитесь и разбейте все за 10 секунд, иначе отрастут. Потом добейте её.' },
  evac:   { name: '8. Последний рейс',   about: 'Найдите трёх выживших, держите площадку до посадки корабля и за 2 минуты улетайте все вместе.' },
  pve:    { name: 'Волны орды',          about: '15 волн, семь разных боссов: на 3-й три Призывателя, на 5-й Дракон. В конце все они сразу. Держитесь вместе.' },
  caravan: { name: 'Волны: караван',    about: 'Ведите платформу от остановки к остановке. На каждой волна. Платформу можно потерять, чините её на F.' },
  holdout: { name: 'Волны: удержание',  about: '8 точек по очереди. Стойте в круге, пока он не заполнится. На каждой третьей точке босс.' },
  nests:  { name: 'Зачистка',            about: 'Найдите и уничтожьте 5 гнёзд, затем отбейте последнюю атаку.' },
  pvp:    { name: 'PvP: 3 на 3',         about: 'Команда на команду, до 20 убийств.' },
};

// dmg урон, rps выстрелов в секунду, mag магазин, res запас, rl перезарядка, wt множитель скорости бойца,
// dual стреляет сразу с двух рук, pellets снарядов за выстрел, pierce струя насквозь, size её толщина, special временное оружие без расхода патронов
export const WEAPONS = {
  grom:     { name: 'Разрывная пушка «Гром»', dmg: 45, rps: 3,   mag: 8,   res: 56,  rl: 2.6, spread: .03, spd: 780,  life: 1,   wt: .8,  splash: 85 },
  blaster:  { name: 'Бластер «Искра»',        dmg: 12, rps: 14,  mag: 70,  res: 420, rl: 1.7, spread: .07, spd: 1050, life: .7,  wt: 1 },
  ak:       { name: 'Автомат АК',             dmg: 19, rps: 10,  mag: 30,  res: 240, rl: 1.7, spread: .06, spd: 1200, life: .75, wt: 1 },
  carbine:  { name: 'Тактический карабин',    dmg: 17, rps: 11,  mag: 30,  res: 270, rl: 1.2, spread: .025, spd: 1300, life: .75, wt: 1.04 },
  lmg:      { name: 'Пулемёт',                dmg: 17, rps: 13,  mag: 100, res: 300, rl: 3.8, spread: .09, spd: 1200, life: .8,  wt: .86 },
  smg:      { name: 'Пистолет-пулемёт',       dmg: 11, rps: 20,  mag: 45,  res: 360, rl: .8,  spread: .09, spd: 1100, life: .5,  wt: 1.08 },
  uzi:      { name: 'Два узи',                dmg: 7,  rps: 15,  mag: 64,  res: 448, rl: 1.6, spread: .11, spd: 1100, life: .45, wt: 1.04, dual: true },
  shotgun:  { name: 'Дробовик',               dmg: 20, rps: 1.4, mag: 6,   res: 30,  rl: 2.1, spread: .32, spd: 1000, life: .3,  wt: .97, pellets: 9 },
  flame:    { name: 'Огнемёт',                dmg: 7,  rps: 20,  mag: 100, res: 200, rl: 2.4, spread: .14, spd: 520,  life: .5,  wt: .88, pierce: true, size: 12, burn: 2 },
  launcher: { name: 'Гранатомёт',             dmg: 90, rps: 2.5, mag: 1, res: 0, rl: 1, spread: .02, spd: 620,  life: 1.1, wt: .9,  splash: 130, special: true },
  minigun:  { name: 'Миниган',                dmg: 20, rps: 28,  mag: 1, res: 0, rl: 1, spread: .1,  spd: 1300, life: .8,  wt: .7,  special: true },
  flame2:   { name: 'Двойной огнемёт',        dmg: 9,  rps: 20,  mag: 1, res: 0, rl: 1, spread: .2,  spd: 560,  life: .6,  wt: .95, pellets: 2, pierce: true, size: 14, burn: 3, special: true },
  ice:      { name: 'Ледяная пушка',          dmg: 3,  rps: 20,  mag: 1, res: 0, rl: 1, spread: .16, spd: 560,  life: .65, wt: .95, pierce: true, size: 14, cold: .11, special: true },
  // rare - только из волшебного ящика
  rail:     { name: 'Рельсотрон',             dmg: 170, rps: 1.3, mag: 6,  res: 36,  rl: 2.2, spread: 0, spd: 2600, life: .6, wt: .92, pierce: true, size: 7, rare: true },
  nova:     { name: 'Плазмомёт «Нова»',       dmg: 30, rps: 6,   mag: 30,  res: 180, rl: 2,   spread: .05, spd: 820, life: 1,  wt: .95, splash: 70, rare: true },
  rotor:    { name: 'Роторный пулемёт',       dmg: 14, rps: 20,  mag: 160, res: 480, rl: 4.2, spread: .1,  spd: 1250, life: .75, wt: .76, rare: true },
  salute:   { name: 'Четыре фейерверка',      dmg: 14, rps: 1.5, mag: 12,  res: 84,  rl: 2,   spread: 0, spd: 640,  life: 1.05, wt: 1, quad: 8, splash: 62, rare: true },
  // blade - вид удара из MELEE: оружие ближнего боя в руках, патроны не нужны
  sword:    { name: 'Меч',                    blade: 'sword', dmg: 0, rps: 1, mag: 1, res: 0, rl: 1, spread: 0, spd: 1, life: 1, wt: 1 },
  spear:    { name: 'Копьё',                  blade: 'spear', dmg: 0, rps: 1, mag: 1, res: 0, rl: 1, spread: 0, spd: 1, life: 1, wt: 1 },
  pike:     { name: 'Бросок копий',           dmg: 60, rps: 1.4, mag: 1, res: 0, rl: 1, spread: 0, spd: 1050, life: .75, wt: 1, special: true, fixed: true },
  turret:   { name: 'Турель',                 dmg: 24, rps: 13,  mag: 1, res: 0, rl: 1, spread: .05, spd: 1300, life: .8,  wt: 0, special: true, fixed: true },
};
const GUNS = Object.keys(WEAPONS).filter(k => !WEAPONS[k].special && !WEAPONS[k].blade && !WEAPONS[k].rare), RARE = Object.keys(WEAPONS).filter(k => WEAPONS[k].rare), SPECIALS = Object.keys(WEAPONS).filter(k => WEAPONS[k].special && !WEAPONS[k].fixed);
const TURRET_GUN = { w: 'turret', mag: 1, res: 0 };
const NADE = { dmg: 120, splash: 150 }, ROCKET = { dmg: 110, splash: 130 };
// hold сколько секунд держать кнопку, add сколько даёт ящик
export const ITEMS = {
  med:   { name: 'Аптечка',       hold: 2.2, heal: .5,  start: 1, max: 2, add: 1 },
  syr:   { name: 'Шприцы',        hold: .9,  heal: .25, start: 1, max: 4, add: 2 },
  ammo:  { name: 'Патроны',       hold: 1.3, start: 1, max: 3, add: 1 },
  defib: { name: 'Дефибриллятор', hold: 1.8, start: 1, max: 2, add: 1 },
};
export const SLOTS = Object.keys(ITEMS); // ячейки бойца: 0 и 1 оружие, 2-5 предметы по порядку, 6 временное оружие
const TEMP = 6;
// Броня расходуется раньше здоровья: каска обычная, бронежилет повышенная
export const ARMOR = { helm: 40, vest: 100 };
export const MELEE = {
  saw:   { name: 'Цепной клинок',      dmg: 38, range: 66, arc: 1.5, cd: .13 },
  slash: { name: 'Энергетический меч', dmg: 95, range: 96, arc: 2.5, cd: .75 },
  machete: { name: 'Мачете',           dmg: 62, range: 68, arc: 1.8, cd: .42 },
  axe:   { name: 'Пожарный топор',     dmg: 120, range: 66, arc: 1.5, cd: .85 },
  sword: { name: 'Меч',                dmg: 90, range: 86, arc: 2.1, cd: .42 },
  spear: { name: 'Копьё',              dmg: 85, range: 132, arc: .7, cd: .5, push: 200 },
  toy:   { name: 'Молоток-пищалка',    dmg: 75, range: 74, arc: 1.9, cd: .5, push: 560 },
  butt:  { name: 'Приклад',            dmg: 60, range: 56, arc: 1.4, cd: .5, push: 420 },
};
// armor доля проходящего урона; might множитель урона вблизи; shield щит на E; ab способность: t секунд действия, aim - целиться, удерживая Q
export const CLASSES = {
  titan:   { name: 'Титан',       about: 'Медленный, броня держит треть урона, сильный цепной клинок. Q: ракетный удар по области.', hp: 170, spd: 190, armor: .67, gun: 'grom', melee: 'saw', ab: { name: 'Ракетный удар', t: 4, aim: true } },
  phantom: { name: 'Фантом',      about: 'Нанокостюм, скорострельный бластер, меч. Q: купол, под которым отряд неуязвим.',   hp: 100, spd: 220, gun: 'blaster', melee: 'slash', ab: { name: 'Купол', t: 8 } },
  spec:    { name: 'Спецназовец', about: 'Автомат АК, пожарный топор. Q: дымовая граната, враги в дыму слепнут.',          hp: 120, spd: 220, gun: 'ak',      melee: 'axe', ab: { name: 'Дымовая граната', t: 1, aim: true } },
  shooter: { name: 'Стрелок',     about: 'Точный карабин, мачете. Q: лечит отряд рядом. E: даёт ему патроны.', hp: 105, spd: 232, gun: 'carbine', melee: 'machete', ab: { name: 'Лечение / патроны', t: 8 } },
  gunner:  { name: 'Пулемётчик',  about: 'Большая лента, приклад отбрасывает. Q: огонь без перезарядки и расхода патронов.', hp: 135, spd: 215, gun: 'lmg',     melee: 'butt', ab: { name: 'Шквал', t: 8 } },
  spartan: { name: 'Спартанец',   about: 'Меч и копьё, лучший урон вблизи. E: щит. G: град стрел вместо гранат. Q: шеренга бросает копья.', hp: 150, spd: 228, might: 1.5, shield: true, gun: 'sword', gun2: 'spear', melee: 'sword', ab: { name: 'Бросок копий', t: 6, aim: true } },
  jugg:    { name: 'Волнолом',    about: 'Самая толстая броня и роторный пулемёт, но медленный. Q: 8 секунд почти неуязвим и стреляет без перезарядки.', hp: 220, spd: 178, armor: .6, gun: 'rotor', melee: 'butt', ab: { name: 'Напролом', t: 8 } },
  jester:  { name: 'Шут',         about: 'Бьёт игрушечным молотком, пускает волной по 4 фейерверка. Q: взрывное пианино, а отряд лечится от скримера.', hp: 112, spd: 228, gun: 'salute', melee: 'toy', ab: { name: 'Мега-шутка: пианино', t: 2, aim: true } },
};
// heavy не отлетает от ударов, его здоровье растёт с числом бойцов; big крупный, ломится через мешки; boss не замерзает целиком
// armor доля урона от пуль; fan углы плевков; brood кого зовёт; boom радиус взрыва при гибели; rush скорость рывка; slam удар по земле
const ring = n => Array.from({ length: n }, (_, i) => i * 6.283 / n);
export const ENEMIES = {
  walker:  { hp: 60,   spd: 72,  dmg: 12, r: 16, cd: .9, red: 1 },
  runner:  { hp: 42,   spd: 160, dmg: 8,  r: 14, cd: .7, red: 1 },
  skitter: { hp: 48,   spd: 185, dmg: 9,  r: 16, cd: .7 },
  spitter: { hp: 80,   spd: 90,  dmg: 14, r: 19, cd: 1.9, range: 400, ch: 2 },
  armored: { hp: 95,   spd: 66,  dmg: 15, r: 17, cd: .9, red: 1, armor: .45, ch: 2 },
  spewer:  { hp: 90,   spd: 74,  dmg: 12, r: 18, cd: 2.6, range: 360, red: 1, fan: [-.22, 0, .22], ch: 2 },
  boomer:  { hp: 75,   spd: 104, dmg: 38, r: 20, cd: 1, red: 1, boom: 115, ch: 2 },
  tank:    { hp: 480,  spd: 64,  dmg: 34, r: 30, cd: 1.3, red: 1, heavy: 1, big: 1, rush: 420, ch: 5 },
  queen:   { name: 'Матка', hp: 1500, spd: 78,  dmg: 32, r: 44, cd: 1.6, range: 520, ch: 8, heavy: 1, big: 1, boss: 1, fan: [-.4, -.2, 0, .2, .4], brood: ['skitter'] },
  butcher: { name: 'Мясник', hp: 1500, spd: 112, dmg: 42, r: 36, cd: .9, red: 1, ch: 8, heavy: 1, big: 1, boss: 1, rush: 640 },
  colossus: { name: 'Колосс', hp: 2100, spd: 58, dmg: 40, r: 44, cd: 1.5, red: 1, ch: 10, heavy: 1, big: 1, boss: 1, slam: { r: 230, dmg: 48, cd: 5 }, brood: ['armored', 'walker'] },
  plague:  { name: 'Чумной', hp: 1600, spd: 70, dmg: 26, r: 40, cd: 2.4, red: 1, range: 560, ch: 8, heavy: 1, big: 1, boss: 1, fan: ring(14), brood: ['boomer', 'spewer'] },
  // fire: огонь накрывает большую площадь вокруг цели; portal: призванные выходят из порталов
  dragon:  { name: 'Дракон', hp: 2300, spd: 60, dmg: 44, r: 56, cd: 3.4, range: 640, ch: 12, heavy: 1, big: 1, boss: 1, fire: 1, fan: [-.42, -.28, -.14, 0, .14, .28, .42], brood: ['drakling'] },
  drakling: { hp: 44,  spd: 150, dmg: 8,  r: 14, cd: 2.2, range: 280 },
  summoner: { name: 'Призыватель', hp: 600, spd: 66, dmg: 22, r: 20, cd: 5, range: 620, ch: 9, heavy: 1, big: 1, boss: 1, portal: 1, fan: [-.16, 0, .16], brood: ['knight', 'spider', 'spider'] },
  knight:  { hp: 150,  spd: 80,  dmg: 17, r: 18, cd: .9, armor: .6 },
  spider:  { hp: 44,   spd: 168, dmg: 9,  r: 14, cd: .8 },
  nest:    { hp: 700,  spd: 0,   dmg: 0,  r: 34, cd: 4.5, ch: 4, heavy: 1 },
  cocoon:  { hp: 450,  spd: 0,   dmg: 0,  r: 30, cd: 6, ch: 3, heavy: 1 },
};

// [x, y, ширина, высота]; вторая половина карты - поворот первой на 180°, чтобы команды были в равных условиях
const mirror = a => a.concat(a.map(([x, y, w, h]) => [W - x - w, H - y - h, w, h]));
const build = (tall, low, center) => [
  ...mirror(tall).map(([x, y, w, h]) => ({ x, y, w, h, tall: true })),
  ...mirror(low).concat([center]).map(([x, y, w, h]) => ({ x, y, w, h, tall: false })),
];
const port = build(
  [[860, 600, 60, 300], [1100, 540, 280, 60], [1180, 900, 200, 120], [860, 1400, 60, 300], [1160, 1580, 280, 60], [1580, 720, 60, 200],
    [160, 420, 60, 260], [220, 1560, 300, 60], [420, 140, 60, 260], [900, 120, 260, 60], [1500, 160, 200, 110], [1900, 60, 60, 240],
    [1250, 1900, 60, 240], [500, 1900, 300, 60], [500, 760, 60, 220]],
  [[1000, 1080, 30, 120], [1320, 1200, 120, 30], [1060, 1300, 90, 30], [1510, 1080, 30, 120], [1400, 740, 90, 30], [760, 1100, 30, 100], [1500, 1520, 30, 90],
    [330, 1080, 30, 120], [300, 860, 90, 30], [700, 480, 90, 30], [1350, 330, 30, 90], [300, 1800, 30, 90], [900, 1800, 100, 30], [1600, 1850, 100, 30], [620, 1250, 90, 30]],
  [1650, 1110, 100, 60]);
const lab = build(
  [[900, 640, 400, 50], [900, 690, 50, 250], [900, 1340, 50, 250], [900, 1590, 400, 50], [1250, 940, 50, 400], [1500, 340, 50, 350], [1500, 890, 50, 180],
    [400, 300, 50, 350], [450, 300, 450, 50], [400, 1600, 50, 350], [450, 1900, 350, 50], [1100, 120, 50, 330], [1700, 0, 50, 220], [550, 900, 50, 450], [1150, 1850, 50, 260]],
  [[1060, 1120, 100, 30], [1400, 760, 30, 100], [1380, 1460, 100, 30], [700, 1120, 30, 100], [1060, 820, 90, 30], [1620, 540, 100, 30],
    [300, 1080, 30, 120], [600, 480, 100, 30], [1250, 480, 90, 30], [650, 1750, 100, 30], [1400, 1980, 100, 30], [1000, 1780, 30, 100]],
  [1640, 1110, 120, 60]);
// База для «Прорыва»: 8 секций змейкой (верхний ряд слева направо, нижний обратно), между ними двери
const rect = tall => ([x, y, w, h]) => ({ x, y, w, h, tall });
const base = [
  ...[[830, 0, 40, 860], [830, 1060, 40, 80], [1680, 0, 40, 80], [1680, 280, 40, 860], [2530, 0, 40, 860], [2530, 1060, 40, 80],
    [0, 1120, 3130, 40], [3330, 1120, 70, 40], [2530, 1140, 40, 860], [2530, 2200, 40, 80], [1680, 1140, 40, 90], [1680, 1430, 40, 850], [830, 1140, 40, 860], [830, 2200, 40, 80],
    [0, 370, 560, 40], [270, 740, 560, 40], [870, 740, 550, 40], [1130, 370, 550, 40], [1720, 370, 560, 40], [1970, 740, 560, 40], [2960, 500, 40, 620],
    [2830, 1510, 570, 40], [2570, 1880, 560, 40], [1970, 1880, 560, 40], [1720, 1510, 560, 40], [1110, 1510, 570, 40], [870, 1880, 560, 40],
    [200, 1420, 120, 120], [500, 1420, 120, 120], [200, 1850, 120, 120], [500, 1850, 120, 120]].map(rect(true)),
  ...[[400, 150, 30, 100], [380, 560, 100, 30], [250, 930, 30, 100], [1250, 900, 30, 100], [1200, 560, 100, 30], [1300, 170, 30, 100], [2100, 150, 30, 100], [2080, 560, 100, 30], [2200, 920, 30, 100],
    [2720, 620, 100, 30], [2930, 300, 100, 30], [3130, 620, 100, 30], [2850, 1280, 30, 100], [2950, 1700, 100, 30], [2850, 2050, 30, 100],
    [2150, 2040, 30, 100], [2080, 1700, 100, 30], [2150, 1290, 30, 100], [1250, 1290, 30, 100], [1230, 1700, 100, 30], [1250, 2040, 30, 100], [390, 1680, 60, 30]].map(rect(false)),
];
// in - где вход; dark - темно до ремонта; n - во сколько раз больше врагов
export const SECTORS = [
  { x: 0,    y: 0,    in: [180, 180] },
  { x: 870,  y: 0,    in: [940, 960], levers: [[930, 640], [1610, 640]] },
  { x: 1720, y: 0,    in: [1790, 180], dark: 1, gens: [[1850, 930]] },
  { x: 2570, y: 0,    in: [2640, 960], turrets: [[2980, 420]], n: 1.6 },
  { x: 2570, y: 1160, in: [3230, 1230], nests: [[2680, 1700], [3250, 2100]], n: .6 },
  { x: 1720, y: 1160, in: [2460, 2100], dark: 1, gens: [[1820, 1950], [2430, 1680]] },
  { x: 870,  y: 1160, in: [1610, 1330], turrets: [[1270, 1610], [1550, 2080]], levers: [[1610, 1720], [930, 1320]], n: 1.9 },
  { x: 0,    y: 1160, in: [760, 2100], turrets: [[410, 2150]], queen: 1 },
].map(s => ({ w: s.x === 870 || s.x === 1720 ? 810 : 830, h: 1120, ...s }));
const doors = [[830, 860, 40, 200], [1680, 80, 40, 200], [2530, 860, 40, 200], [3130, 1120, 200, 40], [2530, 2000, 40, 200], [1680, 1230, 40, 200], [830, 2000, 40, 200]].map(d => ({ ...rect(true)(d), door: true }));
// «Два ключа»: два коридора по три комнаты, справа общий зал. Нижний коридор - отражение верхнего
const both = (tall, a) => a.flatMap(([x, y, w, h]) => [[x, y, w, h], [x, H - y - h, w, h]]).map(rect(tall));
const twin = [rect(true)([0, 1120, 2160, 40]),
  ...both(true, [[680, 0, 40, 460], [680, 660, 40, 460], [1400, 0, 40, 160], [1400, 360, 40, 760], [2120, 0, 40, 700], [2120, 900, 40, 220],
    [200, 320, 300, 40], [200, 760, 300, 40], [880, 420, 40, 380], [1140, 200, 40, 380], [1580, 520, 340, 40], [1720, 180, 40, 200], [2520, 460, 60, 260], [2900, 800, 260, 50]]),
  ...both(false, [[330, 540, 100, 30], [1010, 900, 100, 30], [1010, 460, 30, 100], [1720, 820, 100, 30], [2340, 960, 30, 100], [2700, 1000, 100, 30], [3050, 400, 100, 30]])];
// Двери по порядку: номер = комната * 2 + коридор
const twinDoors = both(true, [[680, 460, 40, 200], [1400, 160, 40, 200], [2120, 700, 40, 200]]).map(d => ({ ...d, door: true }));
const LEVERS = [[600, 980], [1320, 980], [2040, 980]], HALL = { x: 2160, y: 0, w: 1240, h: 2280 };
const cell = (col, side) => ({ x: col * 720, y: side * 1160, w: 680, h: 1120 });
export const MAPS = {
  port: { name: 'Грузовой порт', walls: port },
  lab:  { name: 'Тёмный сектор', walls: lab },
  base: { name: 'Коридоры базы', walls: base, doors },
  twin: { name: 'Два коридора', walls: twin, doors: twinDoors },
};
// Стены карты вместе с закрытыми дверями; open - открытые двери, по биту на каждую
const wallCache = {};
export const wallsOf = (map, open) => wallCache[map + open] ??= MAPS[map].walls.concat((MAPS[map].doors || []).filter((d, i) => !(open >> i & 1)));
export const inside = (o, a, m = PR) => o.x > a.x + m && o.y > a.y + m && o.x < a.x + a.w - m && o.y < a.y + a.h - m;
// Шприцы попадаются часто, аптечка редко
const CRATES = ['gun', 'gun', 'gun', 'med', 'syr', 'syr', 'syr', 'ammo', 'ammo', 'ammo', 'ammo', 'nade', 'nade', 'smoke', 'helm', 'helm', 'vest', 'special', 'defib'], SECTOR_CRATES = ['gun', 'med', 'syr', 'syr', 'ammo', 'ammo', 'nade', 'smoke', 'helm', 'vest', 'special', 'defib'];
const SPAWNS = [.02, .2, .4, .6, .8, .98].flatMap(k => [[k * W, 60], [k * W, H - 60]]).concat([.25, .5, .75].flatMap(k => [[60, k * H], [W - 60, k * H]]));

// То, что бывает только в отдельных миссиях
const fresh = () => ({ levers: [], pull: 0, cells: [], lift: null, cart: null, blocks: [], npcs: [], ship: null, saved: 0, graves: [], regrow: 0, clock: 0, total: 0, zones: [], siege: false, point: null });
const BOSSES = Object.keys(ENEMIES).filter(k => ENEMIES[k].boss);
// Кто выходит на особых волнах «Орды»
const WAVE_BOSS = { 3: ['summoner'], 5: ['dragon'], 7: ['butcher'], 8: ['queen'], 9: ['tank', 'tank'], 10: ['colossus'], 13: ['plague'], 15: ['dragon', 'summoner'] };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), a100 = v => Math.round(v * 100) / 100;
const angDiff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

// Доля пути 0..1, где отрезок входит в прямоугольник (расширенный на g), или -1
export function segRect(x1, y1, x2, y2, b, g = 0) {
  let t0 = 0, t1 = 1;
  for (const [p, d, lo, hi] of [[x1, x2 - x1, b.x - g, b.x + b.w + g], [y1, y2 - y1, b.y - g, b.y + b.h + g]]) {
    if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) return -1; continue; }
    const a = (lo - p) / d, c = (hi - p) / d;
    t0 = Math.max(t0, Math.min(a, c)); t1 = Math.min(t1, Math.max(a, c));
    if (t0 > t1) return -1;
  }
  return t0;
}
function segCircle(x1, y1, x2, y2, cx, cy, r) {
  const dx = x2 - x1, dy = y2 - y1, fx = x1 - cx, fy = y1 - cy;
  const c = fx * fx + fy * fy - r * r;
  if (c <= 0) return 0;
  const a = dx * dx + dy * dy, b = fx * dx + fy * dy, q = b * b - a * c;
  if (q < 0 || a === 0) return -1;
  const t = (-b - Math.sqrt(q)) / a;
  return t >= 0 && t <= 1 ? t : -1;
}
export const sees = (walls, x1, y1, x2, y2) => !walls.some(b => b.tall && segRect(x1, y1, x2, y2, b) >= 0);

export function collide(o, r, walls) {
  for (const b of walls) {
    const nx = clamp(o.x, b.x, b.x + b.w), ny = clamp(o.y, b.y, b.y + b.h);
    const dx = o.x - nx, dy = o.y - ny, d = Math.hypot(dx, dy);
    if (d >= r) continue;
    if (d > 0) { o.x = nx + dx / d * r; o.y = ny + dy / d * r; continue; }
    const l = o.x - b.x, R = b.x + b.w - o.x, t = o.y - b.y, B = b.y + b.h - o.y, m = Math.min(l, R, t, B);
    if (m === l) o.x = b.x - r; else if (m === R) o.x = b.x + b.w + r; else if (m === t) o.y = b.y - r; else o.y = b.y + b.h + r;
  }
  o.x = clamp(o.x, r, W - r); o.y = clamp(o.y, r, H - r);
}
// Высота (3D): стены, мешки, ствол бойца, рост врагов. Боец с p.h выше ступни мешков по ним ходит
// Присед: ниже ростом и медленнее, мешки прикрывают. Бег: быстрее, тратит выносливость (секунды), стрелять на бегу нельзя
export const CROUCH = .52, SPRINT = 1.5, STAMINA = 5, SQUAT_H = 24;
export const TALL_H = 104, LOW_H = 36, EYE_H = 55, STEP_H = 26, HOP = 232, FALL = 620;
export const TALLNESS = { dragon: 205, colossus: 180, plague: 156, butcher: 144, tank: 130, queen: 105, summoner: 88, nest: 72, cocoon: 64, skitter: 38, spitter: 52, spider: 34, knight: 88, drakling: 118 };
export const tallOf = t => TALLNESS[t] || 72;
export const solids = (walls, h) => h > STEP_H ? walls.filter(b => b.tall) : walls;
export const groundAt = (walls, x, y, h) => h > STEP_H && walls.some(b => !b.tall && x > b.x - 8 && y > b.y - 8 && x < b.x + b.w + 8 && y < b.y + b.h + 8) ? LOW_H : 0;
export function movePlayer(p, mx, my, cls, mul, walls, dt) {
  const l = Math.max(1, Math.hypot(mx, my)), s = CLASSES[cls].spd * mul * dt;
  p.x += mx / l * s; p.y += my / l * s;
  collide(p, PR, solids(walls, p.h || 0));
}

// Куда упадёт граната: не дальше броска и не сквозь высокую стену
export function nadeTarget(walls, x, y, tx, ty) {
  const d = Math.hypot(tx - x, ty - y), k = Math.min(1, 560 / (d || 1));
  let X = x + (tx - x) * k, Y = y + (ty - y) * k, t = 1;
  for (const b of walls) if (b.tall) { const q = segRect(x, y, X, Y, b, 8); if (q >= 0 && q < t) t = q; }
  return { x: clamp(x + (X - x) * t, 5, W - 5), y: clamp(y + (Y - y) * t, 5, H - 5) };
}

// Ракеты падают с неба, стены не мешают
export function strikeTarget(x, y, tx, ty) {
  const k = Math.min(1, 800 / (Math.hypot(tx - x, ty - y) || 1));
  return { x: clamp(x + (tx - x) * k, 5, W - 5), y: clamp(y + (ty - y) * k, 5, H - 5) };
}

// Поле расстояний до ближайшего живого бойца: по нему орда обходит стены
const G = 40, GW = W / G, GH = H / G;
export class Flow {
  constructor(walls, gap) {
    this.blocked = Array.from({ length: GW * GH }, (_, i) => {
      const x = (i % GW + .5) * G, y = ((i / GW | 0) + .5) * G;
      return walls.some(b => segRect(x, y, x, y, b, gap) >= 0);
    });
  }
  update(targets) {
    const d = this.d = new Float64Array(GW * GH).fill(Infinity), q = [];
    for (const t of targets) { const i = (t.y / G | 0) * GW + (t.x / G | 0); d[i] = 0; q.push(i); }
    for (let n = 0; n < q.length; n++) {
      const i = q[n], x = i % GW, y = i / GW | 0;
      if (this.blocked[i] && d[i] > 0) continue;
      for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const X = x + ax, Y = y + ay, j = Y * GW + X;
        if (X >= 0 && Y >= 0 && X < GW && Y < GH && d[j] === Infinity) { d[j] = d[i] + 1; q.push(j); }
      }
    }
  }
  dir(x, y) {
    const cx = clamp(x / G | 0, 0, GW - 1), cy = clamp(y / G | 0, 0, GH - 1);
    const free = (X, Y) => X >= 0 && Y >= 0 && X < GW && Y < GH && !this.blocked[Y * GW + X];
    let best = this.d[cy * GW + cx], bx = cx, by = cy;
    for (let ay = -1; ay <= 1; ay++) for (let ax = -1; ax <= 1; ax++) {
      const X = cx + ax, Y = cy + ay;
      if (!free(X, Y) || (ax && ay && !(free(cx, Y) && free(X, cy)))) continue;
      if (this.d[Y * GW + X] < best) { best = this.d[Y * GW + X]; bx = X; by = Y; }
    }
    return Math.atan2((by + .5) * G - y, (bx + .5) * G - x);
  }
}

export class Room {
  constructor(mode, map, night = false, rand = Math.random, level = 0) {
    Object.assign(this, { mission: mode, level, lv: LEVELS[level], box: null, mode: mode === 'pvp' ? 'pvp' : 'pve', map, night0: night, night: night || mode === 'power', rand, crates: [], ...fresh(), open: 0, sect: 0, area: { x: 0, y: 0, w: W, h: H }, turrets: [], gens: [], core: null, smokes: [], strikes: [], rains: [], moving: false, wait: 0, final: false, noteT: 0, paused: false, owner: undefined, players: new Map(), enemies: [], bullets: [], nades: [], ev: [],
      phase: 'lobby', wave: 0, score: [0, 0], timer: 0, queue: [], spawnT: 0, flowT: 0, nid: 1, rosterDirty: true, msg: '', miracle: null, mirT: 0 });
    this.home = mode === 'convoy' || mode === 'caravan' || mode === 'evac' ? { x: 220, y: H / 2 } : { x: W / 2, y: H / 2 - 100 }; // место высадки
    if (this.mission === 'sector') this.area = SECTORS[0];
    this.door(0);
    this.fillCrates();
  }
  door(open) {
    this.open = open;
    this.walls = wallsOf(this.map, open);
    this.flow = new Flow(this.walls, 18);
    this.flowBig = new Flow(this.walls.filter(b => b.tall), 40); // матка крупная и ломится через мешки
    this.flowT = 0;
  }
  pick(a) { return a[this.rand() * a.length | 0]; }
  // Случайное свободное место, по возможности не рядом с другими ящиками
  spot() {
    let x, y;
    for (let i = 0; i < 200; i++) {
      x = this.area.x + 70 + this.rand() * (this.area.w - 140); y = this.area.y + 70 + this.rand() * (this.area.h - 140);
      if (!this.walls.some(b => segRect(x, y, x, y, b, 34) >= 0) && (i > 100 || this.crates.every(c => Math.hypot(c.x - x, c.y - y) > 260))) break;
    }
    return { x: Math.round(x), y: Math.round(y) };
  }
  fillCrates() {
    this.crates = this.crates.filter(c => c.k === 'drop'); // брошенное оружие остаётся лежать
    (this.mission === 'sector' ? SECTOR_CRATES : CRATES).forEach((k, id) => { if (k !== 'defib' || this.mode === 'pve') this.crates.push({ id, k, t: 0, ...this.spot(), w: this.loot(k) }); });
    this.placeNv();
    if (!this.box?.spin) this.box = { ...this.spot(), spin: 0, t: 0 }; // каждую волну на новом месте
  }
  // Очки ночного видения лежат на карте только ночью
  placeNv() {
    this.crates = this.crates.filter(c => c.k !== 'nv');
    if (this.night) for (const id of [97, 98]) this.crates.push({ id, k: 'nv', t: 0, ...this.spot(), w: '' });
  }
  toggleNight(id) {
    if (this.mission === 'sector' || this.mission === 'power') return 'В этой миссии свет зависит от питания';
    if (this.mode === 'pvp' && this.phase === 'play') return 'В PvP менять день и ночь можно только до боя';
    this.setNight(!this.night);
    this.ev.push(['t', `${this.players.get(id).name} включает ${this.night ? 'ночь' : 'день'}`]);
    return '';
  }
  setNight(on) { this.night = on; this.placeNv(); }
  loot(k) { return k === 'gun' ? this.pick(GUNS) : k === 'special' ? this.pick(SPECIALS) : ''; }
  join(id, name, cls) {
    if (this.players.size >= MAX_PLAYERS) return false;
    const n = [0, 0], names = new Set();
    for (const p of this.players.values()) { n[p.team]++; names.add(p.name); }
    let nick = name;
    for (let i = 2; names.has(nick); i++) nick = `${name} ${i}`;
    const p = { id, name: nick, cls, team: this.mode === 'pvp' && n[0] > n[1] ? 1 : 0, k: 0, d: 0, fc: 0, path: [], bud: 0, pe: 0, pu: 0, ch: 0,
      h: 0, in: { mx: 0, my: 0, ang: 0, pt: null, f: 0, a: 0, m: 0, r: 0, e: 0, s: 0, x: 0, g: 0, gx: 0, gy: 0, q: 0, qx: 0, qy: 0, u: 0, l: 1 } };
    this.players.set(id, p);
    this.owner ??= id;
    this.spawn(p);
    this.rosterDirty = true;
    return true;
  }
  leave(id) {
    const p = this.players.get(id); if (p) this.putDown(p);
    this.players.delete(id); this.rosterDirty = true;
    if (this.owner === id) this.owner = this.players.keys().next().value; // комната переходит к следующему
    if (!this.players.size) this.paused = false;
  }
  togglePause(id) {
    if (id !== this.owner) return 'Паузу ставит только создатель комнаты';
    if (!this.paused && this.phase === 'lobby') return 'Бой ещё не начался';
    this.paused = !this.paused;
    return '';
  }
  spawn(p) {
    const c = CLASSES[p.cls];
    Object.assign(p, { hp: c.hp, st: 0, h: 0, stam: STAMINA, tired: false, cr: false, run: false, sel: 0, cd: 0, rl: 0, mcd: 0, mt: 0, t: 0, rev: 0, inv: 1.5, use: 0, mul: 1, burn: 0, bt: 0, cold: 0, ncd: 0, sp: null, nv: 0, ab: 0, tur: null, fix: 0, carry: null, ar: 0, guard: false, vt: 0,
      slots: [c.gun, c.gun2].filter(Boolean).map(this.gun), nades: 2, smk: 1, it: Object.fromEntries(SLOTS.map(k => [k, k === 'defib' && this.mode === 'pvp' ? 0 : ITEMS[k].start])) });
    if (this.mode === 'pvp') { p.x = p.team ? W - 100 : 100; p.y = H / 2 - 150 + this.rand() * 300; }
    else if (this.mission === 'sector') { const [x, y] = SECTORS[this.sect].in; p.x = x - 30 + this.rand() * 60; p.y = y - 30 + this.rand() * 60; } // опоздавший попадает к отряду
    else if (this.mission === 'keys') { // поровну в оба коридора
      const n = [0, 0]; for (const o of this.players.values()) if (o !== p) n[o.y < H / 2 ? 0 : 1]++;
      p.x = 80 + this.rand() * 200; p.y = n[0] > n[1] ? H - 120 : 120;
    } else { p.x = this.home.x - 100 + this.rand() * 200; p.y = this.home.y; }
  }
  gun(w) { return { w, mag: WEAPONS[w].mag, res: WEAPONS[w].res }; }
  held(p) { return p.tur ? TURRET_GUN : p.sel < 2 ? p.slots[p.sel] : p.sel === TEMP ? p.sp : null; }
  input(id, m) {
    const p = this.players.get(id);
    if (!p || this.paused) return;
    const num = (v, a, b) => Number.isFinite(v) ? clamp(v, a, b) : 0, o = p.in;
    p.in = { mx: num(m.mx, -1, 1), my: num(m.my, -1, 1), ang: num(m.ang, -7, 7), f: !!m.f, a: !!m.a, m: !!m.m, r: !!m.r, e: !!m.e, l: !!m.l,
      s: num(m.s, 0, 7) | 0 || o.s, x: o.x || !!m.drop, g: o.g || (m.g === 2 ? 2 : m.g ? 1 : 0), pos: Number.isFinite(m.x), gx: m.g ? num(m.gx, 0, W) : o.gx, gy: m.g ? num(m.gy, 0, H) : o.gy,
      q: o.q || !!m.q, qx: m.q ? num(m.qx, 0, W) : o.qx, qy: m.q ? num(m.qy, 0, H) : o.qy, u: !!m.u, b: !!m.b, c: !!m.c, run: !!m.run, pt: Number.isFinite(m.pt) ? clamp(m.pt, -1.5, 1.5) : null };
    // Браузер присылает свой путь, сервер проходит его с проверкой скорости и стен (follow)
    if (p.in.pos && !p.st && !p.tur && m.fc === p.fc) p.path.push({ x: num(m.x, 0, W), y: num(m.y, 0, H), h: num(m.h, 0, LOW_H + 46) });
  }
  start() {
    if (this.phase !== 'lobby') return '';
    if (this.mode === 'pvp' && this.players.size < 2) return 'Для PvP нужно хотя бы 2 игрока';
    this.clear(); this.score = [0, 0]; this.msg = '';
    if (this.mission === 'sector') this.area = SECTORS[0];
    this.fillCrates();
    for (const p of this.players.values()) { p.k = p.d = p.ch = 0; this.spawn(p); }
    this.rosterDirty = true;
    if (this.mode === 'pvp') { this.phase = 'play'; this.mirT = 30; }
    else if (this.mission === 'pve' || this.mission === 'defend') { this.phase = 'break'; this.wave = 1; this.timer = 4; }
    else { this.phase = 'play'; this.wave = 1; this.mirT = 20; }
    this.setup();
    return '';
  }
  clear() {
    Object.assign(this, fresh(), { enemies: [], bullets: [], nades: [], queue: [], turrets: [], gens: [], smokes: [], strikes: [], rains: [], core: null, miracle: null, mirT: 0, sect: 0, moving: false, wait: 0, final: false });
    for (const p of this.players.values()) p.tur = p.carry = null;
    if (this.open) this.door(0);
    if (this.mission === 'power') this.setNight(true);
    if (this.mission === 'sector') { this.area = SECTORS[0]; this.setNight(this.night0); }
  }
  note(text) { this.msg = text; this.noteT = 5; }
  end(msg) { this.phase = 'end'; this.timer = 8; this.msg = msg; this.queue = []; this.noteT = 0; }

  step(dt) {
    if (this.paused) return;
    this.timer = Math.max(0, this.timer - dt);
    if (this.noteT > 0 && (this.noteT -= dt) <= 0) this.msg = '';
    for (const p of this.players.values()) this.stepPlayer(p, dt);
    this.stepEnemies(dt);
    this.stepBullets(dt);
    this.nades = this.nades.filter(n => {
      if ((n.t -= dt) > 0) return true;
      if (n.smoke) { this.smokes.push({ x: n.x, y: n.y, t: n.r === PUFF ? 6 : 9, r: n.r, team: n.owner.team }); return false; }
      const w = n.w || NADE;
      this.ev.push(['h', 0, n.x | 0, n.y | 0, 3, w.splash]);
      this.explode(n.x, n.y, { w, owner: n.owner }, null);
      return false;
    });
    this.stepRains(dt);
    this.smokes = this.smokes.filter(s => (s.t -= dt) > 0);
    this.strikes = this.strikes.filter(s => {
      if ((s.t -= dt) > 0) return true;
      const a = this.rand() * 6.283, d = Math.sqrt(this.rand()) * STRIKE, x = clamp(s.x + Math.cos(a) * d, 5, W - 5), y = clamp(s.y + Math.sin(a) * d, 5, H - 5);
      this.nades.push({ x, y, t: .5, w: ROCKET, owner: s.owner });
      this.ev.push(['w', x | 0, y | 0, .5]);
      s.t = .25;
      return --s.n > 0;
    });
    for (const c of this.crates) if (c.t > 0 && (c.t -= dt) <= 0) Object.assign(c, this.spot(), { t: 0, w: this.loot(c.k) });
    this.stepMiracle(dt);
    this.stepBox(dt);
    this.zones = this.zones.filter(z => (z.t -= dt) > 0 || this.blast(z.x, z.y, z.r, z.dmg));
    if (this.phase === 'end' && !this.timer) {
      this.phase = 'lobby'; this.msg = ''; this.clear(); this.fillCrates();
      for (const p of this.players.values()) this.spawn(p);
    } else if (this.mode === 'pve') this.stepMission(dt);
  }
  // Волшебный ящик: E, полторы секунды прокрутки, случайное оружие падает рядом, потом 20 секунд отдыха
  openBox(p) {
    const b = this.box;
    if (!b || b.spin || b.t || dist(b, p) > 70) return false;
    b.spin = 1.5; this.ev.push(['u', p.id, 'box']);
    return true;
  }
  stepBox(dt) {
    const b = this.box;
    if (!b) return;
    b.t = Math.max(0, b.t - dt);
    if (!b.spin || (b.spin = Math.max(0, b.spin - dt))) return;
    const w = this.pick([...GUNS, ...SPECIALS, ...RARE, ...RARE, ...RARE]);
    b.t = 20;
    this.drop(WEAPONS[w].special ? { ...this.gun(w), t: SPECIAL_TIME } : this.gun(w), b.x, b.y + 48);
    this.ev.push(['t', `Волшебный ящик: ${WEAPONS[w].name}`]);
  }
  // Удар по площади от врагов: бойцы, выжившие, реактор и платформа
  blast(x, y, r, dmg) {
    this.ev.push(['h', 0, x | 0, y | 0, 3, r]);
    for (const o of [...this.players.values(), ...this.npcs, ...this.hubs()]) if (dist(o, { x, y }) < r + PR && sees(this.walls, x, y, o.x, o.y)) this.hurtPlayer(o, dmg, null, { x, y });
  }
  // То, что рой ломает: реактор и платформа
  hubs() { return [this.core, this.cart].filter(Boolean); }
  // Чудо-перк: раз за волну (в PvP раз в минуту), лечит и снаряжает всю команду подобравшего
  stepMiracle(dt) {
    if (this.phase === 'play' && this.mirT > 0 && (this.mirT -= dt) <= 0) {
      this.miracle = { ...this.spot(), t: 30 };
      if (this.mode === 'pvp') this.mirT = 60;
      this.ev.push(['t', 'На карте чудо-перк, успейте забрать'], ['u', 0, 'miracle']);
    }
    const m = this.miracle;
    if (!m) return;
    if ((m.t -= dt) <= 0) { this.miracle = null; return; }
    const by = [...this.players.values()].find(p => p.st === 0 && Math.hypot(p.x - m.x, p.y - m.y) < 46);
    if (!by) return;
    this.miracle = null;
    for (const p of this.players.values()) {
      if (p.team !== by.team || p.st === 2) continue;
      if (p.st === 1) this.raise(p, 1);
      p.hp = CLASSES[p.cls].hp; p.nades = MAX_NADES; p.smk = MAX_SMOKES; p.rl = 0;
      p.slots = p.slots.map(g => this.gun(g.w));
    }
    this.ev.push(['t', `${by.name}: полное здоровье и патроны всей команде`], ['u', by.id, 'miracle']);
  }
  /* ---------- миссии ---------- */
  // Свободное место рядом с точкой, для турелей и щитов
  nearby(o, r) {
    for (let i = 0; i < 24; i++) {
      const a = i * 2.4, x = o.x + Math.cos(a) * r, y = o.y + Math.sin(a) * r;
      if (x > 60 && y > 60 && x < W - 60 && y < H - 60 && !this.walls.some(b => segRect(x, y, x, y, b, 34) >= 0) && sees(this.walls, o.x, o.y, x, y)) return { x: x | 0, y: y | 0 };
    }
    return this.spot();
  }
  // n мест подальше друг от друга и от места высадки
  apart(n) {
    const list = [];
    while (list.length < n) {
      let best, far = -1;
      for (let i = 0; i < 25; i++) { const s = this.spot(), d = Math.min(...[this.home, ...list].map(q => dist(q, s))); if (d > far) { far = d; best = s; } }
      list.push(best);
    }
    return list;
  }
  addTurret({ x, y }) { this.turrets.push({ x, y, hp: 700, max: 700, ang: -1.57, fix: 0 }); }
  setup() {
    if (this.mission === 'defend') {
      const max = 2000 + 500 * this.players.size;
      this.core = { x: W / 2, y: 1000, hp: max, max };
      for (const [x, y] of [[W / 2 - 230, 960], [W / 2 + 230, 960], [W / 2, 780]]) this.addTurret(this.nearby({ x, y }, 10));
      this.note('Не дайте рою разрушить реактор. F: турель или ремонт');
    } else if (this.mission === 'power') {
      this.gens = this.apart(3).map(s => ({ ...s, v: 0 }));
      for (const g of this.gens.slice(0, 2)) this.addTurret(this.nearby(g, 130));
      this.note('Питания нет. Почините три щита: держите F рядом');
    } else if (this.mission === 'nests') {
      for (const s of this.apart(5)) this.addEnemy('nest', s.x, s.y);
      this.addTurret(this.nearby({ x: W / 2, y: 1000 }, 150));
      this.note('Найдите и уничтожьте все гнёзда');
    } else if (this.mission === 'sector') { this.fillSector(0); this.note('Зачистите секцию, чтобы открыть дверь'); }
    else if (this.mission === 'cargo') {
      this.total = this.players.size > 1 ? 4 : 3;
      this.cells = this.apart(this.total).map(s => ({ ...s, by: null }));
      this.lift = this.nearby({ x: W / 2, y: 1000 }, 10);
      this.addTurret(this.nearby(this.lift, 150));
      this.note('Найдите энергоблоки и несите к лифту. F: взять, X: бросить');
    } else if (this.mission === 'convoy' || this.mission === 'caravan') {
      const path = this.route(this.home, { x: W - 180, y: H / 2 }), at = k => path[path.length * k | 0], max = 3000 + 700 * this.players.size;
      this.cart = { path, d: 0, hp: max, max, x: path[0].x, y: path[0].y, ang: 0 };
      if (this.mission === 'convoy') this.blocks = [.25, .5, .75].map(k => ({ x: at(k).x, y: at(k).y, k, v: 0 }));
      this.note('Держитесь рядом с платформой, тогда она поедет. F: ремонт');
    } else if (this.mission === 'holdout') {
      this.nextPoint();
    } else if (this.mission === 'hunt') {
      const list = this.apart(Math.min(3, this.players.size) + 1), q = list.pop();
      this.total = list.length;
      this.addEnemy('queen', q.x, q.y); this.enemies[0].sleep = true;
      for (const s of list) this.addEnemy('cocoon', s.x, s.y);
      this.note(this.total > 1 ? 'Разделитесь: все коконы надо разбить за 10 секунд' : 'Разбейте кокон, потом добейте матку');
    } else if (this.mission === 'evac') {
      this.npcs = this.apart(3).map((s, i) => ({ ...s, npc: i + 1, hp: 140, max: 140, lead: null, trail: [] }));
      this.ship = this.nearby({ x: W - 180, y: H / 2 }, 10); this.clock = 240;
      this.note('Найдите выживших. F: позвать за собой');
    } else if (this.mission === 'keys') {
      this.levers = LEVERS.flatMap(([x, y], col) => [0, 1].map(side => ({ x, y: side ? H - y : y, col, side, v: 0 })));
      for (const s of [0, 1]) if (!this.empty(s)) this.fill(cell(0, s), 6);
      this.note('Держите F у рычага: он откроет дверь второй группе');
    }
  }
  // Дорога платформы в обход стен, точка через каждые 20
  route(from, to) {
    const f = new Flow(this.walls, 40), path = [];
    f.update([to]);
    for (let { x, y } = from, i = 0; i < 700 && Math.hypot(x - to.x, y - to.y) > 45; i++) { path.push({ x, y }); const a = f.dir(x, y); x += Math.cos(a) * 20; y += Math.sin(a) * 20; }
    // сглаживаем повороты
    return path.map((p, i) => { const s = path.slice(Math.max(0, i - 3), i + 4); return { x: s.reduce((n, q) => n + q.x, 0) / s.length, y: s.reduce((n, q) => n + q.y, 0) / s.length }; });
  }
  up() { return [...this.players.values()].filter(p => p.st === 0); }
  // Новая точка удержания: не рядом со старой, но и не через всю карту
  nextPoint() {
    const from = this.point || this.home;
    let s; for (let i = 0; i < 60; i++) { s = this.spot(); const d = dist(s, from); if (d > 600 && d < 1500) break; }
    this.point = { ...s, v: 0 };
    this.queue.push(...this.horde(8 + 4 * this.wave, this.wave % 3 === 0));
    this.note(this.wave % 3 ? `Точка ${this.wave}. Стойте в круге` : `Точка ${this.wave}. Стойте в круге, идёт босс`);
  }
  stepHoldout(dt) {
    this.spawnQueue(dt);
    if (this.final) { if (!this.queue.length && !this.enemies.length) this.end('Победа! Все точки удержаны'); return; }
    if (!this.mirT && !this.miracle) this.mirT = 45;
    if (!this.queue.length && this.enemies.length < this.crowd(6)) this.queue.push(this.pick(this.types()));
    const z = this.point, boss = [...this.queue, ...this.enemies.map(e => e.type)].some(t => ENEMIES[t].boss);
    z.on = this.up().some(p => dist(p, z) < ZONE);
    z.v = clamp(z.v + (z.on ? dt / 35 : -dt / 90), 0, boss ? .99 : 1); // пока босс жив, точка не ваша
    if (z.v < 1) return;
    this.raiseAll(); this.fillCrates();
    if (this.wave >= POINTS) { this.final = true; this.point = null; this.note('Последняя точка удержана! Добейте рой'); return; }
    this.wave++; this.nextPoint();
  }
  stepCaravan(dt) {
    const c = this.cart, clean = () => !this.queue.length && !this.enemies.length;
    this.spawnQueue(dt);
    if (!this.mirT && !this.miracle) this.mirT = 45;
    if (this.siege) {
      if (!clean()) return;
      this.siege = false;
      if (this.wave >= STOPS) return this.end('Победа! Караван дошёл');
      this.wave++; this.raiseAll(); this.fillCrates(); c.hp = Math.min(c.max, c.hp + c.max * .25);
      this.note('Волна отбита, платформа подлатана. Ведите её дальше');
      return;
    }
    this.stepConvoy(dt);
    if (this.progress() < this.wave / STOPS) {
      if (!this.queue.length && this.enemies.length < this.crowd(1) / 2) this.queue.push(this.pick(this.types()));
      return;
    }
    this.siege = true;
    this.queue.push(...this.horde(10 + 5 * this.wave, this.wave % 2 === 0));
    this.note(this.wave % 2 ? 'Остановка. Защитите платформу' : 'Остановка. Защитите платформу, идёт босс');
  }
  // Сколько врагов держать на карте, когда они подходят понемногу
  crowd(base) { return (base + 4 * this.players.size) * this.lv.n; }
  // Держит ли кто-нибудь рычаг
  pulled(l) { return this.up().some(p => p.in.u && !p.tur && dist(p, l) < 75); }
  // Нет ли в коридоре живых: тогда второй группе ждать некого
  empty(side) { return !this.up().some(p => p.x < HALL.x && (p.y < H / 2 ? 0 : 1) === side); }
  fill(area, n) {
    for (let k = Math.round(n * (.6 + .4 * this.players.size) * this.lv.n / 2) || 1; k > 0; k--) { const s = this.place(area); this.addEnemy(this.pick(this.types()), s.x, s.y); this.ev.push(['v', s.x | 0, s.y | 0]); }
  }
  types(w = this.wave) {
    const types = ['walker', 'walker', 'walker'];
    if (w >= 2) types.push('runner', 'skitter');
    if (w >= 3) types.push('skitter', 'boomer');
    if (w >= 4) types.push('spitter', 'armored');
    if (w >= 5) types.push('spewer');
    if (w >= 6) types.push('runner', 'skitter', 'spitter', 'armored');
    if (w >= 9) types.push('armored', 'spewer', 'boomer');
    return types;
  }
  // boss: true - случайный босс, список - именно эти
  horde(n, boss) {
    const types = this.types(), total = Math.round(n * (.6 + .4 * this.players.size) * this.lv.n), list = Array.from({ length: total }, () => this.pick(types));
    if (total >= 14 && this.wave >= 6) list.push('tank'); // очередь идёт с конца: танк в первых рядах
    if (boss) list.splice(total >> 1, 0, ...(boss === true ? [this.pick(BOSSES)] : boss).flatMap(t => t === 'summoner' ? [t, t, t] : [t])); // призыватели приходят втроём
    return list;
  }
  goal() {
    const left = this.queue.length + this.enemies.length, broken = this.gens.filter(g => g.v < 1).length, nests = this.enemies.filter(e => e.type === 'nest').length;
    if (this.mission === 'pve') return `Волна ${this.wave} из ${LAST_WAVE}, врагов: ${left}`;
    if (this.mission === 'defend') return `Реактор ${this.core ? Math.ceil(this.core.hp / this.core.max * 100) : 0}%. Волна ${this.wave} из ${DEFEND_WAVES}, врагов: ${left}`;
    if (this.mission === 'power') return this.final ? `Питание есть! Добейте рой: ${left}` : `Починено щитов: ${3 - broken} из 3`;
    if (this.mission === 'nests') return this.final ? `Гнёзда уничтожены! Добейте рой: ${left}` : `Осталось гнёзд: ${nests} из 5`;
    if (this.mission === 'cargo') return this.final ? `Груз доставлен! Добейте рой: ${left}` : `Доставлено энергоблоков: ${this.total - this.cells.length} из ${this.total}`;
    if (this.mission === 'holdout') return this.final ? `Точки удержаны! Добейте рой: ${left}` : this.point ? `Точка ${this.wave} из ${POINTS}: ${Math.floor(this.point.v * 100)}%${this.point.on ? '' : ', войдите в круг'}` : '';
    const hull = this.cart ? `Платформа ${Math.ceil(this.cart.hp / this.cart.max * 100)}%` : '';
    if (this.mission === 'caravan') return !hull ? '' : this.siege ? `${hull}. Остановка ${this.wave} из ${STOPS}, врагов: ${left}` : `${hull}. До остановки ${this.wave} из ${STOPS}: ${Math.max(0, Math.ceil(100 - (this.progress() * STOPS - this.wave + 1) * 100))}%${this.escort() ? '' : ', подойдите ближе'}`;
    if (this.mission === 'convoy') {
      if (!this.cart) return '';
      if (this.final) return `Конвой на месте! Добейте рой: ${left}`;
      return `${hull}, прошла ${Math.floor(this.progress() * 100)}%${this.stuck() ? ': разберите завал, F' : this.escort() ? '' : ': стоит, подойдите ближе'}`;
    }
    if (this.mission === 'hunt') { const c = this.enemies.filter(e => e.type === 'cocoon').length; return this.final ? `Добейте матку и рой: ${left}` : `Коконов: ${c} из ${this.total}${this.regrow > 0 ? `, отрастут через ${Math.ceil(this.regrow)} с` : ''}`; }
    if (this.mission === 'evac') { const c = Math.max(0, Math.ceil(this.clock)); const z = c > 120 ? c - 120 : c; return `${c > 120 ? 'Посадка' : 'Взлёт'} через ${z / 60 | 0}:${String(z % 60).padStart(2, 0)}. На борту: ${this.saved}, ${this.npcs.length ? `ещё не на борту: ${this.npcs.length}` : 'все к кораблю!'}`; }
    if (this.mission === 'keys') return this.final ? `Зал открыт! Добейте босса и рой: ${left}` : `Открыто дверей: ${[0, 1, 2, 3].filter(i => this.open >> i & 1).length} из 4${(this.open & 12) === 12 ? '. Держите оба последних рычага сразу' : ''}`;
    if (this.mission !== 'sector') return '';
    if (this.moving) return `Все в секцию ${this.sect + 2}!${this.wait ? ` Дверь закроется через ${Math.ceil(this.wait)}` : ''}`;
    return `Секция ${this.sect + 1} из ${SECTORS.length}: ${broken ? `почините щиты (${broken}), ` : ''}${this.levers.length ? `рычаги ${Math.floor(this.pull * 100)}%, ` : ''}${nests ? `гнёзд ${nests}, ` : ''}врагов ${left - nests}`;
  }
  // Раненый с дефибриллятором ещё может поднять себя сам
  lost() {
    if (this.core && this.core.hp <= 0) this.end('Реактор разрушен');
    else if (this.cart && this.cart.hp <= 0) this.end('Платформа уничтожена');
    else if (![...this.players.values()].some(p => p.st === 0 || (p.st === 1 && p.it.defib))) this.end(this.mission === 'pve' ? `Рой прорвался на волне ${this.wave}` : 'Отряд погиб, миссия провалена');
    return this.phase === 'end';
  }
  raiseAll() { for (const p of this.players.values()) if (p.st) this.raise(p, p.st === 2 ? 1 : .5); }
  // Где появится враг: в «Прорыве» внутри секции и не на глазах, иначе у края карты за экраном
  place(area = this.mission === 'sector' ? this.area : this.mission === 'keys' ? HALL : null) {
    const alive = [...this.players.values()].filter(p => p.st < 2), near = o => Math.min(...alive.map(p => dist(p, o)));
    if (area) {
      let best, far = -1;
      for (let i = 0; i < 40; i++) {
        const s = { x: area.x + 50 + this.rand() * (area.w - 100), y: area.y + 50 + this.rand() * (area.h - 100) };
        if (this.walls.some(b => segRect(s.x, s.y, s.x, s.y, b, 46) >= 0)) continue;
        const d = near(s) + (alive.some(p => sees(this.walls, p.x, p.y, s.x, s.y)) ? 0 : 400);
        if (d > far) { far = d; best = s; }
        if (d > 700) break;
      }
      return best || { x: area.x + area.w / 2, y: area.y + area.h / 2 };
    }
    // Четыре ближайшие точки за пределами экрана, чтобы орда не шла через всю карту
    const all = SPAWNS.map(([x, y]) => ({ x, y })), s = all.map(q => [near(q), q]).filter(([d]) => d > 750).sort((a, b) => a[0] - b[0]).slice(0, 4);
    const q = s.length ? this.pick(s)[1] : this.pick(all);
    return { x: q.x + this.rand() * 40 - 20, y: q.y + this.rand() * 40 - 20 };
  }
  // Свободное место у следующего по кругу угла карты (в «Прорыве» и «Ключах» у угла секции), но не вплотную к бойцам
  corner(area = this.mission === 'sector' ? this.area : this.mission === 'keys' ? HALL : { x: 0, y: 0, w: W, h: H }) {
    const alive = [...this.players.values()].filter(p => p.st < 2); let best;
    for (let i = 0; i < 4; i++) {
      const k = this.cornerN = ((this.cornerN ?? (this.rand() * 4 | 0)) + 1) % 4, c = { x: area.x + (k & 2 ? area.w : 0), y: area.y + (k + 1 & 2 ? area.h : 0) }; let far = Infinity; best = null;
      for (let x = area.x + 60; x <= area.x + area.w - 60; x += 40) for (let y = area.y + 60; y <= area.y + area.h - 60; y += 40) { const q = Math.hypot(x - c.x, y - c.y); if (q < far && !this.walls.some(b => segRect(x, y, x, y, b, 40) >= 0)) { far = q; best = { x, y }; } }
      if (best && alive.every(p => dist(p, best) > 450)) break;
    }
    return best || this.place();
  }
  arrive() {
    const type = this.queue.pop(), s = type === 'summoner' ? this.corner() : this.place();
    this.addEnemy(type, s.x, s.y); if (type === 'summoner') this.ev.push(['y', s.x | 0, s.y | 0]);
    if (this.mission === 'sector' || this.mission === 'keys') this.ev.push(['v', s.x | 0, s.y | 0]);
  }
  spawnQueue(dt, gap = Math.max(.12, .7 - this.wave * .05) / this.lv.n) {
    this.spawnT -= dt;
    if (this.queue.length && this.spawnT <= 0 && this.enemies.length < this.lv.cap) { this.spawnT = gap; this.arrive(); }
  }
  stepMission(dt) {
    if (this.phase === 'break' && !this.timer) {
      this.phase = 'play'; this.mirT = 8 + this.rand() * 12;
      this.queue = this.horde(8 + 5 * this.wave, this.core ? this.wave % 3 === 0 : WAVE_BOSS[this.wave]);
    }
    if (this.phase !== 'play' || this.lost()) return;
    const n = this.players.size, clean = () => !this.queue.length && !this.enemies.length;
    if (this.mission === 'sector') return this.stepSector(dt, clean);
    if (this.mission === 'keys') return this.stepKeys(dt, clean);
    if (this.mission === 'evac') return this.stepEvac(dt);
    if (this.mission === 'caravan') return this.stepCaravan(dt);
    if (this.mission === 'holdout') return this.stepHoldout(dt);
    if (this.mission === 'pve' || this.mission === 'defend') {
      this.spawnQueue(dt);
      if (!clean()) return;
      if (this.wave >= (this.core ? DEFEND_WAVES : LAST_WAVE)) return this.end(this.core ? 'Победа! Реактор спасён' : 'Победа! Рой уничтожен');
      this.wave++; this.phase = 'break'; this.timer = 10;
      this.fillCrates(); this.raiseAll();
      return;
    }
    const kind = { nests: 'nest', hunt: 'cocoon' }[this.mission], total = { power: 3, nests: 5, convoy: 6 }[this.mission] || this.total;
    if (this.mission === 'cargo') this.stepCargo(); else if (this.mission === 'convoy') this.stepConvoy(dt); else if (this.mission === 'hunt') this.stepHunt(dt);
    const left = this.mission === 'power' ? this.gens.filter(g => g.v < 1).length : kind ? this.enemies.filter(e => e.type === kind).length : this.mission === 'cargo' ? this.cells.length : Math.ceil((1 - this.progress()) * 6);
    if (this.final) { this.spawnQueue(dt); if (clean()) this.end({ power: 'Победа! База снова со светом', nests: 'Победа! Гнёзда выжжены', cargo: 'Победа! Груз доставлен', convoy: 'Победа! Конвой прошёл', hunt: 'Победа! Матка уничтожена' }[this.mission]); return; }
    // Враги подходят понемногу, пока цель не выполнена; с каждым шагом сильнее
    const w = 2 + Math.round((total - left) * 6 / total);
    if (w > this.wave) { if (this.wave > 1) { this.raiseAll(); this.queue.push(...this.horde(5)); } this.wave = w; }
    if (!left) {
      this.final = true; this.mirT = 5; this.queue = this.horde(this.mission === 'hunt' ? 14 : 24, this.mission !== 'hunt');
      if (this.mission === 'power') { this.setNight(this.night0); this.note('Питание запущено! Отбейте последнюю атаку'); } else this.note({ nests: 'Гнёзд больше нет, идёт босс', cargo: 'Лифт запущен! Отбейте последнюю атаку', convoy: 'Платформа на месте! Отбейте последнюю атаку', hunt: 'Матка больше не лечится, добейте её' }[this.mission]);
      return;
    }
    if (!this.mirT && !this.miracle) this.mirT = 45;
    if (!this.queue.length && this.enemies.length < this.crowd(5)) this.queue.push(this.pick(this.types()));
    // Шум ремонта привлекает рой
    this.spawnQueue(dt, (this.mission === 'power' && this.up().some(p => p.fix) ? 1 : 1.8) / (.6 + .4 * n) / this.lv.n);
  }
  putDown(p, ahead = 0) {
    const c = p.carry;
    if (!c) return;
    const at = nadeTarget(this.walls, p.x, p.y, p.x + Math.cos(p.ang || 0) * ahead, p.y + Math.sin(p.ang || 0) * ahead);
    collide(at, 20, this.walls);
    Object.assign(c, at, { by: null }); p.carry = null;
  }
  stepCargo() {
    this.cells = this.cells.filter(c => {
      if (dist(c, this.lift) > 85) return true;
      this.ev.push(['t', c.by ? `${c.by.name} доставляет энергоблок` : 'Энергоблок доставлен'], ['u', c.by?.id || 0, 'power']);
      if (c.by) c.by.carry = null;
      return false;
    });
  }
  progress() { return this.cart ? Math.min(1, this.cart.d / 20 / (this.cart.path.length - 1)) : 0; }
  stuck() { return this.blocks.find(b => b.v < 1 && this.progress() >= b.k - .03); }
  escort() { const up = this.up(); return up.length && up.filter(p => dist(p, this.cart) < 190).length >= Math.min(2, up.length); }
  stepConvoy(dt) {
    const c = this.cart, last = c.path.length - 1;
    if (this.stuck() || !this.escort()) return;
    c.d = Math.min(last * 20, c.d + 30 * dt);
    const i = Math.min(last - 1, c.d / 20 | 0), a = c.path[i], b = c.path[i + 1], k = c.d / 20 - i;
    c.x = a.x + (b.x - a.x) * k; c.y = a.y + (b.y - a.y) * k; c.ang = Math.atan2(b.y - a.y, b.x - a.x);
  }
  // Разбитые коконы отрастают, если за 10 секунд не разбить остальные
  stepHunt(dt) {
    const q = this.enemies.find(e => e.type === 'queen'), alive = this.enemies.some(e => e.type === 'cocoon');
    if (!alive) { this.regrow = 0; return; }
    if (q) q.hp = Math.min(q.max, q.hp + q.max * .12 * dt);
    if (!(this.regrow > 0) || (this.regrow -= dt) > 0) return;
    this.regrow = 0;
    for (const g of this.graves) { this.addEnemy('cocoon', g.x, g.y); this.enemies.at(-1).hp /= 2; }
    this.graves = [];
    this.note('Коконы отросли. Бейте все одновременно');
  }
  stepEvac(dt) {
    const s = this.ship, was = this.clock;
    this.clock -= dt;
    const landed = this.clock <= 120;
    if (was > 120 && landed) this.note('Корабль сел. Ведите выживших на борт, на всё 2 минуты');
    if (was > 60 && this.clock <= 60) this.note('До взлёта минута!');
    for (const n of [...this.npcs]) {
      if (landed && dist(n, s) < 120) { this.npcs.splice(this.npcs.indexOf(n), 1); this.saved++; this.raiseAll(); this.ev.push(['t', 'Выживший на борту'], ['u', n.lead?.id || 0, 'up']); continue; }
      const p = n.lead;
      if (!p) continue;
      if (p.st || !this.players.has(p.id)) { n.lead = null; n.trail = []; continue; }
      // Идёт точно по следам ведущего, поэтому не застревает в стенах
      if (dist(n.trail.at(-1) || n, p) > 30) n.trail.push({ x: p.x, y: p.y });
      if (dist(n, p) < 55) continue;
      let step = 250 * dt;
      while (step > 0 && n.trail.length) {
        const t = n.trail[0], d = dist(n, t), k = Math.min(1, step / (d || 1));
        n.x += (t.x - n.x) * k; n.y += (t.y - n.y) * k; step -= d;
        if (k === 1) n.trail.shift();
      }
    }
    this.wave = 2 + ((240 - this.clock) / 45 | 0);
    if (!this.queue.length && this.enemies.length < this.crowd(6)) this.queue.push(this.pick(this.types()));
    this.spawnQueue(dt, 1.5 / (.6 + .4 * this.players.size) / this.lv.n);
    if (this.npcs.length) return this.clock > 0 ? undefined : this.end('Корабль улетел без вас');
    if (!this.saved) return this.end('Выжившие погибли, миссия провалена');
    if ([...this.players.values()].every(p => p.st === 2 || (p.st === 0 && dist(p, s) < 130))) return this.end(`Победа! Спасено выживших: ${this.saved} из 3`);
    if (this.clock <= 0) this.end('Корабль улетел без вас');
  }
  // Рычаг открывает дверь в чужом коридоре, а если там никого не осталось, то и в своём
  stepKeys(dt, clean) {
    if (this.final) { this.spawnQueue(dt); if (clean()) this.end('Победа! Оба ключа сработали'); return; }
    let mask = this.open;
    for (const l of this.levers) {
      const on = this.pulled(l);
      if (l.col === 2) { l.v = on ? .5 : 0; continue; }
      if (on && l.v < 1) {
        if (!l.v) this.fill(cell(l.col, l.side), 3);
        if ((l.v = Math.min(1, l.v + dt / 4)) >= 1) { this.raiseAll(); this.ev.push(['t', 'Рычаг включён, дверь открыта']); }
      }
      if (l.v >= 1) { mask |= 1 << l.col * 2 + 1 - l.side; if (this.empty(1 - l.side)) mask |= 1 << l.col * 2 + l.side; }
    }
    if (this.levers.slice(4).every((l, s) => l.v || (this.empty(s) && !this.empty(1 - s)))) mask |= 48;
    const now = mask & ~this.open;
    if (!now) return;
    this.door(mask);
    if (now & 48) {
      this.final = true; this.mirT = 5; this.wave = 6; this.levers = []; this.raiseAll();
      this.queue = this.horde(20, true);
      this.note('Зал открыт. Соединяйтесь, идёт босс');
      return;
    }
    for (let i = 0; i < 4; i++) if (now >> i & 1) { this.wave = Math.max(this.wave, 2 + (i >> 1) * 2); if (!this.empty(i & 1)) this.fill(cell((i >> 1) + 1, i & 1), 9 + (i >> 1) * 4); }
  }
  // Наполнить секцию: ящики, щиты, турели, гнёзда и очередь врагов
  fillSector(i) {
    const s = this.area = SECTORS[i], old = this.crates, at = ([x, y]) => ({ x, y });
    this.wave = i + 1;
    if (i) { this.crates = []; this.fillCrates(); this.crates.push(...old); }
    this.gens = (s.gens || []).map(g => ({ ...at(g), v: 0 }));
    for (const q of s.turrets || []) this.addTurret(at(q));
    this.levers = (s.levers || []).map(l => ({ ...at(l), v: 0 })); this.pull = 0;
    this.queue = this.horde((11 + 3 * i) * (s.n || 1), !!s.queen);
    for (const q of s.nests || []) this.addEnemy('nest', ...q);
  }
  stepSector(dt, clean) {
    if (!this.moving) {
      this.spawnQueue(dt);
      if (this.levers.length) {
        for (const l of this.levers) l.v = this.pulled(l) ? 1 : 0;
        if (this.levers.filter(l => l.v).length >= Math.min(2, this.up().length || 1)) {
          if (!this.pull) this.queue.push(...this.horde(6)); // шум поднимает рой
          if ((this.pull += dt / 5) >= 1) { this.levers = []; this.note('Замок двери снят'); }
        } else if (this.pull) this.pull = Math.max(.01, this.pull - dt / 10);
        return;
      }
      if (!clean() || this.gens.some(g => g.v < 1)) return;
      if (this.sect === SECTORS.length - 1) return this.end('Победа! База пройдена');
      this.moving = true; this.wait = 0;
      this.door(1 << this.sect);
      this.fillSector(this.sect + 1);
      for (let k = this.queue.length / 3 | 0; k > 0; k--) this.arrive(); // часть врагов уже ждёт за дверью
      this.note(`Дверь открыта. Переходите в секцию ${this.sect + 2} все вместе`);
      return;
    }
    const up = [...this.players.values()].filter(p => p.st === 0), here = up.filter(p => inside(p, this.area)).length;
    // Первый вошёл - остальным 25 секунд, потом отставших переносит ко входу
    if (here && !this.wait) this.wait = 25;
    if (this.wait) this.wait = Math.max(.01, this.wait - dt);
    if (!here || (here < up.length && this.wait > .01)) return;
    const s = this.area;
    this.sect++; this.moving = false; this.wait = 0; this.mirT = 10 + this.rand() * 10;
    this.raiseAll();
    this.door(0);
    this.turrets = this.turrets.filter(t => inside(t, s));
    for (const p of this.players.values()) if (!inside(p, s)) { p.tur = null; p.x = s.in[0] + this.rand() * 40 - 20; p.y = s.in[1] + this.rand() * 40 - 20; p.inv = 1.5; }
    for (const e of this.enemies) if (!inside(e, s, 0)) Object.assign(e, this.place());
    this.crates = this.crates.filter(c => inside(c, s, 0));
    this.setNight(!!s.dark || this.night0);
    this.note(s.dark ? `Секция ${this.sect + 1}. Темно: почините щит, держите F` : s.queen ? 'Последняя секция. Идёт босс' : s.nests ? `Секция ${this.sect + 1}. Уничтожьте гнёзда` : s.levers ? `Секция ${this.sect + 1}. Держите оба рычага сразу: F` : s.turrets ? `Секция ${this.sect + 1}. Встаньте за турель: F` : `Секция ${this.sect + 1}. Дверь закрыта`);
  }
  raise(p, share) { Object.assign(p, { st: 0, hp: CLASSES[p.cls].hp * share, inv: 1.5, rev: 0, use: 0, burn: 0, cold: 0 }); this.ev.push(['u', p.id, 'up']); }
  addEnemy(type, x, y) {
    const hp = ENEMIES[type].hp * (ENEMIES[type].heavy ? .5 + .5 * this.players.size : 1 + this.wave * .04);
    this.enemies.push({ id: this.nid++, type, x, y, hp, max: hp, ang: 0, cd: 1, kx: 0, ky: 0, ph: this.rand() * 6, burn: 0, bt: 0, cold: 0, ice: 0, rcd: 3, rush: 0, halt: 0 });
  }
  // Горение раз в четверть секунды и оттаивание, одинаково для бойцов и врагов
  status(o, dt, hurt) {
    o.cold = Math.max(0, o.cold - dt * .35);
    if (o.burn <= 0) return;
    o.burn -= dt;
    if ((o.bt -= dt) <= 0) { o.bt = .25; hurt(4); }
  }

  stepPlayer(p, dt) {
    const i = p.in, c = CLASSES[p.cls];
    p.inv = Math.max(0, p.inv - dt); p.mt = Math.max(0, p.mt - dt); p.ncd = Math.max(0, p.ncd - dt); p.nv = Math.max(0, p.nv - dt); p.ab = Math.max(0, p.ab - dt);
    if (p.sp && (p.sp.t -= dt) <= 0) { p.sp = null; if (p.sel === TEMP) { p.sel = 0; p.cd = .2; } }
    const useEdge = i.e && !p.pe, actEdge = i.u && !p.pu, sel = i.s, nade = i.g, toss = i.x, abil = i.q;
    p.pe = i.e; p.pu = i.u; i.s = i.g = i.x = i.q = 0; p.fix = 0; p.guard = false;
    this.sync(p);
    if (p.st === 2) {
      if (this.mode === 'pvp' && this.phase === 'play' && (p.t -= dt) <= 0) this.spawn(p);
      return;
    }
    if (p.st === 1) {
      if (i.a && p.it.defib) {
        if ((p.use += dt / ITEMS.defib.hold) >= 1) { p.it.defib--; this.raise(p, .5); }
        return;
      }
      p.use = 0;
      const helped = [...this.players.values()].some(o => o.st === 0 && o.in.e && Math.hypot(o.x - p.x, o.y - p.y) < 65);
      if (helped) { if ((p.rev += dt) >= 2.5) this.raise(p, .5); }
      else { p.rev = 0; if ((p.t -= dt) <= 0) p.st = 2; }
      return;
    }
    this.status(p, dt, d => this.hurtPlayer(p, d, p.burnBy));
    if (p.st) return;
    p.ang = i.ang;
    if (abil) this.ability(p, i);
    if (p.ab && p.cls === 'shooter') for (const o of this.mates(p, AURA)) o.hp = Math.min(CLASSES[o.cls].hp, o.hp + CLASSES[o.cls].hp * .08 * dt);
    if (this.useF(p, i, actEdge, dt)) return;
    const wasX = p.x, wasY = p.y;
    if (i.pos) this.follow(p, dt); else movePlayer(p, i.mx, i.my, p.cls, p.mul, this.walls, dt);
    p.lx = p.x; p.ly = p.y;
    p.cr = i.c && !p.carry; const going = Math.hypot(p.x - wasX, p.y - wasY) > 1;
    if (p.stam <= 0) p.tired = true; else if (p.stam > STAMINA * .3) p.tired = false; // выдохся: сначала отдышаться
    p.run = i.run && !p.cr && !p.tired && !p.carry && !p.use && !p.guard && !i.f;
    p.stam = Math.max(0, Math.min(STAMINA, p.stam + (p.run && going ? -dt : dt * .7)));

    if (p.carry) { // с энергоблоком нельзя стрелять, X - бросить
      Object.assign(p.carry, { x: p.x, y: p.y }); p.rl = p.use = 0;
      p.mul = .62 * (1 - Math.min(1, p.cold) * .5) * (p.ab && p.cls === 'phantom' ? .6 : 1);
      if (toss) this.putDown(p, 70);
      return;
    }
    if (sel && sel - 1 !== p.sel && (sel === 1 || (sel === 2 && p.slots[1]) || (sel > 2 && sel <= TEMP) || (sel === TEMP + 1 && p.sp))) { p.sel = sel - 1; p.rl = p.use = 0; p.cd = Math.max(p.cd, .2); }
    if (toss) this.toss(p);
    const near = this.crates.filter(k => !k.t && Math.hypot(k.x - p.x, k.y - p.y) < 42), isGun = k => k.k === 'gun' || k.k === 'drop';
    for (const k of near) if (!isGun(k)) this.take(p, k);
    const g = useEdge && near.filter(isGun).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    if (g) this.takeGun(p, g);
    else if (useEdge && this.openBox(p)) { /* ящик открыт */ }
    else if (useEdge && p.cls === 'shooter' && ![...this.players.values()].some(o => o.st && dist(o, p) < 65)) this.ability(p, i, true);
    p.cd = Math.max(0, p.cd - dt); p.mcd = Math.max(0, p.mcd - dt);
    const stock = nade === 2 ? 'smk' : 'nades';
    if (nade && p[stock] && !p.ncd) {
      p[stock]--; p.ncd = .8;
      if (nade === 1 && p.cls === 'spartan') this.rains.push({ ...strikeTarget(p.x, p.y, i.gx, i.gy), x0: p.x, y0: p.y, t: 0, n: 3, owner: p }); // стрелы летят через верх, стены не мешают
      else {
        const to = nadeTarget(this.walls, p.x, p.y, i.gx, i.gy);
        this.nades.push({ ...to, t: .75, smoke: nade === 2, r: PUFF, owner: p });
        this.ev.push(['g', p.x | 0, p.y | 0, to.x | 0, to.y | 0, .75, nade, p.id]);
      }
    }
    const s = this.held(p), w = s && WEAPONS[s.w];
    p.guard = !!(c.shield && i.b && w?.blade);
    if (p.ab && p.cls === 'spartan' && (p.vt -= dt) <= 0) this.volley(p);
    if (p.fix) p.rl = p.use = 0;
    else if (i.m || (s && i.a) || (w?.blade && i.f)) { p.rl = p.use = 0; if (!p.mcd) this.swing(p, w?.blade); }
    else if (!s) this.useItem(p, i, dt);
    else if (!w.blade) this.fire(p, s, w, i, dt);
    p.mul = (p.cr ? CROUCH : p.run ? SPRINT : 1) * (w ? w.wt : 1) * (p.guard ? .6 : 1) * (p.use ? .5 : 1) * (1 - Math.min(1, p.cold) * .5) * (p.ab && p.cls === 'phantom' ? .6 : 1);
  }
  // Бойца переставила игра (возрождение, турель, секция): старый путь из браузера уже не годится
  sync(p) { if (p.x !== p.lx || p.y !== p.ly) { p.fc++; p.path = []; p.lx = p.x; p.ly = p.y; } }
  // Пройти путь, присланный браузером. После замирания связи догоняем быстрее, но не дальше запаса bud
  follow(p, dt) {
    const v = CLASSES[p.cls].spd * p.mul;
    p.bud = Math.min(v * .7, p.bud + v * 1.1 * dt);
    let rem = 0, at = p;
    for (const q of p.path) { rem += dist(at, q); at = q; }
    if (rem > 350 || p.path.length > 30) { p.fc++; p.path = []; return; } // путь закрыт стеной или слишком быстрый
    let go = Math.min(p.bud, Math.max(v * dt, rem / 3));
    while (p.path.length && go > 0) {
      const q = p.path[0], d = dist(p, q), s = Math.min(go, d, 14);
      if (d) { p.x += (q.x - p.x) / d * s; p.y += (q.y - p.y) / d * s; collide(p, PR, solids(this.walls, Math.max(p.h, q.h))); }
      go -= s; p.bud -= s;
      if (s >= d) { p.h = q.h; p.path.shift(); }
    }
  }
  mates(p, r) { return [...this.players.values()].filter(o => o.team === p.team && o.st === 0 && dist(o, p) < r); }
  // Шкалу наполняют только убийства; пока способность действует, она не растёт
  charge(p, n) { if (!p.ab) p.ch = Math.min(1, p.ch + n / CHARGE * (p.tur ? .5 : 1)); }
  ability(p, i, ammo) {
    if (p.ch < 1 || p.ab || this.phase !== 'play') return;
    if (p.cls === 'jester') {
      const to = strikeTarget(p.x, p.y, i.qx, i.qy);
      this.nades.push({ ...to, t: 1.1, w: { dmg: 260, splash: 220 }, owner: p }); this.ev.push(['n', p.x | 0, p.y | 0, to.x | 0, to.y | 0, 1.1], ['j', p.id]);
      for (const o of this.mates(p, 1e5)) o.hp = Math.min(CLASSES[o.cls].hp, o.hp + CLASSES[o.cls].hp * .45);
    } else if (p.cls === 'titan') this.strikes.push({ ...strikeTarget(p.x, p.y, i.qx, i.qy), t: .4, n: 12, owner: p });
    else if (p.cls === 'spec') {
      const to = nadeTarget(this.walls, p.x, p.y, i.qx, i.qy);
      this.nades.push({ ...to, t: .75, smoke: true, r: SMOKE, owner: p });
      this.ev.push(['g', p.x | 0, p.y | 0, to.x | 0, to.y | 0, .75, 2]);
    } else if (p.cls === 'shooter') {
      // Впустую не тратим: рядом должен быть тот, кому это нужно
      const list = this.mates(p, AURA).filter(o => ammo ? o.slots.some(g => g.res < WEAPONS[g.w].res || g.mag < WEAPONS[g.w].mag) : o.hp < CLASSES[o.cls].hp);
      if (!list.length) return;
      if (ammo) for (const o of list) { o.slots = o.slots.map(g => this.gun(g.w)); o.rl = 0; this.ev.push(['u', o.id, 'ammo']); }
    }
    p.vt = 0; p.ch = 0; p.ab = ammo ? 0 : CLASSES[p.cls].ab.t;
    this.ev.push(['q', p.id], ['t', `${p.name}: ${p.cls === 'shooter' ? (ammo ? 'патроны отряду' : 'лечение отряда') : CLASSES[p.cls].ab.name.toLowerCase()}`]);
  }
  // F: встать за турель или сойти, удерживать для ремонта. true - боец за турелью, остальное управление не нужно
  useF(p, i, edge, dt) {
    if (p.carry) return false;
    if (!p.tur && edge) {
      const c = this.cells.find(c => !c.by && dist(c, p) < 60), n = this.npcs.find(n => !n.lead && dist(n, p) < 75);
      if (c) { c.by = p; p.carry = c; this.ev.push(['u', p.id, 'gun']); return false; }
      if (n) { n.lead = p; this.ev.push(['u', p.id, 'gun'], ['t', `Выживший идёт за бойцом ${p.name}`]); return false; }
    }
    if (p.tur && edge) { p.tur = null; p.mul = 1; return false; }
    if (!p.tur && edge) {
      const t = this.turrets.find(t => t.hp > 0 && dist(t, p) < 65 && ![...this.players.values()].some(o => o.tur === t));
      if (t) { p.tur = t; p.rl = p.use = 0; p.cd = .2; }
    }
    const t = p.tur;
    if (t) {
      p.x = t.x; p.y = t.y; p.mul = 0; t.ang = p.ang;
      p.cd = Math.max(0, p.cd - dt);
      const w = WEAPONS.turret;
      if (i.f && !p.cd) { p.cd = 1 / w.rps; this.shoot(p.x, p.y, p.ang + (this.rand() - .5) * 2 * w.spread, w, 'turret', p); }
      return true;
    }
    if (!i.u) return false;
    const g = this.gens.find(g => g.v < 1 && dist(g, p) < 75), block = this.blocks.find(b => b.v < 1 && dist(b, p) < 95), b = this.turrets.find(t => t.hp <= 0 && dist(t, p) < 75), c = this.hubs().find(c => c.hp < c.max && dist(c, p) < 95);
    if (g) {
      p.fix = 1;
      if ((g.v = Math.min(1, g.v + dt / 18)) >= 1) {
        this.ev.push(['u', p.id, 'power'], ['t', `Щит починен: ${p.name}`]);
        if (this.mission === 'sector' && this.gens.every(g => g.v >= 1)) { this.setNight(false); this.note('Свет включён'); }
      }
    } else if (block) {
      p.fix = 1;
      if ((block.v = Math.min(1, block.v + dt / 7)) >= 1) this.ev.push(['u', p.id, 'power'], ['t', `Завал разобран: ${p.name}`]);
    } else if (this.levers.some(l => l.v < 1 && dist(l, p) < 75) || (this.mission === 'sector' && this.levers.some(l => dist(l, p) < 75))) p.fix = 1;
    else if (b) {
      p.fix = 1;
      if ((b.fix += dt / 5) >= 1) { b.fix = 0; b.hp = b.max; this.ev.push(['u', p.id, 'power'], ['t', `Турель починена: ${p.name}`]); }
    } else if (c) { p.fix = 1; c.hp = Math.min(c.max, c.hp + c.max * .02 * dt); }
    return false;
  }
  // Положить оружие на землю вместе с его патронами или остатком времени
  drop(g, x, y) {
    const at = { x, y };
    collide(at, 20, this.walls);
    const old = this.crates.filter(c => c.k === 'drop');
    if (old.length >= 20) this.crates.splice(this.crates.indexOf(old[0]), 1);
    this.crates.push({ id: this.nid++, k: 'drop', w: g.w, g, x: Math.round(at.x), y: Math.round(at.y), t: 0 });
  }
  toss(p) {
    const g = this.held(p), slot = SLOTS[p.sel - 2], at = () => nadeTarget(this.walls, p.x, p.y, p.x + Math.cos(p.ang) * 70, p.y + Math.sin(p.ang) * 70);
    if (slot && p.it[slot]) {
      p.it[slot]--; p.use = 0;
      const to = at();
      this.drop({ w: slot }, to.x, to.y);
      this.ev.push(['u', p.id, 'drop']);
    }
    if (!g || (p.sel < 2 && p.slots.length < 2)) return; // последнее оружие остаётся у бойца
    const to = at();
    if (p.sel === TEMP) p.sp = null; else p.slots.splice(p.sel, 1);
    p.sel = 0; p.rl = p.use = 0; p.cd = .25;
    this.drop(g, to.x, to.y);
    this.ev.push(['u', p.id, 'drop']);
  }
  takeItem(p, k) {
    if (p.it[k.w] >= ITEMS[k.w].max) return;
    p.it[k.w]++;
    this.crates.splice(this.crates.indexOf(k), 1);
    this.ev.push(['u', p.id, k.w]);
  }
  takeGun(p, k) {
    if (ITEMS[k.w]) return this.takeItem(p, k);
    const g = k.g || this.gun(k.w);
    if (k.k === 'drop') this.crates.splice(this.crates.indexOf(k), 1); else k.t = this.mode === 'pvp' ? 20 : 40;
    let old;
    if (WEAPONS[k.w].special) { old = p.sp; p.sp = g; p.sel = TEMP; }
    else {
      const n = p.slots[1] && p.sel === 0 ? 0 : 1; // вторая ячейка, а если она занята - та, что в руках
      old = p.slots[n]; p.slots[n] = g; p.sel = n;
    }
    p.rl = p.use = 0; p.cd = .25;
    if (old) this.drop(old, k.x, k.y);
    this.ev.push(['u', p.id, 'gun']);
  }
  take(p, k) {
    if (k.k === 'special') { p.sp = { ...this.gun(k.w), t: SPECIAL_TIME }; p.sel = TEMP; p.rl = p.use = 0; p.cd = .25; }
    else if (k.k === 'nv') p.nv = NV_TIME;
    else if (k.k === 'nade') { if (p.nades >= MAX_NADES) return; p.nades = Math.min(MAX_NADES, p.nades + 2); }
    else if (k.k === 'smoke') { if (p.smk >= MAX_SMOKES) return; p.smk = Math.min(MAX_SMOKES, p.smk + 2); }
    else if (ARMOR[k.k]) { if (p.ar >= ARMOR[k.k]) return; p.ar = ARMOR[k.k]; }
    else {
      const d = ITEMS[k.k];
      if (p.it[k.k] >= d.max) return;
      p.it[k.k] = Math.min(d.max, p.it[k.k] + d.add);
    }
    k.t = k.k === 'special' || k.k === 'nv' || k.k === 'vest' ? 60 : this.mode === 'pvp' ? 20 : 40;
    this.ev.push(['u', p.id, k.k]);
  }
  // Левая кнопка - товарищу рядом, правая - себе, обе с удержанием
  useItem(p, i, dt) {
    const slot = SLOTS[p.sel - 2], d = ITEMS[slot];
    const need = o => slot === 'defib' ? o.st > 0 && this.mode === 'pve' : o.st === 0 && (d.heal ? o.hp < CLASSES[o.cls].hp
      : o.nades < MAX_NADES || o.slots.some(g => g.res < WEAPONS[g.w].res));
    const dist = o => Math.hypot(o.x - p.x, o.y - p.y);
    const to = !p.it[slot] ? null : i.a ? (need(p) ? p : null) : !i.f ? null
      : [...this.players.values()].filter(o => o !== p && o.team === p.team && dist(o) < 80 && need(o)).sort((a, b) => dist(a) - dist(b))[0];
    if (!to) { p.use = 0; return; }
    if ((p.use += dt / d.hold) < 1) return;
    p.use = 0; p.it[slot]--;
    if (slot === 'defib') this.raise(to, .5);
    else if (d.heal) to.hp = Math.min(CLASSES[to.cls].hp, to.hp + CLASSES[to.cls].hp * d.heal);
    else {
      to.nades = Math.min(MAX_NADES, to.nades + 1);
      for (const g of to.slots) g.res = Math.min(WEAPONS[g.w].res, g.res + Math.ceil(WEAPONS[g.w].res / 2));
    }
    this.ev.push(['u', to.id, slot]);
  }
  fire(p, s, w, i, dt) {
    const free = p.ab && (p.cls === 'gunner' || p.cls === 'jugg'); // «Шквал»: ни перезарядки, ни расхода
    if (free) p.rl = 0;
    if (p.rl > 0) {
      if ((p.rl -= dt) <= 0) { p.rl = 0; const n = Math.min(w.mag - s.mag, s.res); s.mag += n; s.res -= n; }
      return;
    }
    if (!free && s.res > 0 && (s.mag === 0 || (i.r && s.mag < w.mag))) { p.rl = w.rl; this.ev.push(['r', p.id]); return; }
    if (!i.f || p.cd || !(s.mag || free)) return;
    if (!w.special && !free) s.mag -= w.dual ? 2 : 1;
    p.cd = 1 / w.rps;
    if (w.dual) for (const j of [0, 1]) { const o = j ? 9 : -9; this.shoot(p.x - Math.sin(p.ang) * o, p.y + Math.cos(p.ang) * o, p.ang + (this.rand() - .5) * 2 * w.spread, w, s.w, p, j); }
    if (w.dual) return;
    // quad: четыре ствола квадратом, снаряды летят рядом и параллельно; число - половина стороны квадрата
    if (w.quad) { for (let j = 0; j < 4; j++) { const o = j % 2 ? w.quad : -w.quad; this.shoot(p.x - Math.sin(p.ang) * o, p.y + Math.cos(p.ang) * o, p.ang, w, s.w, p, j, null, j < 2 ? w.quad : -w.quad); } return; }
    const n = w.pellets || 1;
    for (let j = 0; j < n; j++) this.shoot(p.x, p.y, p.ang + (n > 1 ? (j / (n - 1) * 2 - 1) * w.spread + (this.rand() - .5) * .05 : (this.rand() - .5) * 2 * w.spread), w, s.w, p, j);
  }
  // Шеренга: копья летят рядом и параллельно, куда смотрит боец
  volley(p) {
    p.vt = 1 / WEAPONS.pike.rps;
    for (let j = 0; j < RANK; j++) {
      const o = (j - (RANK - 1) / 2) * GAP, x = p.x - Math.sin(p.ang) * o, y = p.y + Math.cos(p.ang) * o;
      if (sees(this.walls, p.x, p.y, x, y)) this.shoot(x, y, p.ang, WEAPONS.pike, 'pike', p, Math.abs(o)); // за стеной места в шеренге нет
    }
  }
  // Три залпа стрел; каждый долетает за .9 с и бьёт всех в круге
  stepRains(dt) {
    const fly = [];
    this.rains = this.rains.filter(q => {
      if (q.hit) {
        if ((q.t -= dt) > 0) return true;
        const near = (o, r) => dist(o, q) < RAIN + r;
        for (const e of [...this.enemies]) if (near(e, ENEMIES[e.type].r)) { this.ev.push(['h', 0, e.x | 0, e.y | 0, ENEMIES[e.type].red ? 1 : 2]); this.hurtEnemy(e, 45, q.owner, 0, 0); }
        for (const o of this.players.values()) if (this.hostile(q.owner, o) && near(o, PR)) this.hurtPlayer(o, 22, q.owner, { x: q.x0, y: q.y0 });
        return false;
      }
      if ((q.t -= dt) > 0) return true;
      this.ev.push(['a', q.x0 | 0, q.y0 | 0, q.x | 0, q.y | 0, .9]);
      fly.push({ ...q, t: .9, hit: true });
      q.t = .35;
      return --q.n > 0;
    });
    this.rains.push(...fly);
  }
  swing(p, kind = CLASSES[p.cls].melee) {
    const m = MELEE[kind], dmg = m.dmg * (CLASSES[p.cls].might || 1);
    p.mcd = m.cd * (p.guard ? 1.6 : 1); p.mt = .2; // из-за щита бить медленнее
    this.ev.push(['m', p.id, kind]);
    const hit = (o, r) => Math.hypot(o.x - p.x, o.y - p.y) < m.range + r &&
      angDiff(Math.atan2(o.y - p.y, o.x - p.x), p.ang) < m.arc / 2 + r / 60 && sees(this.walls, p.x, p.y, o.x, o.y);
    for (const e of [...this.enemies]) if (hit(e, ENEMIES[e.type].r)) {
      this.ev.push(['h', 0, e.x | 0, e.y | 0, ENEMIES[e.type].red ? 1 : 2]);
      this.hurtEnemy(e, dmg, p, Math.cos(p.ang) * (m.push || 90), Math.sin(p.ang) * (m.push || 90));
    }
    for (const o of this.players.values()) if (this.hostile(p, o) && hit(o, PR)) {
      this.ev.push(['h', 0, o.x | 0, o.y | 0, 1]);
      this.hurtPlayer(o, dmg, p, p);
    }
  }
  hostile(p, o) { return this.mode === 'pvp' && o.team !== p.team && o.st === 0; }

  // owner - боец или null, если стреляет враг; j - номер дробины
  shoot(x, y, a, w, kind, owner, j = 0, at = null, dz = 0) {
    // Клиент 3D присылает наклон прицела (pt): тогда пуля летит по-настоящему, поверх мешков и вниз с них.
    // Без наклона всё как в 2D: низкое укрытие, к которому боец прижался, не мешает стрелять поверх
    const pt = owner ? owner.in.pt : null, solid = pt !== null || at !== null;
    const skip = owner && !solid ? this.walls.filter(b => !b.tall && segRect(x, y, x, y, b, PR + 26) >= 0) : [];
    const b = { id: this.nid++, x, y, vx: Math.cos(a) * w.spd, vy: Math.sin(a) * w.spd, life: w.life, w, owner, skip, hit: new Set(), z: null, vz: 0 };
    if (pt !== null) { b.z = owner.h + EYE_H - (owner.cr ? SQUAT_H * .7 : 0) + dz; const k = Math.cos(pt); b.vx *= k; b.vy *= k; b.vz = Math.sin(pt) * w.spd; }
    else if (at !== null) { b.z = at.z; b.vz = (at.to - at.z) / Math.max(.05, at.d / w.spd); }
    this.bullets.push(b);
    this.ev.push(['s', b.id, x | 0, y | 0, b.vx | 0, b.vy | 0, kind, owner ? owner.id : 0, w.life, j, solid ? b.z | 0 : EYE_H, b.vz | 0]);
  }
  stepBullets(dt) {
    this.bullets = this.bullets.filter(b => {
      const x2 = b.x + b.vx * dt, y2 = b.y + b.vy * dt, size = b.w.size || 0, s = Math.hypot(b.vx, b.vy) || 1, up = k => b.z + b.vz * dt * k, flat = b.z === null;
      let t = 2, target = null, wall = false;
      for (const r of this.walls) {
        if (b.skip.includes(r)) continue;
        const k = segRect(b.x, b.y, x2, y2, r);
        if (k >= 0 && k < t && (flat || up(k) < (r.tall ? TALL_H : LOW_H))) { t = k; wall = true; }
      }
      if (!flat && b.z + b.vz * dt < 0) { const k = b.z / -(b.vz * dt); if (k < t) { t = Math.max(0, k); wall = true; } } // земля
      const test = (o, r) => {
        const k = segCircle(b.x, b.y, x2, y2, o.x, o.y, r + size);
        if (k < 0 || k >= t || b.hit.has(o)) return;
        if (!flat) { const z = up(k), lo = o.h || 0, hi = lo + (o.type ? tallOf(o.type) : o.cr ? 74 - SQUAT_H : 74); if (z > hi + 8 + size || z < lo - 8 - size) return; } // выше головы или под ногами
        if (b.w.pierce) { b.hit.add(o); this.strike(o, b, 0, 0); } else { t = k; target = o; wall = false; }
      };
      // Купол ловит чужие пули снаружи
      for (const o of this.players.values()) if (o.ab && o.cls === 'phantom' && (!b.owner || this.mode === 'pvp' && b.owner.team !== o.team) && dist(o, b) > DOME) {
        const k = segCircle(b.x, b.y, x2, y2, o.x, o.y, DOME);
        if (k >= 0 && k < t) { t = k; wall = true; target = null; }
      }
      if (!b.owner) { for (const c of this.hubs()) test(c, 42); for (const n of this.npcs) test(n, PR); }
      if (b.owner) for (const e of [...this.enemies]) test(e, ENEMIES[e.type].r);
      for (const o of this.players.values()) if (b.owner ? this.hostile(b.owner, o) : o.st === 0) test(o, PR);
      if (!target && !wall) {
        b.x = x2; b.y = y2; b.life -= dt; if (!flat) b.z += b.vz * dt;
        if (b.life > 0 && b.x > 0 && b.y > 0 && b.x < W && b.y < H) return true;
        if (!b.w.splash) return false;
      } else { b.x += b.vx * dt * t; b.y += b.vy * dt * t; if (!flat) b.z = Math.max(0, up(t)); }
      const type = target && ENEMIES[target.type];
      this.ev.push(['h', b.id, b.x | 0, b.y | 0, b.w.pierce ? 4 : b.w.splash ? 3 : !target ? 0 : type && !type.red ? 2 : 1, b.w.splash || 0, flat ? EYE_H : b.z | 0]);
      const push = b.w.splash ? 160 : 45;
      if (target) this.strike(target, b, b.vx / s * push, b.vy / s * push);
      if (b.w.splash) this.explode(b.x - b.vx / s * 3, b.y - b.vy / s * 3, b, target);
      return false;
    });
  }
  strike(o, b, kx, ky) {
    if (b.w.burn) { o.burn = b.w.burn; o.burnBy = b.owner; }
    if (b.w.cold) { o.cold = Math.min(1, o.cold + b.w.cold); if (o.cold >= 1 && o.type && !ENEMIES[o.type].boss) { o.ice = 2; o.cold = .6; } }
    // взрывы, огонь и удары вблизи броню не замечают
    if (o.type) this.hurtEnemy(o, b.w.dmg * (!b.w.splash && !b.w.burn && ENEMIES[o.type].armor || 1), b.owner, kx, ky); else this.hurtPlayer(o, b.w.dmg, b.owner, { x: o.x - b.vx, y: o.y - b.vy });
  }
  explode(x, y, b, direct) {
    const near = (o, r) => o !== direct && Math.hypot(o.x - x, o.y - y) < b.w.splash + r && sees(this.walls, x, y, o.x, o.y);
    for (const e of [...this.enemies]) if (near(e, ENEMIES[e.type].r)) {
      const a = Math.atan2(e.y - y, e.x - x);
      this.hurtEnemy(e, b.w.dmg * .8, b.owner, Math.cos(a) * 160, Math.sin(a) * 160);
    }
    for (const o of this.players.values()) if (this.hostile(b.owner, o) && near(o, PR)) this.hurtPlayer(o, b.w.dmg * .5, b.owner, { x, y });
  }
  hurtEnemy(e, dmg, by, kx, ky) {
    if (e.hp <= 0) return;
    e.hp -= dmg; e.sleep = false;
    if (!ENEMIES[e.type].heavy) { e.kx += kx; e.ky += ky; }
    if (e.hp > 0) return;
    this.enemies.splice(this.enemies.indexOf(e), 1);
    this.ev.push(['k', e.type, e.x | 0, e.y | 0]);
    by.k++; this.rosterDirty = true;
    this.charge(by, ENEMIES[e.type].ch || 1);
    const boom = ENEMIES[e.type].boom;
    if (boom) { // рвётся и своих задевает
      this.blast(e.x, e.y, boom, ENEMIES[e.type].dmg);
      for (const o of [...this.enemies]) if (dist(o, e) < boom + ENEMIES[o.type].r) this.hurtEnemy(o, 70, by, 0, 0);
    }
    if (e.type === 'cocoon') { this.graves.push({ x: e.x, y: e.y }); if (!this.regrow) this.regrow = 10; for (const q of this.enemies) q.sleep = false; }
    if (e.type === 'nest') this.ev.push(['t', `${by.name} уничтожает гнездо`]);
  }
  shielded(o) { return [...this.players.values()].some(p => p.ab && p.cls === 'phantom' && p.st === 0 && (o.team ?? p.team) === p.team && dist(p, o) < DOME); }
  // src - откуда удар, чтобы щит держал только спереди
  hurtPlayer(p, dmg, by, src) {
    if (p.inv > 0 || p.st > 0 || this.phase !== 'play' || this.shielded(p)) return;
    if (p.npc) {
      if ((p.hp -= dmg) > 0) return;
      this.npcs.splice(this.npcs.indexOf(p), 1);
      this.ev.push(['k', 'player', p.x | 0, p.y | 0], ['t', 'Выживший погиб']);
      return;
    }
    if (p === this.core || p === this.cart) { p.hp = Math.max(0, p.hp - dmg); return; }
    if (p.tur) { // удар принимает турель
      if ((p.tur.hp -= dmg) > 0) return;
      this.ev.push(['h', 0, p.x | 0, p.y | 0, 3, 90], ['t', 'Турель разбита, её можно починить: F']);
      p.tur.hp = 0; p.tur = null; p.mul = 1; p.inv = 1;
      return;
    }
    dmg *= (CLASSES[p.cls].armor || 1) * (p.ab && p.cls === 'jugg' ? .3 : 1);
    if (p.guard && src && angDiff(Math.atan2(src.y - p.y, src.x - p.x), p.ang) < GUARD_ARC) { dmg *= GUARD; this.ev.push(['b', p.x | 0, p.y | 0, a100(p.ang)]); }
    const ar = Math.min(p.ar, dmg); p.ar -= ar; p.hp -= dmg - ar; // сначала броня
    this.ev.push(['o', p.id]);
    if (p.hp > 0) return;
    this.putDown(p);
    p.hp = 0; p.d++; p.rl = p.use = p.ab = 0; this.rosterDirty = true;
    this.ev.push(['k', 'player', p.x | 0, p.y | 0]);
    if (this.mode === 'pve') { p.st = 1; p.t = 25; p.rev = 0; this.ev.push(['t', `${p.name} ранен, помогите`]); return; }
    p.st = 2; p.t = 3; by.k++; this.charge(by, 6);
    this.ev.push(['t', `${by.name} → ${p.name}`]);
    if (++this.score[by.team] >= PVP_GOAL) this.end(`Победили ${by.team ? 'красные' : 'синие'}`);
  }

  stepEnemies(dt) {
    for (const e of [...this.enemies]) { e.ice -= dt; this.status(e, dt, d => this.hurtEnemy(e, d, e.burnBy, 0, 0)); }
    const alive = [...this.players.values()].filter(p => p.st === 0);
    if (!this.enemies.length || !alive.length) return;
    // Кто в дыму, того враги не видят; кто из врагов в дыму, тот слеп сам
    const smoked = o => this.smokes.some(s => dist(s, o) < s.r), seen = alive.filter(p => !smoked(p));
    const hubs = this.hubs(); seen.push(...hubs);
    seen.push(...this.npcs.filter(n => n.lead && !smoked(n)));
    if ((this.flowT -= dt) <= 0 && seen.length) { this.flowT = .25; this.flow.update(seen); this.flowBig.update(seen); }
    const low = this.walls.filter(b => b.tall);
    for (const e of [...this.enemies]) {
      const c = ENEMIES[e.type], big = c.big, walls = big ? low : this.walls;
      if (e.sleep) continue;
      if (!c.spd) { // гнездо или кокон
        if ((e.cd -= dt) > 0 || e.ice > 0 || this.enemies.length >= (14 + 6 * this.players.size) * this.lv.n || !alive.some(p => dist(p, e) < 1000)) continue;
        e.cd = c.cd;
        for (const k of [-1, 1]) this.addEnemy(this.pick(['skitter', 'skitter', 'runner', 'walker']), e.x + k * 20, e.y + 30);
        continue;
      }
      if (!seen.length || smoked(e)) { // бредёт наугад и не нападает
        e.ph += dt; e.ang = e.ph; e.x += Math.cos(e.ph) * c.spd * .3 * dt; e.y += Math.sin(e.ph) * c.spd * .3 * dt;
        collide(e, c.r, walls);
        continue;
      }
      let p = seen[0], d = Infinity;
      for (const o of seen) { const k = Math.hypot(o.x - e.x, o.y - e.y); if (k < d) { d = k; p = o; } }
      const direct = Math.atan2(p.y - e.y, p.x - e.x);
      const clear = !walls.some(b => segRect(e.x, e.y, p.x, p.y, b, c.r - 3) >= 0);
      let a = clear ? direct : (big ? this.flowBig : this.flow).dir(e.x, e.y);
      e.ph += dt * 5;
      if (e.type === 'skitter' && d > 120) a += Math.sin(e.ph) * .6;
      e.ang = clear ? direct : a;
      e.cd -= dt; e.rcd -= dt; e.halt -= dt; e.rush -= dt;
      const canSpit = c.range && d < c.range && sees(this.walls, e.x, e.y, p.x, p.y), touch = d < c.r + (hubs.includes(p) ? 42 : PR) + (p.h > STEP_H ? 40 : 9); // до стоящего на мешках дотянутся снизу
      if (e.cd <= 0 && e.ice <= 0 && this.phase === 'play') {
        if (touch && c.boom) { this.enemies.splice(this.enemies.indexOf(e), 1); this.ev.push(['k', e.type, e.x | 0, e.y | 0]); this.blast(e.x, e.y, c.boom, c.dmg); continue; }
        if (touch) { e.rush = 0; e.cd = c.cd; this.hurtPlayer(p, c.dmg, null, e); this.ev.push(['h', 0, p.x | 0, p.y | 0, 1]); }
        else if (canSpit) {
          e.cd = c.cd;
          const acid = { dmg: 14, spd: 380, life: 1.6 };
          for (const k of c.fan || [0]) this.shoot(e.x, e.y, direct + k, c.fire ? { dmg: 11, spd: 430, life: 1.5 } : acid, c.fire ? 'fire' : 'acid', null, 0, p.in?.pt != null ? { z: c.fire ? 130 : tallOf(e.type) * .7, to: p.h + (p.cr ? 20 : 34), d } : null);
          if (c.fire) for (const [q, w] of [[0, 0], [1, -110], [1, 110]]) { const x = p.x + Math.cos(direct + 1.57) * w + Math.cos(direct) * q * 60, y = p.y + Math.sin(direct + 1.57) * w + Math.sin(direct) * q * 60; this.zones.push({ x, y, r: 125, dmg: 26, t: 1.15 }); this.ev.push(['z', x | 0, y | 0, 125, 1.15, 1]); } // земля горит: круги видно заранее
          this.brood(e, c);
        }
        // Рывок и удар по земле видно заранее: красный круг, от него можно уйти
        if (c.rush && e.rcd <= 0 && clear && d > 130 && d < 520) { e.rcd = 7; e.halt = .55; e.rush = 1.5; e.ra = direct; this.ev.push(['z', e.x | 0, e.y | 0, c.r + 25, .55]); }
        if (c.slam && e.rcd <= 0 && d < c.slam.r * .8) {
          e.rcd = c.slam.cd; e.halt = 1; this.brood(e, c);
          this.zones.push({ x: e.x, y: e.y, r: c.slam.r, dmg: c.slam.dmg, t: 1 }); this.ev.push(['z', e.x | 0, e.y | 0, c.slam.r, 1]);
        }
      }
      const dash = c.rush && e.rush > 0; if (dash) a = e.ra;
      const v = touch || (canSpit && !big && d < c.range * .75) || e.ice > 0 || e.halt > 0 ? 0 : (dash ? c.rush : c.spd) * (1 - e.cold * .5);
      e.x += (Math.cos(a) * v + e.kx) * dt; e.y += (Math.sin(a) * v + e.ky) * dt;
      e.kx *= .85; e.ky *= .85;
      for (const o of this.enemies) {
        if (o === e) continue;
        const dx = e.x - o.x, dy = e.y - o.y, m = c.r + ENEMIES[o.type].r - 4, q = Math.hypot(dx, dy);
        if (q < m && q > 0) { const s = (m - q) * (big ? .05 : .3) / q; e.x += dx * s; e.y += dy * s; }
      }
      for (const o of alive) if (o.ab && o.cls === 'phantom') { // в купол не войти
        const q = dist(e, o) || 1, m = DOME + c.r;
        if (q < m) { e.x = o.x + (e.x - o.x) / q * m; e.y = o.y + (e.y - o.y) / q * m; }
      }
      collide(e, c.r, walls);
    }
  }

  brood(e, c) { if (c.brood && this.enemies.length < this.lv.cap - 10) for (let k = 0; k < 2; k++) { const a = this.rand() * 6.28, d = c.portal ? 120 : 34, x = Math.max(60, Math.min(W - 60, e.x + Math.cos(a) * d)), y = Math.max(60, Math.min(H - 60, e.y + Math.sin(a) * d)); this.addEnemy(c.portal && !k ? 'knight' : this.pick(c.brood), x, y); if (c.portal) this.ev.push(['y', x | 0, y | 0]); } }

  // Общая часть кадра для всех; личная часть - в me()
  snapshot() {
    const r = Math.round, a = v => r(v * 100) / 100, crates = this.crates.filter(c => !c.t).map(c => [c.id, c.k, c.x, c.y, c.w]);
    if (this.miracle) crates.push([99, 'miracle', this.miracle.x, this.miracle.y, Math.ceil(this.miracle.t)]);
    return {
      st: [this.phase, this.wave, this.queue.length + this.enemies.length, Math.ceil(this.timer), this.score, this.msg, this.night ? 1 : 0, this.goal(), this.open, this.paused ? 1 : 0],
      p: [...this.players.values()].map(p => {
        const g = this.held(p);
        return [p.id, r(p.x), r(p.y), a(p.ang || 0), Math.ceil(p.hp), p.st, g ? g.w : SLOTS[p.sel - 2],
          p.mt > 0 ? 1 : 0, p.in.l ? 1 : 0, Math.ceil(p.t), a(p.rev), p.inv > 0 ? 1 : 0, p.rl > 0 ? Math.max(.01, a(1 - p.rl / WEAPONS[g.w].rl)) : 0, a(p.use),
          (p.burn > 0 ? 1 : 0) + (p.cold > .3 ? 2 : 0) + (p.nv > 0 ? 8 : 0) + (p.guard ? 16 : 0) + (p.cr ? 32 : 0) + (p.run ? 64 : 0), Math.ceil(p.ab), p.fix, p.carry ? 1 : 0, Math.ceil(p.ar), r(p.h), a(p.in.pt || 0)];
      }),
      e: this.enemies.map(e => [e.id, e.type, r(e.x), r(e.y), a(e.ang), a(e.hp / e.max), (e.burn > 0 ? 1 : 0) + (e.cold > .3 ? 2 : 0) + (e.ice > 0 ? 4 : 0)]),
      c: crates,
      // Предметы на карте: вид, место, прочность или готовность, угол или остаток времени, прочее
      o: [...this.turrets.map(t => ['tur', t.x, t.y, a(t.hp / t.max), a(t.ang), a(t.fix)]), ...this.gens.map(g => ['gen', g.x, g.y, a(g.v)]), ...(this.core ? [['core', this.core.x, this.core.y, a(this.core.hp / this.core.max)]] : []),
        ...this.levers.map(l => ['lever', l.x, l.y, a(l.v), a(this.pull)]), ...this.blocks.filter(b => b.v < 1).map(b => ['block', r(b.x), r(b.y), a(b.v)]), ...this.cells.filter(c => !c.by).map(c => ['cell', r(c.x), r(c.y)]),
        ...(this.lift ? [['lift', this.lift.x, this.lift.y]] : []), ...(this.ship ? [['ship', this.ship.x, this.ship.y, this.clock > 120 ? 0 : 1]] : []), ...(this.cart ? [['cart', r(this.cart.x), r(this.cart.y), a(this.progress()), a(this.cart.ang), a(this.cart.hp / this.cart.max)]] : []),
        ...(this.point ? [['zone', this.point.x, this.point.y, a(this.point.v), this.point.on ? 1 : 0]] : []), ...(this.box ? [['box', this.box.x, this.box.y, a(this.box.spin), Math.ceil(this.box.t)]] : []),
        ...this.npcs.map(n => ['npc', r(n.x), r(n.y), a(n.hp / n.max), n.lead ? 1 : 0, n.npc]),
        ...this.smokes.map(s => ['smoke', r(s.x), r(s.y), a(s.t), s.team, s.r]), ...this.strikes.map(s => ['strike', r(s.x), r(s.y), s.n, s.owner.team])],
      ev: this.ev,
    };
  }
  me(id) {
    const p = this.players.get(id), a2 = v => Math.floor(v * 100) / 100;
    return { fc: p.fc, x: p.x, y: p.y, v: p.mul, sel: p.sel, slots: p.slots, rl: p.rl, it: p.it, nades: p.nades, smk: p.smk, nv: Math.ceil(p.nv), ch: a2(p.ch), stam: a2(p.stam / STAMINA), tired: p.tired, ab: Math.ceil(p.ab), tur: p.tur ? a2(p.tur.hp / p.tur.max) : 0, sp: p.sp && { w: p.sp.w, t: Math.ceil(p.sp.t) } };
  }
  roster() { return [...this.players.values()].map(p => [p.id, p.name, p.cls, p.team, p.k, p.d]); }
}
