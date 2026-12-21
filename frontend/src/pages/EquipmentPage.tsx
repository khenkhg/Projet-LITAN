import { useTranslation } from 'react-i18next'
import { useEquipment } from '@/hooks/useEquipment'

export default function EquipmentPage() {
  const { t } = useTranslation()
  const { equipment, isLoading, error } = useEquipment()

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">{t('equipment.title')}</h1>
      {isLoading && <p className="text-gray-500 italic">{t('common.loading')}</p>}
      {error && <p className="text-red-500">{t('common.error')}</p>}
      {!isLoading && !error && (!equipment || equipment.length === 0) && (
        <p className="text-gray-500 italic">{t('common.noResults')}</p>
      )}
      {equipment && equipment.length > 0 && (
        <div className="grid gap-6 md:grid-cols-2">
          {equipment.map((item) => (
            <article key={item.id} className="border p-5 rounded-lg shadow-sm bg-white space-y-2">
              <h2 className="text-xl font-semibold text-gray-900">{item.name}</h2>
              {item.description && <p className="text-gray-700 text-sm">{item.description}</p>}
              {item.category && (
                <p className="text-gray-600 text-sm">
                  <strong>{t('equipment.category')} :</strong> {item.category}
                </p>
              )}
              {item.location && (
                <p className="text-gray-600 text-sm">
                  <strong>{t('equipment.location')} :</strong> {item.location}
                </p>
              )}
              {item.specifications && Object.keys(item.specifications).length > 0 && (
                <div className="text-sm text-gray-700 pt-1">
                  <strong>{t('equipment.specifications')} :</strong>
                  <ul className="list-disc list-inside mt-1 space-y-0.5">
                    {Object.entries(item.specifications).map(([key, val]) => (
                      <li key={key}>
                        {key} : {String(val)}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <p className="text-gray-500 text-xs pt-1">{t('equipment.bookingComingSoon')}</p>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
