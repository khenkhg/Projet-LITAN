import { useState, type FormEvent } from 'react'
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
import type { NewsItem, PaginatedResponse, Team } from '@/types'

export default function NewsPage() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { user, isApproved, isDirector, isSiteAdmin, isTeamLeader } = useAuth()
  const canManageSite = isApproved && (isDirector || isSiteAdmin)
  const canPublish = isApproved && (canManageSite || isTeamLeader)

  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<NewsItem | null>(null)
  const [title, setTitle] = useState('')
  const [summary, setSummary] = useState('')
  const [content, setContent] = useState('')
  const [teamId, setTeamId] = useState<string>('')
  const [isPublished, setIsPublished] = useState(true)
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [error, setError] = useState('')

  const { data: newsData, isLoading } = useQuery<PaginatedResponse<NewsItem>>({
    queryKey: ['news', 'list'],
    queryFn: async () => (await api.get<PaginatedResponse<NewsItem>>('/news/?page_size=50')).data,
  })

  const { data: teamsData } = useQuery<PaginatedResponse<Team>>({
    queryKey: ['teams'],
    queryFn: async () => (await api.get<PaginatedResponse<Team>>('/teams/?page_size=50')).data,
    enabled: canPublish,
  })

  const selectableTeams = (teamsData?.results ?? []).filter(
    (tm) => canManageSite || tm.leader === user.id
  )

  const resetForm = () => {
    setEditing(null)
    setTitle('')
    setSummary('')
    setContent('')
    setTeamId(canManageSite ? '' : String(selectableTeams[0]?.id ?? ''))
    setIsPublished(true)
    setImageFile(null)
    setError('')
    setShowForm(false)
  }

  const openEdit = (item: NewsItem) => {
    setEditing(item)
    setTitle(item.title)
    setSummary(item.summary)
    setContent(item.content)
    setTeamId(item.team_id ? String(item.team_id) : '')
    setIsPublished(item.is_published)
    setImageFile(null)
    setError('')
    setShowForm(true)
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      const formData = new FormData()
      formData.append('title', title)
      formData.append('summary', summary)
      formData.append('content', content)
      formData.append('is_published', String(isPublished))
      if (teamId) {
        formData.append('team_id', teamId)
      } else {
        formData.append('team_id', '')
      }
      if (imageFile) {
        formData.append('image', imageFile)
      }
      const config = { headers: { 'Content-Type': 'multipart/form-data' } }
      if (editing) {
        await api.patch(`/news/${editing.slug}/`, formData, config)
      } else {
        await api.post('/news/', formData, config)
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['news'] })
      resetForm()
    },
    onError: (err) => setError(extractApiError(err, t('common.error'))),
  })

  const togglePublishMutation = useMutation({
    mutationFn: async (slug: string) => api.post(`/news/${slug}/toggle-publish/`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['news'] }),
  })

  const deleteMutation = useMutation({
    mutationFn: async (slug: string) => api.delete(`/news/${slug}/`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['news'] }),
  })

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    setError('')
    saveMutation.mutate()
  }

  const items = newsData?.results ?? []

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <PageHeader
        title={t('news.title')}
        subtitle={t('news.subtitle')}
        actions={
          canPublish && (
            <button
              type="button"
              onClick={() => {
                resetForm()
                setShowForm(true)
              }}
              className="px-4 py-2 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700 transition-colors"
            >
              {t('news.addNews')}
            </button>
          )
        }
      />

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm mb-8 space-y-4"
        >
          <h2 className="text-lg font-semibold text-gray-900">
            {editing ? t('news.editNews') : t('news.addNews')}
          </h2>
          {error && <ErrorBanner message={error} />}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('news.form.title')}
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('news.form.team')}
            </label>
            <select
              value={teamId}
              onChange={(e) => setTeamId(e.target.value)}
              required={!canManageSite}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            >
              {canManageSite && <option value="">{t('news.form.teamLabWide')}</option>}
              {selectableTeams.map((tm) => (
                <option key={tm.id} value={tm.id}>
                  {tm.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('news.form.summary')}
            </label>
            <textarea
              rows={2}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('news.form.content')}
            </label>
            <textarea
              rows={5}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t('news.form.image')}
              </label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={(e) => setImageFile(e.target.files?.[0] ?? null)}
                className="text-sm"
              />
            </div>
            <label className="inline-flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="rounded border-gray-300"
              />
              {t('news.form.isPublished')}
            </label>
          </div>
          <div className="flex items-center gap-2 pt-2">
            <button
              type="submit"
              disabled={saveMutation.isPending}
              className="px-4 py-2 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700 disabled:opacity-50"
            >
              {saveMutation.isPending ? t('common.saving') : t('common.save')}
            </button>
            <button
              type="button"
              onClick={resetForm}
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
        <EmptyState message={t('news.empty')} />
      ) : (
        <div className="space-y-6">
          {items.map((item) => {
            const canEditItem =
              canManageSite ||
              (isApproved && selectableTeams.some((tm) => tm.id === item.team_id))
            return (
              <article
                key={item.id}
                className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm"
              >
                {item.image && (
                  <img
                    src={item.image}
                    alt={item.title}
                    className="w-full max-h-80 object-cover"
                  />
                )}
                <div className="p-6">
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    <Badge variant={item.team_name ? 'blue' : 'gray'}>
                      {item.team_name || t('news.labWide')}
                    </Badge>
                    {!item.is_published && <Badge variant="yellow">{t('news.draft')}</Badge>}
                    <time className="text-xs text-gray-500">
                      {new Date(item.published_at).toLocaleDateString('fr-FR')}
                    </time>
                    {item.author_name && (
                      <span className="text-xs text-gray-500">· {item.author_name}</span>
                    )}
                  </div>
                  <h2 className="text-xl font-semibold text-gray-900 mb-2">{item.title}</h2>
                  {item.summary && <p className="text-gray-600 font-medium mb-3">{item.summary}</p>}
                  <div className="text-gray-700 whitespace-pre-line text-sm leading-relaxed">
                    {item.content}
                  </div>
                  {canEditItem && (
                    <div className="mt-4 pt-4 border-t border-gray-100 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        className="px-3 py-1.5 text-xs font-medium border border-gray-300 rounded hover:bg-gray-50"
                      >
                        {t('common.edit')}
                      </button>
                      {canManageSite && (
                        <button
                          type="button"
                          onClick={() => togglePublishMutation.mutate(item.slug)}
                          className="px-3 py-1.5 text-xs font-medium border border-primary-300 text-primary-700 rounded hover:bg-primary-50"
                        >
                          {item.is_published ? t('news.unpublish') : t('news.publish')}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(t('news.deleteConfirm'))) {
                            deleteMutation.mutate(item.slug)
                          }
                        }}
                        className="px-3 py-1.5 text-xs font-medium border border-red-200 text-red-700 rounded hover:bg-red-50"
                      >
                        {t('common.delete')}
                      </button>
                    </div>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
