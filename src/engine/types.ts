export type Money = number;
export type Tone = 'info' | 'good' | 'bad' | 'warn';
export type FacilityKey = 'zemin' | 'isik' | 'soyunma' | 'kantin';
export type SlotStatus = 'bos' | 'rezerve' | 'oynaniyor' | 'oynandi' | 'iptal' | 'gelmedi';
export type TxCategory =
  | 'saha' | 'kantin' | 'arac' | 'tamir' | 'bakim' | 'yatirim_tesis'
  | 'maas' | 'kira' | 'fatura' | 'senet' | 'alacak' | 'borc_alim'
  | 'borsa' | 'altin' | 'yan_gelir' | 'ceza' | 'diger';

export interface Facility { level: number; condition: number }

export interface Team {
  id: string;
  name: string;
  captain: string;
  regular: boolean;
  weekday: number;
  hour: number;
  price: Money;
  reliability: number; // 0..1
  satisfaction: number; // 0..100
  active: boolean;
}

export interface PitchSlot {
  hour: number;
  price: Money;
  status: SlotStatus;
  teamId: string | null;
  teamName: string;
  captain: string;
  regular: boolean;
  reliability: number;
  deposit: Money;
  cancelChecked: boolean;
  callPending: boolean;
}

export interface Pitch {
  basePrice: Money;
  facilities: Record<FacilityKey, Facility>;
  slots: PitchSlot[];
  teams: Team[];
  staffName: string;
  staffMood: number; // 0..100
  staffWageBonus: Money;
  kantinBoostDays: number;
  curfewTonight: boolean;
  rainTonight: boolean;
}

export type DefectPart = 'motor' | 'sanziman' | 'kaporta' | 'boya' | 'elektrik' | 'suspansiyon';
export interface Defect { id: string; part: DefectPart; label: string; repairCost: Money; valueHit: Money }

export interface Vehicle {
  id: string;
  title: string;
  year: number;
  km: number;
  fuel: string;
  color: string;
  marketValue: Money; // kusursuz hali
  boughtFor: Money;
  hidden: Defect[]; // oyuncunun bilmediği kusurlar
  revealed: Defect[]; // bilinen, tamir edilmemiş kusurlar
  expertiseDone: boolean;
  listPrice: Money | null;
  daysInStock: number;
  status: 'stokta' | 'tamirde' | 'kaporali' | 'satildi';
  repairReadyDay: number | null;
  deposit: { amount: Money; price: Money; buyer: string; dueDay: number } | null;
  soldFor: Money | null;
}

export interface Note {
  id: string;
  direction: 'borc' | 'alacak';
  amount: Money;
  dueDay: number;
  counterparty: string;
  reason: string;
  defaultRisk: number; // alacak için ödenmeme ihtimali
  rescheduled: number;
  protested: boolean;
  status: 'acik' | 'odendi' | 'karsiliksiz';
}

export interface Transaction { day: number; minute: number; amount: Money; category: TxCategory; text: string }

export interface Stock {
  ticker: string;
  name: string;
  sector: string;
  price: number;
  prevClose: number;
  vol: number;
  drift: number;
  pendingShock: number;
  history: number[];
}

export interface Holding { qty: number; avgCost: number }

export interface Market {
  stocks: Stock[];
  holdings: Record<string, Holding>;
  goldPrice: number;
  goldPrev: number;
  goldHistory: number[];
  goldGrams: number;
  goldAvgCost: number;
  pending: { amount: Money; day: number }[]; // T+2 takas
}

export interface EventInstance { uid: string; defId: string; ctx: Record<string, any> }

export interface LogEntry { day: number; minute: number; text: string; tone: Tone }

export interface DayReport {
  day: number;
  income: Partial<Record<TxCategory, Money>>;
  expense: Partial<Record<TxCategory, Money>>;
  net: Money;
  startCash: Money;
  endCash: Money;
  matchesPlayed: number;
  highlights: string[];
}

export interface Outcome { won: boolean; title: string; text: string; netWorth: Money }

export interface GameState {
  version: 1;
  seed: number;
  rng: number;
  day: number;
  minute: number;
  cash: Money;
  trust: number; // esnaf güveni 0..100
  satisfaction: number; // müşteri memnuniyeti 0..100
  protests: number;
  pitch: Pitch;
  gallery: { vehicles: Vehicle[] };
  ledger: { notes: Note[]; tx: Transaction[] };
  market: Market;
  activeEvent: EventInstance | null;
  eventQueue: EventInstance[];
  cooldowns: Record<string, number>; // eventId -> tekrar çıkabileceği gün
  log: LogEntry[];
  phase: 'playing' | 'dayEnd' | 'over';
  closing: boolean;
  dayStartCash: Money;
  report: DayReport | null;
  outcome: Outcome | null;
  uidCounter: number;
}
