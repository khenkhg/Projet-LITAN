import { useQuery } from '@tanstack/react-query'
import api from '@/services/api'

export interface LabSettings {
  name: string
  presentation: string
  contact_email: string
  contact_phone: string
  address: string
  map_embed_url: string
}

export function useLabSettings() {
  const { data: settings, isLoading, error } = useQuery<LabSettings>({
    queryKey: ['lab-settings'],
    queryFn: async () => {
      const response = await api.get<LabSettings>('/lab-settings/')
      return response.data
    },
    staleTime: 1000 * 60 * 10,
    retry: 1,
  })

  return { settings, isLoading, error }
}
