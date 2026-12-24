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

interface PaginatedProfilesResponse {
  count: number
  next: string | null
  previous: string | null
  results: MemberProfile[]
}

const MAX_PAGES = 50

async function fetchAllMembers(): Promise<MemberProfile[]> {
  const all: MemberProfile[] = []
  let page = 1

  while (page <= MAX_PAGES) {
    const response = await api.get<PaginatedProfilesResponse>('/auth/profiles/', {
      params: { page },
    })
    all.push(...response.data.results)
    if (!response.data.next) {
      break
    }
    page += 1
  }

  return all
}

export function useMembers() {
  const { data: members, isLoading, error, isFetching } = useQuery<MemberProfile[]>({
    queryKey: ['members'],
    queryFn: fetchAllMembers,
    staleTime: 1000 * 60 * 5,
    retry: 1,
  })

  return { members, isLoading, error, isFetching }
}

export function useMemberBySlug(slug?: string) {
  const { data: member, isLoading, error } = useQuery<MemberProfile>({
    queryKey: ['member-by-slug', slug],
    queryFn: async () => {
      const response = await api.get<MemberProfile>(`/auth/profiles/by-slug/${slug}/`)
      return response.data
    },
    enabled: Boolean(slug),
    staleTime: 1000 * 60 * 2,
    retry: false,
  })

  return { member, isLoading, error }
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
      queryClient.invalidateQueries({ queryKey: ['member-by-slug', updated.slug] })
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
