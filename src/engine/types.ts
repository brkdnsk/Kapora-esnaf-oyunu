export type Money = number;
export type Tone = 'info' | 'good' | 'bad' | 'warn';
export type FacilityKey = 'zemin' | 'isik' | 'soyunma' | 'kantin';
/** Sonradan satın alınıp kilidi açılan tesisler */
export type ExtraKey = 'cit' | 'dus' | 'kamera' | 'ses' | 'otopark' | 'cati' | 'isitma' | 'tribun' | 'okul' | 'fizyo';
export type SlotStatus = 'bos' | 'rezerve' | 'oynaniyor' | 'oynandi' | 'iptal' | 'gelmedi';
export type TxCategory =
  | 'saha' | 'kantin' | 'arac' | 'tamir' | 'bakim' | 'yatirim_tesis'
  | 'maas' | 'kira' | 'fatura' | 'senet' | 'alacak' | 'borc_alim'
  | 'borsa' | 'altin' | 'yan_gelir' | 'ceza' | 'diger' | 'isletme' | 'hayat' | 'sube' | 'kulup';

export type BizId = 'kahvehane' | 'yikama' | 'lastikci';
export interface BizState {
  level: number;
  condition: number; // 0..100
  openedDay: number;
  todayCustomers: number;
  todayIncome: Money;
  lastDayIncome: Money; // dünkü net
  boostDays: number;
  /** İşe özgü eklentiler (dev ekran, köpük makinesi, lift...) */
  addons?: string[];
  /** Kahvehane akşam programı / yıkama paketi */
  mode?: string;
  /** Lastikçi: depodaki lastik takımı */
  stock?: number;
}

export interface Facility { level: number; condition: number; /** küçük geliştirme adımı 0..10 */ step?: number }

export type SemtId = 'merkez' | 'sanayi' | 'sahil';
/** Kurumsal anlaşma: akşam saati kontratı (saha) ya da filo siparişi (galeri) */
export interface Contract {
  id: string;
  kind: 'saat' | 'filo';
  firm: string;
  status: 'teklif' | 'aktif';
  /** Teklif bu güne kadar bekler */
  offerUntil: number;
  /** saat: haftanın günü, saat, maç başı ücret, kalan hafta */
  wd?: number;
  hour?: number;
  price?: Money;
  weeksLeft?: number;
  /** filo: segment, adet, teslim edilen, son gün, bitirme primi */
  segment?: string;
  need?: number;
  got?: number;
  untilDay?: number;
  bonus?: Money;
}

export interface Branch {
  id: string;
  semt: SemtId;
  level: number;
  condition: number;
  openedDay: number;
  manager: 'usta' | 'akraba';
  price: Money;
  lastMatches: number;
  lastNet: Money;
  /** toplam yatırım (net durum için) */
  invested: Money;
  /** İndirim kampanyası: kalan gün (fiyat %10 düşük, talep artar) */
  promoDays?: number;
  /** Sözleşme: maaşlı müdür (varsayılan), yüzdelik müdür ya da kiraya verilmiş */
  deal?: 'maas' | 'yuzde' | 'kira';
  /** Sözleşmenin en son değiştiği gün (haftada bir değişir) */
  dealDay?: number;
  /** Kiracının geciktirdiği kira */
  leaseOwed?: Money;
}

export interface Player { id: string; name: string; pos: 'K' | 'D' | 'O' | 'F'; age: number; power: number; wage: Money; mood: number; injured: number;
  /** Pazarda kiralık teklif: bedel; kadroda kiralıksa dönüş günü */
  loanFee?: Money; loanUntil?: number;
  /** Transfer listesinde: teklif beklenir */
  listed?: boolean;
  /** Forma numarası */
  no?: number;
  /** Ulaşabileceği en yüksek güç; biriken gelişim (1 olunca güç artar); son özel antrenman günü */
  pot?: number; xp?: number; trained?: number;
  /** Kart cezası: kaçıracağı maç; sezonda gördüğü sarı */
  ban?: number; yellow?: number;
  /** Transferle geldiği gün ve ödenen bonservis */
  since?: number; paid?: Money }
