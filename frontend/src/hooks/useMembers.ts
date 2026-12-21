import { useQuery } from '@tanstack/react-query'
import api from '@/services/api'

export interface PublicMemberUser {
  id: number
  first_name: string
  last_name: string
  full_name: string
  member_type: 'permanent' | 'associate' | null
}

export interface MemberTeamSummary {
  id: number
  name: string
  slug: string
  acronym: string
  role_in_team: string
}

export interface MemberProfile {
  user: PublicMemberUser
  slug: string
  teams: MemberTeamSummary[]
  photo?: string | null
  bio?: string
  contact_email?: string
  phone?: string
  office_location?: string
  research_domains?: string
  orcid_id?: string
  google_scholar_url?: string
  researchgate_url?: string
  linkedin_url?: string
  website_url?: string
}

export function useMembers() {
  const { data: members, isLoading, error, isFetching } = useQuery<MemberProfile[]>({
    queryKey: ['members'],
    queryFn: async () => {
      const response = await api.get('/auth/profiles/')
      return response.data.results
    },
    staleTime: 1000 * 60 * 5,
    retry: 1,
  })

  return { members, isLoading, error, isFetching }
}
