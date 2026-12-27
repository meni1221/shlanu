/**
 * The device IANA timezone, sent at sign-up and sign-in so the account and
 * its first family start in the right timezone and the operator can see
 * aggregate users per coarse country. No IP address or precise location.
 */
export const deviceTimezone = (): string | undefined => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
};
