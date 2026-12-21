import { useEffect, useMemo, useState } from 'react';
import { BookMarked, BookOpen, ChevronRight, Download, Lock, Map as MapIco, Play, Upload, X } from 'lucide-react';
import logo from './assets/logo.svg';
import { career, defter, DIFFICULTY, tasinma, money, moneyShort, newGame as makeGame, type Difficulty, type GameState } from '../engine';
import { loadDefter } from './defterStore';
import { DefterSheet } from './Defter';
import { HelpSheet } from './Help';
import { Ico } from './icons';
import { PartnerPick } from './Life';
import { canPromptInstall, isIOS, isStandalone, onInstallChange, promptInstall } from './pwa';
import { loadRecords } from './records';
import { DayiFace } from './Rehber';
import { nativeStatusBar } from './native';
import { NamePick } from './SahaAdi';
import { PitchScene } from './Scene';
import { SaveCodeSheet } from './Settings';
import { sfx } from './sfx';
import { peekSave, useGame } from './store';
import { getTheme } from './theme';
import { Overlay } from './common';
import { DistrictCard, DistrictHistory } from './Tasinma';

/** Dayının devir teslim konuşması: her sahnede saat ilerler, kamera anlattığı yere döner */
const STORY: { min: number; cam: string; text: string; live?: boolean }[] = [
  { min: 9 * 60, cam: 'saha', text: 'Gel yeğenim, gel. Şu sahayı görüyor musun? Yirmi yılım geçti burada. Artık senin.' },
  { min: 13 * 60, cam: 'sokak', text: 'Köşedeki küçük oto galeriyi de 3. gün sana bırakacağım. İçinde haftalardır satılmayan bir sedan var.' },
  { min: 18 * 60 + 20, cam: 'saha', text: 'Ama bir şey var... Borçlarım da seninle geliyor. Sedanın senetleri, kooperatif taksiti, lastikçi Rıza. Zemin yorgun, sahacı Cemil de biraz huysuz.' },
  { min: 20 * 60 + 30, cam: 'genis', live: true, text: 'Kasada üç kuruş var. İlk 30 günü atlat, senetleri çevir, çarşıda adını koru. Sonrası sana kalmış. Hadi, projektörleri yak!' },
];

/** Sahneyi istenen saate kurar; akşamsa maç oynanıyor gösterir */
function pose(base: GameState, min: number, live: boolean): GameState {
  return {
    ...base,
    minute: min,
    pitch: {
      ...base.pitch,
      rainTonight: false,
      slots: base.pitch.slots.map((x, i) => ({ ...x, status: live && i === 1 ? 'oynaniyor' as const : 'bos' as const, teamName: live && i === 1 ? 'Çarşı Veteranlar' : '' })),
    },
  };
}