export type KitPattern = 'duz' | 'dikey' | 'kusak' | 'yarim' | 'capraz' | 'omuz' | 'damali' | 'yildiz';
export type CrestShape = 'kalkan' | 'yuvarlak' | 'eski';
export type CrestSymbol = 'harf' | 'yildiz' | 'simsek' | 'top' | 'tac' | 'dalga' | 'kartal';
export interface ClubKit { c2: string; pattern: KitPattern; crest: CrestShape; symbol: CrestSymbol }
export type Formation = '4-4-2' | '4-3-3' | '3-5-2' | '4-5-1' | '5-3-2';
/** Transfer pazarlık masası */
export interface TransferNeg {
  id: string;
  /** Menajerin şu an istediği */
  ask: Money;
  /** Gizli taban: bunun altına inmez */
  floor: Money;
  patience: number;
  maxPatience: number;
  round: number;
  promised?: boolean;
  gifted?: boolean;
  lines: { me: boolean; text: string; amount?: Money }[];
  done?: 'imza' | 'kacti';
  paid?: Money;
}
export interface LeagueTeam { name: string; power: number; pts: number; gf: number; ga: number; played: number; me?: boolean }
export interface ClubMatch { week: number; home: string; away: string; hg?: number; ag?: number }
export interface Club {
  name: string;
  color: string;
  founded: number;
  tier: number;
  week: number;
  players: Player[];
  market: Player[];
  marketDay: number;
  table: LeagueTeam[];
  fixtures: ClubMatch[];
  tactic: 'savunma' | 'dengeli' | 'hucum';
  lastResult?: { opp: string; gf: number; ga: number; week: number; goals: string[] };
  sponsor: Money;
  /** Üst üste lig galibiyeti */
  streak?: number;
  /** Mahallede maç havası: galibiyetle artar, sonraki iç saha maçının seyircisini büyütür (0..HYPE_MAX) */
  hype?: number;
  history: { season: number; tier: number; pos: number }[];
  /** Canlı maç: dakika dakika olaylar, devre arası ve penaltı kararı */
  live?: LiveMatch;
  /** Kiralık oyuncular: id -> dönüş günü */
  loans?: Record<string, number>;
  /** Tribün lideri: seyirci ve iç saha avantajı getirir, arada taşkınlık çıkarır */
  lider?: { name: string; heat: number; since: number };
  /** Forma ikinci rengi, deseni, arma şekli ve sembolü */
  kit?: ClubKit;
  formation?: Formation;
  /** Elle seçilmiş ilk 11: diziliş yuvası sırasıyla oyuncu id'si (yoksa otomatik) */
  xi?: (string | null)[];
  /** Hazırlık maçı: bedava hakkın kullanıldığı hafta ve ek haklar */
  friendly?: { week?: number; extra?: number };
  /** Kulüp rehberi görüldü */
  guide?: boolean;
  /** Bugünkü özel antrenman sayısı */
  train?: { day: number; n: number };
  /** Kaptan oyuncunun id'si */
  captain?: string;
  /** Süren transfer pazarlığı */
  neg?: TransferNeg;
  /** Hafta sonu kupası */
  cup?: ClubCup;
}
export interface LiveEvent { min: number; kind: 'gol' | 'kacti' | 'kurtaris' | 'kart' | 'penalti' | 'devre' | 'bitis' | 'kenar' | 'kirmizi' | 'sakat' | 'degisiklik' | 'an'; me: boolean; text: string; /** Golü atan, kartı gören */ who?: string }
export interface LiveMatch {
  day: number;
  opp: string;
  home: boolean;
  gf: number;
  ga: number;
  events: LiveEvent[];
  phase: 'ilk' | 'devre' | 'penalti' | 'olay' | 'an' | 'frikik' | 'bitti';
  /** Oynanan dakika (eski kayıtta yok: maç baştan sona oynanmıştı) */
  t?: number;
  /** Sahadakiler, yuva sırasıyla; red: atıldı, yeri boş kalır; fresh: ikinci yarıda girdi */
  xi?: { id: string | null; pos: Player['pos']; red?: boolean; fresh?: boolean }[];
  /** Maça kaç kişi çıktık */
  start?: number;
  subs?: number;
  /** Oyundan çıkanlar, sarı görenler, atılanlar (ceza maçıyla), sakatlananlar */
  out?: string[];
  yellow?: string[];
  red?: { id: string; ban: number }[];
  hurt?: string[];
  oppRed?: number;
  /** Rakip gücü (lig tablosunda olmayan rakip için) */
  pow?: number;
  /** Kararların etkisi */
  adj?: { att: number; def: number; pow: number };
  /** 2. yarıda gelecek penaltı */
  penMin?: number;
  /** Maçı durduran olay */
  olay?: { kind: 'kirmizi' | 'sakat'; name: string; min: number };
  /** Hazırlık maçı: puan yok */
  friendly?: { lvl: 'kolay' | 'denk' | 'zor'; fans?: number; income?: Money; grew?: string[] };
  /** Kodla meydan okuma: arkadaşın takımına karşı dostluk maçı; rematch: maç sonu rövanş kodu */
  duel?: { team: DuelTeam; rematch?: string };
  /** 2. yarıda penaltı dakikası ve kalan yarının ayarı */
  pen?: { min: number; taker: string };
  ht?: 'devam' | 'hucum' | 'kapan' | 'moral';
  /** Devre arası konuşması (karttan önce seçilir) */
  talk?: HalfTalk;
  /** Kritik anların dakikası ve yönü (maç başında çekilir) */
  anlar?: { min: number; side: 'hucum' | 'savunma' }[];
  /** Süren kritik an: durum, oyuncu, varsayılan seçim */
  an?: KritikAn;
  /** Kupa maçı: tur (0 çeyrek, 1 yarı, 2 final); tarafsız sahada oynanır */
  cup?: { round: number };
  /** Kupada seri penaltılar: atılan vuruşlar (true gol) */
  so?: { me: boolean[]; op: boolean[] };
  seen?: boolean;
}
export type HalfTalk = 'bastir' | 'sakin' | 'gurur' | 'hayal';
export interface KritikAn {
  min: number;
  side: 'hucum' | 'savunma';
  /** Durum: hücumda birebir/kalabalik/kanat, savunmada kontra/orta/birebir */
  sit: string;
  /** Pozisyondaki bizim oyuncu */
  who: string;
  /** Karar verilmezse seçilen */
  def: number;
  /** Son kararın sonucu (arayüz animasyonu için) */
  res?: 'gol' | 'kacti' | 'kurtardi' | 'yedik' | 'penalti' | 'frikik' | 'kart';
  pick?: number;
}
export interface ClubCup {
  /** Kulübün kaçıncı sezonunda çekildi */
  season: number;
  /** Kura sırası: (0,1) (2,3) (4,5) (6,7) çeyrek final eşleşmeleri */
  teams: { name: string; power: number; me?: boolean }[];
  /** Her turun maç sonuçları: kazananın kura indeksi, skor, varsa penaltılar */
  res: { a: number; b: number; ag: number; bg: number; pa?: number; pb?: number; w: number }[][];
  /** Turların oynanacağı günler (cumartesi) */
  days: number[];
  /** Kaçıncı turda (3: bitti) */
  round: number;
  out?: boolean;
  champ?: string;
  /** Kupa başarısının saha talebine etkisi */
  buzzUntil?: number;
  buzzMul?: number;
}

