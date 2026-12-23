import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useEquipment, type Equipment } from '@/hooks/useEquipment'

function getPrimaryPhoto(item: Equipment) {
  if (!item.photos || item.photos.length === 0) return null
  return item.photos.find((p) => p.is_primary) || item.photos[0]
}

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
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {equipment.map((item) => {
            const primaryPhoto = getPrimaryPhoto(item)
            return (
              <article
                key={item.id}
                className="border rounded-lg shadow-sm bg-white overflow-hidden flex flex-col"
              >
                {primaryPhoto && (
                  <Link to={`/equipements/${item.id}`} className="block bg-gray-100">
                    <img
                      src={primaryPhoto.image}
                      alt={primaryPhoto.caption || item.name}
                      className="w-full h-48 object-cover"
                      loading="lazy"
                    />
                  </Link>
                )}
                <div className="p-5 flex-1 flex flex-col space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-xl font-semibold text-gray-900">
                      <Link
                        to={`/equipements/${item.id}`}
                        className="hover:text-primary-700 transition-colors"
                      >
                        {item.name}
                      </Link>
                    </h2>
                    <span
                      className={`shrink-0 text-xs px-2 py-0.5 rounded-full font-medium ${
                        item.is_operational
                          ? 'bg-green-100 text-green-800'
                          : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {item.is_operational ? t('equipment.operational') : t('equipment.unavailable')}
                    </span>
                  </div>
                  {item.description && (
                    <p className="text-gray-700 text-sm line-clamp-3">{item.description}</p>
                  )}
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
                        {Object.entries(item.specifications)
                          .slice(0, 3)
                          .map(([key, val]) => (
                            <li key={key}>
                              {key} : {String(val)}
                            </li>
                          ))}
                      </ul>
                    </div>
                  )}
                  <div className="pt-3 mt-auto flex items-center justify-between gap-2 border-t border-gray-100">
                    <span className="text-gray-500 text-xs">{t('equipment.bookingComingSoon')}</span>
                    <Link
                      to={`/equipements/${item.id}`}
                      className="text-sm font-medium text-primary-700 hover:underline whitespace-nowrap"
                    >
                      {t('equipment.viewDetails')}
                    </Link>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
