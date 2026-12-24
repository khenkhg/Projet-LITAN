import { useState, FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import axios from 'axios'
import { useAuth } from '@/hooks/useAuth'
import { UsefulLink, UsefulLinkPayload, useUsefulLinks } from '@/hooks/useUsefulLinks'

interface LinkFormState {
  title: string
  url: string
  category: string
  description: string
  is_internal: boolean
  order: string
}

const EMPTY_FORM: LinkFormState = {
  title: '',
  url: '',
  category: '',
  description: '',
  is_internal: false,
  order: '0',
}

function safeHttpUrl(raw?: string | null): string | null {
  if (!raw) return null
  try {
    const parsed = new URL(raw.trim())
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href
    }
    return null
  } catch {
    return null
  }
}

export default function LinksPage() {
  const { t } = useTranslation()
  const { isApproved, isDirector, isSiteAdmin } = useAuth()
  const {
    links,
    isLoading,
    error,
    createLink,
    isCreating,
    updateLink,
    isUpdating,
    deleteLink,
    isDeleting,
  } = useUsefulLinks()

  const canManage = isApproved && (isDirector || isSiteAdmin)

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState<LinkFormState>(EMPTY_FORM)
  const [formError, setFormError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  const isSaving = isCreating || isUpdating

  const openCreate = () => {
    setEditingId(null)
    setForm(EMPTY_FORM)
    setFormError(null)
    setFeedback(null)
    setShowForm(true)
  }

  const openEdit = (link: UsefulLink) => {
    setEditingId(link.id)
    setForm({
      title: link.title,
      url: link.url,
      category: link.category ?? '',
      description: link.description ?? '',
      is_internal: link.is_internal,
      order: String(link.order ?? 0),
    })
    setFormError(null)
    setFeedback(null)
    setShowForm(true)
  }

  const closeForm = () => {
    setShowForm(false)
    setEditingId(null)
    setForm(EMPTY_FORM)
    setFormError(null)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setFormError(null)
    setFeedback(null)

    const title = form.title.trim()
    const url = form.url.trim()
    if (!title || !url) {
      setFormError(t('links.requiredFieldsError'))
      return
    }
    if (!safeHttpUrl(url)) {
      setFormError(t('links.invalidUrlError'))
      return
    }

    const parsedOrder = Number.parseInt(form.order, 10)
    const payload: UsefulLinkPayload = {
      title,
      url,
      category: form.category.trim(),
      description: form.description.trim(),
      is_internal: form.is_internal,
      order: Number.isNaN(parsedOrder) || parsedOrder < 0 ? 0 : parsedOrder,
    }

    try {
      if (editingId !== null) {
        await updateLink({ id: editingId, payload })
        setFeedback(t('links.updateSuccess'))
      } else {
        await createLink(payload)
        setFeedback(t('links.createSuccess'))
      }
      closeForm()
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.data && typeof err.response.data === 'object') {
        const msg = Object.entries(err.response.data as Record<string, unknown>)
          .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(' ') : String(v)}`)
          .join(' · ')
        setFormError(msg || t('links.saveError'))
      } else {
        setFormError(t('links.saveError'))
      }
    }
  }

  const handleDelete = async (link: UsefulLink) => {
    if (!window.confirm(t('links.confirmDelete', { title: link.title }))) {
      return
    }
    setFeedback(null)
    setFormError(null)
    try {
      await deleteLink(link.id)
      if (editingId === link.id) {
        closeForm()
      }
      setFeedback(t('links.deleteSuccess'))
    } catch {
      setFormError(t('links.deleteError'))
    }
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h1 className="text-3xl font-bold text-gray-900">{t('links.title')}</h1>
        {canManage && !showForm && (
          <button
            type="button"
            onClick={openCreate}
            className="px-4 py-2 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 transition-colors"
          >
            {t('links.addLink')}
          </button>
        )}
      </div>

      {feedback && (
        <div role="status" className="mb-6 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          {feedback}
        </div>
      )}
      {formError && !showForm && (
        <div role="alert" className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {formError}
        </div>
      )}

      {showForm && canManage && (
        <form
          onSubmit={handleSubmit}
          className="mb-8 space-y-4 bg-white border rounded-lg p-6 shadow-sm"
        >
          <h2 className="text-lg font-semibold text-gray-900">
            {editingId !== null ? t('links.editLink') : t('links.addLink')}
          </h2>

          {formError && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {formError}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="link-title" className="block text-sm font-medium text-gray-900 mb-1">
                {t('links.titleField')} *
              </label>
              <input
                id="link-title"
                type="text"
                required
                maxLength={200}
                value={form.title}
                onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>

            <div>
              <label htmlFor="link-category" className="block text-sm font-medium text-gray-900 mb-1">
                {t('links.category')}
              </label>
              <input
                id="link-category"
                type="text"
                maxLength={100}
                value={form.category}
                onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label htmlFor="link-url" className="block text-sm font-medium text-gray-900 mb-1">
                {t('links.urlField')} *
              </label>
              <input
                id="link-url"
                type="url"
                required
                placeholder="https://"
                value={form.url}
                onChange={(e) => setForm((prev) => ({ ...prev, url: e.target.value }))}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>

            <div>
              <label htmlFor="link-order" className="block text-sm font-medium text-gray-900 mb-1">
                {t('links.orderField')}
              </label>
              <input
                id="link-order"
                type="number"
                min={0}
                value={form.order}
                onChange={(e) => setForm((prev) => ({ ...prev, order: e.target.value }))}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
          </div>

          <div>
            <label htmlFor="link-description" className="block text-sm font-medium text-gray-900 mb-1">
              {t('links.descriptionField')}
            </label>
            <textarea
              id="link-description"
              rows={2}
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>

          <label htmlFor="link-internal" className="flex items-center gap-2 text-sm text-gray-900">
            <input
              id="link-internal"
              type="checkbox"
              checked={form.is_internal}
              onChange={(e) => setForm((prev) => ({ ...prev, is_internal: e.target.checked }))}
              className="h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
            />
            {t('links.internalLabel')}
          </label>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={closeForm}
              className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 disabled:opacity-50"
            >
              {isSaving ? t('common.loading') : t('common.save')}
            </button>
          </div>
        </form>
      )}

      {isLoading && <p className="text-gray-500 italic">{t('common.loading')}</p>}
      {error && <p className="text-red-500">{t('common.error')}</p>}
      {!isLoading && !error && (!links || links.length === 0) && (
        <p className="text-gray-500 italic">{t('common.noResults')}</p>
      )}
      {!isLoading && !error && links && links.length > 0 && (
        <div className="grid gap-4">
          {links.map((link) => {
            const safeUrl = safeHttpUrl(link.url)
            return (
              <article key={link.id} className="border rounded-lg p-4 bg-white shadow-sm hover:bg-gray-50 transition-colors space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-medium text-gray-900">{link.title}</h2>
                  <div className="flex flex-wrap items-center gap-2">
                    {link.category && (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-700">
                        {link.category}
                      </span>
                    )}
                    {link.is_internal && (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-primary-50 text-primary-700">
                        {t('links.membersOnly')}
                      </span>
                    )}
                    {canManage && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEdit(link)}
                          className="px-2.5 py-1 border border-gray-300 text-gray-700 rounded text-xs font-medium hover:bg-gray-100"
                        >
                          {t('common.edit')}
                        </button>
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => handleDelete(link)}
                          className="px-2.5 py-1 border border-red-300 text-red-700 rounded text-xs font-medium hover:bg-red-50 disabled:opacity-50"
                        >
                          {t('common.delete')}
                        </button>
                      </>
                    )}
                  </div>
                </div>
                {link.description && <p className="text-sm text-gray-600">{link.description}</p>}
                {safeUrl ? (
                  <a
                    href={safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-primary-600 underline hover:text-primary-700 break-all"
                  >
                    {link.url}
                  </a>
                ) : (
                  <span className="text-sm text-gray-500 break-all">{link.url}</span>
                )}
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
