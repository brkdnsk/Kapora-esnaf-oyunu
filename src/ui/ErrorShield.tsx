import { Component, type ReactNode } from 'react';

/** Arayüz çökerse beyaz ekran yerine kurtarma seçenekleri göster */
export class ErrorShield extends Component<{ children: ReactNode }, { err: Error | null }> {
  state = { err: null as Error | null };
  static getDerivedStateFromError(err: Error) {
    return { err };
  }
  render() {
    if (!this.state.err) return this.props.children;
    return (
      <div className="phone">
        <div className="crash">
          <h2>Bir şeyler ters gitti</h2>
          <p>Oyun beklenmedik bir hatayla karşılaştı. Kaydın büyük ihtimalle duruyor; önce yeniden yüklemeyi dene.</p>
          <button className="btn primary big" onClick={() => location.reload()}>Yeniden yükle</button>
          <button
            className="btn ghost big"
            onClick={() => {
              if (window.confirm('Kayıtlı oyun silinsin mi? Bu geri alınamaz.')) {
                localStorage.removeItem('esnaf-save-v1');
                location.reload();
              }
            }}
          >
            Kaydı sil, baştan başla
          </button>
          <small className="muted">{String(this.state.err.message).slice(0, 160)}</small>
        </div>
      </div>
    );
  }
}
