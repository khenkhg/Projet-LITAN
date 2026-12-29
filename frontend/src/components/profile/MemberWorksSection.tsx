import { useState, FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import axios from 'axios'
import { VisibilityLevel } from '@/hooks/useMembers'
import {
  MemberWork,
  MemberWorkPayload,
  WorkCategory,
  WorkStatus,
  useMyWorks,
} from '@/hooks/useWorks'

const CATEGORY_OPTIONS: WorkCategory[] = ['project', 'internship', 'supervision']
const STATUS_OPTIONS: WorkStatus[] = ['ongoing', 'completed']
const VISIBILITY_OPTIONS: VisibilityLevel[] = ['public', 'internal', 'private']

interface WorkFormState {
  category: WorkCategory
  title: string
  description: string
  role: string
  status: WorkStatus
  start_date: string
  end_date: string
  institution_or_partner: string
  include_in_cv: boolean
  visibility: VisibilityLevel
  order: string
}

const EMPTY_WORK_FORM: WorkFormState = {
  category: 'project',
  title: '',
  description: '',
  role: '',
  status: 'ongoing',
  start_date: '',
  end_date: '',
  institution_or_partner: '',
  include_in_cv: true,
  visibility: 'public',
  order: '0',
}

function workToForm(work: MemberWork): WorkFormState {
  return {
    category: work.category,
    title: work.title,
    description: work.description ?? '',
    role: work.role ?? '',
    status: work.status,
    start_date: work.start_date ?? '',
    end_date: work.end_date ?? '',
    institution_or_partner: work.institution_or_partner ?? '',
    include_in_cv: work.include_in_cv,
    visibility: work.visibility,
    order: String(work.order ?? 0),
  }
}

export default function MemberWorksSection({ enabled }: { enabled: boolean }) {
  const { t } = useTranslation()
  const {
    works,
    isLoading,
    error,
    createWork,
    isCreating,
    updateWork,
    isUpdating,
    deleteWork,
    isDeleting,
  } = useMyWorks(enabled)

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState<WorkFormState>(EMPTY_WORK_FORM)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)

  const isSaving = isCreating || isUpdating

  const openCreateForm = () => {
    setEditingId(null)
    setForm(EMPTY_WORK_FORM)
    setFormError(null)
    setFeedback(null)
    setShowForm(true)
  }

  const openEditForm = (work: MemberWork) => {
    setEditingId(work.id)
    setForm(workToForm(work))
    setFormError(null)
    setFeedback(null)
    setShowForm(true)
  }

  const closeForm = () => {
    setShowForm(false)
    setEditingId(null)
    setForm(EMPTY_WORK_FORM)
    setFormError(null)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setFormError(null)
    setFeedback(null)

    const trimmedTitle = form.title.trim()
    if (!trimmedTitle) {
      setFormError(t('works.titleRequired'))
      return
    }

    if (form.start_date && form.end_date && form.end_date < form.start_date) {
      setFormError(t('works.dateOrderError'))
      return
    }

    const parsedOrder = Number.parseInt(form.order, 10)
    const payload: MemberWorkPayload = {
      category: form.category,
      title: trimmedTitle,
      description: form.description.trim(),
      role: form.role.trim(),
      status: form.status,
      start_date: form.start_date || null,
      end_date: form.end_date || null,
      institution_or_partner: form.institution_or_partner.trim(),
      include_in_cv: form.include_in_cv,
      visibility: form.visibility,
      order: Number.isNaN(parsedOrder) || parsedOrder < 0 ? 0 : parsedOrder,
    }

    try {
      if (editingId !== null) {
        await updateWork({ id: editingId, payload })
        setFeedback(t('works.updateSuccess'))
      } else {
        await createWork(payload)
        setFeedback(t('works.createSuccess'))
      }
      closeForm()
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.data && typeof err.response.data === 'object') {
        const messages = Object.entries(err.response.data as Record<string, unknown>)
          .map(([field, val]) => `${field}: ${Array.isArray(val) ? val.join(' ') : String(val)}`)
          .join(' · ')
        setFormError(messages || t('works.saveError'))
      } else {
        setFormError(t('works.saveError'))
      }
    }
  }

  const handleDelete = async (work: MemberWork) => {
    if (!window.confirm(t('works.confirmDelete', { title: work.title }))) {
      return
    }
    setFeedback(null)
    setFormError(null)
    try {
      await deleteWork(work.id)
      if (editingId === work.id) {
        closeForm()
      }
      setFeedback(t('works.deleteSuccess'))
    } catch {
      setFormError(t('works.deleteError'))
    }
  }

  return (
    <section aria-labelledby="member-works-heading" className="mt-10">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-2">
        <h2 id="member-works-heading" className="text-2xl font-bold text-gray-900">
          {t('works.sectionTitle')}
        </h2>
        {!showForm && (
          <button
            type="button"
            onClick={openCreateForm}
            className="px-4 py-2 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 transition-colors"
          >
            {t('works.addWork')}
          </button>
        )}
      </div>
      <p className="text-sm text-gray-600 mb-4">{t('works.sectionHint')}</p>

      {feedback && (
        <div role="status" className="mb-4 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          {feedback}
        </div>
      )}
      {formError && !showForm && (
        <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {formError}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="mb-6 space-y-4 bg-white border rounded-lg p-6 shadow-sm"
        >
          <h3 className="text-lg font-semibold text-gray-900">
            {editingId !== null ? t('works.editWork') : t('works.addWork')}
          </h3>

          {formError && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {formError}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="work-category" className="block text-sm font-medium text-gray-900 mb-1">
                {t('works.categoryLabel')} *
              </label>
              <select
                id="work-category"
                required
                value={form.category}
                onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value as WorkCategory }))}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                {CATEGORY_OPTIONS.map((cat) => (
                  <option key={cat} value={cat}>
                    {t(`works.category.${cat}`)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="work-status" className="block text-sm font-medium text-gray-900 mb-1">
                {t('works.statusLabel')} *
              </label>
              <select
                id="work-status"
                required
                value={form.status}
                onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value as WorkStatus }))}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                {STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {t(`works.status.${st}`)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="work-title" className="block text-sm font-medium text-gray-900 mb-1">
              {t('works.titleField')} *
            </label>
            <input
              id="work-title"
              type="text"
              required
              maxLength={300}
              value={form.title}
              onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>

          <div>
            <label htmlFor="work-description" className="block text-sm font-medium text-gray-900 mb-1">
              {t('works.descriptionField')}
            </label>
            <textarea
              id="work-description"
              rows={3}
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="work-role" className="block text-sm font-medium text-gray-900 mb-1">
                {t('works.roleField')}
              </label>
              <input
                id="work-role"
                type="text"
                maxLength={100}
                value={form.role}
                onChange={(e) => setForm((prev) => ({ ...prev, role: e.target.value }))}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>

            <div>
              <label htmlFor="work-institution" className="block text-sm font-medium text-gray-900 mb-1">
                {t('works.institutionField')}
              </label>
              <input
                id="work-institution"
                type="text"
                maxLength={200}
                value={form.institution_or_partner}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, institution_or_partner: e.target.value }))
                }
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="work-start-date" className="block text-sm font-medium text-gray-900 mb-1">
                {t('works.startDate')}
              </label>
              <input
                id="work-start-date"
                type="date"
                value={form.start_date}
                onChange={(e) => setForm((prev) => ({ ...prev, start_date: e.target.value }))}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>

            <div>
              <label htmlFor="work-end-date" className="block text-sm font-medium text-gray-900 mb-1">
                {t('works.endDate')}
              </label>
              <input
                id="work-end-date"
                type="date"
                value={form.end_date}
                onChange={(e) => setForm((prev) => ({ ...prev, end_date: e.target.value }))}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
              <p className="text-xs text-gray-500 mt-1">{t('works.endDateHint')}</p>
            </div>

            <div>
              <label htmlFor="work-order" className="block text-sm font-medium text-gray-900 mb-1">
                {t('works.orderField')}
              </label>
              <input
                id="work-order"
                type="number"
                min={0}
                value={form.order}
                onChange={(e) => setForm((prev) => ({ ...prev, order: e.target.value }))}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 items-end">
            <div>
              <label htmlFor="work-visibility" className="block text-sm font-medium text-gray-900 mb-1">
                {t('profile.visibilityLabel')} *
              </label>
              <select
                id="work-visibility"
                required
                value={form.visibility}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, visibility: e.target.value as VisibilityLevel }))
                }
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                {VISIBILITY_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {t(`members.visibility.${opt}`)}
                  </option>
                ))}
              </select>
            </div>

            <label htmlFor="work-include-cv" className="flex items-center gap-2 text-sm text-gray-900 py-2">
              <input
                id="work-include-cv"
                type="checkbox"
                checked={form.include_in_cv}
                onChange={(e) => setForm((prev) => ({ ...prev, include_in_cv: e.target.checked }))}
                className="h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
              />
              {t('works.includeInCV')}
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={closeForm}
              className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 transition-colors disabled:opacity-50"
            >
              {isSaving ? t('common.loading') : t('common.save')}
            </button>
          </div>
        </form>
      )}

      {isLoading && <p className="text-gray-500 italic">{t('common.loading')}</p>}
      {error && <p className="text-red-600">{t('common.error')}</p>}

      {!isLoading && !error && works.length === 0 && (
        <p className="text-sm text-gray-500 bg-white border rounded-lg p-6">
          {t('works.empty')}
        </p>
      )}

      {!isLoading && !error && works.length > 0 && (
        <ul className="space-y-4">
          {works.map((work) => (
            <li
              key={work.id}
              className="bg-white border rounded-lg p-5 shadow-sm flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="px-2 py-0.5 rounded bg-primary-50 text-primary-700 font-medium">
                    {t(`works.category.${work.category}`)}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-gray-100 text-gray-700">
                    {t(`works.status.${work.status}`)}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-gray-100 text-gray-700">
                    {t(`members.visibility.${work.visibility}`)}
                  </span>
                  {work.include_in_cv && (
                    <span className="px-2 py-0.5 rounded bg-green-50 text-green-700 font-medium">
                      {t('works.inCVBadge')}
                    </span>
                  )}
                </div>

                <h3 className="text-base font-semibold text-gray-900 break-words">{work.title}</h3>

                {(work.role || work.institution_or_partner) && (
                  <p className="text-sm text-gray-600">
                    {[work.role, work.institution_or_partner].filter(Boolean).join(' — ')}
                  </p>
                )}

                {(work.start_date || work.end_date) && (
                  <p className="text-xs text-gray-500">
                    {work.start_date ?? '…'} → {work.end_date ?? t('works.status.ongoing')}
                  </p>
                )}

                {work.description && (
                  <p className="text-sm text-gray-700 whitespace-pre-line">{work.description}</p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openEditForm(work)}
                  className="px-3 py-1.5 border border-gray-300 text-gray-700 rounded text-xs font-medium hover:bg-gray-50 transition-colors"
                >
                  {t('common.edit')}
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => handleDelete(work)}
                  className="px-3 py-1.5 border border-red-300 text-red-700 rounded text-xs font-medium hover:bg-red-50 transition-colors disabled:opacity-50"
                >
                  {t('common.delete')}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
