import { useState, FormEvent, ChangeEvent } from 'react'
import { useTranslation } from 'react-i18next'
import axios from 'axios'
import { useAuth } from '@/hooks/useAuth'
import { useTeams } from '@/hooks/useTeams'
import { NewsItem, useNews } from '@/hooks/useNews'

interface NewsFormState {
  title: string
  summary: string
  content: string
  team: string
  is_published: boolean
}

function makeEmptyForm(defaultTeamId: string): NewsFormState {
  return {
    title: '',
    summary: '',
    content: '',
    team: defaultTeamId,
    is_published: true,
  }
}

export default function NewsPage() {
  const { t, i18n } = useTranslation()
  const { user, isApproved, isDirector, isSiteAdmin } = useAuth()
  const { teams } = useTeams()
  const {
    news,
    isLoading,
    error,
    createNews,
    isCreating,
    updateNews,
    isUpdating,
    deleteNews,
    isDeleting,
  } = useNews()

  const isDirOrAdmin = isApproved && (isDirector || isSiteAdmin)
  const ledTeams =
    isApproved && user.id
      ? (teams ?? []).filter((tm) => tm.leader?.id === user.id)
      : []
  const allowedTeams = isDirOrAdmin ? (teams ?? []) : ledTeams
  const canCreate = isDirOrAdmin || ledTeams.length > 0

  const canEditItem = (item: NewsItem) => {
    if (!isApproved) return false
    if (isDirOrAdmin) return true
    if (item.team === null) return false
    return ledTeams.some((tm) => tm.id === item.team)
  }

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState<NewsFormState>(() => makeEmptyForm(''))
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  const isSaving = isCreating || isUpdating

  const openCreate = () => {
    setEditingId(null)
    const defaultTeam = isDirOrAdmin ? '' : ledTeams[0] ? String(ledTeams[0].id) : ''
    setForm(makeEmptyForm(defaultTeam))
    setImageFile(null)
    setFormError(null)
    setFeedback(null)
    setShowForm(true)
  }

  const openEdit = (item: NewsItem) => {
    setEditingId(item.id)
    setForm({
      title: item.title,
      summary: item.summary ?? '',
      content: item.content ?? '',
      team: item.team !== null ? String(item.team) : '',
      is_published: item.is_published,
    })
    setImageFile(null)
    setFormError(null)
    setFeedback(null)
    setShowForm(true)
  }

  const closeForm = () => {
    setShowForm(false)
    setEditingId(null)
    setImageFile(null)
    setFormError(null)
  }

  const handleImageChange = (e: ChangeEvent<HTMLInputElement>) => {
    setFormError(null)
    setImageFile(e.target.files?.[0] ?? null)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setFormError(null)
    setFeedback(null)

    const title = form.title.trim()
    const content = form.content.trim()
    if (!title || !content) {
      setFormError(t('news.requiredFieldsError'))
      return
    }

    const teamValue = form.team ? Number(form.team) : null
    if (!isDirOrAdmin && teamValue === null) {
      setFormError(t('news.teamRequiredError'))
      return
    }

    try {
      const payload = {
        title,
        summary: form.summary.trim(),
        content,
        team: teamValue,
        is_published: form.is_published,
        ...(imageFile ? { image: imageFile } : {}),
      }

      if (editingId !== null) {
        await updateNews({ id: editingId, payload })
        setFeedback(t('news.updateSuccess'))
      } else {
        await createNews(payload)
        setFeedback(t('news.createSuccess'))
      }
      closeForm()
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.data && typeof err.response.data === 'object') {
        const msg = Object.entries(err.response.data as Record<string, unknown>)
          .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(' ') : String(v)}`)
          .join(' · ')
        setFormError(msg || t('news.saveError'))
      } else {
        setFormError(t('news.saveError'))
      }
    }
  }

  const handleDelete = async (item: NewsItem) => {
    if (!window.confirm(t('news.confirmDelete', { title: item.title }))) {
      return
    }
    setFeedback(null)
    setFormError(null)
    try {
      await deleteNews(item.id)
      if (editingId === item.id) {
        closeForm()
      }
      setFeedback(t('news.deleteSuccess'))
    } catch {
      setFormError(t('news.deleteError'))
    }
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h1 className="text-3xl font-bold text-gray-900">{t('news.title')}</h1>
        {canCreate && !showForm && (
          <button
            type="button"
            onClick={openCreate}
            className="px-4 py-2 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 transition-colors"
          >
            {t('news.addNews')}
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

      {showForm && canCreate && (
        <form
          onSubmit={handleSubmit}
          className="mb-8 space-y-4 bg-white border rounded-lg p-6 shadow-sm"
        >
          <h2 className="text-lg font-semibold text-gray-900">
            {editingId !== null ? t('news.editNews') : t('news.addNews')}
          </h2>

          {formError && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {formError}
            </div>
          )}

          <div>
            <label htmlFor="news-title" className="block text-sm font-medium text-gray-900 mb-1">
              {t('news.titleField')} *
            </label>
            <input
              id="news-title"
              type="text"
              required
              maxLength={300}
              value={form.title}
              onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
            {editingId !== null && (
              <p className="text-xs text-gray-500 mt-1">{t('news.slugPreservedHint')}</p>
            )}
          </div>

          <div>
            <label htmlFor="news-team" className="block text-sm font-medium text-gray-900 mb-1">
              {t('news.teamField')} {!isDirOrAdmin ? '*' : ''}
            </label>
            <select
              id="news-team"
              required={!isDirOrAdmin}
              disabled={editingId !== null && !isDirOrAdmin}
              value={form.team}
              onChange={(e) => setForm((prev) => ({ ...prev, team: e.target.value }))}
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm bg-white disabled:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              {isDirOrAdmin && <option value="">{t('news.labWide')}</option>}
              {allowedTeams.map((tm) => (
                <option key={tm.id} value={tm.id}>
                  {tm.acronym ? `${tm.name} (${tm.acronym})` : tm.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="news-summary" className="block text-sm font-medium text-gray-900 mb-1">
              {t('news.summaryField')}
            </label>
            <textarea
              id="news-summary"
              rows={2}
              value={form.summary}
              onChange={(e) => setForm((prev) => ({ ...prev, summary: e.target.value }))}
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>

          <div>
            <label htmlFor="news-content" className="block text-sm font-medium text-gray-900 mb-1">
              {t('news.contentField')} *
            </label>
            <textarea
              id="news-content"
              rows={5}
              required
              value={form.content}
              onChange={(e) => setForm((prev) => ({ ...prev, content: e.target.value }))}
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>

          <div>
            <label htmlFor="news-image" className="block text-sm font-medium text-gray-900 mb-1">
              {t('news.imageField')}
            </label>
            <input
              id="news-image"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleImageChange}
              className="text-sm text-gray-700"
            />
            <p className="text-xs text-gray-500 mt-1">{t('news.imageHint')}</p>
          </div>

          <label htmlFor="news-published" className="flex items-center gap-2 text-sm text-gray-900">
            <input
              id="news-published"
              type="checkbox"
              checked={form.is_published}
              onChange={(e) => setForm((prev) => ({ ...prev, is_published: e.target.checked }))}
              className="h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
            />
            {t('news.publishNow')}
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
      {!isLoading && !error && (!news || news.length === 0) && (
        <p className="text-gray-500 italic">{t('news.noNews')}</p>
      )}
      {news && news.length > 0 && (
        <div className="space-y-6">
          {news.map((item) => (
            <article key={item.id} className="border rounded-lg p-6 shadow-sm bg-white">
              {item.image && (
                <img
                  src={item.image}
                  alt={item.title}
                  className="w-full max-h-72 object-cover rounded mb-4"
                />
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
                  <span>
                    {t('news.publishedOn')}{' '}
                    {new Date(item.published_at).toLocaleDateString(i18n.language)}
                  </span>
                  {item.team_name ? (
                    <span className="px-2 py-0.5 rounded bg-primary-50 text-primary-700 font-medium">
                      {item.team_name}
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded bg-gray-100 text-gray-700">
                      {t('news.labWide')}
                    </span>
                  )}
                  {!item.is_published && (
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-medium">
                      {t('news.draftBadge')}
                    </span>
                  )}
                  {item.author_name && <span>· {item.author_name}</span>}
                </div>

                {canEditItem(item) && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                      className="px-3 py-1 border border-gray-300 text-gray-700 rounded text-xs font-medium hover:bg-gray-50"
                    >
                      {t('common.edit')}
                    </button>
                    <button
                      type="button"
                      disabled={isDeleting}
                      onClick={() => handleDelete(item)}
                      className="px-3 py-1 border border-red-300 text-red-700 rounded text-xs font-medium hover:bg-red-50 disabled:opacity-50"
                    >
                      {t('common.delete')}
                    </button>
                  </div>
                )}
              </div>

              <h2 className="text-xl font-semibold text-gray-900 mb-2">{item.title}</h2>
              {item.summary && <p className="text-gray-700 font-medium mb-2">{item.summary}</p>}
              <p className="text-gray-700 whitespace-pre-line">{item.content}</p>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
