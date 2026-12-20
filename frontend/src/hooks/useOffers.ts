import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/services/api'

export interface Offer {
  id: number
  title: string
  offer_type: string
  description: string
  requirements: string
  supervisor: string
  team: number | null
  duration: string
  deadline: string
  contact_email: string
  status: string
  validated_by: number | null
  validated_at: string | null
  created_at: string
  updated_at: string
}

export function useOffers() {
  const queryClient = useQueryClient()

  const { data: offers, isLoading, error, isFetching } = useQuery<Offer[]>({
    queryKey: ['offers'],
    queryFn: async () => {
      const response = await api.get('/offers/')
      return response.data.results
    },
    staleTime: 1000 * 60 * 5, // 5 minutes
    retry: true,
  })

  const createOfferMutation = useMutation({
    mutationFn: async (newOffer: Omit<Offer, 'id' | 'created_at' | 'updated_at'>) => {
      const response = await api.post<Offer>('/offers/', newOffer)
      return response.data
    },
    onSuccess: (data) => {
      queryClient.setQueryData<Offer[]>(['offers'], (old) => [...(old || []), data])
    },
  })

  const updateOfferMutation = useMutation({
    mutationFn: async ({ id, ...updatedOffer }: { id: number; updatedOffer: Omit<Offer, 'id'> }) => {
      const response = await api.patch<Offer>(`/offers/${id}/`, updatedOffer)
      return response.data
    },
    onSuccess: (data) => {
      queryClient.setQueryData<Offer[]>(['offers'], (old) => {
        if (!old) return []
        return old.map(item => item.id === data.id ? data : item)
      })
    },
  })

  const deleteOfferMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/offers/${id}/`)
    },
    onSuccess: (_, variables) => {
      queryClient.setQueryData<Offer[]>(['offers'], (old) => {
        if (!old) return []
        return old.filter(item => item.id !== variables)
      })
    },
  })

  return {
    offers,
    isLoading,
    error,
    isFetching,
    createOffer: createOfferMutation.mutate,
    updateOffer: updateOfferMutation.mutate,
    deleteOffer: deleteOfferMutation.mutate,
  }
}