import { useQuery } from '@tanstack/react-query'
import api from '@/services/api'

export interface UsefulLink {
  id: number
  title: string
  url: string
  category: string
  description: string
  is_internal: boolean
  order: number
}

export function useUsefulLinks() {
  const { data: links, isLoading, error, isFetching } = useQuery<UsefulLink[]>({
    queryKey: ['useful-links'],
    queryFn: async () => {
      const response = await api.get('/useful-links/')
      return response.data.results
    },
    staleTime: 1000 * 60 * 5, // 5 minutes
    retry: 1,
  })

  return {
    links,
    isLoading,
    error,
    isFetching,
  }
}