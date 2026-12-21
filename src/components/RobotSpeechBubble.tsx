import React, { useEffect, useRef, useState } from 'react';
import { Ghost, Play, Smile } from 'lucide-react';
import {
  BOT_QUICK_EMOTES,
  getEmoteWaveBars,
  getRobotMoodEmoji,
  type BotQuickEmoteId,
  type RobotMoodCue,
  type RobotSpeechEvent
} from '../game/robotVoice';
import type { HeadScreenPoint } from '../three/robotRig';
import { HazardIcon, PartIcon } from './Icons';
import type { MoodCue } from './TopHud';

interface RobotSpeechBubbleProps {
  speech: (RobotSpeechEvent & { id: number }) | null;
  moodCue?: MoodCue | null;
  headPoint: HeadScreenPoint | null;
  showQuickTrigger?: boolean;
  onTriggerEmote?: (emoteId: BotQuickEmoteId) => void;
  onPlayGhostFix?: () => void;
}

type CoreFaceKind = 'happy' | 'celebrate' | 'curious' | 'surprised' | 'sad' | 'sleepy';

function toCoreFace(mood: RobotMoodCue): CoreFaceKind {
  if (mood === 'celebrate' || mood === 'proud' || mood === 'excited') return 'celebrate';
  if (mood === 'curious' || mood === 'confused') return 'curious';
  if (mood === 'surprised') return 'surprised';
  if (mood === 'sad' || mood === 'nervous') return 'sad';
  if (mood === 'sleepy') return 'sleepy';
  return 'happy';
}

function quickEmoteToFace(id: BotQuickEmoteId): CoreFaceKind {
  if (id === 'celebrate') return 'celebrate';
  if (id === 'think') return 'curious';
  if (id === 'alert') return 'surprised';
  return 'happy';
}

const CORE_FACE_STYLES: Record<CoreFaceKind, { bg: string; border: string; bar: string }> = {
  happy: {
    bg: '#10b981',
    border: 'border-emerald-300/80',
    bar: '#34d399'
  },
  celebrate: {
    bg: '#fbbf24',
    border: 'border-amber-300/80',
    bar: '#fde047'
  },
  curious: {
    bg: '#a78bfa',
    border: 'border-violet-300/80',
    bar: '#c4b5fd'
  },
  surprised: {
    bg: '#38bdf8',
    border: 'border-sky-300/80',
    bar: '#7dd3fc'
  },
  sad: {
    bg: '#fb7185',
    border: 'border-rose-300/80',
    bar: '#fda4af'
  },
  sleepy: {
    bg: '#818cf8',
    border: 'border-indigo-300/80',
    bar: '#a5b4fc'
  }
};

const QUICK_EMOTE_LABELS: Record<BotQuickEmoteId, string> = {
  celebrate: 'Yay',
  think: 'Think',
  alert: 'Whoa',
  cheer: 'Go!'
};

