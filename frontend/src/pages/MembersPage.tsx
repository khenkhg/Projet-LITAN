import { useTranslation } from 'react-i18next'
import { useMembers } from '@/hooks/useMembers'

export default function MembersPage() {
  const { t } = useTranslation()
  const { members, isLoading, error, isFetching } = useMembers()

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">{t('members.title')}</h1>
      {isLoading && <p className="text-gray-500 italic">{t('common.loading')}</p>}
      {isFetching && !isLoading && <p className="text-gray-500 italic">{t('common.loading')}</p>}
      {error && <p className="text-red-500">{t('common.error')}</p>}
      {members?.length === 0 && (
        <p className="text-gray-500 italic">{t('common.noResults')}</p>
      )}
      {members && members.length > 0 ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {members.map((member) => (
            <div key={member.id} className="border p-4 rounded-lg shadow-sm">
              <h2 className="text-xl font-semibold">{member.first_name} {member.last_name}</h2>
              <p className="text-gray-600 text-sm mb-2">
                <strong>{t('members.profile')}:</strong> {member.bio || '—'}
              </p>
              <p className="text-gray-600 text-sm mb-2">
                <strong>{t('members.team')}:</strong> {member.team?.name || '—'}
              </p>
              <p className="text-gray-600 text-sm mb-2">
                <strong>{t('members.researchDomains')}:</strong> {member.research_areas || '—'}
              </p>
            </div>
          ))}
        </div>
      ) : error ? (
        <p className="text-red-500">{t('common.error')}</p>
      ) : null}
    </div>
  )
}