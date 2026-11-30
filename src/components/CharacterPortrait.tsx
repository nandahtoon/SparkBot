import React, { useEffect, useState } from 'react';
import {
  BOT_CHARACTERS,
  normalizeBotCharacter,
  type BotCharacterId,
  type BotEvolutionTier
} from '../game/customization';
import {
  ensureCharacterPortraits,
  getCachedCharacterPortrait,
  subscribeCharacterPortraits,
  type CharacterPortraitVariant
} from '../three/characterPortraitRenderer';
import { SparkBotEmblem } from './Icons';

interface CharacterPortraitProps {
  characterId?: BotCharacterId | string | null;
  evolutionTier?: BotEvolutionTier;
  variant?: CharacterPortraitVariant;
  alt?: string;
  className?: string;
  fallbackClassName?: string;
}

export const CharacterPortrait: React.FC<CharacterPortraitProps> = ({
  characterId,
  evolutionTier = 1,
  variant = 'avatar',
  alt,
  className = '',
  fallbackClassName
}) => {
  const normId = normalizeBotCharacter(characterId);
  const def = BOT_CHARACTERS[normId];

  const [src, setSrc] = useState<string | null>(() =>
    getCachedCharacterPortrait(normId, variant, evolutionTier)
  );

  useEffect(() => {
    setSrc(getCachedCharacterPortrait(normId, variant, evolutionTier));
    const unsub = subscribeCharacterPortraits(() => {
      const next = getCachedCharacterPortrait(normId, variant, evolutionTier);
      if (next) setSrc(next);
    });
    void ensureCharacterPortraits(evolutionTier);
    return unsub;
  }, [normId, variant, evolutionTier]);

  if (src) {
    return (
      <img
        src={src}
        alt={alt ?? `${def.name} 3D portrait`}
        draggable={false}
        className={
          className ||
          (variant === 'card'
            ? 'h-full w-full object-contain drop-shadow-[0_8px_16px_rgba(15,23,42,0.7)] transition-transform duration-300 group-hover:scale-105'
            : 'h-full w-full object-cover')
        }
      />
    );
  }

  return (
    <SparkBotEmblem
      className={
        fallbackClassName ||
        (variant === 'card'
          ? 'h-24 w-24 transition-transform duration-300 group-hover:scale-110'
          : 'h-5 w-5 sm:h-6 sm:w-6')
      }
    />
  );
};