export interface Team {
  id: string;
  name: string;
  captain: string;
  regular: boolean;
  weekday: number;
  hour: number;
  price: Money;
  reliability: number; // 0..1
  satisfaction: number; // 0..100 (sadakat)
  active: boolean;
  /** Mahalle takımı huyu (eski kayıtlarda yok) */
  trait?: TraitId;
  /** Bizim sahada oynadığı maç */
  played?: number;
  /** Lig gücü 40..90 */
  str?: number;
  /** Önceki semtten seninle gelen sadık takım: geldiği semt */
  loyal?: DistrictId;
  /** Üst üste yenilgi (+) ya da galibiyet (-) serisi */
  run?: number;
  /** Küsüp gittiği gün: bir süre sonra geri dönebilir */
  leftDay?: number;
  /** Abonelik: kaçıncı maçta abonelik isteyecek, abone olduğu gün, üst üste kaçırılan saat */
  askAt?: number;
  since?: number;
  missed?: number;
}
export type TraitId = 'sadik' | 'cimri' | 'gurme' | 'asabi' | 'veresiye' | 'titiz';

export type MenuKey = 'tost' | 'gozleme' | 'kumpir';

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
  /** Bu maçta tezgâha geçildi mi */
  /** true: oyuncu tezgâhtaydı · 'k': kantinci sattı */
  tezgah?: boolean | 'k';
  /** Mahalle ligi maçıysa fikstür sırası */
  lig?: number;
  /** Bu maçta sahaya dokunup coşturma sayısı */
  cheer?: number;
}

