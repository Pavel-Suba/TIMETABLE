import type { IconKey } from '../types/models';

export type IconCategoryId =
  | 'all'
  | 'morning-hygiene'
  | 'food'
  | 'school-work'
  | 'play-sport'
  | 'evening-sleep'
  | 'home-health';

export interface IconCategoryDef {
  id: IconCategoryId;
  labelCs: string;
  labelEn: string;
  icons: IconKey[];
}

export const ICON_LABELS: Record<IconKey, string> = {
  sun: 'Sluníčko / Ráno',
  'cloud-sun': 'Dopoledne',
  sunset: 'Odpoledne',
  moon: 'Měsíček / Večer',
  alarm: 'Ranní vstávání / Budík',
  'wash-hands': 'Mytí rukou / Ranní hygiena',
  toothbrush: 'Čištění zoubků',
  shower: 'Sprcha / Hygiena',
  bath: 'Koupání',
  toilet: 'Nočník / WC',
  tshirt: 'Oblékání',
  pajamas: 'Pyžamo / Chystání do postele',
  bed: 'Postýlka / Pohádka',
  sleep: 'Spaní / Zzz',
  breakfast: 'Snídaně',
  snack: 'Svačina',
  lunch: 'Oběd',
  dinner: 'Večeře',
  water: 'Pitný režim / Voda',
  coffee: 'Káva / Ranní rituál',
  cooking: 'Vaření',
  backpack: 'Aktovka / Školka',
  school: 'Škola',
  'after-school': 'Družina',
  pencil: 'Domácí úkoly / Učení',
  book: 'Čtení / Knížka',
  duolingo: 'Duolingo / Jazyky',
  databricks: 'Databricks / Data',
  globe: 'Studijní web',
  laptop: 'Počítač / Práce',
  briefcase: 'Projekt / Práce',
  brain: 'Opakování učiva',
  calendar: 'Plánování / Schůzka',
  phone: 'Telefonát / Hovor',
  car: 'Auto / Dojíždění',
  bus: 'Autobus / MHD',
  soccer: 'Fotbal / Sport',
  swimming: 'Plavání',
  bike: 'Kolo / Venku',
  dumbbell: 'Cvičení',
  walk: 'Procházka',
  dog: 'Venčení psa / Mazlíček',
  music: 'Hudebka / Kroužek',
  art: 'Malování / Tvoření',
  gamepad: 'Volný čas / Hry',
  tv: 'Pohádka / TV',
  meditation: 'Odpočinek / Relax',
  medicine: 'Braní léků / Vitamíny',
  doctor: 'Lékař / Zubař',
  toys: 'Úklid hraček',
  vacuum: 'Úklid pokojíčku / Vysávání',
  laundry: 'Praní prádla',
  shopping: 'Nákup / Obchod',
  heart: 'Srdíčko / Rodina',
  star: 'Hvězdička',
  trophy: 'Odměna / Pohár',
  rocket: 'Raketka / Cíl',
  check: 'Splněno',
};

export const ALL_ICON_KEYS = Object.keys(ICON_LABELS) as IconKey[];

export const ICON_CATEGORIES: IconCategoryDef[] = [
  {
    id: 'all',
    labelCs: 'Vše',
    labelEn: 'All',
    icons: ALL_ICON_KEYS,
  },
  {
    id: 'morning-hygiene',
    labelCs: 'Ráno a hygiena',
    labelEn: 'Morning & Hygiene',
    icons: ['alarm', 'sun', 'cloud-sun', 'wash-hands', 'toothbrush', 'shower', 'bath', 'toilet', 'tshirt'],
  },
  {
    id: 'food',
    labelCs: 'Jídlo',
    labelEn: 'Food & Drink',
    icons: ['breakfast', 'snack', 'lunch', 'dinner', 'water', 'coffee', 'cooking'],
  },
  {
    id: 'school-work',
    labelCs: 'Škola a práce',
    labelEn: 'School & Work',
    icons: [
      'backpack',
      'school',
      'after-school',
      'pencil',
      'book',
      'duolingo',
      'databricks',
      'globe',
      'laptop',
      'briefcase',
      'brain',
      'calendar',
      'phone',
      'car',
      'bus',
    ],
  },
  {
    id: 'play-sport',
    labelCs: 'Pohyb a volný čas',
    labelEn: 'Play & Sport',
    icons: ['soccer', 'swimming', 'bike', 'dumbbell', 'walk', 'dog', 'music', 'art', 'gamepad', 'tv'],
  },
  {
    id: 'evening-sleep',
    labelCs: 'Večer a spánek',
    labelEn: 'Evening & Sleep',
    icons: ['sunset', 'pajamas', 'bed', 'sleep', 'moon', 'bath', 'book', 'meditation'],
  },
  {
    id: 'home-health',
    labelCs: 'Domácnost a zdraví',
    labelEn: 'Home & Health',
    icons: ['medicine', 'doctor', 'toys', 'vacuum', 'laundry', 'shopping', 'heart', 'star', 'trophy', 'rocket', 'check'],
  },
];
