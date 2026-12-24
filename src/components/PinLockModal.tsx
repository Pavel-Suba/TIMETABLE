import { useState } from 'react';
import { Lock, X } from 'lucide-react';

interface PinLockModalProps {
  expectedPin: string;
  title?: string;
  subtitle?: string;
  onUnlock: () => void;
  onClose: () => void;
}

export function PinLockModal({
  expectedPin,
  title = 'Rodičovský zámek',
  subtitle = 'Zadej 4místný rodičovský PIN pro přepnutí profilu nebo úpravy.',
  onUnlock,
  onClose,
}: PinLockModalProps) {
  const [digits, setDigits] = useState('');
  const [error, setError] = useState(false);

  const pressDigit = (d: string) => {
    if (digits.length >= 4) return;
    const next = digits + d;
    setDigits(next);
    setError(false);

    if (next.length === 4) {
      if (next === expectedPin) {
        onUnlock();
      } else {
        setError(true);
        window.setTimeout(() => setDigits(''), 320);
      }
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="pin-title">
      <div className="modal-panel" style={{ maxWidth: 360, textAlign: 'center' }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Lock size={18} />
            <h2 id="pin-title" className="modal-title">
              {title}
            </h2>
          </div>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Zavřít">
            <X size={18} />
          </button>
        </div>

        <p style={{ margin: '0 0 6px', fontSize: 13.5, color: 'var(--ink-secondary)' }}>
          {subtitle}
        </p>

        <div className="pin-dots" aria-label={`Zadáno ${digits.length} ze 4 číslic`}>
          {[0, 1, 2, 3].map((idx) => (
            <span key={idx} className={`pin-dot ${idx < digits.length ? 'filled' : ''}`} />
          ))}
        </div>

        {error && (
          <p style={{ color: 'var(--accent-coral)', fontSize: 13, fontWeight: 700, margin: '0 0 12px' }}>
            Nesprávný PIN (výchozí je 1234).
          </p>
        )}

        <div className="pin-pad">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => (
            <button key={n} type="button" className="pin-key" onClick={() => pressDigit(n)}>
              {n}
            </button>
          ))}
          <button type="button" className="pin-key" onClick={() => setDigits('')}>
            C
          </button>
          <button type="button" className="pin-key" onClick={() => pressDigit('0')}>
            0
          </button>
          <button
            type="button"
            className="pin-key"
            onClick={() => setDigits((prev) => prev.slice(0, -1))}
          >
            ⌫
          </button>
        </div>
      </div>
    </div>
  );
}
