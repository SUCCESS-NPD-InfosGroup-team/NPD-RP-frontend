/** Code the backend gives to people without an active gender (SCRUM-110, CA-02) */
export const GENDER_NOT_SPECIFIED = 'NO_ESPECIFICADO'

/** Whole percentage of a part, 0 when the total is 0 */
export function percentOf(part: number, total: number): number {
  return total === 0 ? 0 : Math.round((part * 100) / total)
}
