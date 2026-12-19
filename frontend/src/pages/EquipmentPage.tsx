import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import api from '@/services/api'
import { useAuth } from '@/hooks/useAuth'
import {
  Badge,
  EmptyState,
  ErrorBanner,
  extractApiError,
  LoadingState,
  PageHeader,
} from '@/components/ui/common'
import type { EquipmentItem, PaginatedResponse } from '@/types'

export default function EquipmentPage() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { isApproved, isDirector, isSiteAdmin } = useAuth()
  const canManage = isApproved && (isDirector || isSiteAdmin)

  const [showForm, setShowForm] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState({
    name: '',
    category: '',
    description: '',
    location: '',
    booking_url: '',
    specificationsText: '{}',
    is_operational: true,
  })

  const { data, isLoading } = useQuery<PaginatedResponse<EquipmentItem>>({
    queryKey: ['equipment'],
    queryFn: async () =>
      (await api.get<PaginatedResponse<EquipmentItem>>('/equipment/?page_size=100')).data,
  })

  const createMutation = useMutation({
    mutationFn: async () => {
      let specs: Record<string, string> = {}
      try {
        specs = JSON.parse(form.specificationsText || '{}')
      } catch {
        throw new Error(t('equipment.form.specificationsHelp'))
      }
      await api.post('/equipment/', {
        name: form.name,
        category: form.category,
        description: form.description,
        location: form.location,
        booking_url: form.booking_url || null,
        specifications: specs,
        is_operational: form.is_operational,
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['equipment'] })
      setShowForm(false)
      setForm({
        name: '',
        category: '',
        description: '',
        location: '',
        booking_url: '',
        specificationsText: '{}',
        is_operational: true,
      })
      setError('')
    },
    onError: (err) => setError(extractApiError(err, (err as Error)?.message || t('common.error'))),
  })

  const items = data?.results ?? []

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <PageHeader
        title={t('equipment.title')}
        subtitle={t('equipment.subtitle')}
        actions={
          canManage && (
            <button
              type="button"
              onClick={() => setShowForm(!showForm)}
              className="px-4 py-2 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700"
            >
              {t('equipment.addEquipment')}
            </button>
          )
        }
      />

      {showForm && (
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault()
            setError('')
            createMutation.mutate()
          }}
          className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm mb-8 space-y-4"
        >
          <h2 className="text-lg font-semibold text-gray-900">{t('equipment.addEquipment')}</h2>
          {error && <ErrorBanner message={error} />}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              placeholder={t('equipment.form.name')}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder={t('equipment.form.category')}
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder={t('equipment.form.location')}
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
            <input
              type="url"
              placeholder={t('equipment.form.bookingUrl')}
              value={form.booking_url}
              onChange={(e) => setForm({ ...form, booking_url: e.target.value })}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
          </div>
          <textarea
            rows={3}
            placeholder={t('equipment.form.description')}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
          />
          <div>
            <textarea
              rows={2}
              value={form.specificationsText}
              onChange={(e) => setForm({ ...form, specificationsText: e.target.value })}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm font-mono"
            />
            <p className="text-xs text-gray-500 mt-1">{t('equipment.form.specificationsHelp')}</p>
          </div>
          <label className="inline-flex items-center gap-2 text-sm text-gray-700">
            <input
              type="checkbox"
              checked={form.is_operational}
              onChange={(e) => setForm({ ...form, is_operational: e.target.checked })}
              className="rounded border-gray-300"
            />
            {t('equipment.form.isOperational')}
          </label>
          <div className="flex gap-2">
            <button
              type="submit"
              className="px-4 py-2 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700"
            >
              {t('common.save')}
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50"
            >
              {t('common.cancel')}
            </button>
          </div>
        </form>
      )}

      {isLoading ? (
        <LoadingState />
      ) : items.length === 0 ? (
        <EmptyState message={t('equipment.noEquipment')} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((item) => {
            const primaryPhoto = item.photos.find((p) => p.is_primary) || item.photos[0]
            return (
              <Link
                key={item.id}
                to={`/equipements/${item.slug}`}
                className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm hover:border-primary-400 hover:shadow-md transition-all flex flex-col"
              >
                {primaryPhoto ? (
                  <img
                    src={primaryPhoto.image}
                    alt={primaryPhoto.caption || item.name}
                    className="w-full h-48 object-cover"
                  />
                ) : (
                  <div className="w-full h-48 bg-gray-100 flex items-center justify-center text-gray-400 text-sm">
                    {item.category || t('equipment.title')}
                  </div>
                )}
                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    {item.category && <Badge variant="blue">{item.category}</Badge>}
                    <Badge variant={item.is_operational ? 'green' : 'red'}>
                      {item.is_operational ? t('equipment.operational') : t('equipment.unavailable')}
                    </Badge>
                  </div>
                  <h2 className="text-lg font-semibold text-gray-900 mb-1">{item.name}</h2>
                  <p className="text-sm text-gray-600 line-clamp-2 flex-1">
                    {item.description || '—'}
                  </p>
                  {item.location && (
                    <p className="text-xs text-gray-500 mt-3">
                      {t('equipment.location')} : {item.location}
                    </p>
                  )}
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
