// Baby profiles and their activity logs.

export type BabyLogType = 'FEEDING' | 'SLEEP' | 'DIAPER' | 'NOTE';

export type FeedingType = 'BREAST' | 'BOTTLE' | 'SOLID';

export type DiaperType = 'WET' | 'DIRTY' | 'BOTH';

/** The colours a baby can be marked with. The web maps each to a brand token. */
export type BabyColor = 'forest' | 'gold' | 'sage' | 'ink';

export interface BabyProfile {
  id: string;
  familyId: string;
  displayName: string;
  dateOfBirth?: string;
  color: BabyColor;
  trackingEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BabyLog {
  id: string;
  familyId: string;
  babyProfileId: string;
  type: BabyLogType;
  occurredAt: string;
  endedAt?: string;
  details?: Record<string, unknown>;
  note?: string;
  createdByUserId: string;
  /** Who reported this activity, for the timeline; null for old rows. */
  createdByName?: string | null;
  createdAt: string;
  updatedAt: string;
}
