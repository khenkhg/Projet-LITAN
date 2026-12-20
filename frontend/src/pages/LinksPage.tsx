import { useTranslation } from 'react-i18next'
import { useUsefulLinks } from '@/hooks/useUsefulLinks'

export default function LinksPage() {
  const { t } = useTranslation()
  const { links, isLoading, error, isFetching } = useUsefulLinks()

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">{t('links.title')}</h1>
      {isLoading && <p className="text-gray-500 italic">{t('common.loading')}</p>}
      {isFetching && !isLoading && <p className="text-gray-500 italic">{t('common.loading')}</p>}
      {error && <p className="text-red-500">{t('common.error')}</p>}
      {links?.length === 0 && (
        <p className="text-gray-500 italic">{t('common.noResults')}</p>
      )}
      {links && links.length > 0 ? (
        <div className="grid gap-4">
          {links.map((link) => (
            <div key={link.id} className="border rounded p-4 hover:bg-gray-50 transition-colors">
              <h2 className="text-sm font-medium">{link.title}</h2>
              <a href={link.url} target="_blank" rel="noopener noreferrer" className="text-primary-600 underline hover:text-primary-700">
                {link.url}
              </a>
            </div>
          ))}
        </div>
      ) : error ? (
        <p className="text-red-500">{t('common.error')}</p>
      ) : null}
    </div>
  )
}