const MoodFaceIcon: React.FC<{ face: CoreFaceKind; className?: string }> = ({
  face,
  className = 'h-7 w-7'
}) => {
  const fill = CORE_FACE_STYLES[face].bg;
  return (
    <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
      <circle cx="18" cy="18" r="16" fill={fill} />
      {face === 'happy' && (
        <>
          <path
            d="M10 15.5c1.8-2.6 4-2.6 5.6 0M20.4 15.5c1.8-2.6 4-2.6 5.6 0"
            stroke="#0f172a"
            strokeWidth="2.6"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M11.5 21.5c3 3.6 10 3.6 13 0"
            stroke="#0f172a"
            strokeWidth="2.6"
            strokeLinecap="round"
            fill="none"
          />
        </>
      )}
      {face === 'celebrate' && (
        <>
          <path
            d="M12.5 11.5l1.2 2.4 2.6.4-1.9 1.8.5 2.6-2.4-1.3-2.4 1.3.5-2.6-1.9-1.8 2.6-.4z"
            fill="#0f172a"
          />
          <path
            d="M23.5 11.5l1.2 2.4 2.6.4-1.9 1.8.5 2.6-2.4-1.3-2.4 1.3.5-2.6-1.9-1.8 2.6-.4z"
            fill="#0f172a"
          />
          <path
            d="M11.5 22c3 3.8 10 3.8 13 0"
            stroke="#0f172a"
            strokeWidth="2.6"
            strokeLinecap="round"
            fill="none"
          />
        </>
      )}
      {face === 'curious' && (
        <>
          <circle cx="12.5" cy="15.5" r="2.2" fill="#0f172a" />
          <path
            d="M21 14.5h5"
            stroke="#0f172a"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path
            d="M12.5 23.5h11"
            stroke="#0f172a"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </>
      )}
      {face === 'surprised' && (
        <>
          <circle cx="12.5" cy="14.5" r="2.4" fill="#0f172a" />
          <circle cx="23.5" cy="14.5" r="2.4" fill="#0f172a" />
          <circle cx="18" cy="23" r="3.2" fill="#0f172a" />
        </>
      )}
      {face === 'sad' && (
        <>
          <circle cx="12.5" cy="15" r="2.1" fill="#0f172a" />
          <circle cx="23.5" cy="15" r="2.1" fill="#0f172a" />
          <path
            d="M12.5 24.5c2.6-2.6 8.4-2.6 11 0"
            stroke="#0f172a"
            strokeWidth="2.6"
            strokeLinecap="round"
            fill="none"
          />
        </>
      )}
      {face === 'sleepy' && (
        <>
          <path
            d="M10 16.5c1.8 1.6 4 1.6 5.6 0M20.4 16.5c1.8 1.6 4 1.6 5.6 0"
            stroke="#0f172a"
            strokeWidth="2.4"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M14.5 23.5h7"
            stroke="#0f172a"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
};

/**
 * Calm, kid-friendly robot feeling bubble:
 * One consistent SVG expression, optional speaking bars only while talking,
 * and one contextual icon (missing part, hazard, or Ghost Fix) with zero corner clutter.
 */
export const RobotSpeechBubble: React.FC<RobotSpeechBubbleProps> = ({
  speech,
  moodCue = null,
  headPoint,
  showQuickTrigger = false,
  onTriggerEmote,
  onPlayGhostFix
}) => {
  const [pickerOpen, setPickerOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!pickerOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setPickerOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPickerOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [pickerOpen]);

  const hasActiveBubble = Boolean(speech || moodCue);
  const canQuickReact = Boolean(onTriggerEmote);
  if (!hasActiveBubble && !(canQuickReact && showQuickTrigger)) return null;

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 720;

  const isCompact = vw < 640;
  const rawX = headPoint && headPoint.visible ? headPoint.x : vw * 0.5;
  const rawY = headPoint && headPoint.visible ? headPoint.y - (isCompact ? 34 : 42) : 112;

  const padX = pickerOpen ? (isCompact ? 124 : 140) : isCompact ? 80 : 104;
  const minTop = pickerOpen ? (isCompact ? 168 : 192) : isCompact ? 112 : 140;
  const maxBottom = isCompact ? Math.min(Math.round(vh * 0.46), vh - 275) : vh - 255;
  const x = Math.max(padX, Math.min(vw - padX, rawX));
  const y = Math.max(minTop, Math.min(maxBottom, rawY));

  const emotePickerTray = pickerOpen && canQuickReact && (
    <div
      data-testid="robot-quick-emote-tray"
      role="toolbar"
      aria-label="Quick robot emotes"
      className="anim-pop pointer-events-auto mb-2 flex items-center gap-1.5 rounded-2xl border border-slate-600/80 bg-slate-950/95 p-1.5 shadow-lg"
    >
      {BOT_QUICK_EMOTES.map((item) => (
        <button
          key={item.id}
          type="button"
          data-quick-emote={item.id}
          aria-label={`Trigger ${item.label} emote`}
          onClick={() => {
            setPickerOpen(false);
            onTriggerEmote!(item.id);
          }}
          className="flex min-h-[44px] min-w-[48px] flex-col items-center justify-center gap-1 rounded-xl px-2 py-1 text-slate-100 transition-colors hover:bg-slate-800 active:scale-95"
        >
          <MoodFaceIcon face={quickEmoteToFace(item.id)} className="h-6 w-6" />
          <span className="text-[10px] font-bold leading-none text-slate-200">
            {QUICK_EMOTE_LABELS[item.id]}
          </span>
        </button>
      ))}
    </div>
  );

  // Clean subtle trigger shown only when explicitly enabled (e.g. Paint Booth)
  if (!hasActiveBubble) {
    return (
      <div
        ref={rootRef}
        id="robotSpeechBubble"
        data-testid="robot-emote-trigger-wrap"
        style={{
          left: `${Math.round(x)}px`,
          top: `${Math.round(y)}px`,
          transform: 'translate(-50%, -100%)'
        }}
        className="pointer-events-none fixed z-30 flex flex-col items-center"
      >
        {emotePickerTray}
        <button
          type="button"
          data-testid="robot-emote-trigger"
          aria-expanded={pickerOpen}
          aria-label="Open robot emotes"
          onClick={() => setPickerOpen((v) => !v)}
          className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full border border-slate-500/70 bg-slate-900/90 text-sky-200 shadow-md transition-colors hover:border-sky-300 hover:bg-slate-800 active:scale-95"
        >
          <Smile className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
    );
  }

  const resolvedMood: RobotMoodCue = speech
    ? speech.phrase === 'curious' || speech.emote === 'curious'
      ? 'curious'
      : speech.phrase === 'celebrate' || speech.emote === 'celebrate'
        ? 'celebrate'
        : speech.phrase === 'sad'
          ? 'sad'
          : speech.mood
    : moodCue!.mood;

  const coreFace = toCoreFace(resolvedMood);
  const style = CORE_FACE_STYLES[coreFace];
  const barColor = (speech && speech.accentColor) || style.bar;
  const moodEmoji = getRobotMoodEmoji(resolvedMood, speech?.phrase, speech?.emote);
  const waveBars = getEmoteWaveBars(resolvedMood, speech?.variant ?? 0).slice(0, 3);

  const partId = speech?.emote === 'part' ? speech.partId : !speech ? moodCue?.part : undefined;
  const hazard = !speech ? moodCue?.hazard : undefined;
  const isNegativeMood = resolvedMood === 'sad' || resolvedMood === 'confused';
  const isSpeaking = Boolean(speech);
  const bubbleKey = speech ? `speech-${speech.id}` : `cue-${resolvedMood}-${partId || hazard || 'base'}`;
  const ariaLabel = speech ? speech.ariaLabel : moodEmoji.label;

  const capsuleBody = (
    <>
      <span
        data-testid="robot-mood-emoji"
        data-face={coreFace}
        role="img"
        aria-label={moodEmoji.label}
        className="flex shrink-0 items-center justify-center"
      >
        <MoodFaceIcon face={coreFace} className="h-8 w-8" />
      </span>

      {isSpeaking && (
        <div className="flex h-5 items-end gap-1 px-0.5" aria-hidden="true">
          {waveBars.map((h, idx) => (
            <span
              key={idx}
              className="anim-wave-bar w-1 rounded-full"
              style={{
                height: `${Math.max(5, Math.round(h * 16))}px`,
                backgroundColor: barColor,
                animationDelay: `${idx * 90}ms`
              }}
            />
          ))}
        </div>
      )}

      {hazard && <HazardIcon cond={hazard} className="h-6 w-6 shrink-0" />}
      {partId && (
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-amber-300/50 bg-slate-800 p-1">
          <PartIcon id={partId} className="h-6 w-6" />
        </div>
      )}

      <span
        aria-hidden="true"
        className="absolute -bottom-1.5 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rotate-45 border-b-2 border-r-2 border-inherit bg-slate-900"
      />
    </>
  );

  return (
    <div
      ref={rootRef}
      id="robotSpeechBubble"
      data-testid="robot-emote-bubble"
      data-emote={speech?.emote || resolvedMood}
      data-phrase={speech?.phrase || resolvedMood}
      data-mood={resolvedMood}
      data-emoji={moodEmoji.emoji}
      data-speaking={isSpeaking ? 'true' : 'false'}
      key={bubbleKey}
      role="status"
      aria-live="polite"
      aria-label={ariaLabel}
      style={{
        left: `${Math.round(x)}px`,
        top: `${Math.round(y)}px`,
        transform: 'translate(-50%, -100%)'
      }}
      className="pointer-events-none fixed z-30 flex flex-col items-center"
    >
      {emotePickerTray}

      <div className={`relative flex items-center gap-1.5 ${isSpeaking ? 'anim-speech-bounce' : ''}`}>
        {canQuickReact ? (
          <button
            type="button"
            aria-expanded={pickerOpen}
            aria-label={`${ariaLabel}. Tap for quick robot emotes`}
            onClick={() => setPickerOpen((v) => !v)}
            className={`pointer-events-auto relative flex min-h-[44px] items-center gap-2 rounded-2xl border-2 bg-slate-900/95 px-2.5 py-1.5 shadow-lg transition-colors hover:bg-slate-800 active:scale-95 ${style.border}`}
          >
            {capsuleBody}
          </button>
        ) : (
          <div
            className={`relative flex min-h-[44px] items-center gap-2 rounded-2xl border-2 bg-slate-900/95 px-2.5 py-1.5 shadow-lg ${style.border}`}
          >
            {capsuleBody}
          </div>
        )}

        {onPlayGhostFix && isNegativeMood && !isSpeaking && (
          <button
            type="button"
            onClick={onPlayGhostFix}
            aria-label="Play Ghost Fix Preview"
            className="pointer-events-auto flex h-11 items-center gap-1 rounded-2xl border-2 border-cyan-300/80 bg-slate-900/95 px-2.5 text-cyan-200 shadow-lg transition-colors hover:bg-slate-800 active:scale-95"
          >
            <Ghost className="h-4 w-4 text-cyan-300" aria-hidden="true" />
            <Play className="h-3.5 w-3.5 fill-cyan-300 text-cyan-300" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
};
