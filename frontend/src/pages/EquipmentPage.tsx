import { useTranslation } from 'react-i18next'
import { useEquipment } from '@/hooks/useEquipment'

export default function EquipmentPage() {
  const { t } = useTranslation()
  const { equipment, isLoading, error, isFetching } = useEquipment()

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">{t('equipment.title')}</h1>
      {isLoading && <p className="text-gray-500 italic">{t('common.loading')}</p>}
      {isFetching && !isLoading && <p className="text-gray-500 italic">{t('common.loading')}</p>}
      {error && <p className="text-red-500">{t('common.error')}</p>}
      {equipment?.length === 0 && (
        <p className="text-gray-500 italic">{t('common.noResults')}</p>
      )}
      {equipment && equipment.length > 0 ? (
        <div className="grid gap-6">
          {equipment.map((item) => (
            <div key={item.id} className="border p-4 rounded-lg shadow-sm">
              <h2 className="text-xl font-semibold">{item.name}</h2>
              <p className="text-gray-700">{item.description}</p>
              <p className="text-gray-600 text-sm mt-2">
                <strong>{t('equipment.category')}:</strong> {item.category}
              </p>
              <p className="text-gray-600 text-sm mt-2">
                <strong>{t('equipment.location')}:</strong> {item.location}
              </p>
              <p className="text-gray-600 text-sm mt-2">
                <strong>{t('equipment.bookingComingSoon')}:</strong> {item.booking_url || '—'}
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