export function Intro() {
  const { newGame, loadSave, startDemo } = useGame();
  const demo = new URLSearchParams(location.search).has('demo');
  const [saved] = useState(peekSave);
  const over = saved?.phase === 'over';
  // kaybedilmiş oyuna "devam" denmez; kazanılmış sezon bir sonrakine geçebilir
  const can = !!saved && !(over && !saved.outcome?.won);
  const [step, setStep] = useState<'ana' | 'hikaye' | 'kur'>('ana');
  const [beat, setBeat] = useState(0);
  const [d, setD] = useState<Difficulty>('normal');
  const [partner, setPartner] = useState('Elif');
  const [name, setName] = useState('');
  const [sheet, setSheet] = useState<null | 'yardim' | 'kod' | 'defter' | 'semt'>(null);
  const fresh = useMemo(() => makeGame(7), []);
  const b = STORY[beat];
  const scene = useMemo(
    () => (step === 'hikaye' ? pose(fresh, b.min, !!b.live) : pose(step === 'ana' && can ? saved! : fresh, 20 * 60 + 15, true)),
    [step, b, can, saved, fresh],
  );
  // açılışın göğü iki temada da gece: saat ve pil beyaz kalsın
  useEffect(() => {
    nativeStatusBar(false);
    return () => nativeStatusBar(getTheme() === 'light');
  }, []);
  const start = () => { sfx.tap(); setBeat(0); setStep('hikaye'); };
  const next = () => { sfx.tap(); if (beat + 1 < STORY.length) setBeat(beat + 1); else setStep('kur'); };

  return (
    <div className={`title-screen s-${step}`}>
      <div className={`ts-cam cam-${step === 'hikaye' ? b.cam : 'genis'}`}>
        <PitchScene preview={scene} pad={step === 'hikaye' ? 170 : 210} />
      </div>
      <i className="ts-shade" aria-hidden />

      {step === 'ana' && (
        <>
          <h1 className="ts-logo" aria-label="Esnaf: Galeri & Halı Saha"><img src={logo} alt="" /></h1>
          <div className="ts-bottom">
            <Records />
            {can ? (
              <>
                <button className="ts-play" onClick={() => loadSave()}>
                  <Ico icon={Play} size={26} />
                  <span><b>{over ? 'Sonraki sezona geç' : 'Devam et'}</b><small>{saved!.district ? `${tasinma.districtOf(saved!).name} · ` : saved!.sahaAdi ? `${saved!.sahaAdi} · ` : ''}{saved!.day}. gün · Kasa {moneyShort(saved!.cash)}</small></span>
                </button>
                <button className="ts-second" onClick={start}>Yeni oyun</button>
              </>
            ) : (
              <button className="ts-play" onClick={start}><Ico icon={Play} size={26} /><span><b>Oyna</b></span></button>
            )}
            {demo && <button className="ts-second" onClick={() => startDemo()}>Deneme kaydı: geç oyun (kayıt silinir)</button>}
            <nav className="ts-nav">
              <DefterTile onClick={() => setSheet('defter')} />
              {(saved?.district || (loadRecords().moves?.length ?? 0) > 0) && <button onClick={() => setSheet('semt')}><Ico icon={MapIco} size={20} /><small>Semt kariyeri</small></button>}
              <button onClick={() => setSheet('kod')}><Ico icon={Upload} size={20} /><small>Kayıt yükle</small></button>
              <button onClick={() => setSheet('yardim')}><Ico icon={BookOpen} size={20} /><small>Nasıl oynanır</small></button>
              <InstallTile />
            </nav>
          </div>
        </>
      )}

      {step === 'hikaye' && (
        <>
          <button className="ts-skip" onClick={() => setStep('kur')}>Geç</button>
          <button className="ts-talk" onClick={next} key={beat}>
            <DayiFace size={64} />
            <span className="ts-say">
              <b>Dayın</b>
              <span>{b.text}</span>
              <em><span className="ts-dots">{STORY.map((_, i) => <i key={i} className={i === beat ? 'on' : ''} />)}</span>{beat + 1 < STORY.length ? 'Devam' : 'Anahtarı al'} <Ico icon={ChevronRight} size={16} /></em>
            </span>
          </button>
        </>
      )}

      {step === 'kur' && (
        <div className="ts-setup">
          <h2>Kepengi açmadan önce</h2>
          <NamePick value={name} onChange={setName} />
          <div className="ts-diffs" role="radiogroup" aria-label="Zorluk">
            {(Object.keys(DIFFICULTY) as Difficulty[]).map((k) => (
              <button key={k} role="radio" aria-checked={d === k} className={d === k ? 'on' : ''} onClick={() => setD(k)}>{DIFFICULTY[k].label}</button>
            ))}
          </div>
          <p className="ts-diff-d">{DIFFICULTY[d].desc} <b>Kasa {money(DIFFICULTY[d].startCash)} · senetler %{Math.round(DIFFICULTY[d].debtMul * 100)}</b></p>
          <PartnerPick value={partner} onChange={setPartner} />
          {can && <p className="note warn">Başlayınca {saved!.day}. gündeki kayıtlı oyunun silinir.</p>}
          <button className="ts-play" onClick={() => newGame(d, partner, undefined, name)}><span><b>Kepengi aç</b></span></button>
          <button className="ts-second" onClick={() => setStep('ana')}>Geri</button>
        </div>
      )}

      {sheet === 'kod' && <SaveCodeSheet onClose={() => setSheet(null)} />}
      {sheet === 'yardim' && <HelpSheet onClose={() => setSheet(null)} />}
      {sheet === 'defter' && <DefterSheet onClose={() => setSheet(null)} />}
      {sheet === 'semt' && <CareerSummary saved={saved} onClose={() => setSheet(null)} />}
    </div>
  );
}

