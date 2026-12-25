import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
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
  created_by: number | null
  created_at: string
}

export interface PublicationFilters {
  team?: string
  author?: string
  year?: string
  type?: string
}

export interface PublicationAuthorInput {
  author_name: string
  member?: number | null
}

export interface PublicationPayload {
  title: string
  publication_type: string
  year: number
  venue?: string
  volume?: string
  issue?: string
  pages?: string
  doi?: string | null
  url?: string
  abstract?: string
  teams?: number[]
  authors_data?: PublicationAuthorInput[]
}

export function buildPublicationQuery(filters?: PublicationFilters): string {
  const params = new URLSearchParams()
  if (filters?.team) params.set('team', filters.team)
  if (filters?.author) params.set('author', filters.author)
  if (filters?.year) params.set('year', filters.year)
  if (filters?.type) params.set('type', filters.type)
  return params.toString()
}

export interface DOIImportResult {
  imported: string[]
  failed: { doi: string; reason: string }[]
  created_publications: Publication[]
  total: number
  success_count: number
  error_count: number
}

export function usePublications(filters?: PublicationFilters) {
  const queryClient = useQueryClient()
  const qs = buildPublicationQuery(filters)

  const { data: publications, isLoading, error, isFetching } = useQuery<Publication[]>({
    queryKey: ['publications', qs],
    queryFn: async () => {
      const response = await api.get(qs ? `/publications/?${qs}` : '/publications/')
      return response.data.results
    },
    staleTime: 1000 * 60 * 5,
    retry: 1,
  })

  const createMutation = useMutation({
    mutationFn: async (payload: PublicationPayload) => {
      const response = await api.post<Publication>('/publications/', payload)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['publications'] })
    },
  })

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<PublicationPayload> }) => {
      const response = await api.patch<Publication>(`/publications/${id}/`, data)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['publications'] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/publications/${id}/`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['publications'] })
    },
  })

  const importDOIMutation = useMutation({
    mutationFn: async (dois: string[]) => {
      const response = await api.post<DOIImportResult>('/publications/doi-import/', { dois })
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['publications'] })
    },
  })

  return {
    publications,
    isLoading,
    error,
    isFetching,
    createPublication: createMutation.mutateAsync,
    updatePublication: updateMutation.mutateAsync,
    deletePublication: deleteMutation.mutateAsync,
    importDOIs: importDOIMutation.mutateAsync,
    isImportingDOI: importDOIMutation.isPending,
    isSaving: createMutation.isPending || updateMutation.isPending,
  }
}

interface PaginatedPublicationsResponse {
  count: number
  next: string | null
  previous: string | null
  results: Publication[]
}

const MAX_PUB_PAGES = 50

export function useMemberPublications(memberId?: number) {
  const { data: publications = [], isLoading, error } = useQuery<Publication[]>({
    queryKey: ['member-publications', memberId],
    queryFn: async () => {
      const all: Publication[] = []
      let page = 1

      while (page <= MAX_PUB_PAGES) {
        const response = await api.get<PaginatedPublicationsResponse>('/publications/', {
          params: { author: String(memberId), page },
        })
        all.push(...response.data.results)
        if (!response.data.next) {
          break
        }
        page += 1
      }

      return all
    },
    enabled: Boolean(memberId),
    staleTime: 1000 * 60 * 2,
    retry: 1,
  })

  return { publications, isLoading, error }
}
