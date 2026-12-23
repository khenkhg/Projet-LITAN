import { useQuery } from '@tanstack/react-query'
import api from '@/services/api'

export interface TeamLeader {
  id: number
  first_name: string
  last_name: string
  full_name: string
  slug: string | null
}

export interface Team {
  id: number
  name: string
  slug: string
  acronym: string | null
  description: string
  research_axes: string[]
  leader: TeamLeader | null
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
    staleTime: 1000 * 60 * 5,
    retry: 1,
  })

  return { teams, isLoading, error, isFetching }
}
