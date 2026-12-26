import { useEffect, useState } from 'react';
import { Check, ExternalLink, Pause, Play, Plus, RotateCcw, X } from 'lucide-react';
import type { ScheduleItem } from '../types/models';
import { useI18n } from '../i18n/I18nContext';
import { IconGraphic } from './IconGraphic';

interface FocusTimerModalProps {
  item: ScheduleItem;
  isKids: boolean;
  onClose: () => void;
  onComplete: (item: ScheduleItem, elapsedMinutes: number) => void;
}

export function FocusTimerModal({
  item,
  isKids,
  onClose,
  onComplete,
}: FocusTimerModalProps) {
  const { t } = useI18n();
  const initialSeconds = Math.max(60, item.recommendedMinutes * 60);
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [running, setRunning] = useState(true);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  const loggedMinutes = Math.max(
    1,
    elapsedSeconds >= 60 ? Math.round(elapsedSeconds / 60) : item.recommendedMinutes
  );

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="focus-title">
      <div className="modal-panel" style={{ maxWidth: 460, textAlign: 'center' }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <IconGraphic icon={item.iconKey} size={28} />
            <h2 id="focus-title" className="modal-title">
              {isKids ? t('kidsTimerTitle') : t('focusBlockTitle')}
            </h2>
          </div>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label={t('close')}>
            <X size={18} />
          </button>
        </div>

        <p style={{ margin: '0 0 6px', fontSize: 17, fontWeight: 800 }}>{item.title}</p>
        {item.note && (
          <p style={{ margin: '0 0 12px', fontSize: 13.5, color: 'var(--ink-secondary)' }}>
            {item.note}
          </p>
        )}

        <div className="focus-timer-display" aria-live="polite">
          {formatted}
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 18 }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setRunning((r) => !r)}
          >
            {running ? <Pause size={16} /> : <Play size={16} />}
            {running ? t('pause') : t('resume')}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => setSecondsLeft((s) => s + 10 * 60)}
          >
            <Plus size={15} /> +10 min
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              setSecondsLeft(initialSeconds);
              setRunning(false);
            }}
          >
            <RotateCcw size={15} /> {t('reset')}
          </button>
        </div>

        {!isKids && (
          <div className="quick-chips" style={{ justifyContent: 'center', marginBottom: 16 }}>
            <button
              type="button"
              className="chip-btn"
              onClick={() => setSecondsLeft(25 * 60)}
            >
              Pomodoro 25m
            </button>
            <button
              type="button"
              className="chip-btn"
              onClick={() => setSecondsLeft(5 * 60)}
            >
              {t('pause5m')}
            </button>
            <button
              type="button"
              className="chip-btn"
              onClick={() => setSecondsLeft(15 * 60)}
            >
              {t('quick15m')}
            </button>
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {item.launchUrl && (
            <a
              href={item.launchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn"
              style={{ width: '100%' }}
            >
              <ExternalLink size={16} />
              {item.launchLabel || t('openStudyApp')}
            </a>
          )}

          <button
            type="button"
            className="btn btn-primary"
            style={{ width: '100%', background: 'var(--accent-sage)', borderColor: 'var(--accent-sage)' }}
            onClick={() => onComplete(item, loggedMinutes)}
          >
            <Check size={17} />
            {isKids ? t('kidCompleteCta') : `${t('completeBlock')} (${loggedMinutes} min)`}
          </button>
        </div>
      </div>
    </div>
  );
}
