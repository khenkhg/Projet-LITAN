import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import api from '@/services/api'
import { Badge, EmptyState, LoadingState } from '@/components/ui/common'
import type { LabSettings, NewsItem, PaginatedResponse, Publication } from '@/types'

export default function HomePage() {
  const { t } = useTranslation()

  const { data: settings } = useQuery<LabSettings>({
    queryKey: ['lab-settings'],
    queryFn: async () => (await api.get<LabSettings>('/lab-settings/')).data,
  })

  const { data: newsData, isLoading: newsLoading } = useQuery<PaginatedResponse<NewsItem>>({
    queryKey: ['news', 'latest'],
    queryFn: async () => (await api.get<PaginatedResponse<NewsItem>>('/news/?page_size=3')).data,
  })

  const { data: pubData, isLoading: pubsLoading } = useQuery<PaginatedResponse<Publication>>({
    queryKey: ['publications', 'latest'],
    queryFn: async () =>
      (await api.get<PaginatedResponse<Publication>>('/publications/?page_size=5')).data,
  })

  const latestNews = (newsData?.results ?? []).slice(0, 3)
  const latestPubs = (pubData?.results ?? []).slice(0, 5)

  return (
    <div>
      {/* Hero */}
      <section className="bg-gradient-to-br from-primary-900 via-primary-700 to-primary-600 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center">
          <h1 className="text-4xl sm:text-5xl font-bold mb-4">
            {settings?.name || t('home.title')}
          </h1>
          <p className="text-lg sm:text-xl text-primary-100 max-w-3xl mx-auto mb-8">
            {settings?.presentation
              ? settings.presentation.slice(0, 260) + (settings.presentation.length > 260 ? '…' : '')
              : t('home.subtitle')}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/laboratoire"
              className="px-6 py-3 bg-white text-primary-700 font-semibold rounded-lg hover:bg-primary-50 transition-colors"
            >
              {t('home.discoverLab')}
            </Link>
            <Link
              to="/equipes"
              className="px-6 py-3 border border-white/70 text-white font-semibold rounded-lg hover:bg-white/10 transition-colors"
            >
              {t('home.exploreTeams')}
            </Link>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-16">
        {/* Latest news */}
        <section>
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-gray-900">{t('home.latestNews')}</h2>
            <Link to="/actualites" className="text-primary-600 hover:underline text-sm font-medium">
              {t('home.viewAll')}
            </Link>
          </div>
          {newsLoading ? (
            <LoadingState />
          ) : latestNews.length === 0 ? (
            <EmptyState message={t('home.noNews')} />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {latestNews.map((item) => (
                <article
                  key={item.id}
                  className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm flex flex-col"
                >
                  {item.image && (
                    <img
                      src={item.image}
                      alt={item.title}
                      className="w-full h-44 object-cover"
                    />
                  )}
                  <div className="p-5 flex-1 flex flex-col">
                    <div className="flex items-center gap-2 mb-2">
                      <Badge variant={item.team_name ? 'blue' : 'gray'}>
                        {item.team_name || t('news.labWide')}
                      </Badge>
                      <time className="text-xs text-gray-500">
                        {new Date(item.published_at).toLocaleDateString('fr-FR')}
                      </time>
                    </div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">{item.title}</h3>
                    <p className="text-sm text-gray-600 line-clamp-3 flex-1">
                      {item.summary || item.content}
                    </p>
                    <Link
                      to="/actualites"
                      className="mt-4 text-sm font-medium text-primary-600 hover:underline"
                    >
                      {t('home.learnMore')}
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Latest publications */}
        <section>
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-gray-900">{t('home.latestPublications')}</h2>
            <Link
              to="/publications"
              className="text-primary-600 hover:underline text-sm font-medium"
            >
              {t('home.viewAll')}
            </Link>
          </div>
          {pubsLoading ? (
            <LoadingState />
          ) : latestPubs.length === 0 ? (
            <EmptyState message={t('home.noPublications')} />
          ) : (
            <div className="divide-y divide-gray-200 bg-white border border-gray-200 rounded-xl shadow-sm">
              {latestPubs.map((pub) => (
                <div key={pub.id} className="p-5 hover:bg-gray-50 transition-colors">
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <Badge variant="blue">{t(`publications.type.${pub.publication_type}`)}</Badge>
                    <span className="text-xs font-semibold text-gray-600">{pub.year}</span>
                    {pub.teams.map((tm) => (
                      <Link key={tm.id} to={`/equipes/${tm.slug}`}>
                        <Badge variant="gray">{tm.acronym || tm.name}</Badge>
                      </Link>
                    ))}
                  </div>
                  <h3 className="font-semibold text-gray-900">{pub.title}</h3>
                  <p className="text-sm text-gray-600 mt-1">
                    {pub.authors.map((a) => a.author_name).join(', ')}
                    {pub.venue ? ` — ${pub.venue}` : ''}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
