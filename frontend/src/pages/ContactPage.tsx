import { useTranslation } from 'react-i18next'
import { useLabSettings } from '@/hooks/useLabSettings'

export default function ContactPage() {
  const { t } = useTranslation()
  const { settings, isLoading, error } = useLabSettings()

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="text-3xl font-bold text-gray-900 mb-4">{t('contact.title')}</h1>
      <p className="text-gray-600 mb-8">{t('contact.description')}</p>

      {isLoading && <p className="text-gray-500 italic">{t('common.loading')}</p>}
      {error && <p className="text-red-500">{t('common.error')}</p>}

      {!isLoading && !error && settings && (
        <div className="space-y-6">
          <div className="bg-white border rounded-lg p-6 shadow-sm space-y-3">
            {settings.contact_email && (
              <p className="text-gray-800">
                <strong>{t('contact.email')} :</strong>{' '}
                <a
                  href={`mailto:${settings.contact_email}`}
                  className="text-primary-600 hover:underline"
                >
                  {settings.contact_email}
                </a>
              </p>
            )}
            {settings.contact_phone && (
              <p className="text-gray-800">
                <strong>{t('contact.phone')} :</strong>{' '}
                <a
                  href={`tel:${settings.contact_phone}`}
                  className="text-primary-600 hover:underline"
                >
                  {settings.contact_phone}
                </a>
              </p>
            )}
            {settings.address && (
              <p className="text-gray-800 whitespace-pre-line">
                <strong>{t('contact.address')} :</strong> {settings.address}
              </p>
            )}
          </div>

          {settings.map_embed_url && (
            <div className="border rounded-lg overflow-hidden shadow-sm">
              <iframe
                title={t('contact.mapTitle')}
                src={settings.map_embed_url}
                className="w-full h-80 border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          )}
        </div>
      )}
    </div>
  )
}
