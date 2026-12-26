import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Mic,
  MicOff,
  Plus,
  RotateCcw,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { FamilyProfile, FamilyWorkspaceState } from '../types/models';
import type { AppLanguage, VoiceLanguage } from '../i18n/translations';
import { useI18n } from '../i18n/I18nContext';
import { getTodayISO } from '../utils/dates';
import { generateId } from '../store/workspaceLogic';
import {
  cleanupDictationText,
  isAiConfigured,
  requestAiPlan,
  transcribeAudioFallback,
} from '../ai/aiClient';
import { MAX_AI_INPUT_CHARS } from '../ai/schemas';
import {
  applyProposalsToWorkspace,
  validateAndNormalizeProposals,
} from '../ai/proposalEngine';
import {
  isMediaRecorderSupported,
  isWebSpeechRecognitionSupported,
  resolveSpeechLocale,
  speakAssistantReply,
  startFallbackAudioRecording,
  startLiveSpeechRecognition,
  stopSpeaking,
  type AudioRecorderController,
  type LiveDictationController,
} from '../ai/voiceEngine';
import type {
  AiQuotaSnapshot,
  AiSettings,
  PlannerMessage,
  PlannerProposal,
  PlannerSession,
  ThinkingLevel,
} from '../ai/types';
import type { AiUndoSnapshot } from '../store/useAiPlannerStore';
import { ProposalReviewPanel } from './ProposalReviewPanel';

interface AiPlannerViewProps {
  state: FamilyWorkspaceState;
  activeProfile: FamilyProfile;
  aiSettings: AiSettings;
  sessions: PlannerSession[];
  activeSession: PlannerSession;
  quota: AiQuotaSnapshot | null;
  lastUndoSnapshot: AiUndoSnapshot | null;
  autoStartDictation?: boolean;
  onAutoStartConsumed?: () => void;
  onUpdateAiSettings: (patch: Partial<AiSettings>) => void;
  onCreateNewSession: (defaultTitle: string) => void;
  onSelectSession: (sessionId: string) => void;
  onDeleteSession: (sessionId: string, fallbackTitle: string) => void;
  onAppendTurn: (
    userMsg: PlannerMessage,
    assistantMsg: PlannerMessage,
    proposals: PlannerProposal[]
  ) => void;
  onUpdateProposal: (id: string, patch: Partial<PlannerProposal>) => void;
  onMarkProposalsStatus: (ids: string[], status: 'applied' | 'rejected') => void;
  onClearPendingProposals: () => void;
  onSetQuota: (quota: AiQuotaSnapshot) => void;
  onApplyWorkspaceState: (
    nextState: FamilyWorkspaceState,
    stateBefore: FamilyWorkspaceState,
    appliedCount: number
  ) => void;
  onUndoLastApply: () => void;
  onOpenAiSettings: () => void;
}

