import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useNews } from '@/hooks/useNews'
import { usePublications } from '@/hooks/usePublications'
import { useLabSettings } from '@/hooks/useLabSettings'

export default function HomePage() {
  const { t, i18n } = useTranslation()
  const { settings } = useLabSettings()
  const { news, isLoading: newsLoading, error: newsError } = useNews({ publishedOnly: true })
  const { publications, isLoading: pubsLoading, error: pubsError } = usePublications()

  const latestNews = (news || []).slice(0, 3)
  const latestPubs = (publications || []).slice(0, 5)
  const presentation = settings?.presentation?.trim() || ''

  const newsGridClass =
    latestNews.length === 1
      ? 'grid grid-cols-1 gap-6 max-w-2xl'
      : latestNews.length === 2
        ? 'grid grid-cols-1 md:grid-cols-2 gap-6'
        : 'grid grid-cols-1 md:grid-cols-3 gap-6'

  const quickAccessItems = [
    {
      to: '/equipes',
      title: t('nav.teams'),
      description: t('home.quickAccess.teams'),
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.8}
            d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"
          />
        </svg>
      ),
    },
    {
      to: '/publications',
      title: t('nav.publications'),
      description: t('home.quickAccess.publications'),
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.8}
            d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
          />
        </svg>
      ),
    },
    {
      to: '/equipements',
      title: t('nav.equipment'),
      description: t('home.quickAccess.equipment'),
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.8}
            d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
          />
        </svg>
      ),
    },
    {
      to: '/offres',
      title: t('nav.offers'),
      description: t('home.quickAccess.offers'),
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.8}
            d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
          />
        </svg>
      ),
    },
  ]

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-primary-900 via-primary-700 to-primary-600 text-white">
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-15"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <pattern id="hero-grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="currentColor" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#hero-grid)" />
          <circle cx="88%" cy="20%" r="220" fill="currentColor" opacity="0.25" />
          <circle cx="10%" cy="95%" r="160" fill="currentColor" opacity="0.18" />
        </svg>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 lg:py-24 text-center">
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white mb-4">
            {settings?.name || t('home.title')}
          </h1>
          <p className="text-lg sm:text-xl text-primary-100 max-w-2xl mx-auto mb-8 leading-relaxed">
            {t('home.subtitle')}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link
              to="/laboratoire"
              className="px-6 py-3 bg-white text-primary-900 rounded-lg text-sm font-semibold hover:bg-primary-50 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {t('home.learnMore')}
            </Link>
            <Link
              to="/publications"
              className="px-6 py-3 border border-white/80 text-white rounded-lg text-sm font-semibold hover:bg-white/10 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {t('home.ourPublications')}
            </Link>
          </div>
        </div>
      </section>

      {/* Lab introduction (uses presentation from lab settings) */}
      {presentation && (
        <section className="bg-primary-50 border-b border-primary-100">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
            <div className="max-w-3xl">
              <h2 className="text-xl font-semibold text-primary-900 mb-3">
                {t('home.aboutTitle')}
              </h2>
              <p className="text-gray-700 leading-relaxed whitespace-pre-line line-clamp-4">
                {presentation}
              </p>
              <Link
                to="/laboratoire"
                className="inline-flex items-center gap-1.5 mt-4 text-sm font-medium text-primary-700 hover:text-primary-900 hover:underline"
              >
                {t('home.learnMore')}
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </Link>
            </div>
          </div>
        </section>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-14">
        {/* Quick access cards */}
        <section aria-labelledby="quick-access-heading">
          <h2 id="quick-access-heading" className="text-2xl font-semibold text-gray-900 mb-6">
            {t('home.quickAccessTitle')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {quickAccessItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="group rounded-xl border border-gray-200 bg-white p-5 shadow-sm hover:border-primary-200 hover:shadow-md transition-all flex flex-col"
              >
                <span className="w-11 h-11 rounded-lg bg-primary-50 text-primary-700 flex items-center justify-center mb-4 group-hover:bg-primary-700 group-hover:text-white transition-colors">
                  {item.icon}
                </span>
                <h3 className="text-base font-semibold text-gray-900 group-hover:text-primary-700 transition-colors mb-1.5">
                  {item.title}
                </h3>
                <p className="text-sm text-gray-600 leading-relaxed">{item.description}</p>
              </Link>
            ))}
          </div>
        </section>

        {/* Latest news */}
        <section>
          <div className="flex items-center justify-between gap-4 mb-6">
            <h2 className="text-2xl font-semibold text-gray-900">{t('home.latestNews')}</h2>
            <Link to="/actualites" className="text-primary-700 hover:underline text-sm font-medium whitespace-nowrap">
              {t('home.viewAll')}
            </Link>
          </div>
          {newsLoading && <p className="text-gray-500 italic">{t('common.loading')}</p>}
          {newsError && <p className="text-red-600">{t('common.error')}</p>}
          {!newsLoading && !newsError && latestNews.length === 0 && (
            <p className="text-gray-500 italic">{t('news.noNews')}</p>
          )}
          {latestNews.length > 0 && (
            <div className={newsGridClass}>
              {latestNews.map((item) => (
                <article
                  key={item.id}
                  className="border border-gray-200 rounded-xl p-5 shadow-sm bg-white flex flex-col"
                >
                  <p className="text-xs text-gray-500 mb-2">
                    {t('news.publishedOn')}{' '}
                    {new Date(item.published_at).toLocaleDateString(i18n.language)}
                  </p>
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">{item.title}</h3>
                  <p className="text-sm text-gray-600 leading-relaxed line-clamp-3">
                    {item.summary || item.content}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Latest publications */}
        <section>
          <div className="flex items-center justify-between gap-4 mb-6">
            <h2 className="text-2xl font-semibold text-gray-900">{t('home.latestPublications')}</h2>
            <Link to="/publications" className="text-primary-700 hover:underline text-sm font-medium whitespace-nowrap">
              {t('home.viewAll')}
            </Link>
          </div>
          {pubsLoading && <p className="text-gray-500 italic">{t('common.loading')}</p>}
          {pubsError && <p className="text-red-600">{t('common.error')}</p>}
          {!pubsLoading && !pubsError && latestPubs.length === 0 && (
            <p className="text-gray-500 italic">{t('common.noResults')}</p>
          )}
          {latestPubs.length > 0 && (
            <div className="space-y-4">
              {latestPubs.map((pub) => (
                <article
                  key={pub.id}
                  className="border border-gray-200 rounded-xl p-5 shadow-sm bg-white"
                >
                  <h3 className="text-base sm:text-lg font-semibold text-gray-900">{pub.title}</h3>
                  {pub.authors?.length ? (
                    <p className="text-sm text-gray-700 mt-1">
                      {pub.authors.map((a) => a.author_name).join(', ')}
                    </p>
                  ) : null}
                  <p className="text-xs text-gray-500 mt-1.5">
                    {t(`publications.type.${pub.publication_type}`, pub.publication_type)}
                    {pub.venue ? ` · ${pub.venue}` : ''}
                    {pub.year ? ` (${pub.year})` : ''}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
