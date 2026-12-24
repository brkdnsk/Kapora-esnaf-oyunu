import { Repeat } from 'lucide-react';
import { abone, hourLabel, money, weekday, WEEKDAYS } from '../engine';
import { Bar, Btn, Card, Overlay } from './common';
import { Crest } from './Crest';
import { Ico } from './icons';
import { useGame, useS } from './store';

const SHORT = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

/** Saha ayarlarındaki abone düğmesi: aboneler listesi */
export function AboneChip({ onOpen }: { onOpen: () => void }) {
  const s = useS();
  const n = abone.subscribers(s).length;
  const today = abone.subscribers(s).filter((t) => t.weekday === weekday(s.day)).length;
  return (
    <button className={'btn ghost abone-chip'} onClick={onOpen} aria-label="Abone takımlar">
      <Ico icon={Repeat} size={16} /> Abone takımlar: {n}{today ? ` · bugün ${today} maç` : ''}
    </button>
  );
}

/** Abone takımlar: gün, saat, sabit fiyat ve sadakat */
export function AboneSheet({ onClose }: { onClose: () => void }) {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const ask = useGame((x) => x.confirm);
  const list = abone.subscribers(s).slice().sort((a, b) => a.weekday - b.weekday || a.hour - b.hour);
  const wd = weekday(s.day);
  const near = s.pitch.teams.filter((t) => t.active && !t.regular && (t.played ?? 0) > 0).sort((a, b) => (b.played ?? 0) - (a.played ?? 0)).slice(0, 3);
  return (
    <Overlay onClose={onClose} className="abone-sheet">
      <Card title={<><Ico icon={Repeat} size={17} /> Abone takımlar</>} right={<small className="muted">{list.length}/{abone.ABONE_MAX}</small>}>
        <p className="note top">Sahana {abone.ABONE_AFTER} kez gelen takım müdavim olur, haftanın bir günü için abonelik ister. Abone saat her hafta sabit fiyatla dolar. Saatini kaçırırsan (iptal, başkasına verme) sadakat düşer; iki kez üst üste kaçarsa abonelik biter.</p>
        {list.length === 0 && <p className="muted">Henüz abone yok. Takımlar üç maçtan sonra sorar.</p>}
        <ul className="teams abone-list">
          {list.map((t) => (
            <li key={t.id} className={t.weekday === wd ? 'today' : ''}>
              <Crest name={t.name} size={30} />
              <div>
                <b>{t.name}</b>
                <small>Her {WEEKDAYS[t.weekday]} {hourLabel(t.hour)} · {money(t.price)}{t.weekday === wd ? ' · bugün' : ''}{t.missed ? ' · bir kez kaçtı' : ''}</small>
                <Bar v={t.satisfaction} />
              </div>
              <Btn kind="ghost" onClick={() => ask({ title: `${t.name} aboneliği bitsin mi?`, text: `Her ${WEEKDAYS[t.weekday]} ${hourLabel(t.hour)} boşa çıkar, takımın sadakati ${abone.RED_HIT} düşer.`, ok: 'Bitir', danger: true, onOk: () => dispatch({ type: 'ABONE_CANCEL', id: t.id }) })}>Bitir</Btn>
            </li>
          ))}
        </ul>
        {near.length > 0 && list.length < abone.ABONE_MAX && (
          <>
            <h4 className="mini-h">Müdavim olmaya yakın</h4>
            <ul className="abone-near">
              {near.map((t) => {
                const need = Math.max(0, (t.askAt ?? abone.ABONE_AFTER) - (t.played ?? 0));
                return <li key={t.id}><span>{t.name}</span><small>{t.played} maç{need > 0 ? ` · ${need} maç sonra sorar` : ' · yakında sorar'}</small></li>;
              })}
            </ul>
          </>
        )}
      </Card>
      <Btn kind="ghost" onClick={onClose}>Tamam</Btn>
    </Overlay>
  );
}

export const aboneShort = (wd: number) => SHORT[wd];
