import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '@/lib/queryKeys'
import { getTally } from './api'

export function useTally(startDate: string, endDate: string) {
  return useQuery({
    queryKey: queryKeys.tally(startDate, endDate),
    queryFn: () => getTally(startDate, endDate),
    enabled: !!startDate && !!endDate,
  })
}
