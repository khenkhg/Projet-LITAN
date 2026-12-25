import { useState, FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import axios from 'axios'
import { useAuth } from '@/hooks/useAuth'
import { useEquipment, type Equipment, type EquipmentPayload } from '@/hooks/useEquipment'

function getPrimaryPhoto(item: Equipment) {
  if (!item.photos || item.photos.length === 0) return null
  return item.photos.find((p) => p.is_primary) || item.photos[0]
}

interface EquipmentFormState {
  name: string
  category: string
  description: string
  location: string
  booking_url: string
  is_operational: boolean
  specs_text: string
}

const EMPTY_FORM: EquipmentFormState = {
  name: '',
  category: '',
  description: '',
  location: '',
  booking_url: '',
  is_operational: true,
  specs_text: '',
}

function parseSpecs(raw: string): Record<string, string> {
  const result: Record<string, string> = {}
  for (const line of raw.split('\n')) {
    const idx = line.indexOf(':')
    if (idx === -1) continue
    const key = line.slice(0, idx).trim()
    const val = line.slice(idx + 1).trim()
    if (key) result[key] = val
  }
  return result
}

function safeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

export default function EquipmentPage() {
  const { t } = useTranslation()
  const { isApproved, isDirector, isSiteAdmin } = useAuth()
  const { equipment, isLoading, error, addEquipment, isCreating } = useEquipment()

  const canManage = isApproved && (isDirector || isSiteAdmin)

  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState<EquipmentFormState>(EMPTY_FORM)
  const [formError, setFormError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setFormError(null)
    setFeedback(null)

    const name = form.name.trim()
    if (!name) {
      setFormError(t('equipment.nameRequired'))
      return
    }
    const bookingUrl = form.booking_url.trim()
    if (bookingUrl && !safeHttpUrl(bookingUrl)) {
      setFormError(t('equipment.invalidBookingUrl'))
      return
    }

    const payload: EquipmentPayload = {
      name,
      category: form.category.trim(),
      description: form.description.trim(),
      location: form.location.trim(),
      booking_url: bookingUrl || null,
      is_operational: form.is_operational,
      specifications: parseSpecs(form.specs_text),
    }

    try {
      await addEquipment(payload)
      setForm(EMPTY_FORM)
      setShowForm(false)
      setFeedback(t('equipment.createSuccess'))
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.data && typeof err.response.data === 'object') {
        const msg = Object.entries(err.response.data as Record<string, unknown>)
          .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(' ') : String(v)}`)
          .join(' · ')
        setFormError(msg || t('equipment.saveError'))
      } else {
        setFormError(t('equipment.saveError'))
      }
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h1 className="text-3xl font-bold text-gray-900">{t('equipment.title')}</h1>
        {canManage && !showForm && (
          <button
            type="button"
            onClick={() => {
              setForm(EMPTY_FORM)
              setFormError(null)
              setFeedback(null)
              setShowForm(true)
            }}
            className="px-4 py-2 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 transition-colors"
          >
            {t('equipment.addEquipment')}
          </button>
        )}
      </div>

      {feedback && (
        <div role="status" className="mb-6 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          {feedback}
        </div>
      )}

      {showForm && canManage && (
        <form onSubmit={handleSubmit} className="mb-8 space-y-4 bg-white border rounded-lg p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">{t('equipment.addEquipment')}</h2>

          {formError && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {formError}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="eq-name" className="block text-sm font-medium text-gray-900 mb-1">
                {t('equipment.nameField')} *
              </label>
              <input
                id="eq-name"
                type="text"
                required
                maxLength={200}
                value={form.name}
                onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>

            <div>
              <label htmlFor="eq-category" className="block text-sm font-medium text-gray-900 mb-1">
                {t('equipment.category')}
              </label>
              <input
                id="eq-category"
                type="text"
                maxLength={100}
                value={form.category}
                onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="eq-location" className="block text-sm font-medium text-gray-900 mb-1">
                {t('equipment.location')}
              </label>
              <input
                id="eq-location"
                type="text"
                maxLength={100}
                value={form.location}
                onChange={(e) => setForm((prev) => ({ ...prev, location: e.target.value }))}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>

            <div>
              <label htmlFor="eq-booking-url" className="block text-sm font-medium text-gray-900 mb-1">
                {t('equipment.bookingUrlField')}
              </label>
              <input
                id="eq-booking-url"
                type="url"
                placeholder="https://"
                value={form.booking_url}
                onChange={(e) => setForm((prev) => ({ ...prev, booking_url: e.target.value }))}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
          </div>

          <div>
            <label htmlFor="eq-description" className="block text-sm font-medium text-gray-900 mb-1">
              {t('equipment.descriptionField')}
            </label>
            <textarea
              id="eq-description"
              rows={3}
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>

          <div>
            <label htmlFor="eq-specs" className="block text-sm font-medium text-gray-900 mb-1">
              {t('equipment.specifications')}
            </label>
            <textarea
              id="eq-specs"
              rows={3}
              placeholder={t('equipment.specsHint')}
              value={form.specs_text}
              onChange={(e) => setForm((prev) => ({ ...prev, specs_text: e.target.value }))}
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
            <p className="text-xs text-gray-500 mt-1">{t('equipment.specsHint')}</p>
          </div>

          <label htmlFor="eq-operational" className="flex items-center gap-2 text-sm text-gray-900">
            <input
              id="eq-operational"
              type="checkbox"
              checked={form.is_operational}
              onChange={(e) => setForm((prev) => ({ ...prev, is_operational: e.target.checked }))}
              className="h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
            />
            {t('equipment.operational')}
          </label>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={isCreating}
              className="px-5 py-2 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 disabled:opacity-50"
            >
              {isCreating ? t('common.loading') : t('common.save')}
            </button>
          </div>
        </form>
      )}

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
