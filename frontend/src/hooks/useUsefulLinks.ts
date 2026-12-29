import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/services/api'

export interface UsefulLink {
  id: number
  title: string
  url: string
  category: string
  description: string
  is_internal: boolean
  order: number
}

export interface UsefulLinkPayload {
  title: string
  url: string
  category: string
  description: string
  is_internal: boolean
  order: number
}

interface PaginatedLinksResponse {
  count: number
  next: string | null
  previous: string | null
  results: UsefulLink[]
}

const MAX_PAGES = 50

async function fetchAllLinks(): Promise<UsefulLink[]> {
  const all: UsefulLink[] = []
  let page = 1

  while (page <= MAX_PAGES) {
    const response = await api.get<PaginatedLinksResponse>('/useful-links/', {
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

export function useUsefulLinks() {
  const queryClient = useQueryClient()

  const { data: links, isLoading, error, isFetching } = useQuery<UsefulLink[]>({
    queryKey: ['useful-links'],
    queryFn: fetchAllLinks,
    staleTime: 1000 * 60 * 5,
    retry: 1,
  })

  const createMutation = useMutation({
    mutationFn: async (payload: UsefulLinkPayload) => {
      const response = await api.post<UsefulLink>('/useful-links/', payload)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['useful-links'] })
    },
  })

  const updateMutation = useMutation({
    mutationFn: async ({ id, payload }: { id: number; payload: UsefulLinkPayload }) => {
      const response = await api.patch<UsefulLink>(`/useful-links/${id}/`, payload)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['useful-links'] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/useful-links/${id}/`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['useful-links'] })
    },
  })

  return {
    links,
    isLoading,
    error,
    isFetching,
    createLink: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    updateLink: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    deleteLink: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
  }
}
