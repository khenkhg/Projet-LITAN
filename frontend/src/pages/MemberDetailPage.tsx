import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useMemberBySlug } from '@/hooks/useMembers'
import { useMemberPublications } from '@/hooks/usePublications'
import { useMemberWorks } from '@/hooks/useWorks'

const ORCID_ID_RE = /^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/i

/** Allow only http:// and https:// URLs to be rendered as clickable links. */
function safeHttpUrl(raw?: string | null): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (!trimmed) return null
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href
    }
    return null
  } catch {
    return null
  }
}

function safeOrcidUrl(raw?: string | null): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (ORCID_ID_RE.test(trimmed)) {
    return `https://orcid.org/${trimmed}`
  }
  return safeHttpUrl(trimmed)
}

export default function MemberDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const { t } = useTranslation()
  const { member, isLoading, error } = useMemberBySlug(slug)
  const memberId = member?.user.id
  const {
    publications,
    isLoading: pubsLoading,
    error: pubsError,
  } = useMemberPublications(memberId)
  const {
    works,
    isLoading: worksLoading,
    error: worksError,
  } = useMemberWorks(memberId)

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <p className="text-gray-500 italic">{t('common.loading')}</p>
      </div>
    )
  }

  if (error || !member) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-4">
        <p className="text-red-600">{t('members.notFound')}</p>
        <Link to="/membres" className="text-primary-600 hover:underline text-sm">
          ← {t('members.backToList')}
        </Link>
      </div>
    )
  }

  const orcidHref = safeOrcidUrl(member.orcid_id)
  const scholarHref = safeHttpUrl(member.google_scholar_url)
  const rgHref = safeHttpUrl(member.researchgate_url)
  const linkedinHref = safeHttpUrl(member.linkedin_url)
  const websiteHref = safeHttpUrl(member.website_url)

  const linkItems = [
    { key: 'orcid', label: t('profile.orcid'), href: orcidHref, text: member.orcid_id },
    { key: 'scholar', label: t('profile.googleScholar'), href: scholarHref },
    { key: 'researchgate', label: t('profile.researchGate'), href: rgHref },
    { key: 'linkedin', label: t('profile.linkedin'), href: linkedinHref },
    { key: 'website', label: t('profile.website'), href: websiteHref },
  ].filter((item) => Boolean(item.href))

  const hasContactInfo = Boolean(member.contact_email || member.phone || member.office_location)

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div>
        <Link to="/membres" className="text-sm text-primary-600 hover:underline">
          ← {t('members.backToList')}
        </Link>

        <div className="mt-4 bg-white border rounded-lg p-6 shadow-sm flex flex-col sm:flex-row sm:items-start justify-between gap-6">
          <div className="flex items-start gap-5">
            {member.photo ? (
              <img
                src={member.photo}
                alt={member.user.full_name}
                className="w-24 h-24 rounded-full object-cover border shrink-0"
              />
            ) : (
              <div
                aria-hidden="true"
                className="w-24 h-24 rounded-full bg-primary-100 text-primary-700 flex items-center justify-center font-semibold text-2xl shrink-0"
              >
                {(member.user.first_name?.[0] || '') + (member.user.last_name?.[0] || '')}
              </div>
            )}

            <div className="space-y-2">
              <h1 className="text-3xl font-bold text-gray-900">{member.user.full_name}</h1>
              {member.user.member_type && (
                <span className="inline-block text-xs text-primary-700 bg-primary-50 px-2.5 py-0.5 rounded-full font-medium">
                  {t(`members.type.${member.user.member_type}`, member.user.member_type)}
                </span>
              )}

              {member.teams?.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {member.teams.map((tm) => (
                    <Link
                      key={tm.id}
                      to={`/equipes/${tm.slug}`}
                      className="text-xs px-2.5 py-1 rounded border border-gray-200 bg-gray-50 text-gray-800 hover:border-primary-400 hover:text-primary-700 transition-colors"
                    >
                      {tm.acronym || tm.name}
                      {tm.role_in_team ? ` — ${tm.role_in_team}` : ''}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>

          <a
            href={`/api/auth/profiles/${member.user.id}/cv/`}
            className="inline-block self-start px-4 py-2 border border-primary-600 text-primary-700 rounded-lg text-sm font-medium hover:bg-primary-50 transition-colors shrink-0"
          >
            {t('members.downloadCV')}
          </a>
        </div>
      </div>

      {/* Bio, Research domains, Contact & Links */}
      {(member.bio || member.research_domains || hasContactInfo || linkItems.length > 0) && (
        <section className="bg-white border rounded-lg p-6 shadow-sm space-y-5">
          {member.bio && (
            <div>
              <h2 className="text-xl font-semibold text-gray-900 mb-2">{t('members.bio')}</h2>
              <p className="text-gray-700 whitespace-pre-line">{member.bio}</p>
            </div>
          )}

          {member.research_domains && (
            <div>
              <h2 className="text-xl font-semibold text-gray-900 mb-2">
                {t('members.researchDomains')}
              </h2>
              <p className="text-gray-700 whitespace-pre-line">{member.research_domains}</p>
            </div>
          )}

          {hasContactInfo && (
            <div>
              <h2 className="text-xl font-semibold text-gray-900 mb-2">{t('contact.title')}</h2>
              <ul className="space-y-1 text-sm text-gray-700">
                {member.contact_email && (
                  <li>
                    <strong>{t('contact.email')} :</strong>{' '}
                    <a
                      href={`mailto:${member.contact_email}`}
                      className="text-primary-600 hover:underline"
                    >
                      {member.contact_email}
                    </a>
                  </li>
                )}
                {member.phone && (
                  <li>
                    <strong>{t('contact.phone')} :</strong> {member.phone}
                  </li>
                )}
                {member.office_location && (
                  <li>
                    <strong>{t('profile.office')} :</strong> {member.office_location}
                  </li>
                )}
              </ul>
            </div>
          )}

          {linkItems.length > 0 && (
            <div>
              <h2 className="text-xl font-semibold text-gray-900 mb-2">{t('members.links')}</h2>
              <ul className="flex flex-wrap gap-3">
                {linkItems.map((item) => (
                  <li key={item.key}>
                    <a
                      href={item.href!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-block px-3 py-1.5 rounded border border-gray-200 bg-gray-50 text-sm text-primary-700 hover:bg-primary-50 hover:border-primary-400 transition-colors"
                    >
                      {item.label}
                      {item.text && item.text !== item.href ? ` (${item.text})` : ''} ↗
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* Publications */}
      <section className="space-y-4">
        <h2 className="text-2xl font-bold text-gray-900">{t('members.publications')}</h2>
        {pubsLoading && <p className="text-gray-500 italic">{t('common.loading')}</p>}
        {pubsError && <p className="text-red-600">{t('common.error')}</p>}
        {!pubsLoading && !pubsError && publications.length === 0 && (
          <p className="text-gray-500 italic">{t('members.noPublications')}</p>
        )}
        {!pubsLoading && !pubsError && publications.length > 0 && (
          <ul className="space-y-3">
            {publications.map((pub) => {
              const pubHref = safeHttpUrl(pub.url)
              return (
                <li key={pub.id} className="bg-white border rounded-lg p-4 shadow-sm space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-gray-600">
                    <span className="px-2 py-0.5 rounded bg-primary-50 text-primary-700 font-medium">
                      {t(`publications.type.${pub.publication_type}`, pub.publication_type)}
                    </span>
                    {pub.year && <span>{pub.year}</span>}
                  </div>
                  <h3 className="font-semibold text-gray-900">
                    {pubHref ? (
                      <a
                        href={pubHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-primary-600 hover:underline"
                      >
                        {pub.title}
                      </a>
                    ) : (
                      pub.title
                    )}
                  </h3>
                  {pub.authors?.length > 0 && (
                    <p className="text-sm text-gray-600">
                      {pub.authors.map((a) => a.author_name).join(', ')}
                    </p>
                  )}
                  {pub.venue && <p className="text-xs text-gray-500 italic">{pub.venue}</p>}
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {/* Visible Works */}
      <section className="space-y-4">
        <h2 className="text-2xl font-bold text-gray-900">{t('members.works')}</h2>
        {worksLoading && <p className="text-gray-500 italic">{t('common.loading')}</p>}
        {worksError && <p className="text-red-600">{t('common.error')}</p>}
        {!worksLoading && !worksError && works.length === 0 && (
          <p className="text-gray-500 italic">{t('members.noWorks')}</p>
        )}
        {!worksLoading && !worksError && works.length > 0 && (
          <ul className="space-y-3">
            {works.map((work) => (
              <li key={work.id} className="bg-white border rounded-lg p-4 shadow-sm space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="px-2 py-0.5 rounded bg-primary-50 text-primary-700 font-medium">
                    {t(`works.category.${work.category}`)}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-gray-100 text-gray-700">
                    {t(`works.status.${work.status}`)}
                  </span>
                </div>
                <h3 className="font-semibold text-gray-900">{work.title}</h3>
                {(work.role || work.institution_or_partner) && (
                  <p className="text-sm text-gray-600">
                    {[work.role, work.institution_or_partner].filter(Boolean).join(' — ')}
                  </p>
                )}
                {(work.start_date || work.end_date) && (
                  <p className="text-xs text-gray-500">
                    {work.start_date ?? '…'} → {work.end_date ?? t('works.status.ongoing')}
                  </p>
                )}
                {work.description && (
                  <p className="text-sm text-gray-700 whitespace-pre-line">{work.description}</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
