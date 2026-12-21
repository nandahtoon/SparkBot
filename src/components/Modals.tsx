import React, { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  Bug,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Flame,
  Gamepad2,
  Gem,
  Hammer,
  History,
  Home,
  KeyRound,
  LayoutGrid,
  Lock,
  Map as MapIcon,
  Play,
  Puzzle,
  RotateCcw,
  Settings,
  Shield,
  ShoppingBag,
  Sparkles,
  Square,
  Star,
  Timer,
  Trophy,
  Volume2,
  X,
  Zap
} from 'lucide-react';
import {
  BONUS_LEVELS,
  BOT_CHARACTERS,
  LEVELS,
  normalizeBotCharacter,
  type BotCharacterId,
  type BotEvolutionInfo,
  type SaveProfile
} from '../game/engine';
import { DEBUG_MISSIONS } from '../game/debugMissions';
import { MISSION_PROTOTYPES } from '../game/missionPrototypes';
import { formatChallengeTime, type SpeedRunEvaluation } from '../game/challengeTimer';
import { buildBeatenLevelHistory } from '../game/levelHistory';
import {
  normalizeStreakShields,
  STORY_CHAPTERS,
  STREAK_SHIELD_MAX,
  type AcademyPillarId,
  type StemFactCardDef,
  type StoryChapterId
} from '../game/educationStrategy';
import { SPEECH, useReadAloud } from '../game/readAloud';
import { CharacterVoiceButton } from './CharacterVoiceButton';
import { CharacterPortrait } from './CharacterPortrait';
import { JourneyCard } from './JourneyCard';
import { AdventureMap } from './AdventureMap';
import { RescueAdventure } from './RescueAdventure';
import {
  CHAPTER_ART_META,
  ChapterArtBackdrop,
  ChapterEmblemIcon,
  MiniTrackDots,
  MissionVisualIcon
} from './ChapterVisuals';
import { requiresSpatialExpedition } from '../game/energyExpedition';
import { getJourneyPreview, type JourneyPreview } from '../game/journey';
import { victoryVoice } from '../game/characterGuidance';
import { getMissionLearningGoal, type MissionLearningGoal } from '../game/missionCurriculum';

export interface VictorySpeedRunSummary {
  evaluation: SpeedRunEvaluation;
  isNewRecord: boolean;
  bestMs: number;
}

interface VictoryModalProps {
  missionMessage?: string;
  activeCharacter?: BotCharacterId;
  nextJourney?: JourneyPreview | null;
  voiceMuted?: boolean;
  autoVoice?: boolean;
  learningGoal?: MissionLearningGoal | null;
  visible: boolean;
  stars: number;
  spatialVictory?: boolean;
  onCodingChallenge?:()=>void;
  bonusEarned: boolean;
  fullCrystals: boolean;
  withinBlockPar: boolean;
  withinBudgetPar: boolean;
  collectedCrystals: number;
  totalCrystals: number;
  blockCount: number;
  parBlocks: number;
  energyCost: number;
  parBudget: number;
  hasNextLevel: boolean;
  isSandbox?: boolean;
  isDebugMission?: boolean;
  debugBoltReward?: number;
  upgradedPillars?: AcademyPillarId[];
  upgradedEvolution?: BotEvolutionInfo | null;
  speedRun?: VictorySpeedRunSummary | null;
  bugFixerBonus?: boolean;
  unlockedFacts?: StemFactCardDef[];
  onPlayDash: () => void;
  onReplay: () => void;
  onOpenMap: () => void;
  onOpenTrophies?: () => void;
  onOpenShop?: () => void;
  onOpenSandbox?: () => void;
  onNextLevel: () => void;
}

