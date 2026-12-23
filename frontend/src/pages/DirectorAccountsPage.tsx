import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/hooks/useAuth'
import { usePendingAccounts } from '@/hooks/useAdminAccounts'

export default function DirectorAccountsPage() {
  const { t, i18n } = useTranslation()
  const { isLoading: authLoading, isAuthenticated, isApproved, isDirector, isSiteAdmin } = useAuth()
  const canManage = isAuthenticated && isApproved && (isDirector || isSiteAdmin)

  const { accounts, isLoading, error, approveAccount, rejectAccount, isProcessing } =
    usePendingAccounts(canManage)

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  )

  const handleApprove = async (id: number, label: string) => {
    setFeedback(null)
    try {
      await approveAccount(id)
      setFeedback({ type: 'success', message: t('director.approveSuccess', { name: label }) })
    } catch {
      setFeedback({ type: 'error', message: t('director.actionError') })
    }
  }

  const handleReject = async (id: number, label: string) => {
    if (!window.confirm(t('director.confirmReject', { name: label }))) return
    setFeedback(null)
    try {
      await rejectAccount(id)
      setFeedback({ type: 'success', message: t('director.rejectSuccess', { name: label }) })
    } catch {
      setFeedback({ type: 'error', message: t('director.actionError') })
    }
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="text-3xl font-bold text-gray-900 mb-2">{t('director.title')}</h1>
      <p className="text-gray-600 mb-8">{t('director.subtitle')}</p>

      {authLoading && <p className="text-gray-500 italic">{t('common.loading')}</p>}

      {!authLoading && !canManage && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 text-red-800 rounded-lg p-5 text-sm"
        >
          {t('director.accessDenied')}
        </div>
      )}

      {canManage && (
        <>
          {feedback && (
            <div
              role={feedback.type === 'error' ? 'alert' : 'status'}
              className={`mb-6 rounded-lg border px-4 py-3 text-sm ${
                feedback.type === 'success'
                  ? 'bg-green-50 border-green-200 text-green-800'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              {feedback.message}
            </div>
          )}

          {isLoading && <p className="text-gray-500 italic">{t('common.loading')}</p>}
          {error && (
            <p role="alert" className="text-red-600">
              {t('common.error')}
            </p>
          )}

          {!isLoading && !error && accounts.length === 0 && (
            <p className="text-gray-500 italic bg-gray-50 border rounded-lg p-6">
              {t('director.noPending')}
            </p>
          )}

          {!isLoading && !error && accounts.length > 0 && (
            <div className="overflow-x-auto border rounded-lg shadow-sm bg-white">
              <table className="min-w-full divide-y divide-gray-200 text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th scope="col" className="px-4 py-3 text-left font-semibold text-gray-700">
                      {t('director.name')}
                    </th>
                    <th scope="col" className="px-4 py-3 text-left font-semibold text-gray-700">
                      {t('director.email')}
                    </th>
                    <th scope="col" className="px-4 py-3 text-left font-semibold text-gray-700">
                      {t('director.requestedOn')}
                    </th>
                    <th scope="col" className="px-4 py-3 text-right font-semibold text-gray-700">
                      {t('director.actions')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {accounts.map((acc) => {
                    const label = acc.full_name || acc.email
                    return (
                      <tr key={acc.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3 font-medium text-gray-900 whitespace-nowrap">
                          {label}
                        </td>
                        <td className="px-4 py-3 text-gray-700 break-all">{acc.email}</td>
                        <td className="px-4 py-3 text-gray-600 whitespace-nowrap">
                          {new Date(acc.date_joined).toLocaleDateString(i18n.language)}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex flex-wrap justify-end gap-2">
                            <button
                              type="button"
                              disabled={isProcessing}
                              onClick={() => handleApprove(acc.id, label)}
                              aria-label={`${t('director.approve')} ${label}`}
                              className="px-3 py-1.5 rounded bg-green-600 text-white text-xs font-medium hover:bg-green-700 transition-colors disabled:opacity-50"
                            >
                              {t('director.approve')}
                            </button>
                            <button
                              type="button"
                              disabled={isProcessing}
                              onClick={() => handleReject(acc.id, label)}
                              aria-label={`${t('director.reject')} ${label}`}
                              className="px-3 py-1.5 rounded bg-red-600 text-white text-xs font-medium hover:bg-red-700 transition-colors disabled:opacity-50"
                            >
                              {t('director.reject')}
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  )
}
