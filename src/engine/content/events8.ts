import type { EventDef } from '../events';
import { money } from '../format';
import { addCash, adjSat, adjTrust, clamp, log } from '../helpers';
import { chance } from '../rng';
import { planTournament, TOURNAMENT_COST } from '../systems/gunduz';
import { lv } from '../systems/tesis';

/** Saha büyümesi kartları: gündüz işleri, şube, takım, yan işler */
export const GROWTH_EVENTS: EventDef[] = [
  {
    id: 'kurumsal_mac',
    tag: 'saha',
    icon: '💼',
    title: () => 'Şirket öğle arası maç istiyor',
    text: (c) => `Yan plazadaki yazılım firmasının İK'sı aradı: "Çalışanlar öğle arası bir saat top oynamak istiyor, ${money(c.price)} veririz, faturalı."`,
    choices: (c, s) => [
      {
        label: `Kabul (${money(c.price)})`,
        hint: 'Zemin biraz yıpranır.',
        apply: (st) => {
          addCash(st, c.price, 'saha', 'Şirket öğle arası maçı');
          st.pitch.facilities.zemin.condition = clamp(st.pitch.facilities.zemin.condition - 1.5, 0, 100);
          if (lv(st, 'dus') === 0 && chance(st, 0.4)) { adjSat(st, -2); log(st, 'Beyaz yakalılar "duş yok mu?" diye söylendi.', 'warn'); }
          else log(st, 'Şirket memnun kaldı, "her ay yaparız" dediler.', 'good');
        },
      },
      {
        label: 'Aylık anlaşma öner (%15 indirim)',
        disabled: s.pitch.facilities.zemin.condition < 50 ? 'Zemin kötü, ciddiye almazlar' : null,
        apply: (st) => {
          if (chance(st, 0.55)) {
            addCash(st, Math.round(c.price * 0.85 * 4), 'saha', 'Şirket aylık anlaşması (4 maç peşin)');
            adjTrust(st, 2);
            log(st, 'Firma 4 maçlık paketi peşin ödedi.', 'good');
          } else {
            addCash(st, c.price, 'saha', 'Şirket öğle arası maçı');
            log(st, '"Önce bir deneyelim" dediler; bugünkü maçı oynadılar.', 'info');
          }
        },
      },
      { label: 'Gündüz saha bakımda', apply: () => {} },
    ],
  },
  {
    id: 'okul_veli',
    tag: 'saha',
    icon: '🎓',
    title: () => 'Futbol okulu veli toplantısı',
    text: (c) => `${c.kids} öğrencinin velileri toplandı: "Forma ve servis olursa arkadaşlarımızı da getiririz." Bir veli de "antrenör sık değişiyor" diye söyleniyor.`,
    choices: () => [
      { label: 'Forma ve servis (12.000 ₺)', apply: (s) => { addCash(s, -12000, 'yatirim_tesis', 'Okul forması ve servis'); adjTrust(s, 3); s.pitch.extras!.okul!.condition = 100; log(s, 'Veliler memnun; okulun adı mahallede duyuldu.', 'good'); } },
      { label: 'Aidatı biraz artır', hint: 'Bazı veliler çocuğunu alabilir.', apply: (s) => { addCash(s, 6000, 'saha', 'Okul aidat farkı'); adjTrust(s, -2); log(s, 'Aidat farkı tahsil edildi; iki veli homurdandı.', 'warn'); } },
      { label: 'Dinleyip geçiştir', apply: (s) => { s.pitch.extras!.okul!.condition = Math.max(0, s.pitch.extras!.okul!.condition - 20); log(s, 'Veliler pek tatmin olmadı.', 'warn'); } },
    ],
  },
  {
    id: 'turnuva_duzenle',
    tag: 'saha',
    icon: '🏆',
    title: () => 'Yarın turnuva düzenleyelim mi?',
    text: () => `Tribün ve projektörler hazır. Cumartesi gündüz bir mahalle turnuvası: kupa, hakem ve afiş ${money(TOURNAMENT_COST)}. Kayıt ücretini sen belirlersin; ucuz olursa çok takım gelir.`,
    choices: (_c, s) => [
      { label: 'Düzenle, kayıt 1.500 ₺', disabled: s.cash < TOURNAMENT_COST ? 'Kasada para yok' : null, apply: (st) => planTournament(st, 1500) },
      { label: 'Düzenle, kayıt 2.500 ₺', hint: 'Az takım gelir, kişi başı çok kazanırsın.', disabled: s.cash < TOURNAMENT_COST ? 'Kasada para yok' : null, apply: (st) => planTournament(st, 2500) },
      { label: 'Bu hafta olmaz', apply: () => {} },
    ],
  },
];
