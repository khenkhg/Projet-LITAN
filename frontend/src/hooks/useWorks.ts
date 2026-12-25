import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/services/api'
import { VisibilityLevel } from '@/hooks/useMembers'

export type WorkCategory = 'project' | 'internship' | 'supervision'
export type WorkStatus = 'ongoing' | 'completed'

export interface MemberWork {
  id: number
  member: number
  category: WorkCategory
  title: string
  description: string
  role: string
  status: WorkStatus
  start_date: string | null
  end_date: string | null
  institution_or_partner: string
  include_in_cv: boolean
  visibility: VisibilityLevel
  order: number
}

export interface MemberWorkPayload {
  category: WorkCategory
  title: string
  description: string
  role: string
  status: WorkStatus
  start_date: string | null
  end_date: string | null
  institution_or_partner: string
  include_in_cv: boolean
  visibility: VisibilityLevel
  order: number
}

interface PaginatedWorksResponse {
  count: number
  next: string | null
  previous: string | null
  results: MemberWork[]
}

const MAX_PAGES = 50

async function fetchAllWorks(params: Record<string, string>): Promise<MemberWork[]> {
  const all: MemberWork[] = []
  let page = 1

  while (page <= MAX_PAGES) {
    const response = await api.get<PaginatedWorksResponse>('/works/', {
      params: { ...params, page },
    })
    all.push(...response.data.results)
    if (!response.data.next) {
      break
    }
    page += 1
  }

  return all
}

export function useMemberWorks(memberId?: number) {
  const { data: works = [], isLoading, error } = useQuery<MemberWork[]>({
    queryKey: ['member-works', memberId],
    queryFn: () => fetchAllWorks({ member: String(memberId) }),
    enabled: Boolean(memberId),
    staleTime: 1000 * 60 * 2,
    retry: 1,
  })

  return { works, isLoading, error }
}

export function useMyWorks(enabled: boolean) {
  const queryClient = useQueryClient()

  const { data: works = [], isLoading, error } = useQuery<MemberWork[]>({
    queryKey: ['my-works'],
    queryFn: () => fetchAllWorks({ mine: '1' }),
    enabled,
    staleTime: 1000 * 60 * 2,
    retry: 1,
  })

  const createMutation = useMutation({
    mutationFn: async (payload: MemberWorkPayload) => {
      const response = await api.post<MemberWork>('/works/', payload)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-works'] })
    },
  })

  const updateMutation = useMutation({
    mutationFn: async ({ id, payload }: { id: number; payload: MemberWorkPayload }) => {
      const response = await api.patch<MemberWork>(`/works/${id}/`, payload)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-works'] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/works/${id}/`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-works'] })
    },
  })

  return {
    works,
    isLoading,
    error,
    createWork: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    updateWork: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    deleteWork: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
  }
}
