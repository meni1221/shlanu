export type LocationPermission = 'unknown' | 'granted' | 'prompt' | 'denied';

export type BasketTapAction = 'check' | 'ask' | 'blocked';

export const basketTapAction = (permission: LocationPermission): BasketTapAction => {
  if (permission === 'granted') return 'check';
  if (permission === 'denied') return 'blocked';
  return 'ask';
};
