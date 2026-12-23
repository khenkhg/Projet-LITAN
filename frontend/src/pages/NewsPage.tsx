import { useTranslation } from 'react-i18next'
import { useNews } from '@/hooks/useNews'

export default function NewsPage() {
  const { t, i18n } = useTranslation()
  const { news, isLoading, error } = useNews()

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">{t('news.title')}</h1>
      {isLoading && <p className="text-gray-500 italic">{t('common.loading')}</p>}
      {error && <p className="text-red-500">{t('common.error')}</p>}
      {!isLoading && !error && (!news || news.length === 0) && (
        <p className="text-gray-500 italic">{t('news.noNews')}</p>
      )}
      {news && news.length > 0 && (
        <div className="space-y-6">
          {news.map((item) => (
            <article key={item.id} className="border rounded-lg p-6 shadow-sm bg-white">
              {item.image && (
                <img
                  src={item.image}
                  alt={item.title}
                  className="w-full max-h-72 object-cover rounded mb-4"
                />
              )}
              <p className="text-xs text-gray-500 mb-2">
                {t('news.publishedOn')}{' '}
                {new Date(item.published_at).toLocaleDateString(i18n.language)}
              </p>
              <h2 className="text-xl font-semibold text-gray-900 mb-2">{item.title}</h2>
              {item.summary && <p className="text-gray-700 font-medium mb-2">{item.summary}</p>}
              <p className="text-gray-700 whitespace-pre-line">{item.content}</p>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
