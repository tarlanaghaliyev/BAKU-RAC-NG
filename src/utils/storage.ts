import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SavedProgress } from '../types/game';

const STORAGE_KEY_PROGRESS = '@yoxus:progress_v2';

const DEFAULT_PROGRESS: SavedProgress = {
  totalCoins: 0,
  bestDistance: 0,
};

/**
 * Load persisted player coins and all-time distance record from AsyncStorage.
 */
export async function loadSavedProgress(): Promise<SavedProgress> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY_PROGRESS);
    if (!raw) {
      return DEFAULT_PROGRESS;
    }
    const parsed = JSON.parse(raw) as Partial<SavedProgress>;
    const totalCoins =
      typeof parsed.totalCoins === 'number' && Number.isFinite(parsed.totalCoins)
        ? Math.max(0, Math.floor(parsed.totalCoins))
        : 0;
    const bestDistance =
      typeof parsed.bestDistance === 'number' && Number.isFinite(parsed.bestDistance)
        ? Math.max(0, Math.floor(parsed.bestDistance))
        : 0;
    return { totalCoins, bestDistance };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

/**
 * Persist updated totalCoins and bestDistance to AsyncStorage.
 */
export async function saveProgress(progress: SavedProgress): Promise<void> {
  try {
    const sanitized: SavedProgress = {
      totalCoins: Math.max(0, Math.floor(progress.totalCoins)),
      bestDistance: Math.max(0, Math.floor(progress.bestDistance)),
    };
    await AsyncStorage.setItem(STORAGE_KEY_PROGRESS, JSON.stringify(sanitized));
  } catch {
    // Fail silently so gameplay never blocks on storage I/O
  }
}
