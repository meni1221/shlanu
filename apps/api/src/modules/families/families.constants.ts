import type { CategoryKind } from './category.types';

/** Limits and user-facing texts for families, members and invitations. */

export const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
export const QR_INVITATION_TTL_MS = 15 * 60 * 1000; // 15 minutes, single use
export const INVITATION_TOKEN_BYTES = 32;

export const CATEGORY_KINDS: CategoryKind[] = ['task', 'event', 'expense'];
export const MAX_CUSTOM_CATEGORIES_PER_KIND = 30;
export const MAX_CATEGORY_LENGTH = 30;

export const MIN_FAMILY_NAME_LENGTH = 2;
export const MAX_FAMILY_NAME_LENGTH = 60;

export const FAMILIES_MESSAGES = {
  familyNotFound: 'משפחה לא נמצאה',
  memberNotFound: 'החבר/ה לא נמצא/ה במשפחה',
  userNotFound: 'משתמש לא נמצא',
  defaultFamilyName: 'המשפחה',
  defaultInviterName: 'בן/בת המשפחה',
  ownerOnlyEdit: 'רק בעל/ת המשפחה יכול/ה לערוך את המשפחה',
  ownerOnlyRoles: 'רק בעל/ת המשפחה יכול/ה לשנות תפקידים',
  ownerOnlyRemove: 'רק בעל/ת המשפחה יכול/ה להסיר חברים',
  ownerOnlyInvite: 'רק בעל/ת המשפחה יכול/ה להזמין',
  ownerOnlyRevokeInvitation: 'רק בעל/ת המשפחה יכול/ה לבטל הזמנה',
  familyNameLength: 'שם המשפחה חייב להכיל בין 2 ל-60 תווים',
  invalidTimeZone: 'אזור זמן לא תקין',
  categoryNameRequired: 'נדרש שם לקטגוריה',
  categoryNameTooLong: `שם הקטגוריה יכול להכיל עד ${MAX_CATEGORY_LENGTH} תווים`,
  noRoomForCategories: 'אין מקום לקטגוריות נוספות',
  lastOwnerDemote:
    'אי אפשר להוריד את בעל/ת המשפחה האחרון/ה — המשפחה חייבת בעלים אחד לפחות',
  lastOwnerRemove:
    'אי אפשר להסיר את בעל/ת המשפחה האחרון/ה — קודם צריך למנות בעלים נוסף/ת',
  alreadyMember: 'המשתמש/ת כבר חבר/ה במשפחה',
  pendingInvitationExists: 'כבר קיימת הזמנה ממתינה לכתובת זו',
  invitationLinkMissing: 'קישור ההזמנה חסר',
  invitationInvalid: 'ההזמנה אינה תקפה',
  invitationNotFound: 'ההזמנה לא נמצאה',
  invitationWrongAddress: 'ההזמנה נשלחה לכתובת אחרת',
} as const;