export const VictoryModal: React.FC<VictoryModalProps> = ({
  learningGoal = null,
  missionMessage,
  activeCharacter,
  nextJourney,
  voiceMuted = false,
  autoVoice = false,
  visible,
  stars,
  spatialVictory=false,
  onCodingChallenge,
  bonusEarned,
  fullCrystals,
  withinBlockPar,
  withinBudgetPar,
  collectedCrystals,
  totalCrystals,
  blockCount,
  parBlocks,
  energyCost,
  parBudget,
  hasNextLevel,
  isSandbox = false,
  isDebugMission = false,
  debugBoltReward = 0,
  upgradedPillars = [],
  upgradedEvolution = null,
  speedRun = null,
  bugFixerBonus = false,
  unlockedFacts = [],
  onPlayDash,
  onReplay,
  onOpenMap,
  onOpenTrophies,
  onOpenShop,
  onOpenSandbox,
  onNextLevel
}) => {
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    if (visible) {
      setShowDetails(false);
    }
  }, [visible]);

  if (!visible) return null;

  const charDef = BOT_CHARACTERS[normalizeBotCharacter(activeCharacter)];
  const hasExtraDetails =
    bonusEarned ||
    isDebugMission ||
    Boolean(speedRun?.evaluation.enabled) ||
    bugFixerBonus ||
    unlockedFacts.length > 0 ||
    upgradedPillars.length > 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Level Victory"
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/90 p-4"
    >
      <div className="anim-pop touch-pan-y flex max-h-[90dvh] w-full max-w-md flex-col items-center gap-5 overflow-y-auto rounded-3xl border border-emerald-400/55 bg-slate-900 p-6 shadow-2xl sm:p-7">
        {/* Friendly Robot Cheer Header */}
        <div className="flex w-full flex-col items-center gap-2 text-center">
          <div className="flex items-center gap-2.5">
            <div
              className="h-11 w-11 shrink-0 overflow-hidden rounded-2xl border-2 bg-slate-800 shadow-md"
              style={{ borderColor: charDef.accentCss }}
            >
              <CharacterPortrait
                characterId={activeCharacter}
                evolutionTier={upgradedEvolution?.tier ?? 1}
                variant="avatar"
                alt={charDef.name}
                fallbackClassName="h-8 w-8"
              />
            </div>
            <h2 className="text-center text-3xl font-black tracking-tight text-white">You did it!</h2>
            <CharacterVoiceButton
              id="victory_voice"
              text={victoryVoice(missionMessage, hasNextLevel, activeCharacter, stars)}
              muted={voiceMuted}
              auto={autoVoice}
              label="Hear celebration"
            />
          </div>
          <p className="max-w-xs text-sm font-medium leading-snug text-emerald-200/95">
            {missionMessage || `${charDef.name} is cheering for you!`}
          </p>
        </div>

        {/* Hero 3-Star Celebration Focus */}
        <div className="flex flex-col items-center gap-2 py-1">
          <div className="flex items-center gap-3.5">
            {[1, 2, 3].map((s) => (
              <Star
                key={s}
                className={`transition-transform ${
                  s === 2 ? '-translate-y-2.5 h-20 w-20' : 'h-16 w-16'
                } ${
                  s <= stars
                    ? 'fill-amber-400 text-amber-300 drop-shadow-[0_0_16px_rgba(251,191,36,0.75)]'
                    : 'fill-slate-800 text-slate-700'
                }`}
              />
            ))}
          </div>
          {(bonusEarned || isDebugMission) && !spatialVictory && (
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-300">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>{isDebugMission ? 'Bug Fixed!' : 'Bonus Star Earned!'}</span>
            </div>
          )}
          {upgradedEvolution && (
            <div
              data-testid="victory-evolution-banner"
              className="mt-1 flex items-center gap-2 rounded-2xl border border-amber-300/70 bg-amber-400/15 px-3.5 py-1.5 text-xs font-black text-amber-200 shadow-sm"
            >
              <Sparkles className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
              <span>
                Bot Evolved! {upgradedEvolution.levelBadge} · {upgradedEvolution.title}
              </span>
            </div>
          )}
        </div>

        {spatialVictory && (
          <p className="text-center text-sm font-bold text-emerald-200">
            Adventure complete! All mission goals finished.
          </p>
        )}

        {/* Single Dominant Primary CTA */}
        {hasNextLevel ? (
          <button
            type="button"
            data-start="true"
            onClick={onNextLevel}
            aria-label="Next Level"
            className="flex min-h-14 w-full items-center justify-center gap-2.5 rounded-2xl border-2 border-emerald-200 bg-gradient-to-b from-emerald-400 to-emerald-600 text-slate-950 shadow-[0_5px_0_#047857] transition-transform active:translate-y-0.5"
          >
            <Play className="h-6 w-6 fill-slate-950" aria-hidden="true" />
            <span className="text-lg font-black">Next Mission</span>
          </button>
        ) : (
          <button
            type="button"
            data-start="true"
            onClick={onReplay}
            aria-label="Play Again"
            className="flex min-h-14 w-full items-center justify-center gap-2.5 rounded-2xl border-2 border-emerald-200 bg-gradient-to-b from-emerald-400 to-emerald-600 text-slate-950 shadow-[0_5px_0_#047857] transition-transform active:translate-y-0.5"
          >
            <RotateCcw className="h-6 w-6" aria-hidden="true" />
            <span className="text-lg font-black">Play Again</span>
          </button>
        )}

        {/* Quiet Secondary Footer Row: Replay + Optional Details Toggle */}
        <div className="flex w-full items-center gap-2.5">
          {hasNextLevel && (
            <button
              type="button"
              onClick={onReplay}
              aria-label="Replay Level"
              className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl border border-slate-700 bg-slate-800/90 px-4 text-sm font-bold text-slate-200 transition-colors hover:border-sky-400 hover:text-white active:scale-95"
            >
              <RotateCcw className="h-4.5 w-4.5" aria-hidden="true" />
              <span>Replay</span>
            </button>
          )}
          <button
            type="button"
            data-testid="victory-details-toggle"
            aria-expanded={showDetails}
            onClick={() => setShowDetails((prev) => !prev)}
            className="relative flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-2xl border border-slate-700 bg-slate-800/70 px-4 text-sm font-bold text-slate-300 transition-colors hover:border-slate-500 hover:text-white active:scale-95"
          >
            <span>{showDetails ? 'Hide Details' : 'More & Details'}</span>
            {showDetails ? (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            )}
            {!showDetails && hasExtraDetails && (
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.85)]"
              />
            )}
          </button>
        </div>

        {/* Optional Expandable Details (Ratios, STEM Cards, Think Prompt & Extra Modes) */}
        {showDetails && (
          <div
            data-testid="victory-details-drawer"
            className="flex w-full flex-col gap-3 border-t border-slate-800 pt-3"
          >
            {isDebugMission && (
              <div
                data-testid="victory-debug-squashed-banner"
                className="flex w-full items-center justify-between gap-2 rounded-2xl border border-violet-400/60 bg-violet-500/15 px-3.5 py-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <Bug className="h-5 w-5 text-violet-300" aria-hidden="true" />
                  <span className="text-sm font-black text-white">Bug Fixed!</span>
                </div>
                {debugBoltReward > 0 && (
                  <span className="tabular inline-flex items-center gap-1 text-xs font-black text-amber-300">
                    <Zap className="h-3.5 w-3.5 fill-amber-300 text-amber-300" aria-hidden="true" />
                    +{debugBoltReward}
                  </span>
                )}
              </div>
            )}

            {!spatialVictory && (
              <div
                id="victoryBonusRow"
                className={`flex w-full items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 ${
                  bonusEarned
                    ? 'border-amber-300/70 bg-amber-400/15 text-amber-200'
                    : 'border-slate-700/80 bg-slate-800/70 text-slate-300'
                }`}
              >
                <div id="victoryBonusBadge" className="flex items-center gap-1.5">
                  <Award className={`h-6 w-6 ${bonusEarned ? 'text-amber-300' : 'text-slate-500'}`} />
                  <Star className={`h-5 w-5 ${bonusEarned ? 'fill-amber-300 text-amber-300' : 'text-slate-600'}`} />
                </div>

                <div id="victoryBonusCriteria" className="flex items-center gap-3 tabular text-xs font-black">
                  <span className={`flex items-center gap-1 ${fullCrystals ? 'text-emerald-300' : 'text-slate-400'}`}>
                    <Gem className="h-4 w-4 text-cyan-300" />
                    <span>{collectedCrystals}/{totalCrystals}</span>
                    {fullCrystals ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5 text-rose-400" />}
                  </span>
                  <span className={`flex items-center gap-1 ${withinBlockPar ? 'text-emerald-300' : 'text-slate-400'}`}>
                    <Puzzle className="h-4 w-4 text-sky-300" />
                    <span>{blockCount}/{parBlocks}</span>
                  </span>
                  <span className={`flex items-center gap-1 ${withinBudgetPar ? 'text-emerald-300' : 'text-slate-400'}`}>
                    <Zap className="h-4 w-4 text-amber-300" />
                    <span>{energyCost}/{parBudget}</span>
                  </span>
                </div>
              </div>
            )}

            {speedRun && speedRun.evaluation.enabled && (
              <div
                data-testid="victory-speedrun-card"
                className="flex w-full items-center justify-between gap-2.5 rounded-2xl border border-slate-700 bg-slate-800/80 px-3.5 py-2.5 text-slate-100"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <Timer className="h-5 w-5 shrink-0 text-amber-300" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span data-testid="victory-speedrun-tier" className="text-xs font-black uppercase tracking-wide">
                        {speedRun.evaluation.label}
                      </span>
                      {speedRun.isNewRecord && (
                        <span
                          data-testid="victory-speedrun-record"
                          className="rounded-md bg-emerald-400 px-1.5 py-0.5 text-[10px] font-black uppercase text-slate-950"
                        >
                          New Best!
                        </span>
                      )}
                    </div>
                    <div className="tabular text-[11px] font-semibold text-slate-300">
                      Best {formatChallengeTime(speedRun.bestMs)}
                      {speedRun.evaluation.nextTargetMs
                        ? ` · Next ≤${formatChallengeTime(speedRun.evaluation.nextTargetMs)}`
                        : ' · Top Tier!'}
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-0.5">
                  <span data-testid="victory-speedrun-time" className="tabular text-sm font-black">
                    {formatChallengeTime(speedRun.evaluation.elapsedMs)}
                  </span>
                  {speedRun.evaluation.bonusBolts > 0 ? (
                    <span
                      data-testid="victory-speedrun-bolts"
                      className="tabular inline-flex items-center gap-0.5 text-[11px] font-black text-amber-300"
                    >
                      <Zap className="h-3 w-3 fill-amber-300 text-amber-300" aria-hidden="true" />
                      +{speedRun.evaluation.bonusBolts}
                    </span>
                  ) : (
                    <span data-testid="victory-speedrun-bolts" className="tabular text-[10px] font-bold text-slate-400">
                      ≤{formatChallengeTime(speedRun.evaluation.targets.bronzeMs)} for bonus
                    </span>
                  )}
                </div>
              </div>
            )}

            {bugFixerBonus && (
              <div
                data-testid="victory-bug-fixer-card"
                className="flex w-full items-center justify-between gap-2.5 rounded-2xl border border-sky-400/50 bg-sky-500/12 px-3.5 py-2 text-left"
              >
                <div className="flex items-center gap-2">
                  <Bug className="h-4.5 w-4.5 text-sky-300" aria-hidden="true" />
                  <span className="text-xs font-black text-white">Bug Fixer Bonus</span>
                </div>
                <span className="tabular inline-flex items-center gap-1 text-xs font-black text-amber-300">
                  <Zap className="h-3.5 w-3.5 fill-amber-300 text-amber-300" aria-hidden="true" />
                  +15
                </span>
              </div>
            )}

            {unlockedFacts.length > 0 && (
              <button
                type="button"
                onClick={onOpenTrophies}
                data-testid="victory-fact-card-preview"
                className="flex w-full items-start justify-between gap-2.5 rounded-2xl border border-emerald-400/50 bg-emerald-500/10 px-3.5 py-2.5 text-left transition-colors hover:bg-emerald-500/20 active:scale-[0.99]"
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  <BookOpen className="mt-0.5 h-4.5 w-4.5 shrink-0 text-emerald-300" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="text-xs font-black text-white">
                      STEM Card Unlocked: {unlockedFacts[0].title}
                    </div>
                    <p className="mt-0.5 text-[11px] leading-snug text-emerald-200/90">
                      {unlockedFacts[0].realWorldExample}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 text-[11px] font-black text-emerald-300">View</span>
              </button>
            )}

            {hasNextLevel && nextJourney && <JourneyCard next={nextJourney} />}

            {learningGoal && (
              <details className="w-full rounded-2xl border border-sky-700/50 bg-sky-950/30 p-3 text-left text-sm text-sky-100">
                <summary className="cursor-pointer font-bold focus-visible:outline-2 focus-visible:outline-sky-300">
                  Think about it · {learningGoal.skill}
                </summary>
                <p className="mt-2 leading-relaxed">{learningGoal.reflect}</p>
              </details>
            )}

            {onCodingChallenge && (
              <button
                type="button"
                onClick={onCodingChallenge}
                className="min-h-12 w-full rounded-xl border border-sky-400/70 px-3 text-sm font-bold text-sky-100 hover:bg-sky-950/40"
              >
                Optional Coding Challenge
              </button>
            )}

            {/* Quiet Secondary Destinations */}
            <div className="flex w-full flex-wrap items-center justify-center gap-2 pt-1">
              <button
                id="victoryWallRunBtn"
                type="button"
                onClick={onPlayDash}
                aria-label="Enter Game Room"
                className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl border border-indigo-400/60 bg-indigo-500/20 px-3 text-sm font-black text-indigo-100 hover:bg-indigo-500/30 active:scale-95"
              >
                <Gamepad2 className="h-5 w-5 text-amber-300" aria-hidden="true" />
                <span>Arcade Games</span>
                <span className="tabular text-xs text-amber-300">+50</span>
              </button>
              <button
                type="button"
                onClick={onOpenMap}
                aria-label="Campaign Journey"
                className="flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-600 bg-slate-800 text-sky-300 hover:border-sky-400 active:scale-95"
              >
                <LayoutGrid className="h-6 w-6" />
              </button>
              {onOpenTrophies && (
                <button
                  id="victoryTrophyBtn"
                  type="button"
                  onClick={onOpenTrophies}
                  aria-label="Open STEM Trophy Shelf"
                  className="relative flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-600 bg-slate-800 text-amber-300 hover:border-amber-300 active:scale-95"
                >
                  <Trophy className="h-6 w-6" />
                  {upgradedPillars.length > 0 && (
                    <span className="tabular absolute -right-1.5 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-emerald-400 px-1 text-[10px] font-black text-slate-950">
                      +{upgradedPillars.length}
                    </span>
                  )}
                </button>
              )}
              {onOpenShop && (
                <button
                  id="victoryShopBtn"
                  type="button"
                  onClick={onOpenShop}
                  aria-label="Open Bolt Upgrade Shop"
                  className="flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-600 bg-slate-800 text-amber-300 hover:border-amber-300 active:scale-95"
                >
                  <ShoppingBag className="h-6 w-6" />
                </button>
              )}
              {isSandbox && onOpenSandbox && (
                <button
                  id="victoryEditSandboxBtn"
                  type="button"
                  onClick={onOpenSandbox}
                  aria-label="Edit Sandbox Mission"
                  className="flex h-12 items-center justify-center gap-1.5 rounded-2xl border border-amber-300 bg-amber-400 px-3 text-xs font-black text-slate-950 active:scale-95"
                >
                  <Hammer className="h-4.5 w-4.5" aria-hidden="true" />
                  <span>Edit Lab</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

interface LevelMapModalProps {
  visible: boolean;
  save: SaveProfile;
  currentLevelId: number;
  initialTab?: 'story' | 'debug';
  onSelectLevel: (id: number) => void;
  onSelectPrototype?: (id: number) => void;
  onSelectDebugMission?: (missionId: string) => void;
  onStartDaily: () => void;
  onOpenSandbox?: () => void;
  onOpenClassCode?: () => void;
  onClose: () => void;
}

export const LevelMapModal: React.FC<LevelMapModalProps> = ({
  visible,
  save,
  currentLevelId,
  initialTab = 'story',
  onSelectLevel,
  onSelectPrototype,
  onSelectDebugMission,
  onStartDaily,
  onOpenSandbox,
  onOpenClassCode,
  onClose
}) => {
  const speech = useReadAloud();
  const [mapTab, setMapTab] = useState<'story' | 'debug'>(initialTab);
  const [detailedMap,setDetailedMap]=useState(false);
  const [rescueOpen,setRescueOpen]=useState(false);

  useEffect(() => {
    if (visible) {
      setMapTab(initialTab);
      setDetailedMap(false);
      setRescueOpen(false);
    } else {
      SPEECH.stop();
    }
  }, [visible, initialTab]);

  if (!visible) return null;

  const history = buildBeatenLevelHistory(save);
  const shields = normalizeStreakShields(save.streakShields);
  const allLevelsById = new Map([...LEVELS, ...BONUS_LEVELS].map((l) => [l.id, l]));
  const debugSolvedCount = DEBUG_MISSIONS.filter((m) => Boolean(save.debugCompleted?.[m.id])).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Campaign Journey"
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/82 p-2 min-[380px]:p-3 sm:p-4"
    >
      <div className="anim-pop touch-pan-y flex max-h-[92dvh] w-full max-w-2xl flex-col gap-2.5 overflow-y-auto rounded-3xl border-2 border-slate-600 bg-slate-900 p-3 shadow-2xl min-[380px]:gap-3.5 min-[380px]:p-4 sm:gap-4 sm:p-5">
        <div className="flex flex-col gap-2" data-testid="map-compact-header">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex min-w-0 items-center gap-2 text-base font-black text-white"><LayoutGrid className="h-5 w-5 shrink-0 text-sky-300" aria-hidden="true" /> Journey</h2>
          <button
            type="button"
            onClick={() => {
              SPEECH.stop();
              onClose();
            }}
            aria-label="Close Map"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-slate-200 hover:border-sky-400 min-[380px]:h-11 min-[380px]:w-11"
          >
            <X className="h-5 w-5 min-[380px]:h-6 min-[380px]:w-6" />
          </button>
          </div>
          <div className="flex flex-wrap items-center gap-1 text-sky-300 min-[380px]:gap-1.5">
            <button
              type="button"
              onClick={onStartDaily}
              aria-label="Daily Challenge"
              className="flex h-10 shrink-0 items-center gap-1 rounded-xl border border-orange-400 bg-orange-500/20 px-2 text-xs text-orange-300 min-[380px]:h-11 min-[380px]:gap-1.5 min-[380px]:px-2.5"
            >
              <Flame className="h-4 w-4 fill-orange-400 min-[380px]:h-5 min-[380px]:w-5" />
              <span className="tabular font-black">{save.daily.streak || 0}</span>
            </button>
            <div
              data-testid="map-streak-shields"
              aria-label={`Streak Shields ${shields} of ${STREAK_SHIELD_MAX}`}
              className="flex h-10 shrink-0 items-center gap-1 rounded-xl border border-cyan-400/50 bg-cyan-500/15 px-1.5 text-[11px] font-black text-cyan-200 tabular-nums min-[380px]:h-11 min-[380px]:gap-1.5 min-[380px]:rounded-2xl min-[380px]:px-2.5 min-[380px]:text-xs"
            >
              <Shield className="h-3.5 w-3.5 text-cyan-300 min-[380px]:h-4 min-[380px]:w-4" aria-hidden="true" />
              <span>{shields}/{STREAK_SHIELD_MAX}</span>
            </div>
            {onOpenSandbox && (
              <button
                id="mapOpenSandboxBtn"
                type="button"
                onClick={() => {
                  SPEECH.stop();
                  onClose();
                  onOpenSandbox();
                }}
                className="flex h-10 shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-amber-400/75 bg-amber-500/20 px-2 text-[11px] font-black text-amber-200 hover:bg-amber-500/30 active:scale-95 min-[380px]:h-11 min-[380px]:gap-1.5 min-[380px]:px-2.5 min-[380px]:text-xs"
              >
                <Hammer className="h-3.5 w-3.5 min-[380px]:h-4 min-[380px]:w-4" aria-hidden="true" />
                <span>Sandbox</span>
              </button>
            )}
            {onOpenClassCode && (
              <button
                id="mapOpenClassCodeBtn"
                type="button"
                aria-label="Class Code"
                onClick={() => {
                  SPEECH.stop();
                  onClose();
                  onOpenClassCode();
                }}
                className="flex h-10 shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-cyan-400/75 bg-cyan-500/20 px-2 text-[11px] font-black text-cyan-200 hover:bg-cyan-500/30 active:scale-95 min-[380px]:h-11 min-[380px]:gap-1.5 min-[380px]:px-2.5 min-[380px]:text-xs"
              >
                <KeyRound className="h-3.5 w-3.5 min-[380px]:h-4 min-[380px]:w-4" aria-hidden="true" />
                <span>Class<span className="hidden min-[360px]:inline"> Code</span></span>
              </button>
            )}
          </div>

        </div>

        {/* Story Campaign vs Bug Buster Debug Challenges Switcher */}
        {onSelectDebugMission && (
          <div
            role="tablist"
            aria-label="Mission Modes"
            className="grid grid-cols-2 gap-1 rounded-2xl border border-slate-800 bg-slate-950 p-1 min-[380px]:gap-1.5"
          >
            <button
              id="mapStoryTabBtn"
              type="button"
              role="tab"
              aria-selected={mapTab === 'story'}
              onClick={() => setMapTab('story')}
              className={`flex min-h-[40px] items-center justify-center gap-1 whitespace-nowrap rounded-xl px-1.5 text-[11px] font-black transition-colors min-[380px]:min-h-[42px] min-[380px]:gap-1.5 min-[380px]:px-2 min-[380px]:text-xs sm:text-sm ${
                mapTab === 'story'
                  ? 'bg-sky-400 text-slate-950'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5 shrink-0 min-[380px]:h-4 min-[380px]:w-4" aria-hidden="true" />
              <span>Story Campaign</span>
            </button>
            <button
              id="mapDebugTabBtn"
              type="button"
              role="tab"
              aria-selected={mapTab === 'debug'}
              onClick={() => setMapTab('debug')}
              className={`flex min-h-[40px] items-center justify-center gap-1 whitespace-nowrap rounded-xl px-1.5 text-[11px] font-black transition-colors min-[380px]:min-h-[42px] min-[380px]:gap-1.5 min-[380px]:px-2 min-[380px]:text-xs sm:text-sm ${
                mapTab === 'debug'
                  ? 'bg-violet-400 text-slate-950'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Bug className="h-3.5 w-3.5 shrink-0 min-[380px]:h-4 min-[380px]:w-4" aria-hidden="true" />
              <span>Bug Buster ({debugSolvedCount}/{DEBUG_MISSIONS.length})</span>
            </button>
          </div>
        )}

        {/* Bug Buster Debug Missions Grid (Zero-Reading Visual Cards) */}
        {mapTab === 'debug' && onSelectDebugMission && (
          <section
            aria-label="Bug Buster Debug Missions"
            data-testid="bug-buster-section"
            className="grid grid-cols-2 gap-2.5 sm:grid-cols-3"
          >
            {DEBUG_MISSIONS.map((mission) => {
              const solved = Boolean(save.debugCompleted?.[mission.id]);
              return (
                <button
                  key={mission.id}
                  type="button"
                  data-debug-mission={mission.id}
                  onClick={() => {
                    SPEECH.stop();
                    onSelectDebugMission(mission.id);
                  }}
                  aria-label={`Bug ${mission.order} ${mission.name}`}
                  className={`flex flex-col items-center justify-between gap-2 rounded-2xl border-2 p-3 text-center transition-transform active:scale-95 ${
                    solved
                      ? 'border-emerald-400/80 bg-emerald-950/35 hover:border-emerald-300'
                      : 'border-violet-500/75 bg-slate-950/90 hover:border-violet-300'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span className="tabular text-xs font-black text-violet-300">#{mission.order}</span>
                    {solved ? (
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-400 text-slate-950">
                        <Check className="h-3.5 w-3.5 stroke-[3]" />
                      </span>
                    ) : (
                      <span className="tabular inline-flex items-center gap-0.5 text-xs font-black text-amber-300">
                        <Zap className="h-3.5 w-3.5 fill-amber-300 text-amber-300" />
                        +{mission.boltReward}
                      </span>
                    )}
                  </div>

                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-2xl border-2 ${
                      solved
                        ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-300'
                        : 'border-violet-400/70 bg-violet-500/20 text-violet-200'
                    }`}
                  >
                    <Bug className="h-6 w-6" aria-hidden="true" />
                  </div>

                  <div className="max-w-full truncate text-xs font-black text-white">
                    {mission.skillTag}
                  </div>
                </button>
              );
            })}
          </section>
        )}

        {/* Story Campaign — overview by default; illustrated icon-first mission cards in Mission List. */}
        {mapTab==='story'&&<>
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-sm font-black text-white">
              {detailedMap ? (
                <LayoutGrid className="h-4 w-4 text-sky-300" aria-hidden="true" />
              ) : (
                <MapIcon className="h-4 w-4 text-emerald-300" aria-hidden="true" />
              )}
              {detailedMap ? 'Mission list' : 'Journey'}
            </span>
            <button
              type="button"
              aria-pressed={detailedMap}
              onClick={()=>setDetailedMap(v=>!v)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-600 bg-slate-800 px-3 text-xs font-bold text-sky-100 hover:border-sky-400"
            >
              {detailedMap ? (
                <>
                  <MapIcon className="h-4 w-4 text-emerald-300" aria-hidden="true" />
                  <span>Journey</span>
                </>
              ) : (
                <>
                  <LayoutGrid className="h-4 w-4 text-sky-300" aria-hidden="true" />
                  <span>Mission List</span>
                </>
              )}
            </button>
          </div>
          {!detailedMap&&<AdventureMap save={save} currentLevelId={currentLevelId} onSelectLevel={onSelectLevel} muted={save.muted}/>}
        </>}
        {mapTab==='story' && <details className="rounded-xl border border-slate-700 p-2"><summary className="cursor-pointer text-xs font-bold text-slate-200">Extra practice</summary><div className="mt-2 space-y-2">
        {mapTab==='story' && <section className="rounded-2xl border border-emerald-500/60 bg-emerald-950/30 p-3" data-testid="adventure-first-practice">
          <button type="button" aria-expanded={rescueOpen} onClick={()=>setRescueOpen(v=>!v)} className="flex min-h-12 w-full items-center justify-between gap-2 rounded-xl bg-emerald-800 px-3 text-left font-black text-white"><span>🛟 Rescue Adventure · Try it</span><span aria-hidden="true">{rescueOpen?'−':'▶'}</span></button>
          {rescueOpen&&<RescueAdventure muted={save.muted}/>}
        </section>}
        {mapTab === 'story' && onSelectPrototype && (
          <section aria-label="Try new challenges" className="rounded-2xl border border-cyan-700/60 bg-cyan-950/25 p-3">
            <h3 className="font-black text-white">Try New Challenges</h3>
            <p className="mb-2 text-xs text-slate-300">Optional practice challenges — separate from Story Levels 1–24. Your story progress stays unchanged.</p>
            <div className="grid grid-cols-2 gap-2">
              {MISSION_PROTOTYPES.map(level=>(
                <button key={level.id} type="button" onClick={()=>{SPEECH.stop();onSelectPrototype(level.id);}} className="flex min-h-20 flex-col items-start gap-1 rounded-xl border border-cyan-600 bg-slate-800 p-3 text-left text-white focus-visible:outline-2 focus-visible:outline-sky-300" aria-label={`Practice ${level.name}`}>
                  {level.objective?.kind==='collect'?<Gem className="h-5 w-5 text-cyan-300" aria-hidden="true"/>:<Hammer className="h-5 w-5 text-amber-300" aria-hidden="true"/>}
                  <span className="text-sm font-black">{level.name}</span>
                  <span className="text-xs text-slate-300">{level.objective?.kind==='survey'?'Observe both stations':level.objective?.kind==='collect'?'Collect every crystal':'Fix broken code'}</span>
                </button>
              ))}
            </div>
          </section>
        )}
        </div></details>}
        {mapTab === 'story' && detailedMap && (
        <div className="flex flex-col gap-3.5" data-testid="mission-list-visual-grid">
          {STORY_CHAPTERS.map((chapter) => {
            const chapterId = chapter.id as StoryChapterId;
            const art = CHAPTER_ART_META[chapterId];
            const chapterSpeechId = `chapter_${chapter.id}`;
            const isSpeakingChapter = speech.speaking && speech.activeId === chapterSpeechId;
            const chapterStars = chapter.levelIds.reduce((sum, lvlId) => {
              const lvl = allLevelsById.get(lvlId);
              if (!lvl) return sum;
              if (lvl.isBonus) {
                const rec = save.bonusStars[lvl.id];
                return sum + (typeof rec === 'object' ? rec.stars : typeof rec === 'number' ? rec : 0);
              }
              return sum + (save.stars[lvl.id] || 0);
            }, 0);
            const maxChapterStars = chapter.levelIds.length * 3;
            const chapterModeAria =
              chapter.id <= 2
                ? 'Story Core sequential levels'
                : chapter.id === 3
                  ? 'Level 8 sequential, Levels 9 to 12 open anytime'
                  : 'Open play, all levels unlocked';

            return (
              <section
                key={chapter.id}
                data-story-chapter={chapter.id}
                aria-label={`${chapter.title}, ${chapterModeAria}`}
                className="flex flex-col gap-2.5 overflow-hidden rounded-2xl border border-slate-800 bg-slate-950/85 p-3"
              >
                {/* Illustrated Chapter Header */}
                <div className="relative overflow-hidden rounded-2xl border border-slate-700/80">
                  <ChapterArtBackdrop chapterId={chapterId} alt={art.shortName} className="h-20 w-full sm:h-24" />
                  <div className="absolute inset-0 flex items-center justify-between gap-2 px-3 py-2">
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border-2 backdrop-blur-xs ${art.badgeClass}`}
                      >
                        <ChapterEmblemIcon chapterId={chapterId} className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-black leading-snug text-white drop-shadow sm:text-base">
                          {chapter.title}
                        </h3>
                        <div className="mt-0.5 flex items-center gap-2 text-[11px] font-black">
                          <span
                            aria-label={chapterModeAria}
                            className="inline-flex items-center gap-1 rounded-lg bg-slate-950/80 px-2 py-0.5 text-sky-200"
                          >
                            {chapter.id <= 2 ? (
                              <>
                                <Lock className="h-3 w-3 text-sky-300" aria-hidden="true" />
                                <span>{chapter.levelIds[0]}–{chapter.levelIds[chapter.levelIds.length - 1]}</span>
                              </>
                            ) : chapter.id === 3 ? (
                              <>
                                <Lock className="h-3 w-3 text-sky-300" aria-hidden="true" />
                                <span>8</span>
                                <span aria-hidden="true">·</span>
                                <Sparkles className="h-3 w-3 text-emerald-300" aria-hidden="true" />
                                <span>9–12</span>
                              </>
                            ) : (
                              <>
                                <Sparkles className="h-3 w-3 text-emerald-300" aria-hidden="true" />
                                <span>Open</span>
                              </>
                            )}
                          </span>
                          <span className="tabular inline-flex items-center gap-1 rounded-lg bg-slate-950/80 px-2 py-0.5 text-amber-300">
                            <Star className="h-3 w-3 fill-amber-300 text-amber-300" aria-hidden="true" />
                            {chapterStars}/{maxChapterStars}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center">
                      {speech.supported && (
                        <button
                          type="button"
                          data-listen-chapter={chapter.id}
                          onClick={() =>
                            SPEECH.toggleSpeak(
                              `Let's check out ${chapter.title}! ${chapter.briefingLines.join(' ')}`,
                              chapterSpeechId,
                              { playful: true, mood: 'curious' }
                            )
                          }
                          aria-label={
                            isSpeakingChapter
                              ? `Stop reading ${chapter.title}`
                              : `Listen to ${chapter.title}`
                          }
                          className={`flex h-11 w-11 items-center justify-center rounded-xl border transition-transform active:scale-95 ${
                            isSpeakingChapter
                              ? 'border-rose-400 bg-rose-500/20 text-rose-100'
                              : 'border-slate-600/90 bg-slate-950/85 text-sky-200 hover:border-sky-400'
                          }`}
                        >
                          {isSpeakingChapter ? (
                            <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                          ) : (
                            <Volume2 className="h-4 w-4" aria-hidden="true" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Kid-Friendly Icon-First Mission Cards */}
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {chapter.levelIds.map((lvlId) => {
                    const lvl = allLevelsById.get(lvlId);
                    if (!lvl) return null;
                    const isBonus = Boolean(lvl.isBonus);
                    const unlocked = isBonus ? true : lvl.id <= save.unlockedLevel;
                    const rec = isBonus ? save.bonusStars[lvl.id] : undefined;
                    const st = isBonus
                      ? typeof rec === 'object'
                        ? rec.stars
                        : typeof rec === 'number'
                          ? rec
                          : 0
                      : save.stars[lvl.id] || 0;
                    const bStar = isBonus && typeof rec === 'object' ? rec.bonusStar : false;
                    const active = currentLevelId === lvl.id;
                    const isBoss = Boolean(lvl.isBoss);
                    const isSpatial = requiresSpatialExpedition(lvl);
                    const goalSkill = getMissionLearningGoal(lvl)?.skill;

                    return (
                      <button
                        key={lvl.id}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => onSelectLevel(lvl.id)}
                        aria-label={
                          `${isBoss ? 'Boss ' : isBonus ? 'Bonus ' : ''}Level ${lvl.id} ${lvl.name}${goalSkill ? `, ${goalSkill}` : ''}${unlocked ? `, ${st} of 3 stars` : ', locked'}`
                        }
                        className={`relative flex min-h-32 flex-col items-center justify-between gap-1.5 rounded-2xl border-2 px-2 py-2.5 transition-transform active:scale-95 ${
                          active
                            ? 'border-amber-300 bg-amber-400/20 shadow-lg shadow-amber-950/40'
                            : isBoss
                              ? 'border-amber-400/85 bg-gradient-to-b from-amber-950/75 to-slate-900 hover:border-amber-300'
                              : isBonus
                                ? 'border-violet-500/70 bg-slate-900/95 hover:border-violet-300'
                                : unlocked
                                  ? 'border-sky-400/70 bg-slate-900/95 hover:border-sky-300'
                                  : 'border-slate-800 bg-slate-950 opacity-50'
                        }`}
                      >
                        {/* Top Number / Boss + Status Badges */}
                        <div className="flex w-full items-center justify-between gap-1">
                          {unlocked ? (
                            <span
                              className={`tabular rounded-lg px-1.5 py-0.5 text-sm font-black leading-none ${
                                isBoss
                                  ? 'bg-amber-400/20 text-amber-300'
                                  : isBonus
                                    ? 'bg-violet-500/20 text-violet-200'
                                    : 'bg-sky-500/20 text-white'
                              }`}
                            >
                              {isBoss ? 'BOSS' : lvl.id}
                            </span>
                          ) : (
                            <span className="tabular inline-flex items-center gap-0.5 text-xs font-black text-slate-500">
                              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                              {lvl.id}
                            </span>
                          )}

                          <div className="flex items-center gap-1">
                            {isSpatial && unlocked && (
                              <Compass className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                            )}
                            {bStar && <Award className="h-4 w-4 text-amber-300" aria-hidden="true" />}
                            {isBoss && !bStar && (
                              <Shield className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                            )}
                          </div>
                        </div>

                        {/* Center Visual Icon Badge */}
                        <div
                          className={`flex h-12 w-12 items-center justify-center rounded-2xl border ${
                            !unlocked
                              ? 'border-slate-800 bg-slate-900/70'
                              : isBoss
                                ? 'border-amber-400/60 bg-amber-950/60'
                                : isSpatial
                                  ? 'border-emerald-400/50 bg-emerald-950/50'
                                  : 'border-sky-400/40 bg-slate-950/90'
                          }`}
                        >
                          {unlocked ? (
                            <MissionVisualIcon level={lvl} size="md" />
                          ) : (
                            <Lock className="h-5 w-5 text-slate-500" aria-hidden="true" />
                          )}
                        </div>

                        {/* Micro Track / 3D Dots + Short Title + Stars */}
                        <div className="flex w-full flex-col items-center gap-1">
                          <MiniTrackDots level={lvl} />
                          <span className="max-w-full truncate text-[11px] font-black text-white">
                            {lvl.name}
                          </span>
                          <div className="flex gap-0.5">
                            {[1, 2, 3].map((s) => (
                              <Star
                                key={s}
                                className={`h-3.5 w-3.5 ${
                                  s <= st ? 'fill-amber-400 text-amber-400' : 'text-slate-700'
                                }`}
                              />
                            ))}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
        )}

        {/* Beaten Levels History */}
        <section
          aria-label="Mission History"
          data-testid="level-map-history"
          className="flex flex-col gap-2 rounded-2xl border border-slate-700/80 bg-slate-950/75 p-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <History className="h-4 w-4 text-sky-300" aria-hidden="true" />
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-200">
                Mission History
              </h3>
            </div>
            <span
              data-testid="level-map-history-count"
              className="tabular rounded-lg border border-slate-700 bg-slate-900 px-2 py-0.5 text-[11px] font-black text-sky-300"
            >
              {history.length} Cleared
            </span>
          </div>

          {history.length === 0 ? (
            <p
              data-testid="level-map-history-empty"
              className="rounded-xl border border-dashed border-slate-800 bg-slate-900/60 px-3 py-2.5 text-center text-xs font-medium text-slate-400"
            >
              Beat any mission to record your star ratings and best completion times.
            </p>
          ) : (
            <div
              data-testid="level-map-history-list"
              className="max-h-48 space-y-1.5 overflow-y-auto pr-0.5"
            >
              {history.map((entry) => {
                const timeBadgeTone =
                  entry.speedTier === 'gold'
                    ? 'border-amber-300/65 bg-amber-400/15 text-amber-200'
                    : entry.speedTier === 'silver'
                      ? 'border-sky-300/65 bg-sky-400/15 text-sky-200'
                      : entry.speedTier === 'bronze'
                        ? 'border-orange-300/65 bg-orange-400/15 text-orange-200'
                        : 'border-slate-700 bg-slate-900 text-slate-200';

                const tagTone =
                  entry.kind === 'bonus'
                    ? 'border-violet-400/60 bg-violet-500/20 text-violet-200'
                    : entry.kind === 'daily'
                      ? 'border-orange-400/60 bg-orange-500/20 text-orange-200'
                      : 'border-sky-400/60 bg-sky-500/20 text-sky-200';

                const timeText =
                  entry.bestMs !== null ? formatChallengeTime(entry.bestMs) : 'Untimed';
                const rowAria = `${entry.label} ${entry.name}, ${entry.stars} of 3 stars${
                  entry.bonusStar ? ', bonus star earned' : ''
                }, ${entry.bestMs !== null ? `best time ${timeText}` : 'untimed'}`;

                return (
                  <button
                    key={entry.key}
                    type="button"
                    aria-label={rowAria}
                    onClick={() =>
                      entry.kind === 'daily' ? onStartDaily() : onSelectLevel(entry.levelId)
                    }
                    className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-2.5 py-2 text-left transition-colors hover:border-sky-400/60 hover:bg-slate-800/90 active:scale-[0.99]"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className={`tabular inline-flex h-6 min-w-[2.1rem] shrink-0 items-center justify-center rounded-lg border px-1.5 text-[11px] font-black ${tagTone}`}
                      >
                        {entry.kind === 'daily' ? (
                          <Flame className="h-3.5 w-3.5 fill-orange-400 text-orange-300" aria-hidden="true" />
                        ) : (
                          entry.shortTag
                        )}
                      </span>
                      <span className="truncate text-xs font-bold text-slate-100">
                        {entry.name}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <div className="flex items-center gap-0.5" aria-hidden="true">
                        {[1, 2, 3].map((s) => (
                          <Star
                            key={s}
                            className={`h-3.5 w-3.5 ${
                              s <= entry.stars
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-slate-700'
                            }`}
                          />
                        ))}
                        {entry.bonusStar && (
                          <Award className="ml-0.5 h-3.5 w-3.5 text-amber-300" />
                        )}
                      </div>

                      {entry.bestMs !== null ? (
                        <span
                          className={`tabular inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-black ${timeBadgeTone}`}
                        >
                          <Timer className="h-3 w-3" aria-hidden="true" />
                          <span>{timeText}</span>
                        </span>
                      ) : (
                        <span className="rounded-lg border border-slate-800 bg-slate-950/80 px-2 py-0.5 text-[11px] font-semibold text-slate-400">
                          Untimed
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

interface PauseModalProps {
  visible: boolean;
  onResume: () => void;
  onRestart: () => void;
  onHome: () => void;
  onOpenSettings?: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  visible,
  onResume,
  onRestart,
  onHome,
  onOpenSettings
}) => {
  if (!visible) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Game Paused"
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-4"
    >
      <div className="anim-pop flex items-center gap-3 rounded-3xl border-2 border-slate-600 bg-slate-900 p-5 shadow-2xl sm:gap-4 sm:p-6">
        <button
          type="button"
          onClick={onHome}
          aria-label="Home"
          className="flex h-16 w-16 items-center justify-center rounded-3xl border-2 border-slate-600 bg-slate-800 text-slate-200 hover:border-sky-400 active:scale-95 sm:h-20 sm:w-20"
        >
          <Home className="h-8 w-8 sm:h-9 sm:w-9" />
        </button>
        <button
          type="button"
          onClick={onRestart}
          aria-label="Restart"
          className="flex h-16 w-16 items-center justify-center rounded-3xl border-2 border-slate-600 bg-slate-800 text-amber-300 hover:border-amber-300 active:scale-95 sm:h-20 sm:w-20"
        >
          <RotateCcw className="h-8 w-8 sm:h-9 sm:w-9" />
        </button>
        {onOpenSettings && (
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Audio and Settings"
            className="flex h-16 w-16 items-center justify-center rounded-3xl border-2 border-slate-600 bg-slate-800 text-sky-300 hover:border-sky-400 active:scale-95 sm:h-20 sm:w-20"
          >
            <Settings className="h-8 w-8 sm:h-9 sm:w-9" />
          </button>
        )}
        <button
          type="button"
          onClick={onResume}
          aria-label="Resume"
          className="flex h-16 w-20 items-center justify-center rounded-3xl border-2 border-emerald-200 bg-gradient-to-b from-emerald-400 to-emerald-600 text-slate-950 shadow-[0_5px_0_#047857] active:translate-y-0.5 sm:h-20 sm:w-24"
        >
          <Play className="h-9 w-9 fill-slate-950 sm:h-10 sm:w-10" />
        </button>
      </div>
    </div>
  );
};