function Records() {
  const r = loadRecords();
  if (!r.played && r.bestDays < 2) return null;
  return (
    <div className="ts-rec">
      {r.bestDays > 0 && <span>En uzun <b>{r.bestDays}. gün</b></span>}
      {r.bestChapter > 1 && <span>En iyi <b>{career.chapterOf(r.bestChapter).title}</b></span>}
      {(r.moves?.length ?? 0) > 0 && <span>Semt <b>{r.moves!.length + 1}/{tasinma.DISTRICT_ORDER.length}</b></span>}
    </div>
  );
}

function DefterTile({ onClick }: { onClick: () => void }) {
  const d = loadDefter();
  const glow = defter.PERKS.some((p) => !d.owned.includes(p.id) && d.points >= p.cost);
  return <button className={glow ? 'glow' : ''} onClick={onClick}><Ico icon={BookMarked} size={20} /><small>Usta defteri{d.points > 0 ? ` · ${d.points}` : ''}</small></button>;
}

/** Tarayıcıda açıldıysa: telefona yükleme */
function InstallTile() {
  const [, force] = useState(0);
  const [tip, setTip] = useState(false);
  useEffect(() => { const off = onInstallChange(() => force((x) => x + 1)); return () => { off(); }; }, []);
  if (isStandalone() || (!canPromptInstall() && !isIOS())) return null;
  return (
    <>
      <button onClick={() => (canPromptInstall() ? void promptInstall() : setTip(!tip))}><Ico icon={Download} size={20} /><small>Telefona yükle</small></button>
      {tip && <p className="ts-tip">Safari'de <b>Paylaş</b> düğmesine dokun, sonra <b>Ana Ekrana Ekle</b>. Oyun internetsiz çalışır.</p>}
    </>
  );
}

/** Ana menüde semt kariyeri: geçilen semtler, şu anki semt ve sıradakiler */
function CareerSummary({ saved, onClose }: { saved: GameState | null; onClose: () => void }) {
  const r = loadRecords();
  // cihazdaki kariyer; kayıt kodu başka cihazdan geldiyse kaydın kendi geçmişi
  const list = (r.moves?.length ?? 0) >= (saved?.districtLog?.length ?? 0) ? r.moves ?? [] : saved?.districtLog ?? [];
  const curIdx = saved ? tasinma.districtIndex(saved) : -1;
  const total = list.reduce((a, h) => a + h.days, 0) + (saved?.phase !== 'over' ? saved?.day ?? 0 : 0);
  return (
    <Overlay onClose={onClose} className="move-sheet">
      <div className="sheet-h">
        <h2><Ico icon={MapIco} size={20} /> Semt kariyeri</h2>
        <button className="icon-btn" onClick={onClose} aria-label="Kapat"><Ico icon={X} /></button>
      </div>
      <div className="kpis">
        <div><small>Geçilen semt</small><b>{list.length}</b></div>
        <div><small>Toplam gün</small><b>{total}</b></div>
      </div>
      <h4 className="sec">Geçmiş</h4>
      {list.length ? <DistrictHistory list={list} cur={saved ? tasinma.districtOf(saved).name : undefined} /> : <p className="note">Henüz taşınmadın. İki bölümü bitirince tesisi satıp yeni semtte baştan kurabilirsin.</p>}
      <h4 className="sec">Semtler</h4>
      {tasinma.DISTRICT_ORDER.map((id, i) => (
        i <= Math.max(curIdx, (r.bestDistrict ?? 0)) + 1
          ? <DistrictCard key={id} id={id} cur={i === curIdx} />
          : <p key={id} className="note move-lock"><Ico icon={Lock} size={13} /> {i + 1}. semt: önceki semtte iki bölüm bitince açılır.</p>
      ))}
    </Overlay>
  );
}
