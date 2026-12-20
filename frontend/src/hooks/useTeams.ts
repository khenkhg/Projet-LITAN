import { useQuery } from '@tanstack/react-query'
import api from '@/services/api'

export interface Team {
  id: number
  name: string
  slug: string
  acronym: string | null
  description: string
  research_axes: string[]
  leader: {
    id: number
    first_name: string
    last_name: string
    email: string
    slug: string
  } | null
  created_at: string
  updated_at: string
}

export function useTeams() {
  const { data: teams, isLoading, error, isFetching } = useQuery<Team[]>({
    queryKey: ['teams'],
    queryFn: async () => {
      const response = await api.get('/teams/')
      return response.data.results
    },
    staleTime: 1000 * 60 * 5, // 5 minutes
    retry: true,
  })

  return {
    teams,
    isLoading,
    error,
    isFetching,
  }
}