export interface Kompleks { level: number; condition: number; invested: Money; lastMatches: number; lastNet: Money; /** Süren inşaat */ building?: { lv: number; done: number; days: number } }

export interface Pitch {
  basePrice: Money;
  facilities: Record<FacilityKey, Facility>;
  /** Satın alınmış ek tesisler (eski kayıtlarda yok) */
  extras?: Partial<Record<ExtraKey, Facility>>;
  slots: PitchSlot[];
  teams: Team[];
  kantinBoostDays: number;
  /** Telefonla gelen rezervasyon: sor = kart aç, yaz = direkt yaz, kapora = kapora iste */
  bookingPolicy?: 'sor' | 'yaz' | 'kapora';
  /** Son dakika iptalinde kart açılmadığı günler için kural: kabul et ya da yerine takım ara */
  /** Kantin menüsü: fiyat ve stok */
  menu?: Partial<Record<MenuKey, { price: Money; stock: number }>>;
  cancelRule?: 'kabul' | 'bul';
  /** İptal kartının en son açıldığı gün (kart en çok 5 günde bir gelir) */
  cancelCardDay?: number;
  /** LED dönüşümü yapıldı: aydınlatma gideri düşük */
  led?: boolean;
  curfewTonight: boolean;
  rainTonight: boolean;
  /** Ana tesisin ek sahaları: 1 ikinci saha, 2 kapalı saha */
  kompleks?: Kompleks;
  /** Bugün saat dolu diye kaçan aramaların beklenen sayısı (RNG kullanmaz) */
  turned?: { day: number; exp: number };
  /** Gündüz işleri: futbol okulu, şirket maçı, hafta sonu turnuvası */
  daytime?: { okulDay?: number; okulKids?: number; corpDay?: number; corpLeft?: number; corpWd?: number; tournament?: { day: number; teams: number; fee: number; done?: boolean } };
}

export type DefectPart = 'motor' | 'sanziman' | 'kaporta' | 'boya' | 'elektrik' | 'suspansiyon' | 'tramer' | 'km';
/** repairCost 0 → tamir edilemez (değişen parça, tramer, km) */
export interface Defect { id: string; part: DefectPart; label: string; repairCost: Money; valueHit: Money }

export interface Vehicle {
  id: string;
  title: string;
  segment: string;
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
  /** Oto yıkamada yıkandığı gün: birkaç gün vitrinde daha değerli görünür */
  washedDay?: number;
  repairReadyDay: number | null;
  repairReadyHour?: number;
  peeked?: boolean;
  deposit: { amount: Money; price: Money; buyer: string; dueDay: number } | null;
  soldFor: Money | null;
  /** Emanet (konsinye) araç: satılınca sahibine payout ödenir, satılmazsa geri alır */
  consign?: { owner: string; payout: Money; untilDay: number } | null;
  /** Satıcının anlattığı geçmiş; storyLie: ekspertiz yalanı ortaya çıkarır */
  story?: string;
  storyLie?: boolean;
  /** Nadir koleksiyon modeli */
  nadir?: string;
  /** Pert ihalesinden alınmış ağır hasarlı araç */
  pert?: boolean;
}

export type SellerType = 'sahibinden' | 'galerici' | 'acil';

export interface CarOffer {
  id: string;
  vehicle: Vehicle;
  seller: string;
  sellerType: SellerType;
  ask: Money;
  reservation: Money; // gizli: satıcının inebileceği en düşük fiyat (nakit)
  patience: number;
  expiresDay: number;
  acceptsSenet: boolean;
  blurb: string;
}

export type PayMode = 'nakit' | 'senet' | 'kapora' | 'takas';

/** Reddin gerekçesi: gerçek hesaptan gelir (bkz. negotiation.ts rejectWhy) */
export type NegWhy = 'butce' | 'kusur' | 'acele_yok' | 'zarar' | 'kirildi' | 'sabir' | 'son_soz';
export interface NegMessage { from: 'npc' | 'me' | 'sys'; text: string; why?: NegWhy }

