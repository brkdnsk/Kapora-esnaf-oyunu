import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { finishRewarded, PLACEHOLDER_SEC, useAdOpen } from './ads';

/** Gerçek reklam ağı gelene kadar: kısa yer tutucu. Sonuna kadar beklenirse ödül verilir. */
export function AdPlaceholder() {
  const open = useAdOpen();
  const [left, setLeft] = useState(PLACEHOLDER_SEC);
  useEffect(() => {
    if (!open) return;
    setLeft(PLACEHOLDER_SEC);
    const id = setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000);
    return () => clearInterval(id);
  }, [open]);
  if (!open) return null;
  const root = document.querySelector('.phone') ?? document.body;
  return createPortal(
    <div className="overlay ad-ph" role="dialog" aria-label="Reklam">
      <div className="ad-box">
        <small>Reklam</small>
        <b>Reklam alanı</b>
        <p>Mağaza sürümünde burada kısa bir reklam olacak.</p>
        <div className="an-timer"><i style={{ animationDuration: `${PLACEHOLDER_SEC}s` }} /></div>
        {left > 0
          ? <button className="btn ghost sm" onClick={() => finishRewarded(false)}>Vazgeç</button>
          : <button className="btn primary" onClick={() => finishRewarded(true)}>Ödülü al</button>}
        {left > 0 && <small className="muted">{left} sn</small>}
      </div>
    </div>,
    root,
  );
}
