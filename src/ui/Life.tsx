import { Heart, HeartCrack, HeartHandshake, Users, X } from 'lucide-react';
import { life, money } from '../engine';
import { Ico } from './icons';
import { useGame, useS } from './store';

const huzurTone = (h: number) => (h < 25 ? 'bad' : h < 45 ? 'warn' : 'good');
const huzurWord = (h: number) => (h < 25 ? 'Tükenmiş' : h < 45 ? 'Yorgun' : h < 75 ? 'İdare eder' : 'Huzurlu');

/** Üst barda rütbe şeridinin yanında küçük huzur rozeti */
export function HuzurPill() {
  const s = useS();
  const setLife = useGame((x) => x.setLife);
  const h = Math.round(life.huzurOf(s));
  return (
    <button className={`huzur-pill ${huzurTone(h)}`} onClick={() => setLife(true)} aria-label={`Huzur ${h}`}>
      <Ico icon={h < 25 ? HeartCrack : Heart} size={13} /> {h}
    </button>
  );
}

export function LifeSheet() {
  const s = useS();
  const setLife = useGame((x) => x.setLife);
  const l = life.ensureLife(s);
  const h = Math.round(l.huzur);
  const mod = life.patienceMod(s);
  return (
    <div className="overlay top" onClick={() => setLife(false)}>
      <div className="sheet help life" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-h">
          <h2><Ico icon={Heart} size={20} /> Hayat</h2>
          <button className="icon-btn" onClick={() => setLife(false)} aria-label="Kapat"><Ico icon={X} /></button>
        </div>

        <section className="card">
          <div className="life-huzur">
            <span>Huzur</span>
            <b className={huzurTone(h)}>{h} · {huzurWord(h)}</b>
          </div>
          <div className={`bar ${huzurTone(h)}`}><i style={{ width: `${h}%` }} /></div>
          <p className="muted small">
            Dükkân dışındaki hayatın. Her gece biraz azalır; sevdiklerine vakit ve para ayırınca artar.
            {mod > 0 && ' Huzurlusun: pazarlıkta karşı taraf bir tur daha sabrediyor.'}
            {mod < 0 && ' Tükenmişsin: pazarlıkta sabrın kısa, güvenin de geceleri eriyor.'}
            {mod === 0 && ' 75 üstünde pazarlıkta fazladan sabır ve güven; 25 altında ikisi de kayıp.'}
          </p>
        </section>

        <section className="card life-row">
          <span className={`life-ico ${l.stage === 'ayrildi' ? 'bad' : ''}`}><Ico icon={l.stage === 'ayrildi' ? HeartCrack : HeartHandshake} size={20} /></span>
          <div>
            <b>{l.partner}</b>
            <small>{life.STAGE_LABEL[l.stage as life.LifeStage]}</small>
          </div>
        </section>

        <section className="card life-row">
          <span className="life-ico"><Ico icon={Users} size={20} /></span>
          <div>
            <b>Kerem</b>
            <small>{l.kerem ? `Sana ${money(l.kerem.amount)} borçlu · ${Math.max(0, l.kerem.dueDay - s.day)} gün içinde` : 'Çocukluk arkadaşın'}</small>
          </div>
        </section>

        <p className="muted small">Hayat kartları günde en fazla bir kez gelir. Bazıları dükkândan saatlerce uzak tutar: işle hayat arasında seçim senin.</p>
      </div>
    </div>
  );
}

/** Yeni oyunda sevgili adını seç */
export function PartnerPick({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="partner-pick">
      <small>Hikâyedeki sevgilinin adı</small>
      <div className="partner-row">
        {life.PARTNERS.map((p) => (
          <button key={p} className={`chip-btn ${value === p ? 'on' : ''}`} onClick={() => onChange(p)}>{p}</button>
        ))}
        <input
          className={`partner-input ${!life.PARTNERS.includes(value as (typeof life.PARTNERS)[number]) ? 'on' : ''}`}
          placeholder="Başka bir ad"
          maxLength={14}
          value={life.PARTNERS.includes(value as (typeof life.PARTNERS)[number]) ? '' : value}
          onChange={(e) => onChange(e.target.value.replace(/[^\p{L} ]/gu, '').slice(0, 14) || 'Elif')}
        />
      </div>
    </div>
  );
}
