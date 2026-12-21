import { useEffect, useMemo, useState } from 'react';
import { Download, Image as ImageIco, Share2, X } from 'lucide-react';
import { meydan } from '../engine';
import { Btn, Overlay } from './common';
import { Ico } from './icons';
import { downloadBlob, GAME_URL, shareImage } from './paylas';
import { drawCard, moments, type MomentKind } from './shareCard';
import { useGame, useS } from './store';

/** Paylaşım kartı: anı seç, önizle, PNG olarak paylaş ya da indir; istenirse meydan okuma kodu eklenir */
export function KartSheet() {
  const s = useS();
  const { cardOpen, setCard, notify } = useGame();
  const list = useMemo(() => moments(s), [s]);
  const [kind, setKind] = useState<MomentKind | null>(cardOpen === true ? null : cardOpen || null);
  const m = list.find((x) => x.kind === kind) ?? list[0];
  const code = meydan.myDuelCode(s);
  const [withCode, setWithCode] = useState(!!code && m?.kind === 'dostluk');
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState('');
  const close = () => setCard(null);
  useEffect(() => {
    if (!m) return;
    let live = true;
    setBlob(null);
    const c = withCode ? (m.kind === 'dostluk' ? s.club?.live?.duel?.rematch ?? code : code) : null;
    void drawCard(m, s, c).then((b) => {
      if (!live || !b) return;
      setBlob(b);
      setUrl((old) => { if (old) URL.revokeObjectURL(old); return URL.createObjectURL(b); });
    });
    return () => { live = false; };
  }, [m?.kind, withCode]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  const name = `esnaf-${m?.kind ?? 'kart'}-${s.day}.png`;
  return (
    <Overlay onClose={close} className="kart-sheet" wrap="kart-top">
      <div className="sheet-h">
        <h2><Ico icon={ImageIco} size={20} /> Paylaşım kartı</h2>
        <button className="icon-btn" onClick={close} aria-label="Kapat"><Ico icon={X} /></button>
      </div>
      {!m ? <p className="note">Henüz paylaşılacak bir an yok. Günü kapatınca gel.</p> : (
        <>
          {list.length > 1 && (
            <div className="kart-chips" role="radiogroup" aria-label="An">
              {list.map((x) => (
                <button key={x.kind} role="radio" aria-checked={x.kind === m.kind} className={x.kind === m.kind ? 'on' : ''} onClick={() => setKind(x.kind)}>{x.label}</button>
              ))}
            </div>
          )}
          <div className="kart-prev">{url && blob ? <img src={url} alt={`${m.title} kartı`} /> : <span className="kart-wait">Kart çiziliyor…</span>}</div>
          {code && (
            <label className="kart-code">
              <input type="checkbox" checked={withCode} onChange={(e) => setWithCode(e.target.checked)} />
              <span>Meydan okuma kodumu karta ekle<small>Arkadaşın kodu oyuna yapıştırıp kulübünle maç yapar</small></span>
            </label>
          )}
          <div className="duel-btns">
            <Btn kind="primary" disabled={!blob ? 'Kart çiziliyor' : null} onClick={() => blob && void shareImage(blob, name, `${m.text} ${GAME_URL}`, notify)}><Ico icon={Share2} size={16} /> Paylaş</Btn>
            <Btn kind="" disabled={!blob ? 'Kart çiziliyor' : null} onClick={() => { if (blob) { downloadBlob(blob, name); notify('Kart indirildi', 'good'); } }}><Ico icon={Download} size={16} /> İndir</Btn>
          </div>
        </>
      )}
    </Overlay>
  );
}
