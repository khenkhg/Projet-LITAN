import { useQuery } from '@tanstack/react-query'
import api from '@/services/api'

export interface NewsItem {
  id: number
  title: string
  slug: string
  summary: string
  content: string
  image: string | null
  author: number | null
  team: number | null
  published_at: string
  is_published: boolean
  created_at: string
}

export function useNews() {
  const { data: news, isLoading, error, isFetching } = useQuery<NewsItem[]>({
    queryKey: ['news'],
    queryFn: async () => {
      const response = await api.get('/news/')
      return response.data.results
    },
    staleTime: 1000 * 60 * 5,
    retry: 1,
  })

  return { news, isLoading, error, isFetching }
}
