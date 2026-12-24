import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/services/api'

export interface NewsItem {
  id: number
  title: string
  slug: string
  summary: string
  content: string
  image: string | null
  author: number | null
  author_name: string | null
  team: number | null
  team_name: string | null
  team_slug: string | null
  published_at: string
  is_published: boolean
  created_at: string
}

export interface NewsPayload {
  title: string
  summary: string
  content: string
  team: number | null
  is_published: boolean
  image?: File | null
}

interface UseNewsOptions {
  publishedOnly?: boolean
}

function toNewsFormData(payload: NewsPayload): FormData | Record<string, unknown> {
  if (payload.image) {
    const fd = new FormData()
    fd.append('title', payload.title)
    fd.append('summary', payload.summary)
    fd.append('content', payload.content)
    if (payload.team !== null) {
      fd.append('team', String(payload.team))
    }
    fd.append('is_published', String(payload.is_published))
    fd.append('image', payload.image)
    return fd
  }

  return {
    title: payload.title,
    summary: payload.summary,
    content: payload.content,
    team: payload.team,
    is_published: payload.is_published,
  }
}

export function useNews(options: UseNewsOptions = {}) {
  const { publishedOnly = false } = options
  const queryClient = useQueryClient()

  const { data: news, isLoading, error, isFetching } = useQuery<NewsItem[]>({
    queryKey: ['news', { publishedOnly }],
    queryFn: async () => {
      const response = await api.get('/news/', {
        params: publishedOnly ? { published: '1' } : undefined,
      })
      return response.data.results
    },
    staleTime: 1000 * 60 * 2,
    retry: 1,
  })

  const createMutation = useMutation({
    mutationFn: async (payload: NewsPayload) => {
      const response = await api.post<NewsItem>('/news/', toNewsFormData(payload))
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['news'] })
    },
  })

  const updateMutation = useMutation({
    mutationFn: async ({ id, payload }: { id: number; payload: NewsPayload }) => {
      const response = await api.patch<NewsItem>(`/news/${id}/`, toNewsFormData(payload))
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['news'] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/news/${id}/`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['news'] })
    },
  })

  return {
    news,
    isLoading,
    error,
    isFetching,
    createNews: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    updateNews: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    deleteNews: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
  }
}
