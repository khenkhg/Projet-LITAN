import { useState, FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import axios from 'axios'
import { useAuth } from '@/hooks/useAuth'
import { useLabSettings } from '@/hooks/useLabSettings'

function extractApiError(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err) && err.response?.data && typeof err.response.data === 'object') {
    const msg = Object.entries(err.response.data as Record<string, unknown>)
      .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(' ') : String(v)}`)
      .join(' · ')
    return msg || fallback
  }
  return fallback
}

export default function LaboratoryPage() {
  const { t } = useTranslation()
  const { isApproved, isDirector, isSiteAdmin } = useAuth()
  const { settings, isLoading, error, updateLabSettings, isUpdating } = useLabSettings()

  const canManage = isApproved && (isDirector || isSiteAdmin)

  const [isEditing, setIsEditing] = useState(false)
  const [name, setName] = useState('')
  const [presentation, setPresentation] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  const openEdit = () => {
    setName(settings?.name ?? '')
    setPresentation(settings?.presentation ?? '')
    setFormError(null)
    setFeedback(null)
    setIsEditing(true)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setFormError(null)
    setFeedback(null)

    const trimmedName = name.trim()
    if (!trimmedName) {
      setFormError(t('laboratory.nameRequired'))
      return
    }

    try {
      // Send only presentation fields so contact info & map URL are preserved
      await updateLabSettings({
        name: trimmedName,
        presentation: presentation.trim(),
      })
      setIsEditing(false)
      setFeedback(t('laboratory.saveSuccess'))
    } catch (err) {
      setFormError(extractApiError(err, t('laboratory.saveError')))
    }
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h1 className="text-3xl font-bold text-gray-900">
          {settings?.name || t('laboratory.title')}
        </h1>
        {canManage && !isEditing && !isLoading && (
          <button
            type="button"
            onClick={openEdit}
            className="px-4 py-2 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 transition-colors"
          >
            {t('laboratory.editButton')}
          </button>
        )}
      </div>

      {feedback && (
        <div role="status" className="mb-6 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          {feedback}
        </div>
      )}

      {isEditing && canManage && (
        <form onSubmit={handleSubmit} className="mb-8 space-y-4 bg-white border rounded-lg p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">{t('laboratory.editButton')}</h2>

          {formError && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {formError}
            </div>
          )}

          <div>
            <label htmlFor="lab-name" className="block text-sm font-medium text-gray-900 mb-1">
              {t('laboratory.nameField')} *
            </label>
            <input
              id="lab-name"
              type="text"
              required
              maxLength={200}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>

          <div>
            <label htmlFor="lab-presentation" className="block text-sm font-medium text-gray-900 mb-1">
              {t('laboratory.presentationField')}
            </label>
            <textarea
              id="lab-presentation"
              rows={8}
              value={presentation}
              onChange={(e) => setPresentation(e.target.value)}
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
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
      {!isLoading && !error && (
        settings?.presentation ? (
          <div className="prose max-w-none text-gray-700 whitespace-pre-line leading-relaxed">
            {settings.presentation}
          </div>
        ) : (
          <p className="text-gray-500 italic">{t('laboratory.noPresentation')}</p>
        )
      )}
    </div>
  )
}
