import { useTranslation } from 'react-i18next'
import { usePublications } from '@/hooks/usePublications'

export default function PublicationsPage() {
  const { t } = useTranslation()
  const { publications, isLoading, error, isFetching } = usePublications()

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">{t('publications.title')}</h1>
      {isLoading && <p className="text-gray-500 italic">{t('common.loading')}</p>}
      {isFetching && !isLoading && <p className="text-gray-500 italic">{t('common.loading')}</p>}
      {error && <p className="text-red-500">{t('common.error')}</p>}
      {publications?.length === 0 && (
        <p className="text-gray-500 italic">{t('common.noResults')}</p>
      )}
      {publications && publications.length > 0 ? (
        <div className="space-y-6">
          {publications.map((pub) => (
            <div key={pub.id} className="border p-4 rounded-lg shadow-sm">
              <h2 className="text-xl font-semibold">{pub.title}</h2>
              <p className="text-gray-700">{pub.abstract}</p>
              <p className="text-gray-600 text-sm mt-2">
                <strong>{t('publications.type')}:</strong> {pub.publication_type}
              </p>
              <p className="text-gray-600 text-sm mt-2">
                <strong>{t('publications.year')}:</strong> {pub.year || '—'}
              </p>
              <p className="text-gray-600 text-sm mt-2">
                <strong>{t('publications.venue')}:</strong> {pub.venue || '—'}
              </p>
              <p className="text-gray-600 text-sm mt-2">
                <strong>{t('publications.doi')}:</strong> {pub.doi || '—'}
              </p>
              <p className="text-gray-600 text-sm mt-2">
                <strong>{t('publications.url')}:</strong> {pub.url || '—'}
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