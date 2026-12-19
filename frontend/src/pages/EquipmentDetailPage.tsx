import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import api from '@/services/api'
import { useAuth } from '@/hooks/useAuth'
import {
  Badge,
  ErrorBanner,
  extractApiError,
  LoadingState,
  PageHeader,
} from '@/components/ui/common'
import type { EquipmentItem } from '@/types'

export default function EquipmentDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { isApproved, isDirector, isSiteAdmin } = useAuth()
  const canManage = isApproved && (isDirector || isSiteAdmin)

  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [caption, setCaption] = useState('')
  const [isPrimary, setIsPrimary] = useState(false)
  const [error, setError] = useState('')

  const { data: item, isLoading, isError } = useQuery<EquipmentItem>({
    queryKey: ['equipment', slug],
    queryFn: async () => (await api.get<EquipmentItem>(`/equipment/${slug}/`)).data,
    enabled: Boolean(slug),
  })

  const uploadPhotoMutation = useMutation({
    mutationFn: async () => {
      if (!photoFile) return
      const fd = new FormData()
      fd.append('image', photoFile)
      fd.append('caption', caption)
      fd.append('is_primary', String(isPrimary))
      await api.post(`/equipment/${slug}/photos/`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['equipment', slug] })
      queryClient.invalidateQueries({ queryKey: ['equipment'] })
      setPhotoFile(null)
      setCaption('')
      setIsPrimary(false)
      setError('')
    },
    onError: (err) => setError(extractApiError(err, t('common.error'))),
  })

  const deletePhotoMutation = useMutation({
    mutationFn: async (photoId: number) => api.delete(`/equipment/${slug}/photos/${photoId}/`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['equipment', slug] }),
  })

  const deleteEquipmentMutation = useMutation({
    mutationFn: async () => api.delete(`/equipment/${slug}/`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['equipment'] })
      navigate('/equipements')
    },
  })

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12">
        <LoadingState />
      </div>
    )
  }

  if (isError || !item) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12">
        <ErrorBanner message={t('common.notFound')} />
        <Link to="/equipements" className="text-primary-600 hover:underline text-sm">
          {t('common.back')}
        </Link>
      </div>
    )
  }

  const specEntries = Object.entries(item.specifications || {})

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div>
        <Link to="/equipements" className="text-sm text-primary-600 hover:underline inline-block mb-4">
          ← {t('equipment.title')}
        </Link>
        <PageHeader
          title={item.name}
          subtitle={item.location ? `${t('equipment.location')} : ${item.location}` : undefined}
          actions={
            <>
              {item.booking_url ? (
                <a
                  href={item.booking_url}
                  target="_blank"
                  rel="noreferrer"
                  className="px-4 py-2 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700"
                >
                  {t('equipment.openBooking')}
                </a>
              ) : (
                <button
                  type="button"
                  disabled
                  className="px-4 py-2 bg-gray-100 text-gray-500 text-sm font-medium rounded-lg cursor-not-allowed"
                >
                  {t('equipment.bookingComingSoon')}
                </button>
              )}
              {canManage && (
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(t('equipment.deleteConfirm'))) {
                      deleteEquipmentMutation.mutate()
                    }
                  }}
                  className="px-4 py-2 border border-red-200 text-red-700 text-sm font-medium rounded-lg hover:bg-red-50"
                >
                  {t('common.delete')}
                </button>
              )}
            </>
          }
        />
        <div className="flex flex-wrap gap-2">
          {item.category && <Badge variant="blue">{item.category}</Badge>}
          <Badge variant={item.is_operational ? 'green' : 'red'}>
            {item.is_operational ? t('equipment.operational') : t('equipment.unavailable')}
          </Badge>
        </div>
      </div>

      {/* Photo gallery */}
      {item.photos.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {item.photos.map((photo) => (
            <figure
              key={photo.id}
              className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm relative"
            >
              <img
                src={photo.image}
                alt={photo.caption || item.name}
                className="w-full h-64 object-cover"
              />
              {(photo.caption || canManage) && (
                <figcaption className="px-4 py-2 text-xs text-gray-600 flex items-center justify-between gap-2">
                  <span>{photo.caption || ''}</span>
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => deletePhotoMutation.mutate(photo.id)}
                      className="text-red-600 hover:underline"
                    >
                      {t('common.delete')}
                    </button>
                  )}
                </figcaption>
              )}
            </figure>
          ))}
        </div>
      )}

      {/* Admin photo upload */}
      {canManage && (
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault()
            uploadPhotoMutation.mutate()
          }}
          className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm space-y-3"
        >
          <h2 className="font-semibold text-gray-900">{t('equipment.addPhoto')}</h2>
          {error && <ErrorBanner message={error} />}
          <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
            <input
              type="file"
              required
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
              className="text-sm"
            />
            <input
              type="text"
              placeholder={t('equipment.photoCaption')}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              className="flex-1 rounded-lg border border-gray-300 px-3 py-1.5 text-sm"
            />
            <label className="inline-flex items-center gap-1.5 text-xs text-gray-700">
              <input
                type="checkbox"
                checked={isPrimary}
                onChange={(e) => setIsPrimary(e.target.checked)}
              />
              {t('equipment.primaryPhoto')}
            </label>
            <button
              type="submit"
              disabled={!photoFile || uploadPhotoMutation.isPending}
              className="px-4 py-1.5 bg-primary-600 text-white text-sm rounded-lg hover:bg-primary-700 disabled:opacity-50"
            >
              {t('common.save')}
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900 mb-3">
            {t('equipment.form.description')}
          </h2>
          <p className="text-gray-700 whitespace-pre-line leading-relaxed">
            {item.description || '—'}
          </p>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900 mb-3">
            {t('equipment.specifications')}
          </h2>
          {specEntries.length === 0 ? (
            <p className="text-sm text-gray-500">{t('equipment.noSpecs')}</p>
          ) : (
            <dl className="divide-y divide-gray-100 text-sm">
              {specEntries.map(([key, val]) => (
                <div key={key} className="py-2 flex justify-between gap-3">
                  <dt className="font-medium text-gray-600">{key}</dt>
                  <dd className="text-gray-900 text-right">{String(val)}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </div>
    </div>
  )
}