export function AiPlannerView({
  state,
  activeProfile,
  aiSettings,
  sessions,
  activeSession,
  quota,
  lastUndoSnapshot,
  autoStartDictation,
  onAutoStartConsumed,
  onUpdateAiSettings,
  onCreateNewSession,
  onSelectSession,
  onDeleteSession,
  onAppendTurn,
  onUpdateProposal,
  onMarkProposalsStatus,
  onClearPendingProposals,
  onSetQuota,
  onApplyWorkspaceState,
  onUndoLastApply,
  onOpenAiSettings,
}: AiPlannerViewProps) {
  const { t, lang } = useI18n();
  const todayISO = getTodayISO();

  const [inputText, setInputText] = useState('');
  const [rawTranscriptBackup, setRawTranscriptBackup] = useState<string | null>(null);
  const [cleanedFromDictation, setCleanedFromDictation] = useState(false);
  const [targetProfileId, setTargetProfileId] = useState(activeProfile.id);
  const [thinkingLevel, setThinkingLevel] = useState<ThinkingLevel>(
    aiSettings.defaultThinkingLevel
  );

  // Voice & processing states
  const [dictationMode, setDictationMode] = useState<'idle' | 'live' | 'recording' | 'cleaning'>('idle');
  const [interimSnippet, setInterimSnippet] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusToast, setStatusToast] = useState<string | null>(null);

  const liveCtrlRef = useRef<LiveDictationController | null>(null);
  const recorderCtrlRef = useRef<AudioRecorderController | null>(null);
  const lastSubmitTsRef = useRef<number>(0);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const configured = isAiConfigured(aiSettings);
  const speechSupported = isWebSpeechRecognitionSupported();
  const recorderSupported = isMediaRecorderSupported();

  // Keep target profile valid via render derivation
  const effectiveTargetProfileId = state.profiles.some((p) => p.id === targetProfileId)
    ? targetProfileId
    : activeProfile.id;

  // Cleanup audio/recognition on unmount
  useEffect(() => {
    return () => {
      liveCtrlRef.current?.abort();
      recorderCtrlRef.current?.abort();
      stopSpeaking();
    };
  }, []);

  // Scroll chat to newest message
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [activeSession.messages.length, isSending]);

  const showToast = useCallback((msg: string) => {
    setStatusToast(msg);
    window.setTimeout(() => setStatusToast(null), 3200);
  }, []);

  const runCleanupOnRawTranscript = useCallback(
    async (raw: string) => {
      const trimmed = raw.trim();
      if (!trimmed) {
        setDictationMode('idle');
        return;
      }

      setRawTranscriptBackup(trimmed);

      if (!isAiConfigured(aiSettings)) {
        // Without AI key/proxy configured yet, still place raw transcript in box
        setInputText(trimmed);
        setCleanedFromDictation(false);
        setDictationMode('idle');
        return;
      }

      setDictationMode('cleaning');
      setErrorMsg(null);
      try {
        const res = await cleanupDictationText(aiSettings, trimmed, aiSettings.voiceLanguage);
        if (res.quota) onSetQuota(res.quota);
        setInputText(res.cleanedText || trimmed);
        setCleanedFromDictation(true);
      } catch (err) {
        setInputText(trimmed);
        setCleanedFromDictation(false);
        setErrorMsg(err instanceof Error ? err.message : 'Dictation cleanup failed.');
      } finally {
        setDictationMode('idle');
        inputRef.current?.focus();
      }
    },
    [aiSettings, onSetQuota]
  );

  const handleStartDictation = useCallback(async () => {
    if (state.kidLockActive) {
      setErrorMsg(t('plannerErrorKidLock'));
      return;
    }
    if (dictationMode !== 'idle') return;

    stopSpeaking();
    setIsSpeaking(false);
    setErrorMsg(null);
    setCleanedFromDictation(false);
    setInterimSnippet('');

    if (speechSupported) {
      try {
        const locale = resolveSpeechLocale(aiSettings.voiceLanguage, lang);
        setDictationMode('live');
        liveCtrlRef.current = startLiveSpeechRecognition({
          locale,
          initialPrefix: inputText,
          onUpdate: (fullText, interim) => {
            setInputText(fullText);
            setInterimSnippet(interim);
          },
          onEnd: (finalText) => {
            liveCtrlRef.current = null;
            setInterimSnippet('');
            if (finalText.trim()) {
              void runCleanupOnRawTranscript(finalText);
            } else {
              setDictationMode('idle');
            }
          },
          onError: (code) => {
            liveCtrlRef.current = null;
            setInterimSnippet('');
            setDictationMode('idle');
            setErrorMsg(
              lang === 'en'
                ? `Microphone error (${code}). Check browser microphone permission.`
                : `Chyba mikrofonu (${code}). Zkontroluj oprávnění mikrofonu v prohlížeči.`
            );
          },
        });
        return;
      } catch {
        setDictationMode('idle');
      }
    }

    // Fallback: MediaRecorder -> gemini-transcribe-1 (smart mode)
    if (recorderSupported) {
      try {
        setDictationMode('recording');
        recorderCtrlRef.current = await startFallbackAudioRecording();
      } catch (err) {
        setDictationMode('idle');
        setErrorMsg(
          err instanceof Error
            ? err.message
            : lang === 'en'
              ? 'Could not access microphone.'
              : 'Nepodařilo se spustit mikrofon.'
        );
      }
      return;
    }

    setErrorMsg(
      lang === 'en'
        ? 'Voice dictation is not supported in this browser.'
        : 'Tento prohlížeč nepodporuje diktování hlasem.'
    );
  }, [
    state.kidLockActive,
    t,
    dictationMode,
    speechSupported,
    recorderSupported,
    aiSettings.voiceLanguage,
    lang,
    inputText,
    runCleanupOnRawTranscript,
  ]);

  const handleStopDictation = useCallback(async () => {
    if (dictationMode === 'live' && liveCtrlRef.current) {
      liveCtrlRef.current.stop();
      return;
    }
    if (dictationMode === 'recording' && recorderCtrlRef.current) {
      const ctrl = recorderCtrlRef.current;
      recorderCtrlRef.current = null;
      setDictationMode('cleaning');
      try {
        const { base64, mimeType } = await ctrl.stop();
        if (!base64) {
          setDictationMode('idle');
          return;
        }
        const res = await transcribeAudioFallback(
          aiSettings,
          base64,
          mimeType,
          aiSettings.voiceLanguage
        );
        if (res.quota) onSetQuota(res.quota);
        const combined = inputText.trim()
          ? `${inputText.trim()} ${res.cleanedText}`
          : res.cleanedText;
        setRawTranscriptBackup(res.transcript || combined);
        setInputText(combined.trim());
        setCleanedFromDictation(true);
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Audio transcription failed.'
        );
      } finally {
        setDictationMode('idle');
        inputRef.current?.focus();
      }
    }
  }, [dictationMode, aiSettings, onSetQuota, inputText]);

  // Auto-start dictation when opened via floating mic shortcut from Schedule
  useEffect(() => {
    if (!autoStartDictation || dictationMode !== 'idle') return;
    const timer = window.setTimeout(() => {
      onAutoStartConsumed?.();
      void handleStartDictation();
    }, 40);
    return () => window.clearTimeout(timer);
  }, [autoStartDictation, dictationMode, onAutoStartConsumed, handleStartDictation]);

  // Keyboard shortcut Ctrl+Shift+M to toggle dictation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'm') {
        e.preventDefault();
        if (dictationMode === 'idle') {
          void handleStartDictation();
        } else if (dictationMode === 'live' || dictationMode === 'recording') {
          void handleStopDictation();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dictationMode, handleStartDictation, handleStopDictation]);

  const handlePlayVoice = useCallback(
    (text: string, replyLang: AppLanguage) => {
      void speakAssistantReply({
        text,
        language: replyLang,
        settings: aiSettings,
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
      });
    },
    [aiSettings]
  );

  const handleSendMessage = async (overrideText?: string) => {
    if (state.kidLockActive) {
      setErrorMsg(t('plannerErrorKidLock'));
      return;
    }

    const text = (overrideText ?? inputText).trim();
    if (!text || isSending) return;

    if (text.length > MAX_AI_INPUT_CHARS) {
      setErrorMsg(t('plannerErrorMaxChars'));
      return;
    }

    // Klientská pojistka proti dvojitému/zacyklenému odeslání (1.2s cooldown)
    const nowTs = Date.now();
    if (nowTs - lastSubmitTsRef.current < 1200) {
      setErrorMsg(t('plannerErrorCooldown'));
      return;
    }
    lastSubmitTsRef.current = nowTs;

    if (dictationMode === 'live' || dictationMode === 'recording') {
      await handleStopDictation();
    }

    stopSpeaking();
    setIsSpeaking(false);
    setErrorMsg(null);
    setIsSending(true);

    const usedRawBackup = cleanedFromDictation ? rawTranscriptBackup ?? undefined : undefined;

    try {
      const response = await requestAiPlan({
        settings: aiSettings,
        state,
        todayISO,
        activeProfileId: effectiveTargetProfileId,
        message: text,
        history: activeSession.messages,
        thinkingLevel,
        language: lang,
      });

      if (response.quota) {
        onSetQuota(response.quota);
      }

      const { proposals: validatedProposals, warnings: clientWarnings } =
        validateAndNormalizeProposals(
          response.rawProposals,
          state,
          effectiveTargetProfileId,
          todayISO
        );

      const allWarnings = [...response.validationWarnings, ...clientWarnings];

      const nowISO = new Date().toISOString();
      const userMsg: PlannerMessage = {
        id: generateId('msg-u'),
        role: 'user',
        text,
        rawTranscript: usedRawBackup,
        createdAt: nowISO,
      };
      const assistantMsg: PlannerMessage = {
        id: generateId('msg-a'),
        role: 'assistant',
        text: response.assistantReply,
        spokenSummary: response.spokenSummary,
        detectedLanguage: response.detectedLanguage,
        offTopicBlocked: response.offTopicBlocked,
        thinkingLevel,
        validationWarnings: allWarnings.length > 0 ? allWarnings : undefined,
        createdAt: new Date().toISOString(),
      };

      onAppendTurn(userMsg, assistantMsg, validatedProposals);
      setInputText('');
      setRawTranscriptBackup(null);
      setCleanedFromDictation(false);

      // Přečíst hlasovou odpověď, pokud má uživatel zapnutý hlas
      if (aiSettings.autoSpeak && response.spokenSummary) {
        handlePlayVoice(response.spokenSummary, response.detectedLanguage);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'AI request failed.');
    } finally {
      setIsSending(false);
    }
  };

  const handleApplySingle = (proposal: PlannerProposal) => {
    const { nextState, appliedIds } = applyProposalsToWorkspace(state, [proposal], todayISO);
    if (appliedIds.length > 0) {
      onApplyWorkspaceState(nextState, state, appliedIds.length);
      onMarkProposalsStatus(appliedIds, 'applied');
      showToast(t('plannerAppliedToast'));
    }
  };

  const handleApplyAll = () => {
    const pending = activeSession.proposals.filter((p) => p.status === 'pending');
    if (pending.length === 0) return;
    const { nextState, appliedIds } = applyProposalsToWorkspace(state, pending, todayISO);
    if (appliedIds.length > 0) {
      onApplyWorkspaceState(nextState, state, appliedIds.length);
      onMarkProposalsStatus(appliedIds, 'applied');
      showToast(t('plannerAppliedToast'));
    }
  };

  const handleUndo = () => {
    onUndoLastApply();
    showToast(t('plannerUndoSuccess'));
  };

  return (
    <section className="planner-page" aria-label={t('plannerTitle')}>
      {/* HLAVIČKA PLÁNOVAČE */}
      <div className="page-header" style={{ marginBottom: 14 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h1 className="page-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={22} style={{ color: 'var(--brand)' }} />
              {t('plannerTitle')}
            </h1>
            <span className="badge badge-accent">Gemini Helium</span>
            <span className="badge">
              <ShieldCheck size={12} /> {t('plannerAutoSaved')}
            </span>
            {quota && (
              <span className="badge mono" title={t('plannerQuotaLabel')}>
                {t('plannerQuotaLabel')}: {quota.remainingToday}/{quota.dailyLimit}
              </span>
            )}
          </div>
          <p className="page-subtitle">{t('plannerSubtitle')}</p>
        </div>

        <div className="toolbar-row">
          {/* Přepínač hloubky přemýšlení Low / Medium */}
          <div className="pill-tabs" role="group" aria-label={t('aiDefaultThinking')}>
            <button
              type="button"
              className={`pill-tab ${thinkingLevel === 'low' ? 'active' : ''}`}
              onClick={() => {
                setThinkingLevel('low');
                onUpdateAiSettings({ defaultThinkingLevel: 'low' });
              }}
              id="btn-thinking-low"
            >
              {t('plannerThinkingLow')}
            </button>
            <button
              type="button"
              className={`pill-tab ${thinkingLevel === 'medium' ? 'active' : ''}`}
              onClick={() => {
                setThinkingLevel('medium');
                onUpdateAiSettings({ defaultThinkingLevel: 'medium' });
              }}
              id="btn-thinking-medium"
            >
              {t('plannerThinkingMedium')}
            </button>
          </div>

          {/* Hlasové odpovědi zap/vyp + Stop */}
          <button
            type="button"
            className={`btn btn-sm ${aiSettings.autoSpeak ? 'btn-primary' : ''}`}
            onClick={() => {
              const next = !aiSettings.autoSpeak;
              if (!next) {
                stopSpeaking();
                setIsSpeaking(false);
              }
              onUpdateAiSettings({ autoSpeak: next });
            }}
            id="btn-toggle-autospeak"
          >
            {aiSettings.autoSpeak ? <Volume2 size={15} /> : <VolumeX size={15} />}
            <span>{aiSettings.autoSpeak ? t('plannerVoiceAutoSpeak') : t('plannerVoiceMuted')}</span>
          </button>

          {isSpeaking && (
            <button
              type="button"
              className="btn btn-sm btn-danger"
              onClick={() => {
                stopSpeaking();
                setIsSpeaking(false);
              }}
            >
              <Square size={13} /> {t('plannerStopSpeaking')}
            </button>
          )}
        </div>
      </div>

      {/* LIŠTA RELACÍ (více uložených konverzací) */}
      <div className="planner-session-bar">
        <div className="planner-session-tabs" role="tablist" aria-label={t('plannerSessions')}>
          {sessions.map((sess) => {
            const pendingCnt = sess.proposals.filter((p) => p.status === 'pending').length;
            const isActive = sess.id === activeSession.id;
            const displayTitle =
              sess.messages.length === 0 ? t('plannerNewSession') : sess.title;
            return (
              <button
                key={sess.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`planner-session-chip ${isActive ? 'active' : ''}`}
                onClick={() => onSelectSession(sess.id)}
              >
                <span className="planner-session-chip-title">{displayTitle}</span>
                {pendingCnt > 0 && <span className="nav-badge">{pendingCnt}</span>}
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onCreateNewSession(t('plannerNewSession'))}
            id="btn-new-ai-session"
          >
            <Plus size={14} /> {t('plannerNewSession')}
          </button>
          <button
            type="button"
            className="btn btn-sm btn-ghost btn-danger"
            onClick={() => onDeleteSession(activeSession.id, t('plannerNewSession'))}
            title={t('plannerDeleteSession')}
            aria-label={t('plannerDeleteSession')}
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      {/* UPOZORNĚNÍ POKUD NENÍ NASTAVENÝ PROXY ANI BYOK KLÍČ */}
      {!configured && (
        <div className="rollover-banner" style={{ marginBottom: 14 }}>
          <div className="rollover-text">{t('plannerSetupHint')}</div>
          <button type="button" className="btn btn-sm btn-primary" onClick={onOpenAiSettings}>
            <Settings size={14} /> {t('plannerOpenSettings')}
          </button>
        </div>
      )}

      {statusToast && (
        <div
          className="rollover-banner"
          style={{ background: 'var(--accent-sage-bg)', marginBottom: 14 }}
          role="status"
        >
          <span className="rollover-text">{statusToast}</span>
        </div>
      )}

      {errorMsg && (
        <div
          className="rollover-banner"
          style={{ background: 'var(--accent-coral-bg)', marginBottom: 14 }}
          role="alert"
        >
          <div className="rollover-text" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <AlertCircle size={16} style={{ color: 'var(--accent-coral)', flexShrink: 0 }} />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => setErrorMsg(null)}
          >
            {t('close')}
          </button>
        </div>
      )}

      {/* HLAVNÍ DVOUSLOUPCOVÝ PROSTOR: CHAT + NAVRŽENÝ PLÁN */}
      <div className="planner-workspace-grid">
        {/* LEVÝ SLOUPEC: KONVERZACE + HLASOVÉ DIKTOVÁNÍ */}
        <div className="planner-chat-column card">
          <div className="planner-chat-meta-strip">
            <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
              {t('plannerAllProfilesContext')}
            </span>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
              <span style={{ color: 'var(--ink-secondary)' }}>{t('plannerTargetProfile')}:</span>
              <select
                className="select"
                style={{ width: 'auto', padding: '3px 8px', fontSize: 12 }}
                value={effectiveTargetProfileId}
                onChange={(e) => setTargetProfileId(e.target.value)}
                id="select-planner-profile"
              >
                {state.profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="planner-messages" aria-live="polite">
            {activeSession.messages.length === 0 ? (
              <div className="planner-empty-chat">
                <Sparkles size={26} style={{ color: 'var(--brand)', opacity: 0.8 }} />
                <p style={{ fontWeight: 700, margin: '6px 0 8px' }}>
                  {t('plannerQuickPromptsTitle')}
                </p>
                <div className="planner-quick-prompts">
                  {[
                    t('plannerQuickPrompt1'),
                    t('plannerQuickPrompt2'),
                    t('plannerQuickPrompt3'),
                  ].map((prompt, idx) => (
                    <button
                      key={idx}
                      type="button"
                      className="planner-prompt-pill"
                      onClick={() => {
                        setInputText(prompt);
                        inputRef.current?.focus();
                      }}
                    >
                      {lang === 'en' ? `"${prompt}"` : `„${prompt}“`}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              activeSession.messages.map((msg) => (
                <div key={msg.id} className={`planner-bubble ${msg.role}`}>
                  <div className="planner-bubble-body">
                    <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{msg.text}</p>
                  </div>

                  <div className="planner-bubble-foot">
                    {msg.rawTranscript && (
                      <span className="badge">{t('plannerCleanedBadge')}</span>
                    )}
                    {msg.thinkingLevel && (
                      <span className="badge">
                        Helium · {msg.thinkingLevel === 'low' ? 'Low' : 'Medium'}
                      </span>
                    )}
                    {msg.offTopicBlocked && (
                      <span className="badge" style={{ color: 'var(--accent-coral)' }}>
                        <ShieldCheck size={11} /> Guardrail
                      </span>
                    )}
                    {msg.role === 'assistant' && (
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        style={{ padding: '2px 7px', fontSize: 11.5 }}
                        onClick={() =>
                          handlePlayVoice(
                            msg.spokenSummary || msg.text,
                            msg.detectedLanguage ?? lang
                          )
                        }
                      >
                        <Volume2 size={12} /> {t('plannerReplayVoice')}
                      </button>
                    )}
                  </div>

                  {msg.validationWarnings && msg.validationWarnings.length > 0 && (
                    <div className="planner-warning-list">
                      <strong>{t('plannerValidationWarnings')}:</strong>{' '}
                      {msg.validationWarnings.join(' · ')}
                    </div>
                  )}
                </div>
              ))
            )}

            {isSending && (
              <div className="planner-bubble assistant is-loading">
                <Sparkles size={15} className="spin-soft" />
                <span>{t('plannerThinkingStatus')}</span>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* DIKTOVACÍ & TEXTOVÝ COMPOSER */}
          <div className="planner-composer">
            {/* Živý status bar při diktování / čištění */}
            {dictationMode !== 'idle' && (
              <div className="planner-dictation-status" role="status">
                <span className={`dictation-pulse ${dictationMode === 'cleaning' ? 'cleaning' : ''}`} />
                <span>
                  {dictationMode === 'live' && t('plannerListening')}
                  {dictationMode === 'recording' && t('plannerRecordingFallback')}
                  {dictationMode === 'cleaning' && t('plannerCleaning')}
                </span>
                {interimSnippet && (
                  <em style={{ opacity: 0.75, marginLeft: 4 }}>
                    {lang === 'en' ? `"${interimSnippet}"` : `„${interimSnippet}“`}
                  </em>
                )}
              </div>
            )}

            {/* Přepínač jazyka diktování + tlačítko pro vrácení surového přepisu */}
            <div className="planner-composer-toolbar">
              <div className="pill-tabs" style={{ padding: 2 }} role="group" aria-label={t('languageLabel')}>
                {(['auto', 'cs', 'en'] as VoiceLanguage[]).map((vl) => (
                  <button
                    key={vl}
                    type="button"
                    className={`pill-tab ${aiSettings.voiceLanguage === vl ? 'active' : ''}`}
                    style={{ padding: '3px 8px', fontSize: 11.5 }}
                    onClick={() => onUpdateAiSettings({ voiceLanguage: vl })}
                  >
                    {vl === 'auto' ? t('plannerVoiceLangAuto') : vl.toUpperCase()}
                  </button>
                ))}
              </div>

              {cleanedFromDictation && rawTranscriptBackup && (
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <span className="badge badge-accent">{t('plannerCleanedBadge')}</span>
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    style={{ padding: '2px 8px', fontSize: 12 }}
                    onClick={() => {
                      setInputText(rawTranscriptBackup);
                      setCleanedFromDictation(false);
                    }}
                  >
                    <RotateCcw size={12} /> {t('plannerRestoreRaw')}
                  </button>
                </div>
              )}

              <span className="mono" style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--ink-muted)' }}>
                {inputText.length}/{MAX_AI_INPUT_CHARS}
              </span>
            </div>

            <div className="planner-input-stack">
              <textarea
                ref={inputRef}
                id="planner-chat-input"
                className="textarea planner-textarea"
                rows={2}
                maxLength={MAX_AI_INPUT_CHARS}
                value={inputText}
                onChange={(e) => {
                  setInputText(e.target.value);
                  if (cleanedFromDictation) setCleanedFromDictation(false);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault();
                    void handleSendMessage();
                  }
                }}
                placeholder={t('plannerInputPlaceholder')}
                disabled={isSending}
              />

              <div className="planner-composer-actions">
                <button
                  type="button"
                  className={`btn planner-mic-btn ${
                    dictationMode === 'live' || dictationMode === 'recording' ? 'is-recording' : ''
                  }`}
                  disabled={dictationMode === 'cleaning' || isSending}
                  onClick={() => {
                    if (dictationMode === 'idle') {
                      void handleStartDictation();
                    } else {
                      void handleStopDictation();
                    }
                  }}
                  title={
                    dictationMode === 'idle' ? t('plannerDictateStart') : t('plannerDictateStop')
                  }
                  aria-label={
                    dictationMode === 'idle' ? t('plannerDictateStart') : t('plannerDictateStop')
                  }
                  id="btn-planner-mic"
                >
                  {dictationMode === 'live' || dictationMode === 'recording' ? (
                    <>
                      <MicOff size={17} />
                      <span>{t('plannerDictateStop')}</span>
                    </>
                  ) : (
                    <>
                      <Mic size={17} />
                      <span>{t('plannerDictateStart')}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  className="btn btn-primary planner-send-btn"
                  disabled={
                    isSending ||
                    dictationMode === 'cleaning' ||
                    !inputText.trim()
                  }
                  onClick={() => void handleSendMessage()}
                  id="btn-planner-send"
                >
                  <Send size={16} />
                  <span>{t('plannerSend')}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* PRAVÝ SLOUPEC: ROZTŘÍDĚNÝ NAVRŽENÝ PLÁN S INLINE ÚPRAVAMI A POJISTKAMI */}
        <ProposalReviewPanel
          profiles={state.profiles}
          projects={state.projects}
          proposals={activeSession.proposals}
          lastUndoSnapshot={lastUndoSnapshot}
          onUpdateProposal={onUpdateProposal}
          onApplySingle={handleApplySingle}
          onApplyAll={handleApplyAll}
          onRejectSingle={(id) => onMarkProposalsStatus([id], 'rejected')}
          onClearPending={onClearPendingProposals}
          onContinueRefining={() => inputRef.current?.focus()}
          onUndoLastApply={handleUndo}
        />
      </div>
    </section>
  );
}
