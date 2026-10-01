export function getDateRangeError(startDate: string, endDate: string): string | null {
  if (!startDate || !endDate) return 'Select both a start and end date.'
  // Native date inputs provide YYYY-MM-DD, so lexical order is calendar order.
  if (startDate > endDate) return 'Start date must be on or before end date.'
  return null
}
