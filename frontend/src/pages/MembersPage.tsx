import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useMembers } from '@/hooks/useMembers'

export default function MembersPage() {
  const { t } = useTranslation()
  const { members, isLoading, error } = useMembers()

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">{t('members.title')}</h1>
      {isLoading && <p className="text-gray-500 italic">{t('common.loading')}</p>}
      {error && <p className="text-red-500">{t('common.error')}</p>}
      {!isLoading && !error && (!members || members.length === 0) && (
        <p className="text-gray-500 italic">{t('common.noResults')}</p>
      )}
      {members && members.length > 0 && (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {members.map((member) => (
            <article key={member.slug} className="border p-5 rounded-lg shadow-sm bg-white flex flex-col gap-2">
              <div className="flex items-center gap-4 mb-2">
                {member.photo ? (
                  <img
                    src={member.photo}
                    alt={member.user.full_name}
                    className="w-14 h-14 rounded-full object-cover shrink-0"
                  />
                ) : (
                  <div
                    aria-hidden="true"
                    className="w-14 h-14 rounded-full bg-primary-100 text-primary-700 flex items-center justify-center font-semibold text-lg shrink-0"
                  >
                    {(member.user.first_name?.[0] || '') + (member.user.last_name?.[0] || '')}
                  </div>
                )}
                <div>
                  <h2 className="text-lg font-semibold text-gray-900">
                    <Link
                      to={`/membres/${member.slug}`}
                      className="hover:text-primary-600 transition-colors"
                    >
                      {member.user.full_name}
                    </Link>
                  </h2>
                  {member.user.member_type && (
                    <span className="text-xs text-primary-700 bg-primary-50 px-2 py-0.5 rounded-full">
                      {t(`members.type.${member.user.member_type}`, member.user.member_type)}
                    </span>
                  )}
                </div>
              </div>

              {member.teams?.length > 0 && (
                <p className="text-sm text-gray-700">
                  <strong>{t('members.team')} :</strong>{' '}
                  {member.teams.map((tm) => tm.acronym || tm.name).join(', ')}
                </p>
              )}

              {member.bio && (
                <p className="text-sm text-gray-600 line-clamp-3">{member.bio}</p>
              )}

              {member.research_domains && (
                <p className="text-sm text-gray-700">
                  <strong>{t('members.researchDomains')} :</strong> {member.research_domains}
                </p>
              )}

              {member.contact_email && (
                <p className="text-sm text-gray-700">
                  <a href={`mailto:${member.contact_email}`} className="text-primary-600 hover:underline">
                    {member.contact_email}
                  </a>
                </p>
              )}

              <div className="pt-2 mt-auto flex flex-wrap items-center justify-between gap-2">
                <Link
                  to={`/membres/${member.slug}`}
                  className="text-xs font-medium text-primary-600 hover:underline"
                >
                  {t('members.viewProfile')} →
                </Link>
                <a
                  href={`/api/auth/profiles/${member.user.id}/cv/`}
                  className="inline-block text-xs font-medium text-primary-700 border border-primary-600 rounded px-3 py-1 hover:bg-primary-50 transition-colors"
                >
                  {t('members.downloadCV')}
                </a>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
