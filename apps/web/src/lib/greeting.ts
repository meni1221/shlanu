/**
 * The greeting shown at the top of every signed-in screen, picked by the
 * local hour: morning from 05:00, afternoon from 12:00, evening from
 * 17:00, and night from 22:00 until morning. Returns the Hebrew source
 * string; callers pass it through `t()` for English.
 */
export const greetingForHour = (hour: number): string => {
  if (hour >= 5 && hour < 12) return 'בוקר טוב';
  if (hour >= 12 && hour < 17) return 'צהריים טובים';
  if (hour >= 17 && hour < 22) return 'ערב טוב';
  return 'לילה טוב';
};
