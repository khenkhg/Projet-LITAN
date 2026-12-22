import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useEquipmentItem } from '@/hooks/useEquipment'

export default function EquipmentDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { t } = useTranslation()
  const { data: item, isLoading, error } = useEquipmentItem(id)

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="mb-6">
        <Link
          to="/equipements"
          className="inline-flex items-center text-sm font-medium text-primary-700 hover:underline"
        >
          ← {t('equipment.backToList')}
        </Link>
      </div>

      {isLoading && <p className="text-gray-500 italic">{t('common.loading')}</p>}
      {error && <p className="text-red-500">{t('common.error')}</p>}

      {!isLoading && !error && item && (
        <article className="bg-white border rounded-lg shadow-sm p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">{item.name}</h1>
              {item.category && (
                <p className="text-sm text-gray-600 mt-1">
                  <strong>{t('equipment.category')} :</strong> {item.category}
                </p>
              )}
              {item.location && (
                <p className="text-sm text-gray-600 mt-0.5">
                  <strong>{t('equipment.location')} :</strong> {item.location}
                </p>
              )}
            </div>
            <span
              className={`text-xs px-3 py-1 rounded-full font-medium ${
                item.is_operational
                  ? 'bg-green-100 text-green-800'
                  : 'bg-red-100 text-red-800'
              }`}
            >
              {item.is_operational ? t('equipment.operational') : t('equipment.unavailable')}
            </span>
          </div>

          {item.description && (
            <section className="space-y-2">
              <p className="text-gray-700 whitespace-pre-line leading-relaxed">
                {item.description}
              </p>
            </section>
          )}

          {item.photos && item.photos.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-xl font-semibold text-gray-900">{t('equipment.photos')}</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {item.photos.map((photo) => (
                  <figure
                    key={photo.id}
                    className="border rounded-lg overflow-hidden bg-gray-50"
                  >
                    <img
                      src={photo.image}
                      alt={photo.caption || item.name}
                      className="w-full h-64 object-cover"
                    />
                    {photo.caption && (
                      <figcaption className="px-3 py-2 text-xs text-gray-600">
                        {photo.caption}
                      </figcaption>
                    )}
                  </figure>
                ))}
              </div>
            </section>
          )}

          {item.specifications && Object.keys(item.specifications).length > 0 && (
            <section className="space-y-3">
              <h2 className="text-xl font-semibold text-gray-900">
                {t('equipment.specifications')}
              </h2>
              <div className="overflow-x-auto border rounded-lg">
                <table className="min-w-full divide-y divide-gray-200 text-sm">
                  <tbody className="divide-y divide-gray-100 bg-white">
                    {Object.entries(item.specifications).map(([key, val]) => (
                      <tr key={key}>
                        <th
                          scope="row"
                          className="px-4 py-2.5 text-left font-medium text-gray-700 bg-gray-50 w-1/3"
                        >
                          {key}
                        </th>
                        <td className="px-4 py-2.5 text-gray-900">{String(val)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <div className="pt-4 border-t border-gray-100">
            <p className="text-sm text-gray-500">{t('equipment.bookingComingSoon')}</p>
          </div>
        </article>
      )}
    </div>
  )
}
