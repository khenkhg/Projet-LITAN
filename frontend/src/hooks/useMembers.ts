import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/services/api'

export type VisibilityLevel = 'public' | 'internal' | 'private'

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
  photo_visibility?: VisibilityLevel
  bio?: string
  bio_visibility?: VisibilityLevel
  contact_email?: string
  email_visibility?: VisibilityLevel
  phone?: string
  phone_visibility?: VisibilityLevel
  office_location?: string
  office_location_visibility?: VisibilityLevel
  research_domains?: string
  research_domains_visibility?: VisibilityLevel
  orcid_id?: string
  google_scholar_url?: string
  researchgate_url?: string
  linkedin_url?: string
  website_url?: string
  links_visibility?: VisibilityLevel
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

export function useMyProfile(userId?: number) {
  const queryClient = useQueryClient()

  const { data: profile, isLoading, error } = useQuery<MemberProfile>({
    queryKey: ['my-profile', userId],
    queryFn: async () => {
      const response = await api.get<MemberProfile>(`/auth/profiles/${userId}/`)
      return response.data
    },
    enabled: Boolean(userId),
    staleTime: 1000 * 60 * 2,
    retry: 1,
  })

  const updateProfileMutation = useMutation({
    mutationFn: async (payload: FormData | Record<string, string>) => {
      const response = await api.patch<MemberProfile>(`/auth/profiles/${userId}/`, payload)
      return response.data
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(['my-profile', userId], updated)
      queryClient.invalidateQueries({ queryKey: ['members'] })
    },
  })

  return {
    profile,
    isLoading,
    error,
    updateProfile: updateProfileMutation.mutateAsync,
    isUpdating: updateProfileMutation.isPending,
  }
}
