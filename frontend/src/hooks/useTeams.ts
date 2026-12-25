import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/services/api'

export interface TeamLeader {
  id: number
  first_name: string
  last_name: string
  full_name: string
  slug: string | null
}

export interface TeamMember {
  id: number
  first_name: string
  last_name: string
  full_name: string
  member_type: 'permanent' | 'associate' | null
  role_in_team: string
  slug: string | null
  photo?: string | null
  research_domains?: string
}

export interface Team {
  id: number
  name: string
  slug: string
  acronym: string
  description: string
  research_axes: string[]
  leader: TeamLeader | null
  members?: TeamMember[]
  created_at: string
  updated_at: string
}

export interface TeamCreatePayload {
  name: string
  slug: string
  acronym: string
  description: string
  research_axes: string[]
  leader: number | null
}

export interface TeamUpdatePayload {
  name?: string
  slug?: string
  acronym?: string
  description?: string
  research_axes?: string[]
  leader?: number | null
}

interface TeamSlugResolution {
  id: number
  old_slug: string
  slug: string
  name: string
  redirected: boolean
}

export function useTeams() {
  const queryClient = useQueryClient()

  const { data: teams, isLoading, error, isFetching } = useQuery<Team[]>({
    queryKey: ['teams'],
    queryFn: async () => {
      const response = await api.get('/teams/')
      return response.data.results
    },
    staleTime: 1000 * 60 * 5,
    retry: 1,
  })

  const createMutation = useMutation({
    mutationFn: async (payload: TeamCreatePayload) => {
      const response = await api.post<Team>('/teams/', payload)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teams'] })
    },
  })

  const updateMutation = useMutation({
    mutationFn: async ({ id, payload }: { id: number; payload: TeamUpdatePayload }) => {
      const response = await api.patch<Team>(`/teams/${id}/`, payload)
      return response.data
    },
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['teams'] })
      queryClient.invalidateQueries({ queryKey: ['team', updated.id] })
      queryClient.invalidateQueries({ queryKey: ['team-resolve'] })
      queryClient.invalidateQueries({ queryKey: ['publications'] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/teams/${id}/`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teams'] })
      queryClient.invalidateQueries({ queryKey: ['team-resolve'] })
    },
  })

  const invalidateMembershipQueries = (teamId: number) => {
    queryClient.invalidateQueries({ queryKey: ['teams'] })
    queryClient.invalidateQueries({ queryKey: ['team', teamId] })
    queryClient.invalidateQueries({ queryKey: ['members'] })
    queryClient.invalidateQueries({ queryKey: ['member-by-slug'] })
  }

  const addMemberMutation = useMutation({
    mutationFn: async ({
      teamId,
      userId,
      role_in_team,
    }: {
      teamId: number
      userId: number
      role_in_team: string
    }) => {
      const response = await api.post<TeamMember>(`/teams/${teamId}/members/`, {
        user: userId,
        role_in_team,
      })
      return response.data
    },
    onSuccess: (_, variables) => invalidateMembershipQueries(variables.teamId),
  })

  const updateMemberMutation = useMutation({
    mutationFn: async ({
      teamId,
      userId,
      role_in_team,
    }: {
      teamId: number
      userId: number
      role_in_team: string
    }) => {
      const response = await api.patch<TeamMember>(`/teams/${teamId}/members/${userId}/`, {
        role_in_team,
      })
      return response.data
    },
    onSuccess: (_, variables) => invalidateMembershipQueries(variables.teamId),
  })

  const removeMemberMutation = useMutation({
    mutationFn: async ({ teamId, userId }: { teamId: number; userId: number }) => {
      await api.delete(`/teams/${teamId}/members/${userId}/`)
    },
    onSuccess: (_, variables) => invalidateMembershipQueries(variables.teamId),
  })

  return {
    teams,
    isLoading,
    error,
    isFetching,
    createTeam: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    updateTeam: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    deleteTeam: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
    addTeamMember: addMemberMutation.mutateAsync,
    isAddingMember: addMemberMutation.isPending,
    updateTeamMember: updateMemberMutation.mutateAsync,
    isUpdatingMember: updateMemberMutation.isPending,
    removeTeamMember: removeMemberMutation.mutateAsync,
    isRemovingMember: removeMemberMutation.isPending,
  }
}

export function useTeamBySlug(slug?: string) {
  const resolveQuery = useQuery<TeamSlugResolution>({
    queryKey: ['team-resolve', slug],
    queryFn: async () => {
      const response = await api.get<TeamSlugResolution>(`/teams/slug/${slug}/`)
      return response.data
    },
    enabled: Boolean(slug),
    retry: false,
  })

  const shouldRedirect = Boolean(resolveQuery.data?.redirected && resolveQuery.data?.slug)
  const resolvedId = !shouldRedirect ? resolveQuery.data?.id : undefined

  const teamQuery = useQuery<Team>({
    queryKey: ['team', resolvedId],
    queryFn: async () => {
      const response = await api.get<Team>(`/teams/${resolvedId}/`)
      return response.data
    },
    enabled: Boolean(resolvedId),
    staleTime: 1000 * 60 * 2,
    retry: 1,
  })

  return {
    team: teamQuery.data,
    redirectToSlug: shouldRedirect ? resolveQuery.data!.slug : null,
    isLoading: resolveQuery.isLoading || (Boolean(resolvedId) && teamQuery.isLoading),
    error: resolveQuery.error ?? teamQuery.error,
  }
}
