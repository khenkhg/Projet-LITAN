import { useTranslation } from 'react-i18next'
import { useTeams } from '@/hooks/useTeams'

export default function TeamsPage() {
  const { t } = useTranslation()
  const { teams, isLoading, error, isFetching } = useTeams()

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">{t('teams.title')}</h1>
      {isLoading && <p className="text-gray-500 italic">{t('common.loading')}</p>}
      {isFetching && !isLoading && <p className="text-gray-500 italic">{t('common.loading')}</p>}
      {error && <p className="text-red-500">{t('common.error')}</p>}
      {teams?.length === 0 && (
        <p className="text-gray-500 italic">{t('common.noResults')}</p>
      )}
      {teams && teams.length > 0 ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {teams.map((team) => (
            <div key={team.id} className="border p-4 rounded-lg shadow-sm">
              <h2 className="text-xl font-semibold">{team.name}</h2>
              <p className="text-gray-700">{team.description}</p>
            </div>
          ))}
        </div>
      ) : error ? (
        <p className="text-red-500">{t('common.error')}</p>
      ) : null}
    </div>
  )
}
