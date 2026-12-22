import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/services/api'

export interface PendingAccount {
  id: number
  email: string
  first_name: string
  last_name: string
  full_name: string
  status: 'pending' | 'approved' | 'rejected'
  member_type: 'permanent' | 'associate' | null
  date_joined: string
}

export function usePendingAccounts(enabled: boolean) {
  const queryClient = useQueryClient()

  const { data: accounts, isLoading, error } = useQuery<PendingAccount[]>({
    queryKey: ['director', 'pending-accounts'],
    queryFn: async () => {
      const response = await api.get<PendingAccount[]>('/auth/pending/')
      return response.data
    },
    enabled,
    staleTime: 1000 * 30,
    retry: 1,
  })

  const approveMutation = useMutation({
    mutationFn: async (userId: number) => {
      const response = await api.post(`/auth/approve/${userId}/`)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['director', 'pending-accounts'] })
      queryClient.invalidateQueries({ queryKey: ['members'] })
    },
  })

  const rejectMutation = useMutation({
    mutationFn: async (userId: number) => {
      const response = await api.post(`/auth/reject/${userId}/`)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['director', 'pending-accounts'] })
    },
  })

  return {
    accounts: accounts ?? [],
    isLoading,
    error,
    approveAccount: approveMutation.mutateAsync,
    rejectAccount: rejectMutation.mutateAsync,
    isProcessing: approveMutation.isPending || rejectMutation.isPending,
  }
}
