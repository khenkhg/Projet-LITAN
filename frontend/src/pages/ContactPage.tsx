import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import api from '@/services/api'
import { LoadingState, PageHeader } from '@/components/ui/common'
import type { LabSettings } from '@/types'

export default function ContactPage() {
  const { t } = useTranslation()

  const { data: settings, isLoading } = useQuery<LabSettings>({
    queryKey: ['lab-settings'],
    queryFn: async () => (await api.get<LabSettings>('/lab-settings/')).data,
  })

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12">
        <LoadingState />
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <PageHeader title={t('contact.title')} subtitle={t('contact.subtitle')} />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-2">
            {t('contact.email')}
          </h2>
          {settings?.contact_email ? (
            <a
              href={`mailto:${settings.contact_email}`}
              className="text-primary-600 font-medium hover:underline break-all"
            >
              {settings.contact_email}
            </a>
          ) : (
            <p className="text-gray-400">{t('contact.notProvided')}</p>
          )}
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-2">
            {t('contact.phone')}
          </h2>
          <p className="text-gray-900 font-medium">
            {settings?.contact_phone || t('contact.notProvided')}
          </p>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-2">
            {t('contact.address')}
          </h2>
          <p className="text-gray-900 whitespace-pre-line">
            {settings?.address || t('footer.address')}
          </p>
        </div>
      </div>

      {settings?.map_embed_url && settings.map_embed_url.startsWith('https://') && (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
          <iframe
            title={t('contact.address')}
            src={settings.map_embed_url}
            className="w-full h-80 border-0"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
      )}
    </div>
  )
}
