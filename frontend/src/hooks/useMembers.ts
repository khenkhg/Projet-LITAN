import { useQuery } from '@tanstack/react-query'
import api from '@/services/api'

export interface Member {
  id: number
  email: string
  first_name: string
  last_name: string
  status: string
  is_approved: boolean
  member_type: string | null
  is_director: boolean
  is_site_admin: boolean
  bio?: string
  research_areas?: string
  team?: { name: string } | null
}

export function useMembers() {
  const { data: members, isLoading, error, isFetching } = useQuery<Member[]>({
    queryKey: ['members'],
    queryFn: async () => {
      const response = await api.get('/auth/users/')
      return response.data.results
    },
    staleTime: 1000 * 60 * 5, // 5 minutes
    retry: true,
  })

  return {
    members,
    isLoading,
    error,
    isFetching,
  }
}