export interface Negotiation {
  side: 'alis' | 'satis';
  refId: string; // alışta ilan id, satışta araç id
  title: string;
  npc: string;
  arch: string;
  archLabel: string;
  reservation: Money; // gizli: alışta satıcının tabanı, satışta alıcının tavanı (nakit bazında)
  current: Money; // karşı tarafın şu anki fiyatı (nakit bazında)
  lastMine: Money | null;
  patience: number;
  maxPatience: number;
  mood: number;
  concession: number;
  askedLast: boolean;
  final: boolean;
  mode: PayMode;
  modes: PayMode[];
  trade: { vehicle: Vehicle; value: Money } | null;
  buyerRisk: number;
  messages: NegMessage[];
  result: null | 'deal' | 'left';
  dealPrice: Money | null;
  /** Satışta: alıcının bilinen kusur yüzünden tavanından düştüğü tutar ve kusurun adı */
  defectCut?: Money;
  defectLabel?: string;
}

export type StaffRole = 'sahaci' | 'usta' | 'bekci' | 'sosyal' | 'kantinci';

export interface Staff {
  id: string;
  name: string;
  role: StaffRole;
  skill: number; // 0..100 — işini bilme
  temper: number; // 0..1 — kapris
  wage: Money; // günlük yevmiye
  expect: Money; // hak ettiğini düşündüğü yevmiye (zamanla artar)
  mood: number; // 0..100
  days: number; // kaç gündür çalışıyor
  absentToday: boolean;
  lowMoodDays: number;
  bio: string;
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

/** Dükkânın başında olmayınca kaçan fırsatlar */
export interface Missed { kapi?: number; telefon?: number; teklif?: number; firsat?: number }

export interface DayReport {
  day: number;
  income: Partial<Record<TxCategory, Money>>;
  expense: Partial<Record<TxCategory, Money>>;
  net: Money;
  startCash: Money;
  endCash: Money;
  startNet?: Money;
  endNet?: Money;
  matchesPlayed: number;
  highlights: string[];
  /** Günü bitir ile hızlı geçerken kaçanlar */
  missed?: Missed;
  /** Bu akşamın kiralık maçları: skor, öne çıkan oyuncu */
  macs?: { hour: number; team: string; a: number; b: number; star: string; starGoals: number; kavga: boolean }[];
  /** Saat dolu olduğu için geri çevrilen tahmini takım sayısı */
  turned?: number;
  /** Net durum düştüyse: nedeni ve öneri (en çok iki satır) */
  why?: string[];
  /** Ödüllü reklamla alınan gün sonu bonusu (alındıysa tutar) */
  adBonus?: Money;
}

export interface Outcome { won: boolean; title: string; text: string; netWorth: Money }

export interface GameState {
  /** Usta defterinden gelen kalıcı avantajlar */
  perks?: string[];
  /** Son haftalık çarşı sırası */
  carsiRank?: number;
  version: 3;
  difficulty?: 'kolay' | 'normal' | 'zor';
  seed: number;
  rng: number;
  day: number;
  minute: number;
  cash: Money;
  trust: number; // esnaf güveni 0..100
  satisfaction: number; // müşteri memnuniyeti 0..100
  protests: number;
  pitch: Pitch;
  /** market: oto pazarı erken açıldı (testler, eski kayıtlar) */
  gallery: { vehicles: Vehicle[]; offers: CarOffer[]; capacity: number; index: number; indexHistory: number[]; indexShock: number; market?: boolean };
  negotiation: Negotiation | null;
  staff: Staff[];
  candidates: Staff[];
  candidatesDay: number;
  ledger: { notes: Note[]; tx: Transaction[] };
  market: Market;
  activeEvent: EventInstance | null;
  eventQueue: EventInstance[];
  cooldowns: Record<string, number>; // eventId -> tekrar çıkabileceği gün
  /** Zincir kartlar: belli gün sonra gelecek takip kartları */
  followups?: { day: number; defId: string; ctx: Record<string, any> }[];
  log: LogEntry[];
  phase: 'playing' | 'dayEnd' | 'over';
  closing: boolean;
  /** Günün kararı: görülenler (gün) ve yarın sabah açıklanacak seçim (systems/gunkarar) */
  karar?: { seen: Record<string, number>; bekleyen?: { id: string; i: number; day: number; tuttu: boolean } };
  /** Yarın araca bakmaya gelecek müşteri (systems/yarin) */
  randevu?: { day: number; hour: number; carId: string; buyer: string };
  /** Otomatik bakım açık mı (systems/otobakim) */
  autoMaint?: boolean;
  /** Bu ana kadar sıradaki kart bekletilir (gün*1440+dakika) */
  cardRest?: number;
  /** Oyuncunun sahasına verdiği isim */
  sahaAdi?: string;
  /** Pankart ve forma sponsorları */
  sponsor?: import('./systems/sponsor').SponsorState;
  /** Krampon/eldiven kiralama dolabı */
  malzeme?: Partial<Record<import('./systems/malzeme').GearId, import('./systems/malzeme').GearStock>>;
  dayStartCash: Money;
  /** Gün başındaki net durum: raporda asıl başarı ölçüsü */
  dayStartNet?: Money;
  report: DayReport | null;
  /** Rastgele kartların kaç kez çıktığı: az görülen öne geçer */
  seenCards?: Record<string, number>;
  outcome: Outcome | null;
  uidCounter: number;
  /** Halı saha şubeleri */
  branches?: Branch[];
  /** Koleksiyon albümü: galeriden geçen nadir modeller */
  koleksiyon?: string[];
  /** Anlık işler: bugün kaç tanesine dokunuldu */
  anlik?: { day: number; n: number };
  /** Saha arsası hissesi: 0, 0.5, 1 ve ödenen toplam */
  arsa?: { share: number; paid: Money };
  /** Kurumsal anlaşmalar: teklifler ve süren kontratlar */
  contracts?: Contract[];
  /** Kendi futbol takımı ve lig */
  club?: Club;
  /** Mahalle ligi (sahanın kendi ligi) */
  lig?: Lig;
  /** Açılmış yeni işletmeler (eski kayıtlarda yok) */
  biz?: Partial<Record<BizId, BizState>>;
  /** Sezon: 1. sezon 30 gün; kazanınca devam edilebilir */
  season?: number;
  seasonEnd?: number;
  seasonTarget?: number;
  /** Gün sonu net durum geçmişi (grafik için) */
  netHist?: number[];
  /** Ritim: son hareket zamanı ve fırsat balonları */
  /** Futbol mini oyunları: son oynanan gün */
  mini?: { last: Partial<Record<string, number>>; buzzUntil?: number; buzzMul?: number; hakemDay?: number; okulBonus?: number; okulUntil?: number };
  rhythm?: {
    last: number;
    day: number;
    opps: { id: string; kind: 'acil_satici' | 'kola' | 'hurda' | 'sosyal' | 'cay'; until: number; day: number; cost: number; gain: number }[];
    buyerDay: number; boostUntil?: number; parts?: boolean; lastCard?: number; skipBuyer?: number;
    /** Bugün çıkanlar: kapı müşterisi, zorla olay, balon türleri */
    door?: number;
    forced?: number;
    /** Bugün karar istemiş kart sayısı ve kendiliğinden hallolan küçük olaylar */
    cards?: number;
    cardsDay?: number;
    quiet?: number;
    senaryo?: number;
    kinds?: string[];
    /** Şu an "Günü bitir" ile hızlı mı geçiliyor (yalnız advance içinde anlamlı) */
    ff?: boolean;
    /** Son ilerleme hızlı geçişte miydi: karta harcanan süre de aynı hızda sayılır */
    lastFf?: boolean;
    /** Bugün hızlı geçerken kaçanlar */
    missed?: Missed;
  };
  /** Hayat: huzur, sevgili, aile/arkadaş hikâyeleri */
  life?: {
    partner: string;
    huzur: number;
    stage: 'yok' | 'tanisti' | 'sevgili' | 'nisanli' | 'evli' | 'ayrildi';
    loveDay: number;
    lastDay: number;
    kerem: { amount: number; dueDay: number; delayed: boolean } | null;
    done: string[];
    customers?: { name: string; car: string; day: number; defect: number; fair: boolean; back?: 'mutlu' | 'sikayet' }[];
    memDay?: number;
    why?: { d: number; text: string; at: number };
  };
  /** Kariyer: rütbe puanı ve günün işleri */
  career?: {
    xp: number;
    jobsDay: number;
    jobs: { kind: 'sell' | 'buy' | 'deal' | 'matches' | 'maint' | 'kantin' | 'bizIncome' | 'plusDay' | 'trust' | 'cashAbove' | 'cheer' | 'list'; target: number; done: boolean; tip?: string }[];
    sales: number;
    buys: number;
    deals: number;
    /** Gün başındaki puan (gün raporu için) */
    xp0?: number;
    /** Oyun boyu sayaçlar (haftalık hedefler için) */
    tot?: { sales: number; matches: number };
    /** Bu haftanın tam günleri (üç işin de bittiği günler) ve hafta numarası */
    stars?: number;
    starsWeek?: number;
    /** Günün üç işi tamamlandığında işaretlenen gün */
    allDay?: number;
  };
  /** Hangi semtte (eski kayıtlarda yok: Eski Çarşı) */
  district?: DistrictId;
  /** Önceki semtler: taşınırken yazılır */
  districtLog?: DistrictRecord[];
  /** Bu semte gelirken yanında getirdiklerin (ekranda gösterilir) */
  legacy?: { from: DistrictId; trust: number; capital: number; teams: string[]; club?: string };
  /** Kulüp kurulurken önerilecek ad, renk ve arma (önceki semtten) */
  clubPreset?: { name: string; color: string; kit?: ClubKit };
  /** Yeni yapı: oyun 30. günde bitmez, yalnızca batınca biter; her hafta 3 hedef (eski kayıtlarda yok) */
  endless?: boolean;
  /** Şu anki bölüm hedefi (1'den başlar) */
  chapter?: number;
  weekly?: Weekly;
  /** Açılmayı bekleyen haftalık sandıklar */
  chests?: number;
  /** Gösterilmiş yeni özellik tanıtımları */
  intros?: string[];
  /** Kart diyeti: kartlarda üst üste verilen aynı cevap (seçenek sırası ve sayısı) */
  habits?: Record<string, { i: number; n: number }>;
  /** Kart diyeti: otomatik kurala dönmüş kartlar (oyun durmaz, seçenek kendiliğinden uygulanır) */
  rules?: Record<string, { i: number; label: string; title?: string; since: number; n?: number }>;
}

export type WeekGoalKind = 'net' | 'matches' | 'sales' | 'kantin' | 'trust';
export interface WeekGoal { kind: WeekGoalKind; target: number; base: number; done: boolean }
export interface Weekly { week: number; startDay: number; goals: WeekGoal[]; /** art arda tamamlanan hafta */ streak: number; done: number }

export interface LigFix { day: number; h: string; a: string; gh?: number; ga?: number }
export interface Lig {
  n: number;
  teams: string[];
  fix: LigFix[];
  startDay: number;
  hour: number;
  done?: boolean;
  history: { n: number; champ: string }[];
  /** Bu ligin maçlarından kasaya giren (saha + kantin + seyirci) */
  earn?: Money;
  /** Şampiyonluk sonrası saha talebi artışı bu güne kadar */
  buzzUntil?: number;
}

export type DistrictId = 'carsi' | 'istasyon' | 'bag' | 'bulvar';
export interface DistrictRecord { district: DistrictId; days: number; chapters: number; net: Money; rank: string; club?: string; tier?: number }
/** Taşınırken yeni oyuna geçen miras */
export interface Legacy {
  from: DistrictId;
  to: DistrictId;
  trust: number;
  capital: Money;
  teams: Team[];
  club?: { name: string; color: string; kit?: ClubKit };
  history: DistrictRecord[];
  sahaAdi?: string;
}

/** Meydan okuma kodundaki takım: kimlik ve kadro gücü; res: rövanşsa ilk maçın skoru (kodu verenin gözünden) */
export interface DuelTeam {
  name: string;
  color: string;
  c2: string;
  pattern: KitPattern;
  crest: CrestShape;
  symbol: CrestSymbol;
  pow: number;
  tier: number;
  district?: number;
  res?: { gf: number; ga: number; opp: string };
}
