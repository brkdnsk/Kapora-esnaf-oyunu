import { useState } from 'react';
import { MessageSquare, Share2, X } from 'lucide-react';
import { Overlay } from './common';
import { Ico } from './icons';
import { shareText } from './paylas';
import { useGame, useS } from './store';
import { NEDENLER, ozetMetni, readSay } from './testOzeti';

/** Görüş gönder: hazır özet + oyuncunun görüşü; oyuncu paylaşmadan hiçbir şey gitmez */
export function TestSheet({ onClose }: { onClose: () => void }) {
  const s = useS();
  const notify = useGame((x) => x.notify);
  const [say] = useState(readSay);
  const [neden, setNeden] = useState<string[]>([]);
  const [not, setNot] = useState('');
  const [msg, setMsg] = useState('');
  const text = ozetMetni(s, say, neden, not);
  return (
    <Overlay onClose={onClose}>
      <div className="sheet-h">
        <h2><Ico icon={MessageSquare} size={20} /> Görüş gönder</h2>
        <button className="icon-btn" onClick={onClose} aria-label="Kapat"><Ico icon={X} /></button>
      </div>
      <p className="note top">Oyun nasıl geldi? İstediğin kadarını seç.</p>
      <div className="ts-nedenler">
        {NEDENLER.map((n) => (
          <button key={n} className={neden.includes(n) ? 'on' : ''} aria-pressed={neden.includes(n)} onClick={() => setNeden((x) => (x.includes(n) ? x.filter((y) => y !== n) : [...x, n]))}>{n}</button>
        ))}
      </div>
      <textarea className="ts-not" rows={2} maxLength={300} placeholder="Eklemek istediğin (isteğe bağlı)" value={not} onChange={(e) => setNot(e.target.value)} />
      <h4 className="report-sub">Gidecek metin</h4>
      <pre className="ts-metin">{text}</pre>
      <button className="btn primary big" onClick={() => void shareText(text, (t, tone) => { setMsg(t); notify(t, tone); }, 'Kopyalandı: arkadaşına yapıştır')}><Ico icon={Share2} size={16} /> Paylaş</button>
      <p className="note center">{msg || 'Sen paylaşmadan hiçbir yere gitmez.'}</p>
    </Overlay>
  );
}
