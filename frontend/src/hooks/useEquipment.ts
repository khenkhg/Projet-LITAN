import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/services/api'

export interface EquipmentPhoto {
  id: number
  image: string
  caption: string
  is_primary: boolean
  order: number
}

export interface Equipment {
  id: number
  name: string
  slug: string
  category: string
  description: string
  specifications: Record<string, string | number>
  location: string
  booking_url: string | null
  is_operational: boolean
  photos: EquipmentPhoto[]
  created_at: string
}

export type EquipmentPayload = Partial<Omit<Equipment, 'id' | 'slug' | 'photos' | 'created_at'>>

export function useEquipmentItem(id?: string) {
  return useQuery<Equipment>({
    queryKey: ['equipment', id],
    queryFn: async () => {
      const response = await api.get<Equipment>(`/equipment/${id}/`)
      return response.data
    },
    enabled: Boolean(id),
    staleTime: 1000 * 60 * 5,
    retry: 1,
  })
}

export function useEquipment() {
  const queryClient = useQueryClient()

  const { data: equipment, isLoading, error, isFetching } = useQuery<Equipment[]>({
    queryKey: ['equipment'],
    queryFn: async () => {
      const response = await api.get('/equipment/')
      return response.data.results
    },
    staleTime: 1000 * 60 * 5,
    retry: 1,
  })

  const addEquipmentMutation = useMutation({
    mutationFn: async (newEquipment: EquipmentPayload) => {
      const response = await api.post<Equipment>('/equipment/', newEquipment)
      return response.data
    },
    onSuccess: (data) => {
      queryClient.setQueryData<Equipment[]>(['equipment'], (old) => [...(old || []), data])
    },
  })

  const updateEquipmentMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: EquipmentPayload }) => {
      const response = await api.patch<Equipment>(`/equipment/${id}/`, data)
      return response.data
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<Equipment[]>(['equipment'], (old) =>
        (old || []).map((item) => (item.id === updated.id ? updated : item))
      )
    },
  })

  const deleteEquipmentMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/equipment/${id}/`)
    },
    onSuccess: (_, id) => {
      queryClient.setQueryData<Equipment[]>(['equipment'], (old) =>
        (old || []).filter((item) => item.id !== id)
      )
    },
  })

  return {
    equipment,
    isLoading,
    error,
    isFetching,
    addEquipment: addEquipmentMutation.mutate,
    updateEquipment: updateEquipmentMutation.mutate,
    deleteEquipment: deleteEquipmentMutation.mutate,
  }
}
