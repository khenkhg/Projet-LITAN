import { useTranslation } from 'react-i18next'
import { usePublications } from '@/hooks/usePublications'

export default function PublicationsPage() {
  const { t } = useTranslation()
  const { publications, isLoading, error } = usePublications()

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h1 className="text-3xl font-bold text-gray-900">{t('publications.title')}</h1>
        <a
          href="/api/publications/bibtex/?download=1"
          className="px-4 py-2 border border-primary-600 text-primary-700 rounded text-sm font-medium hover:bg-primary-50 transition-colors"
        >
          {t('publications.exportBibtex')}
        </a>
      </div>

      {isLoading && <p className="text-gray-500 italic">{t('common.loading')}</p>}
      {error && <p className="text-red-500">{t('common.error')}</p>}
      {!isLoading && !error && (!publications || publications.length === 0) && (
        <p className="text-gray-500 italic">{t('common.noResults')}</p>
      )}
      {publications && publications.length > 0 && (
        <div className="space-y-6">
          {publications.map((pub) => (
            <article key={pub.id} className="border p-5 rounded-lg shadow-sm bg-white space-y-2">
              <h2 className="text-xl font-semibold text-gray-900">{pub.title}</h2>
              {pub.authors?.length > 0 && (
                <p className="text-sm text-gray-700">
                  <strong>{t('publications.authors')} :</strong>{' '}
                  {pub.authors.map((a) => a.author_name).join(', ')}
                </p>
              )}
              {pub.team_details?.length > 0 && (
                <p className="text-sm text-gray-700">
                  <strong>{t('publications.teams')} :</strong>{' '}
                  {pub.team_details.map((tm) => tm.acronym || tm.name).join(', ')}
                </p>
              )}
              {pub.abstract && <p className="text-gray-700 text-sm">{pub.abstract}</p>}
              <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-gray-600 pt-1">
                <span>
                  <strong>{t('publications.typeLabel')} :</strong>{' '}
                  {t(`publications.type.${pub.publication_type}`, pub.publication_type)}
                </span>
                {pub.year && (
                  <span>
                    <strong>{t('publications.year')} :</strong> {pub.year}
                  </span>
                )}
                {pub.venue && (
                  <span>
                    <strong>{t('publications.venue')} :</strong> {pub.venue}
                  </span>
                )}
                {pub.doi && (
                  <span>
                    <strong>{t('publications.doi')} :</strong> {pub.doi}
                  </span>
                )}
                {pub.url && (
                  <a
                    href={pub.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary-600 hover:underline"
                  >
                    {t('publications.url')}
                  </a>
                )}
                <a
                  href={`/api/publications/${pub.id}/bibtex/?download=1`}
                  className="text-primary-600 hover:underline"
                >
                  BibTeX
                </a>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
