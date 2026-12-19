import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import api from '@/services/api'
import { Badge, EmptyState, LoadingState, PageHeader } from '@/components/ui/common'
import type { PaginatedResponse, Team } from '@/types'

export default function TeamsPage() {
  const { t } = useTranslation()

  const { data, isLoading } = useQuery<PaginatedResponse<Team>>({
    queryKey: ['teams'],
    queryFn: async () => (await api.get<PaginatedResponse<Team>>('/teams/?page_size=50')).data,
  })

  const teams = data?.results ?? []

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <PageHeader title={t('teams.title')} subtitle={t('teams.subtitle')} />

      {isLoading ? (
        <LoadingState />
      ) : teams.length === 0 ? (
        <EmptyState message={t('teams.noTeams')} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {teams.map((team) => (
            <Link
              key={team.id}
              to={`/equipes/${team.slug}`}
              className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm hover:border-primary-400 hover:shadow-md transition-all flex flex-col"
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                {team.acronym && <Badge variant="blue">{team.acronym}</Badge>}
                <span className="text-xs text-gray-500">
                  {t('teams.membersCount', { count: team.members_count ?? 0 })}
                </span>
              </div>
              <h2 className="text-xl font-semibold text-gray-900 mb-2">{team.name}</h2>
              <p className="text-sm text-gray-600 line-clamp-3 flex-1">
                {team.description || '—'}
              </p>
              <div className="mt-4 pt-4 border-t border-gray-100 text-xs text-gray-500">
                <span className="font-medium">{t('teams.leader')} :</span>{' '}
                {team.leader_name || t('teams.noLeader')}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
