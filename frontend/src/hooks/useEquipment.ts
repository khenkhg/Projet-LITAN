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
  specifications: Record<string, string | number | boolean>
  location: string
  booking_url: string | null
  is_operational: boolean
  photos: EquipmentPhoto[]
  created_at: string
}

export type EquipmentPayload = {
  name: string
  category: string
  description: string
  specifications: Record<string, string | number | boolean>
  location: string
  booking_url: string | null
  is_operational: boolean
}

export interface UploadPhotoPayload {
  equipmentId: number
  image: File
  caption: string
  is_primary: boolean
  order: number
}

interface PaginatedEquipmentResponse {
  count: number
  next: string | null
  previous: string | null
  results: Equipment[]
}

const MAX_PAGES = 50

async function fetchAllEquipment(): Promise<Equipment[]> {
  const all: Equipment[] = []
  let page = 1

  while (page <= MAX_PAGES) {
    const response = await api.get<PaginatedEquipmentResponse>('/equipment/', {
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
    queryFn: fetchAllEquipment,
    staleTime: 1000 * 60 * 5,
    retry: 1,
  })

  const addEquipmentMutation = useMutation({
    mutationFn: async (newEquipment: EquipmentPayload) => {
      const response = await api.post<Equipment>('/equipment/', newEquipment)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['equipment'] })
    },
  })

  const updateEquipmentMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: EquipmentPayload }) => {
      const response = await api.patch<Equipment>(`/equipment/${id}/`, data)
      return response.data
    },
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['equipment'] })
      queryClient.setQueryData(['equipment', String(updated.id)], updated)
    },
  })

  const deleteEquipmentMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/equipment/${id}/`)
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: ['equipment'] })
      queryClient.removeQueries({ queryKey: ['equipment', String(id)] })
    },
  })

  const uploadPhotoMutation = useMutation({
    mutationFn: async ({ equipmentId, image, caption, is_primary, order }: UploadPhotoPayload) => {
      const fd = new FormData()
      fd.append('image', image)
      fd.append('caption', caption)
      fd.append('is_primary', String(is_primary))
      fd.append('order', String(order))
      const response = await api.post<EquipmentPhoto>(`/equipment/${equipmentId}/photos/`, fd)
      return response.data
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['equipment'] })
      queryClient.invalidateQueries({ queryKey: ['equipment', String(variables.equipmentId)] })
    },
  })

  const deletePhotoMutation = useMutation({
    mutationFn: async ({ equipmentId, photoId }: { equipmentId: number; photoId: number }) => {
      await api.delete(`/equipment/${equipmentId}/photos/${photoId}/`)
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['equipment'] })
      queryClient.invalidateQueries({ queryKey: ['equipment', String(variables.equipmentId)] })
    },
  })

  return {
    equipment,
    isLoading,
    error,
    isFetching,
    addEquipment: addEquipmentMutation.mutateAsync,
    isCreating: addEquipmentMutation.isPending,
    updateEquipment: updateEquipmentMutation.mutateAsync,
    isUpdating: updateEquipmentMutation.isPending,
    deleteEquipment: deleteEquipmentMutation.mutateAsync,
    isDeleting: deleteEquipmentMutation.isPending,
    uploadPhoto: uploadPhotoMutation.mutateAsync,
    isUploadingPhoto: uploadPhotoMutation.isPending,
    deletePhoto: deletePhotoMutation.mutateAsync,
    isDeletingPhoto: deletePhotoMutation.isPending,
  }
}
