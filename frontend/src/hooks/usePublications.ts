import { useQuery } from '@tanstack/react-query'
import api from '@/services/api'

export interface PublicationAuthor {
  id: number
  order: number
  author_name: string
  member: {
    id: number
    first_name: string
    last_name: string
    email: string
    slug: string
  } | null
}

export interface Publication {
  id: number
  title: string
  abstract: string
  venue: string
  year: number | null
  volume: string | null
  issue: string | null
  pages: string | null
  doi: string | null
  url: string | null
  authors: PublicationAuthor[]
  publication_type: string
  created_at: string
}

export function usePublications() {
  const { data: publications, isLoading, error, isFetching } = useQuery<Publication[]>({
    queryKey: ['publications'],
    queryFn: async () => {
      const response = await api.get('/publications/')
      return response.data.results
    },
    staleTime: 1000 * 60 * 5, // 5 minutes
    retry: true,
  })

  return {
    publications,
    isLoading,
    error,
    isFetching,
  }
}