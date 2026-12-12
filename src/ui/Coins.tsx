import { useEffect, useRef } from 'react';
import { moneyShort } from '../engine';
import { useGame, type Coin } from './store';

/** Kazanılan para, geldiği sekmenin düğmesinden üst bardaki kasaya uçar */
export function CoinFlyers() {
  const coins = useGame((x) => x.coins);
  return (
    <div className="coin-layer" aria-hidden>
      {coins.map((c, i) => <Flyer key={c.id} c={c} delay={i * 140} />)}
    </div>
  );
}

function Flyer({ c, delay }: { c: Coin; delay: number }) {
  const drop = useGame((x) => x.dropCoin);
  const coin = useRef<HTMLSpanElement>(null);
  const label = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = coin.current, lb = label.current;
    const layer = el?.parentElement?.getBoundingClientRect();
    const from = document.querySelector(`.bottomnav button[data-tab="${c.from}"]`)?.getBoundingClientRect();
    const to = document.querySelector('.stat.cash')?.getBoundingClientRect();
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!el || !lb || !layer || !from || !to || reduce || document.hidden) {
      drop(c.id);
      return;
    }
    const x0 = from.left + from.width / 2 - layer.left, y0 = from.top + 8 - layer.top;
    const x1 = to.left + 16 - layer.left, y1 = to.top + to.height / 2 - layer.top;
    // hafif yay çizerek kasaya gider
    const mx = (x0 + x1) / 2 + (x0 > x1 ? 40 : -40), my = Math.min(y0, y1) + (y0 - y1) * 0.35;
    const fly = el.animate(
      [
        { transform: `translate(${x0}px, ${y0}px) scale(0.6)`, opacity: 0 },
        { transform: `translate(${x0}px, ${y0 - 26}px) scale(1.1)`, opacity: 1, offset: 0.18 },
        { transform: `translate(${mx}px, ${my}px) scale(1)`, opacity: 1, offset: 0.6 },
        { transform: `translate(${x1}px, ${y1}px) scale(0.7)`, opacity: 0.9 },
      ],
      { duration: 900, delay, easing: 'cubic-bezier(.45,0,.3,1)', fill: 'both' },
    );
    lb.animate(
      [
        { transform: `translate(${x0}px, ${y0 - 10}px)`, opacity: 0 },
        { transform: `translate(${x0}px, ${y0 - 44}px)`, opacity: 1, offset: 0.25 },
        { transform: `translate(${x0}px, ${y0 - 60}px)`, opacity: 0 },
      ],
      { duration: 1100, delay, easing: 'ease-out', fill: 'both' },
    );
    fly.onfinish = () => {
      document.querySelector('.stat.cash')?.animate(
        [{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }, { transform: 'scale(1)' }],
        { duration: 260, easing: 'ease-out' },
      );
      drop(c.id);
    };
    return () => fly.cancel();
  }, [c, delay, drop]);

  return (
    <>
      <span ref={coin} className="coin-fly">₺</span>
      <span ref={label} className="coin-label">+{moneyShort(c.amount)}</span>
    </>
  );
}
