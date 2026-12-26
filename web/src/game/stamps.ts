import { OUTFIT_IDS, type OutfitId } from '../view/characters/cast';
import type { WorldId } from '../view/worlds/plan';

/** Coins of one run that earn the stamp of its world. A steady run has them after about twenty seconds. */
export const STAMP_COINS = 40;

/** Stamps that open an outfit. Worlds and ways to play are never closed. */
export const STAMPS_FOR: Readonly<Record<OutfitId, number>> = { raya: 2, rimau: 4, kunang: 8 };

export const isEarned = (coins: number) => coins >= STAMP_COINS;

/** Coins that are missing for a stamp, or 0. */
export const missingCoins = (coins: number) => Math.max(0, STAMP_COINS - coins);

/** Stamps that are missing for an outfit, or 0. */
export const missingStamps = (outfit: OutfitId, stamps: number) => Math.max(0, STAMPS_FOR[outfit] - stamps);

/** What a run has earned, apart from its place among the others. */
export interface Reward {
  /** The world whose stamp is new. */
  readonly stamp: WorldId | null;
  readonly outfit: OutfitId | null;
}

/** The outfit that the last stamp has opened. */
export const outfitAt = (stamps: number): OutfitId | null => OUTFIT_IDS.find(id => STAMPS_FOR[id] === stamps) ?? null;
