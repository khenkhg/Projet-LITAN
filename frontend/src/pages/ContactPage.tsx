import { useState, FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import axios from 'axios'
import { useAuth } from '@/hooks/useAuth'
import { useLabSettings } from '@/hooks/useLabSettings'

function safeHttpsUrl(raw?: string | null): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (!trimmed) return null
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol === 'https:' && parsed.hostname) {
      return parsed.href
    }
    return null
  } catch {
    return null
  }
}

function extractApiError(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err) && err.response?.data && typeof err.response.data === 'object') {
    const msg = Object.entries(err.response.data as Record<string, unknown>)
      .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(' ') : String(v)}`)
      .join(' · ')
    return msg || fallback
  }
  return fallback
}

export default function ContactPage() {
  const { t } = useTranslation()
  const { isApproved, isDirector, isSiteAdmin } = useAuth()
  const { settings, isLoading, error, updateLabSettings, isUpdating } = useLabSettings()

  const canManage = isApproved && (isDirector || isSiteAdmin)

  const [isEditing, setIsEditing] = useState(false)
  const [contactEmail, setContactEmail] = useState('')
  const [contactPhone, setContactPhone] = useState('')
  const [address, setAddress] = useState('')
  const [mapEmbedUrl, setMapEmbedUrl] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  const openEdit = () => {
    setContactEmail(settings?.contact_email ?? '')
    setContactPhone(settings?.contact_phone ?? '')
    setAddress(settings?.address ?? '')
    setMapEmbedUrl(settings?.map_embed_url ?? '')
    setFormError(null)
    setFeedback(null)
    setIsEditing(true)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setFormError(null)
    setFeedback(null)

    const trimmedMap = mapEmbedUrl.trim()
    if (trimmedMap && !safeHttpsUrl(trimmedMap)) {
      setFormError(t('contact.invalidMapUrl'))
      return
    }

    try {
      // Send only contact fields so lab name & presentation are preserved
      await updateLabSettings({
        contact_email: contactEmail.trim(),
        contact_phone: contactPhone.trim(),
        address: address.trim(),
        map_embed_url: trimmedMap,
      })
      setIsEditing(false)
      setFeedback(t('contact.saveSuccess'))
    } catch (err) {
      setFormError(extractApiError(err, t('contact.saveError')))
    }
  }

  const safeMapUrl = safeHttpsUrl(settings?.map_embed_url)

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <h1 className="text-3xl font-bold text-gray-900">{t('contact.title')}</h1>
        {canManage && !isEditing && !isLoading && (
          <button
            type="button"
            onClick={openEdit}
            className="px-4 py-2 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 transition-colors"
          >
            {t('contact.editButton')}
          </button>
        )}
      </div>
      <p className="text-gray-600 mb-8">{t('contact.description')}</p>

      {feedback && (
        <div role="status" className="mb-6 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          {feedback}
        </div>
      )}

      {isEditing && canManage && (
        <form onSubmit={handleSubmit} className="mb-8 space-y-4 bg-white border rounded-lg p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">{t('contact.editButton')}</h2>

          {formError && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {formError}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="contact-email" className="block text-sm font-medium text-gray-900 mb-1">
                {t('contact.email')}
              </label>
              <input
                id="contact-email"
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>

            <div>
              <label htmlFor="contact-phone" className="block text-sm font-medium text-gray-900 mb-1">
                {t('contact.phone')}
              </label>
              <input
                id="contact-phone"
                type="text"
                maxLength={30}
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
          </div>

          <div>
            <label htmlFor="contact-address" className="block text-sm font-medium text-gray-900 mb-1">
              {t('contact.address')}
            </label>
            <textarea
              id="contact-address"
              rows={3}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>

          <div>
            <label htmlFor="contact-map" className="block text-sm font-medium text-gray-900 mb-1">
              {t('contact.mapUrlField')}
            </label>
            <input
              id="contact-map"
              type="url"
              placeholder="https://"
              value={mapEmbedUrl}
              onChange={(e) => setMapEmbedUrl(e.target.value)}
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
            <p className="text-xs text-gray-500 mt-1">{t('contact.mapUrlHint')}</p>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setIsEditing(false)
                setFormError(null)
              }}
              className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={isUpdating}
              className="px-5 py-2 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 disabled:opacity-50"
            >
              {isUpdating ? t('common.loading') : t('common.save')}
            </button>
          </div>
        </form>
      )}

      {isLoading && <p className="text-gray-500 italic">{t('common.loading')}</p>}
      {error && <p className="text-red-500">{t('common.error')}</p>}

      {!isLoading && !error && settings && (
        <div className="space-y-6">
          <div className="bg-white border rounded-lg p-6 shadow-sm space-y-3">
            {settings.contact_email && (
              <p className="text-gray-800">
                <strong>{t('contact.email')} :</strong>{' '}
                <a
                  href={`mailto:${settings.contact_email}`}
                  className="text-primary-600 hover:underline"
                >
                  {settings.contact_email}
                </a>
              </p>
            )}
            {settings.contact_phone && (
              <p className="text-gray-800">
                <strong>{t('contact.phone')} :</strong>{' '}
                <a
                  href={`tel:${settings.contact_phone}`}
                  className="text-primary-600 hover:underline"
                >
                  {settings.contact_phone}
                </a>
              </p>
            )}
            {settings.address && (
              <p className="text-gray-800 whitespace-pre-line">
                <strong>{t('contact.address')} :</strong> {settings.address}
              </p>
            )}
          </div>

          {safeMapUrl && (
            <div className="border rounded-lg overflow-hidden shadow-sm">
              <iframe
                title={t('contact.mapTitle')}
                src={safeMapUrl}
                className="w-full h-80 border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          )}
        </div>
      )}
    </div>
  )
}
