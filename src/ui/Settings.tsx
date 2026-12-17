import { isNative, nativeShareFile } from './native';
import { useState } from 'react';
import { Check, Copy, Download, Gauge, Music2, Save, Upload, Volume2, X } from 'lucide-react';
import type { GameState } from '../engine';
import { Ico } from './icons';
import { getMusicVol, setMusicVol } from './music';
import { getLite, setLite } from './perf';
import { exportCode, importCode } from './saveCode';
import { getFxVol, isMuted, setFxVol, setMuted, sfx } from './sfx';
import { useGame } from './store';

/** Ses efektleri ve müzik ayrı ayrı; hafif mod */
export function SoundSheet({ onClose }: { onClose: () => void }) {
  const [fx, setFx] = useState(isMuted() ? 0 : getFxVol());
  const [mu, setMu] = useState(getMusicVol());
  const [lite, setL] = useState(getLite());
  return (
    <div className="overlay top" onClick={onClose}>
      <div className="sheet help settings" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-h">
          <h2><Ico icon={Volume2} size={20} /> Ses ve görüntü</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Kapat"><Ico icon={X} /></button>
        </div>
        <label className="slider">
          <span><Ico icon={Volume2} size={16} /> Efektler <b>%{Math.round(fx * 100)}</b></span>
          <input type="range" min={0} max={100} value={Math.round(fx * 100)} onChange={(e) => { const v = +e.target.value / 100; setFx(v); setFxVol(v); setMuted(v === 0); }} onPointerUp={() => sfx.coin()} />
        </label>
        <label className="slider">
          <span><Ico icon={Music2} size={16} /> Müzik <b>{mu > 0 ? `%${Math.round(mu * 100)}` : 'kapalı'}</b></span>
          <input type="range" min={0} max={100} value={Math.round(mu * 100)} onChange={(e) => { const v = +e.target.value / 100; setMu(v); setMusicVol(v); }} />
        </label>
        <p className="note">Müzik sakin bir çarşı havası; dosya indirmez, cihazda üretilir.</p>
        <button className={`toggle-row ${lite ? 'on' : ''}`} onClick={() => { setLite(!lite); setL(!lite); }}>
          <Ico icon={Gauge} size={18} />
          <span><b>Hafif mod</b><small>Eski telefonlarda animasyonları ve uçan paraları kapatır, pil dostu.</small></span>
          <i>{lite ? 'Açık' : 'Kapalı'}</i>
        </button>
      </div>
    </div>
  );
}

/** Kayıt kodu: yedekle ya da başka cihazdan yükle */
export function SaveCodeSheet({ onClose, state }: { onClose: () => void; state?: GameState | null }) {
  const notify = useGame((x) => x.notify);
  const loadState = useGame((x) => x.loadState);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<'' | 'ok' | 'no'>('');
  const [err, setErr] = useState('');
  const make = async () => {
    if (!state) return;
    setBusy(true);
    try { setCode(await exportCode(state)); } finally { setBusy(false); }
  };
  const copy = async () => {
    // sonuç düğmenin üstünde söylenir: bildirimler bu pencerenin arkasında kalıyor
    try { await navigator.clipboard.writeText(code); setCopied('ok'); sfx.ding(); } catch { setCopied('no'); }
    setTimeout(() => setCopied(''), 2500);
  };
  const file = () => {
    const blob = new Blob([code], { type: 'text/plain' });
    const name = `esnaf-kayit-gun${state?.day ?? ''}.txt`;
    if (isNative) { void nativeShareFile(blob, name).catch(() => {}); return; } // vazgeçmek de buraya düşer
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  const load = async () => {
    setErr('');
    try {
      const s = await importCode(code);
      loadState(s);
      notify(`Kayıt yüklendi: ${s.day}. gün`, 'good');
      onClose();
    } catch (e) {
      setErr((e as Error).message || 'Kod okunamadı');
    }
  };
  return (
    <div className="overlay top" onClick={onClose}>
      <div className="sheet help settings" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-h">
          <h2><Ico icon={Save} size={20} /> Kayıt kodu</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Kapat"><Ico icon={X} /></button>
        </div>
        {state ? (
          <>
            <p className="note">Oyunun tamamı bu koda sığar. Kopyalayıp sakla ya da diğer cihazda ana menüden "Kayıt kodu yükle" ile aç.</p>
            {!code ? (
              <button className="btn primary big" disabled={busy} onClick={() => void make()}><Ico icon={Save} /> Kodu oluştur</button>
            ) : (
              <>
                <textarea className="code-box" readOnly value={code} onFocus={(e) => e.target.select()} rows={5} />
                <div className="row2">
                  <button className="btn primary" onClick={() => void copy()}><Ico icon={copied === 'ok' ? Check : Copy} size={16} /> {copied === 'ok' ? 'Kopyalandı' : copied === 'no' ? 'Kodu elle seç' : 'Kopyala'}</button>
                  <button className="btn" onClick={file}><Ico icon={Download} size={16} /> Dosya</button>
                </div>
                <small className="muted center">{Math.round(code.length / 1024)} KB · yalnız bu oyunun durumu</small>
              </>
            )}
          </>
        ) : (
          <>
            <p className="note">Başka cihazdan aldığın kayıt kodunu yapıştır. Bu cihazdaki kayıt silinir.</p>
            <textarea className="code-box" value={code} onChange={(e) => setCode(e.target.value)} placeholder="ESNAF1. ile başlayan kod" rows={5} />
            {err && <p className="note warn">{err}</p>}
            <button className="btn primary big" disabled={!code.trim()} onClick={() => void load()}><Ico icon={Upload} /> Yükle</button>
          </>
        )}
      </div>
    </div>
  );
}

/** Uzun aradan sonra dönüş: kaldığın yeri hatırlatır */
export function WelcomeBack() {
  const s = useGame((x) => x.state)!;
  const close = useGame((x) => x.closeWelcome);
  const notes = s.ledger.notes.filter((n) => n.direction === 'borc' && n.status === 'acik').sort((a, b) => a.dueDay - b.dueDay);
  const next = notes[0];
  const booked = s.pitch.slots.filter((x) => x.status === 'rezerve').length;
  const stock = s.gallery.vehicles.filter((v) => v.status === 'stokta').length;
  const h = Math.floor(s.minute / 60), m = s.minute % 60;
  return (
    <div className="overlay top" onClick={close}>
      <div className="sheet help welcome" onClick={(e) => e.stopPropagation()}>
        <small className="wb-kick">Tekrar hoş geldin</small>
        <h2>{s.day}. gün · {String(h).padStart(2, '0')}:{String(m).padStart(2, '0')}</h2>
        <ul className="wb-list">
          <li><span>Kasa</span><b>{s.cash.toLocaleString('tr-TR', { maximumFractionDigits: 0 })} ₺</b></li>
          <li><span>Sıradaki senet</span><b className={next && next.dueDay - s.day <= 1 ? 'bad' : ''}>{next ? `${next.dueDay}. gün · ${Math.round(next.amount).toLocaleString('tr-TR')} ₺` : 'Yok'}</b></li>
          <li><span>Bugün rezerve maç</span><b>{booked}</b></li>
          <li><span>Galeride araç</span><b>{stock}</b></li>
          {s.activeEvent && <li><span>Bekleyen karar</span><b className="gold">Var</b></li>}
        </ul>
        <button className="btn primary big" onClick={close}>Kepengi aç</button>
      </div>
    </div>
  );
}
