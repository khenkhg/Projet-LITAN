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
import type { PaginatedResponse, UsefulLinkItem } from '@/types'

export default function LinksPage() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { isApproved, isDirector, isSiteAdmin } = useAuth()
  const canManage = isApproved && (isDirector || isSiteAdmin)

  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<UsefulLinkItem | null>(null)
  const [error, setError] = useState('')
  const [form, setForm] = useState({
    title: '',
    url: '',
    category: '',
    description: '',
    is_internal: false,
    order: 0,
  })

  const { data, isLoading } = useQuery<PaginatedResponse<UsefulLinkItem>>({
    queryKey: ['useful-links'],
    queryFn: async () =>
      (await api.get<PaginatedResponse<UsefulLinkItem>>('/useful-links/?page_size=200')).data,
  })

  const resetForm = () => {
    setEditing(null)
    setForm({ title: '', url: '', category: '', description: '', is_internal: false, order: 0 })
    setError('')
    setShowForm(false)
  }

  const openEdit = (item: UsefulLinkItem) => {
    setEditing(item)
    setForm({
      title: item.title,
      url: item.url,
      category: item.category || '',
      description: item.description || '',
      is_internal: item.is_internal,
      order: item.order,
    })
    setError('')
    setShowForm(true)
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editing) {
        await api.patch(`/useful-links/${editing.id}/`, form)
      } else {
        await api.post('/useful-links/', form)
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['useful-links'] })
      resetForm()
    },
    onError: (err) => setError(extractApiError(err, t('common.error'))),
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => api.delete(`/useful-links/${id}/`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['useful-links'] }),
  })

  const items = data?.results ?? []
  const grouped = items.reduce<Record<string, UsefulLinkItem[]>>((acc, item) => {
    const key = item.category || t('links.generalCategory')
    if (!acc[key]) acc[key] = []
    acc[key].push(item)
    return acc
  }, {})

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <PageHeader
        title={t('links.title')}
        subtitle={t('links.subtitle')}
        actions={
          canManage && (
            <button
              type="button"
              onClick={() => {
                resetForm()
                setShowForm(true)
              }}
              className="px-4 py-2 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700"
            >
              {t('links.addLink')}
            </button>
          )
        }
      />

      {showForm && (
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault()
            setError('')
            saveMutation.mutate()
          }}
          className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm mb-8 space-y-4"
        >
          <h2 className="text-lg font-semibold text-gray-900">
            {editing ? t('links.editLink') : t('links.addLink')}
          </h2>
          {error && <ErrorBanner message={error} />}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              placeholder={t('links.form.title')}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
            <input
              type="url"
              required
              placeholder={t('links.form.url')}
              value={form.url}
              onChange={(e) => setForm({ ...form, url: e.target.value })}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder={t('links.form.category')}
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
            <input
              type="number"
              placeholder={t('links.form.order')}
              value={form.order}
              onChange={(e) => setForm({ ...form, order: Number(e.target.value) })}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
          </div>
          <textarea
            rows={2}
            placeholder={t('links.form.description')}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
          />
          <label className="inline-flex items-center gap-2 text-sm text-gray-700">
            <input
              type="checkbox"
              checked={form.is_internal}
              onChange={(e) => setForm({ ...form, is_internal: e.target.checked })}
              className="rounded border-gray-300"
            />
            {t('links.form.isInternal')}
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
        <EmptyState message={t('links.noLinks')} />
      ) : (
        <div className="space-y-8">
          {Object.entries(grouped).map(([category, links]) => (
            <section key={category}>
              <h2 className="text-xl font-semibold text-gray-900 mb-3">{category}</h2>
              <div className="divide-y divide-gray-200 bg-white border border-gray-200 rounded-xl shadow-sm">
                {links.map((link) => (
                  <div
                    key={link.id}
                    className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <a
                          href={link.url}
                          target="_blank"
                          rel="noreferrer"
                          className="font-semibold text-primary-700 hover:underline"
                        >
                          {link.title} ↗
                        </a>
                        {link.is_internal && <Badge variant="yellow">{t('links.membersOnly')}</Badge>}
                      </div>
                      {link.description && (
                        <p className="text-sm text-gray-600 mt-1">{link.description}</p>
                      )}
                    </div>
                    {canManage && (
                      <div className="flex gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEdit(link)}
                          className="px-3 py-1 text-xs border border-gray-300 rounded hover:bg-gray-50"
                        >
                          {t('common.edit')}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(t('links.deleteConfirm'))) {
                              deleteMutation.mutate(link.id)
                            }
                          }}
                          className="px-3 py-1 text-xs border border-red-200 text-red-700 rounded hover:bg-red-50"
                        >
                          {t('common.delete')}
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
