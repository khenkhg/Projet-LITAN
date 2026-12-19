import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import api from '@/services/api'
import { Badge, EmptyState, LoadingState, PageHeader } from '@/components/ui/common'
import type { MemberProfile, PaginatedResponse, Team } from '@/types'

export default function MembersPage() {
  const { t } = useTranslation()
  const [teamFilter, setTeamFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState('')

  const { data: teamsData } = useQuery<PaginatedResponse<Team>>({
    queryKey: ['teams'],
    queryFn: async () => (await api.get<PaginatedResponse<Team>>('/teams/?page_size=50')).data,
  })

  const { data, isLoading } = useQuery<PaginatedResponse<MemberProfile>>({
    queryKey: ['profiles', teamFilter, typeFilter],
    queryFn: async () => {
      const params = new URLSearchParams({ page_size: '100' })
      if (teamFilter) params.set('team', teamFilter)
      if (typeFilter) params.set('member_type', typeFilter)
      return (await api.get<PaginatedResponse<MemberProfile>>(`/auth/profiles/?${params.toString()}`)).data
    },
  })

  const members = data?.results ?? []
  const teams = teamsData?.results ?? []

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <PageHeader title={t('members.title')} subtitle={t('members.subtitle')} />

      {/* Filters */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 mb-8 flex flex-wrap gap-4">
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">
            {t('members.team')}
          </label>
          <select
            value={teamFilter}
            onChange={(e) => setTeamFilter(e.target.value)}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm min-w-[200px]"
          >
            <option value="">{t('members.allTeams')}</option>
            {teams.map((tm) => (
              <option key={tm.id} value={tm.slug}>
                {tm.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">
            {t('publications.filterByType')}
          </label>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm min-w-[180px]"
          >
            <option value="">{t('members.allTypes')}</option>
            <option value="permanent">{t('members.type.permanent')}</option>
            <option value="associate">{t('members.type.associate')}</option>
          </select>
        </div>
      </div>

      {isLoading ? (
        <LoadingState />
      ) : members.length === 0 ? (
        <EmptyState message={t('members.noMembers')} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {members.map((member) => (
            <Link
              key={member.slug}
              to={`/membres/${member.slug}`}
              className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm hover:border-primary-400 hover:shadow-md transition-all flex gap-4"
            >
              {member.photo ? (
                <img
                  src={member.photo}
                  alt={member.full_name}
                  className="w-16 h-16 rounded-full object-cover shrink-0"
                />
              ) : (
                <div className="w-16 h-16 rounded-full bg-primary-100 text-primary-700 font-bold text-xl flex items-center justify-center shrink-0">
                  {member.full_name.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <h2 className="font-semibold text-gray-900 truncate">{member.full_name}</h2>
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {member.member_type && (
                    <Badge variant="blue">{t(`members.type.${member.member_type}`)}</Badge>
                  )}
                  {member.team && (
                    <Badge variant="gray">{member.team.acronym || member.team.name}</Badge>
                  )}
                </div>
                {member.research_domains && (
                  <p className="text-xs text-gray-500 mt-2 line-clamp-2">
                    {member.research_domains}
                  </p>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
