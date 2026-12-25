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

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
      {/* Hero */}
      <section className="text-center mb-16">
        <h1 className="text-4xl font-bold text-primary-700 mb-4">
          {settings?.name || t('home.title')}
        </h1>
        <p className="text-xl text-gray-600 max-w-2xl mx-auto mb-6">{t('home.subtitle')}</p>
        <Link
          to="/laboratoire"
          className="inline-block px-5 py-2.5 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 transition-colors"
        >
          {t('home.learnMore')}
        </Link>
      </section>

      {/* Latest news */}
      <section className="mb-12">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-semibold text-gray-900">{t('home.latestNews')}</h2>
          <Link to="/actualites" className="text-primary-600 hover:underline text-sm">
            {t('home.viewAll')}
          </Link>
        </div>
        {newsLoading && <p className="text-gray-500 italic">{t('common.loading')}</p>}
        {newsError && <p className="text-red-500">{t('common.error')}</p>}
        {!newsLoading && !newsError && latestNews.length === 0 && (
          <p className="text-gray-500 italic">{t('news.noNews')}</p>
        )}
        {latestNews.length > 0 && (
          <div className="grid gap-6 md:grid-cols-3">
            {latestNews.map((item) => (
              <article key={item.id} className="border rounded-lg p-5 shadow-sm bg-white flex flex-col">
                <p className="text-xs text-gray-500 mb-2">
                  {t('news.publishedOn')}{' '}
                  {new Date(item.published_at).toLocaleDateString(i18n.language)}
                </p>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">{item.title}</h3>
                <p className="text-sm text-gray-600 line-clamp-3">{item.summary || item.content}</p>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Latest publications */}
      <section>
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-semibold text-gray-900">{t('home.latestPublications')}</h2>
          <Link to="/publications" className="text-primary-600 hover:underline text-sm">
            {t('home.viewAll')}
          </Link>
        </div>
        {pubsLoading && <p className="text-gray-500 italic">{t('common.loading')}</p>}
        {pubsError && <p className="text-red-500">{t('common.error')}</p>}
        {!pubsLoading && !pubsError && latestPubs.length === 0 && (
          <p className="text-gray-500 italic">{t('common.noResults')}</p>
        )}
        {latestPubs.length > 0 && (
          <div className="space-y-4">
            {latestPubs.map((pub) => (
              <article key={pub.id} className="border rounded-lg p-4 shadow-sm bg-white">
                <h3 className="text-lg font-semibold text-gray-900">{pub.title}</h3>
                <p className="text-sm text-gray-600 mt-1">
                  {pub.authors?.length
                    ? pub.authors.map((a) => a.author_name).join(', ')
                    : null}
                </p>
                <p className="text-xs text-gray-500 mt-1">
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
  )
}
