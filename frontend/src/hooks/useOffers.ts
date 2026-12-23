import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/services/api'

export interface Offer {
  id: number
  title: string
  offer_type: string
  description: string
  requirements: string
  supervisor: number | null
  supervisor_name: string
  team: number | null
  team_name: string
  duration: string
  deadline: string
  contact_email: string
  status: string
  validated_by: number | null
  validated_at: string | null
  created_at: string
  updated_at: string
}

export type OfferPayload = Partial<
  Omit<Offer, 'id' | 'supervisor_name' | 'team_name' | 'validated_by' | 'validated_at' | 'created_at' | 'updated_at'>
>

export function useOffers() {
  const queryClient = useQueryClient()

  const { data: offers, isLoading, error, isFetching } = useQuery<Offer[]>({
    queryKey: ['offers'],
    queryFn: async () => {
      const response = await api.get('/offers/')
      return response.data.results
    },
    staleTime: 1000 * 60 * 5,
    retry: 1,
  })

  const createOfferMutation = useMutation({
    mutationFn: async (newOffer: OfferPayload) => {
      const response = await api.post<Offer>('/offers/', newOffer)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['offers'] })
    },
  })

  const updateOfferMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: OfferPayload }) => {
      const response = await api.patch<Offer>(`/offers/${id}/`, data)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['offers'] })
    },
  })

  const deleteOfferMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/offers/${id}/`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['offers'] })
    },
  })

  const transitionMutation = useMutation({
    mutationFn: async ({ id, action }: { id: number; action: 'submit' | 'validate' | 'reject' }) => {
      const response = await api.post<Offer>(`/offers/${id}/${action}/`)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['offers'] })
    },
  })

  return {
    offers,
    isLoading,
    error,
    isFetching,
    createOffer: createOfferMutation.mutateAsync,
    updateOffer: updateOfferMutation.mutateAsync,
    deleteOffer: deleteOfferMutation.mutateAsync,
    submitOffer: (id: number) => transitionMutation.mutateAsync({ id, action: 'submit' }),
    validateOffer: (id: number) => transitionMutation.mutateAsync({ id, action: 'validate' }),
    rejectOffer: (id: number) => transitionMutation.mutateAsync({ id, action: 'reject' }),
    isSaving: createOfferMutation.isPending || updateOfferMutation.isPending,
    isTransitioning: transitionMutation.isPending,
  }
}
