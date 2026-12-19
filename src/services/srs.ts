// Spaced Repetition System (SRS) using SM-2 Algorithm

export interface SRSReviewResult {
  interval: number;       // Days until next review
  repetition: number;     // Number of successful reviews in a row
  easeFactor: number;     // Ease factor (minimum 1.3)
  nextReview: number;     // Timestamp for next review
}

/**
 * Calculate next review interval and ease factor based on the SM-2 algorithm.
 * @param quality Grade from 0 to 5 (0: complete blackout, 3: correct with difficulty, 5: perfect recall)
 * @param repetition Current repetition count
 * @param previousInterval Current interval in days
 * @param easeFactor Current ease factor
 */
export function calculateSM2(
  quality: number,
  repetition: number,
  previousInterval: number,
  easeFactor: number
): SRSReviewResult {
  // Clamp quality between 0 and 5
  const q = Math.max(0, Math.min(5, quality));

  let newRepetition = repetition;
  let newInterval = 0;
  let newEaseFactor = easeFactor;

  if (q >= 3) {
    if (newRepetition === 0) {
      newInterval = 1;
    } else if (newRepetition === 1) {
      newInterval = 6;
    } else {
      newInterval = Math.round(previousInterval * easeFactor);
    }
    newRepetition += 1;
  } else {
    newRepetition = 0;
    newInterval = 1;
  }

  // Calculate new ease factor
  // EF' = EF + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))
  newEaseFactor = easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));

  if (newEaseFactor < 1.3) {
    newEaseFactor = 1.3;
  }

  const nextReview = Date.now() + newInterval * 24 * 60 * 60 * 1000;

  return {
    interval: newInterval,
    repetition: newRepetition,
    easeFactor: Number(newEaseFactor.toFixed(2)),
    nextReview,
  };
}
