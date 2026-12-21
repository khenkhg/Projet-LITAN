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
    full_name: string
    slug: string | null
  } | null
}

export interface PublicationTeam {
  id: number
  name: string
  slug: string
  acronym: string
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
  teams: number[]
  team_details: PublicationTeam[]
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
    staleTime: 1000 * 60 * 5,
    retry: 1,
  })

  return { publications, isLoading, error, isFetching }
}
