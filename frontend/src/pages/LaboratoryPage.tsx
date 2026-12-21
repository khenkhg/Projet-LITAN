import { useTranslation } from 'react-i18next'
import { useLabSettings } from '@/hooks/useLabSettings'

export default function LaboratoryPage() {
  const { t } = useTranslation()
  const { settings, isLoading, error } = useLabSettings()

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">
        {settings?.name || t('laboratory.title')}
      </h1>
      {isLoading && <p className="text-gray-500 italic">{t('common.loading')}</p>}
      {error && <p className="text-red-500">{t('common.error')}</p>}
      {!isLoading && !error && (
        settings?.presentation ? (
          <div className="prose max-w-none text-gray-700 whitespace-pre-line leading-relaxed">
            {settings.presentation}
          </div>
        ) : (
          <p className="text-gray-500 italic">{t('laboratory.noPresentation')}</p>
        )
      )}
    </div>
  )
}
