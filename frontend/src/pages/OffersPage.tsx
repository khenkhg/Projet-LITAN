import { useTranslation } from 'react-i18next'
import { useOffers } from '@/hooks/useOffers'

export default function OffersPage() {
  const { t } = useTranslation()
  const { offers, isLoading, error } = useOffers()

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">{t('offers.title')}</h1>
      {isLoading && <p className="text-gray-500 italic">{t('common.loading')}</p>}
      {error && <p className="text-red-500">{t('common.error')}</p>}
      {!isLoading && !error && (!offers || offers.length === 0) && (
        <p className="text-gray-500 italic">{t('offers.noOffers')}</p>
      )}
      {offers && offers.length > 0 && (
        <div className="grid gap-6">
          {offers.map((offer) => (
            <article key={offer.id} className="border p-5 rounded-lg shadow-sm bg-white space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xl font-semibold text-gray-900">{offer.title}</h2>
                <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-primary-50 text-primary-700">
                  {t(`offers.type.${offer.offer_type}`, offer.offer_type)}
                </span>
              </div>
              <p className="text-gray-700 text-sm">{offer.description}</p>
              <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-gray-600 pt-1">
                {offer.supervisor_name && (
                  <span>
                    <strong>{t('offers.supervisor')} :</strong> {offer.supervisor_name}
                  </span>
                )}
                {offer.team_name && (
                  <span>
                    <strong>{t('offers.team')} :</strong> {offer.team_name}
                  </span>
                )}
                {offer.duration && (
                  <span>
                    <strong>{t('offers.duration')} :</strong> {offer.duration}
                  </span>
                )}
                <span>
                  <strong>{t('offers.deadline')} :</strong> {offer.deadline}
                </span>
              </div>
              {offer.contact_email && (
                <div className="pt-2">
                  <a
                    href={`mailto:${offer.contact_email}`}
                    className="inline-block px-4 py-1.5 bg-primary-600 text-white rounded text-sm hover:bg-primary-700 transition-colors"
                  >
                    {t('offers.contactSupervisor')}
                  </a>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
