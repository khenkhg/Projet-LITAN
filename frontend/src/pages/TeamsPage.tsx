import { useTranslation } from 'react-i18next'
import { useTeams } from '@/hooks/useTeams'

export default function TeamsPage() {
  const { t } = useTranslation()
  const { teams, isLoading, error } = useTeams()

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">{t('teams.title')}</h1>
      {isLoading && <p className="text-gray-500 italic">{t('common.loading')}</p>}
      {error && <p className="text-red-500">{t('common.error')}</p>}
      {!isLoading && !error && (!teams || teams.length === 0) && (
        <p className="text-gray-500 italic">{t('common.noResults')}</p>
      )}
      {teams && teams.length > 0 && (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {teams.map((team) => (
            <article key={team.id} className="border p-5 rounded-lg shadow-sm bg-white space-y-2">
              <h2 className="text-xl font-semibold text-gray-900">
                {team.name}
                {team.acronym ? ` (${team.acronym})` : ''}
              </h2>
              {team.leader && (
                <p className="text-sm text-gray-700">
                  <strong>{t('teams.leader')} :</strong> {team.leader.full_name}
                </p>
              )}
              {team.description && <p className="text-gray-700 text-sm">{team.description}</p>}
              {team.research_axes?.length > 0 && (
                <div className="pt-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1">
                    {t('teams.researchAxes')}
                  </h3>
                  <ul className="list-disc list-inside text-sm text-gray-700 space-y-0.5">
                    {team.research_axes.map((axis, idx) => (
                      <li key={idx}>{axis}</li>
                    ))}
                  </ul>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
