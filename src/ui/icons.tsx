import type { LucideIcon, LucideProps } from 'lucide-react';
import {
  Ambulance, ArrowRightLeft, BadgeAlert, Banknote, BookOpen, Building2, Cake, CalendarX2, Car, CarFront, CircleDot, ClipboardList,
  Coffee, CupSoda, DoorOpen, FileWarning, Flag, Footprints, Gamepad2, Goal, HandCoins, Handshake, HardHat, Home, Landmark, Lightbulb,
  Medal, Newspaper, Phone, PhoneOff, Receipt, RotateCcw, Scale, ShowerHead, Smartphone, SprayCan, Store, Swords, Trophy, UserMinus,
  UserX, Users, Wallet, Watch, Wrench, Zap, CloudRain, Brush, Sparkles, Fuel, Search, Heart, CloudSun, Shield, Gift, Infinity, Snowflake, KeyRound,
  Flashlight,
} from 'lucide-react';
import type { BizId, StaffRole } from '../engine';

/** Tek tip çizgi ikon: boyut ve kalınlık her yerde aynı */
export function Ico({ icon: I, size = 18, ...p }: { icon: LucideIcon } & LucideProps) {
  return <I size={size} strokeWidth={2.6} aria-hidden {...p} />;
}

/** Olay kartı → ikon (yoksa etiketine göre) */
export const EVENT_ICON: Record<string, LucideIcon> = {
  rezervasyon_talebi: Phone, son_dakika_iptal: PhoneOff, eksik_oyuncu: UserMinus, sakatlik: Ambulance, haftaya_vereyim: HandCoins,
  zabita_denetim: BadgeAlert, komsu_sikayet: Home, file_yirtildi: Goal, su_kesintisi: ShowerHead, yagmur: CloudRain,
  zam_talebi: Banknote, personel_gelmedi: UserX, istifa: DoorOpen, transfer_teklifi: ArrowRightLeft, cift_rezervasyon: CalendarX2,
  usta_kavga: Swords, kantin_kampanya: CupSoda, turnuva_teklifi: Trophy, husnu_komisyon: Handshake, kahve_tuyo: Coffee,
  dost_borc: Wallet, elektrik_faturasi: Zap, emanet_teklifi: Handshake, arac_alicisi: Car, alici_ekspertiz: Search,
  kapora_gunu: Banknote, kapora_iade: RotateCcw, senet_odenemedi: FileWarning,
  sabit_takim_teklifi: Users, sahada_kavga: Swords, top_cama: Home, dogum_gunu: Cake, projektor_patladi: Lightbulb,
  hakem_istegi: Flag, zemin_sikayeti: Footprints, sosyal_medya: Smartphone, kayip_esya: Watch, yerel_lig: Medal,
  eski_sahip_ceza: Receipt, galerici_ortaklik: Store, banka_kredisi: Landmark, vergi_denetimi: ClipboardList, cay_ocagi: Coffee,
  okey_kavgasi: Gamepad2, veresiye_defteri: BookOpen, cizik_iddiasi: SprayCan, filo_anlasmasi: CarFront, lastik_partisi: CircleDot,
  yeni_lig: Trophy, yeni_mevsim: CloudSun, yeni_kompleks: Building2, yeni_sube: Building2, yeni_kulup: Shield, yeni_sandik: Gift, yeni_sonsuz: Infinity,
  kar_yagdi: Snowflake, kaptan_araba: Car, mac_sonu_satici: KeyRound, lig_sampiyon: Trophy, bolum_tamam: Trophy,
  gunun_karari: Scale, karar_sonucu: Scale,
  servis_sikayet: Wrench, kapi_musterisi: DoorOpen, eski_musteri_mutlu: Handshake, eski_musteri_sikayet: UserX, risk_ihale: Scale, risk_ortaklik: Handshake, risk_reklam: Newspaper, risk_cay: Coffee, risk_arsa: Landmark,
};
export const TAG_ICON: Record<string, LucideIcon> = { saha: Goal, galeri: Car, kasa: Wallet, yan: Sparkles, ekip: HardHat, genel: Newspaper, hayat: Heart };
export const eventIcon = (defId: string, tag: string) => EVENT_ICON[defId] ?? TAG_ICON[tag] ?? Newspaper;

export const ROLE_ICO: Record<StaffRole, LucideIcon> = { sahaci: Brush, usta: Wrench, bekci: Flashlight, sosyal: Smartphone, kantinci: Coffee };
export const BIZ_ICO: Record<BizId, LucideIcon> = { kahvehane: Coffee, yikama: SprayCan, lastikci: CircleDot };
export { Building2, Fuel, Scale };

/** Eski kayıtlardaki ve motor metinlerindeki baştaki emojiyi ekranda göstermeyelim */
const EMOJI = /^(?:\p{Extended_Pictographic}|\p{Emoji_Presentation})(?:️|‍(?:\p{Extended_Pictographic}))*\s*/u;
export const clean = (t: string) => t.replace(EMOJI, '');
