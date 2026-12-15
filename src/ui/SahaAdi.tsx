import { useState } from 'react';
import { Signpost } from 'lucide-react';
import { cleanName } from '../engine';
import { Btn, Overlay } from './common';
import { Ico } from './icons';
import { sfx } from './sfx';
import { useGame, useS } from './store';

export const NAME_IDEAS = ['Kartal Halı Saha', 'Çınaraltı Arena', 'Yıldız Spor Tesisleri', 'Mahalle Stadı', 'Gol Park', 'Şimşek Arena'];

/** İsim kutusu ve hazır öneriler */
export function NamePick({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="name-pick">
      <small>Sahanın adı ne olsun? Tabelaya, pankarta, rapora yazılır.</small>
      <input className="name-input" placeholder="Örn. Kartal Halı Saha" maxLength={22} value={value} onChange={(e) => onChange(cleanName(e.target.value))} />
      <div className="partner-row">
        {NAME_IDEAS.slice(0, 4).map((n) => (
          <button key={n} className={`chip-btn ${value === n ? 'on' : ''}`} onClick={() => onChange(n)}>{n}</button>
        ))}
      </div>
    </div>
  );
}

/** Sahanın adını koyma/değiştirme penceresi */
export function NameSheet({ onClose }: { onClose: () => void }) {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const [v, setV] = useState(s.sahaAdi ?? '');
  const ok = v.trim().length >= 2;
  return (
    <Overlay onClose={onClose}>
      <h3 className="sheet-title"><Ico icon={Signpost} size={18} /> Tabela</h3>
      <NamePick value={v} onChange={setV} />
      <Btn kind="primary big" disabled={ok ? null : 'En az iki harf yaz'} onClick={() => { dispatch({ type: 'SAHA_ADI', name: v }); sfx.win(); onClose(); }}>Tabelayı as</Btn>
      <Btn kind="ghost" onClick={onClose}>Vazgeç</Btn>
    </Overlay>
  );
}

/** Adı olmayan (eski) kayıtlarda sahnenin üstünde çıkan hatırlatma */
export function NameCard() {
  const s = useS();
  const [open, setOpen] = useState(false);
  if (s.sahaAdi) return null;
  return (
    <>
      <button className="name-card" onClick={() => setOpen(true)}>
        <Ico icon={Signpost} size={18} />
        <span><b>Tabelan boş!</b><small>Sahana bir isim ver; pankarta ve rapora yazılsın.</small></span>
      </button>
      {open && <NameSheet onClose={() => setOpen(false)} />}
    </>
  );
}
