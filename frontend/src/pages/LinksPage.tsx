import { useTranslation } from 'react-i18next'
import { useUsefulLinks } from '@/hooks/useUsefulLinks'

export default function LinksPage() {
  const { t } = useTranslation()
  const { links, isLoading, error } = useUsefulLinks()

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">{t('links.title')}</h1>
      {isLoading && <p className="text-gray-500 italic">{t('common.loading')}</p>}
      {error && <p className="text-red-500">{t('common.error')}</p>}
      {!isLoading && !error && (!links || links.length === 0) && (
        <p className="text-gray-500 italic">{t('common.noResults')}</p>
      )}
      {!isLoading && !error && links && links.length > 0 && (
        <div className="grid gap-4">
          {links.map((link) => (
            <article key={link.id} className="border rounded-lg p-4 bg-white shadow-sm hover:bg-gray-50 transition-colors space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-medium text-gray-900">{link.title}</h2>
                <div className="flex items-center gap-2">
                  {link.category && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-700">
                      {link.category}
                    </span>
                  )}
                  {link.is_internal && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-primary-50 text-primary-700">
                      {t('links.membersOnly')}
                    </span>
                  )}
                </div>
              </div>
              {link.description && <p className="text-sm text-gray-600">{link.description}</p>}
              <a
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-primary-600 underline hover:text-primary-700 break-all"
              >
                {link.url}
              </a>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
