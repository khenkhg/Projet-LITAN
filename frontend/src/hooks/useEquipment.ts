import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/services/api'

export interface Equipment {
  id: number
  name: string
  slug: string
  category: string
  description: string
  specifications: string
  location: string
  booking_url: string
  is_operational: boolean
  created_at: string
}

export function useEquipment() {
  const queryClient = useQueryClient()

  const { data: equipment, isLoading, error, isFetching } = useQuery<Equipment[]>({
    queryKey: ['equipment'],
    queryFn: async () => {
      const response = await api.get('/equipment/')
      return response.data.results
    },
    staleTime: 1000 * 60 * 5, // 5 minutes
    retry: true,
  })

  const addEquipmentMutation = useMutation({
    mutationFn: async (newEquipment: Omit<Equipment, 'id' | 'created_at'>) => {
      const response = await api.post<Equipment>('/equipment/', newEquipment)
      return response.data
    },
    onSuccess: (data) => {
      queryClient.setQueryData<Equipment[]>(['equipment'], (old) => [
        ...(old || []),
        data,
      ])
    },
  })

  const updateEquipmentMutation = useMutation({
    mutationFn: async ({ id, ...updatedEquipment }: { id: number; updatedEquipment: Omit<Equipment, 'id'> }) => {
      const response = await api.patch<Equipment>(`/equipment/${id}/`, updatedEquipment)
      return response.data
    },
    onSuccess: (data) => {
      queryClient.setQueryData<Equipment[]>(['equipment'], (old) => {
        if (!old) return []
        return old.map(item => item.id === data.id ? data : item)
      })
    },
  })

  const deleteEquipmentMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/equipment/${id}/`)
    },
    onSuccess: (_, variables) => {
      queryClient.setQueryData<Equipment[]>(['equipment'], (old) => {
        if (!old) return []
        return old.filter(item => item.id !== variables)
      })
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