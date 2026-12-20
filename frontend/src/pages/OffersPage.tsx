import { useTranslation } from 'react-i18next'
import { useOffers } from '@/hooks/useOffers'

export default function OffersPage() {
  const { t } = useTranslation()
  const { offers, isLoading, error, isFetching } = useOffers()

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">{t('offers.title')}</h1>
      {isLoading && <p className="text-gray-500 italic">{t('common.loading')}</p>}
      {isFetching && !isLoading && <p className="text-gray-500 italic">{t('common.loading')}</p>}
      {error && <p className="text-red-500">{t('common.error')}</p>}
      {offers?.length === 0 && (
        <p className="text-gray-500 italic">{t('common.noResults')}</p>
      )}
      {offers && offers.length > 0 ? (
        <div className="grid gap-6">
          {offers.map((offer) => (
            <div key={offer.id} className="border p-4 rounded-lg shadow-sm">
              <h2 className="text-xl font-semibold">{offer.title}</h2>
              <p className="text-gray-700 mb-2">{offer.description}</p>
              <p className="text-gray-600 text-sm">
                <strong>{t('offers.type')}:</strong> {offer.offer_type}
              </p>
              <p className="text-gray-600 text-sm">
                <strong>{t('offers.supervisor')}:</strong> {offer.supervisor}
              </p>
              <p className="text-gray-600 text-sm">
                <strong>{t('offers.deadline')}:</strong> {offer.deadline}
              </p>
              <p className="text-gray-600 text-sm">
                <strong>{t('offers.duration')}:</strong> {offer.duration}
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