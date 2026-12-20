import { useQuery } from '@tanstack/react-query'
import api from '@/services/api'

export interface UsefulLink {
  id: number
  title: string
  url: string
  is_internal: boolean
  created_at: string
}

export function useUsefulLinks() {
  const { data: links, isLoading, error, isFetching } = useQuery<UsefulLink[]>({
    queryKey: ['useful-links'],
    queryFn: async () => {
      const response = await api.get('/useful-links/')
      return response.data.results
    },
    staleTime: 1000 * 60 * 5, // 5 minutes
    retry: true,
  })

  return {
    links,
    isLoading,
    error,
    isFetching,
  }
}