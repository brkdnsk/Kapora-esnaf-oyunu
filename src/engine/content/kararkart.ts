import type { EventDef } from '../events';
import { money } from '../format';
import { ipucu, kararVer, tutar } from '../systems/gunkarar';
import { KARAR_BY_ID } from './kararlar';

export const KARAR_EVENTS: EventDef[] = [
  {
    id: 'gunun_karari',
    tag: 'genel',
    icon: 'karar',
    chip: 'Günün kararı',
    top: (c) => c.sonuc ?? null,
    title: (c) => KARAR_BY_ID[c.id]?.title ?? 'Günün kararı',
    text: (c) => KARAR_BY_ID[c.id]?.text ?? '',
    choices: (c, s) => (KARAR_BY_ID[c.id]?.opts ?? []).map((o, i) => {
      const cost = o.cost ? tutar(s, o.cost) : 0;
      return {
        label: cost ? `${o.l} (${money(cost)})` : o.l,
        hint: ipucu(s, o),
        disabled: cost && s.cash < cost ? 'Kasada yeterli para yok' : null,
        apply: (g) => kararVer(g, c.id, i),
      };
    }),
  },
  {
    id: 'karar_sonucu',
    tag: 'genel',
    icon: 'karar',
    chip: 'Dünkü karar',
    title: (c) => c.sonuc.title,
    text: (c) => `Dün "${c.sonuc.label}" dedin. ${c.sonuc.text}${c.sonuc.delta ? ` ${c.sonuc.delta}.` : ''}`,
    choices: () => [{ label: 'Hayırlısı', apply: () => {} }],
  },
];
