import { useState, FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import axios from 'axios'
import { useAuth } from '@/hooks/useAuth'
import { useMembers } from '@/hooks/useMembers'
import { useTeams } from '@/hooks/useTeams'

interface CreateTeamFormState {
  name: string
  slug: string
  acronym: string
  description: string
  research_axes_text: string
  leader: string
}

const EMPTY_CREATE_FORM: CreateTeamFormState = {
  name: '',
  slug: '',
  acronym: '',
  description: '',
  research_axes_text: '',
  leader: '',
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export default function TeamsPage() {
  const { t } = useTranslation()
  const { isApproved, isDirector, isSiteAdmin } = useAuth()
  const { teams, isLoading, error, createTeam, isCreating } = useTeams()
  const { members } = useMembers()

  const canManageTeams = isApproved && (isDirector || isSiteAdmin)

  const [showCreateForm, setShowCreateForm] = useState(false)
  const [form, setForm] = useState<CreateTeamFormState>(EMPTY_CREATE_FORM)
  const [formError, setFormError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault()
    setFormError(null)
    setFeedback(null)

    const name = form.name.trim()
    const slug = (form.slug.trim() || slugify(name)).trim()
    if (!name || !slug) {
      setFormError(t('teams.requiredFieldsError'))
      return
    }

    const research_axes = form.research_axes_text
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)

    try {
      await createTeam({
        name,
        slug,
        acronym: form.acronym.trim(),
        description: form.description.trim(),
        research_axes,
        leader: form.leader ? Number(form.leader) : null,
      })
      setForm(EMPTY_CREATE_FORM)
      setShowCreateForm(false)
      setFeedback(t('teams.createSuccess'))
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.data && typeof err.response.data === 'object') {
        const msg = Object.entries(err.response.data as Record<string, unknown>)
          .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(' ') : String(v)}`)
          .join(' · ')
        setFormError(msg || t('teams.saveError'))
      } else {
        setFormError(t('teams.saveError'))
      }
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h1 className="text-3xl font-bold text-gray-900">{t('teams.title')}</h1>
        {canManageTeams && !showCreateForm && (
          <button
            type="button"
            onClick={() => {
              setForm(EMPTY_CREATE_FORM)
              setFormError(null)
              setFeedback(null)
              setShowCreateForm(true)
            }}
            className="px-4 py-2 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 transition-colors"
          >
            {t('teams.createTeam')}
          </button>
        )}
      </div>

      {feedback && (
        <div role="status" className="mb-6 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          {feedback}
        </div>
      )}

      {showCreateForm && canManageTeams && (
        <form
          onSubmit={handleCreate}
          className="mb-8 space-y-4 bg-white border rounded-lg p-6 shadow-sm"
        >
          <h2 className="text-lg font-semibold text-gray-900">{t('teams.createTeam')}</h2>

          {formError && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {formError}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label htmlFor="team-create-name" className="block text-sm font-medium text-gray-900 mb-1">
                {t('teams.nameField')} *
              </label>
              <input
                id="team-create-name"
                type="text"
                required
                value={form.name}
                onChange={(e) => {
                  const val = e.target.value
                  setForm((prev) => ({
                    ...prev,
                    name: val,
                    slug: prev.slug ? prev.slug : slugify(val),
                  }))
                }}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>

            <div>
              <label htmlFor="team-create-acronym" className="block text-sm font-medium text-gray-900 mb-1">
                {t('teams.acronymField')}
              </label>
              <input
                id="team-create-acronym"
                type="text"
                maxLength={20}
                value={form.acronym}
                onChange={(e) => setForm((prev) => ({ ...prev, acronym: e.target.value }))}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="team-create-slug" className="block text-sm font-medium text-gray-900 mb-1">
                {t('teams.slugField')} *
              </label>
              <input
                id="team-create-slug"
                type="text"
                required
                value={form.slug}
                onChange={(e) => setForm((prev) => ({ ...prev, slug: e.target.value }))}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>

            <div>
              <label htmlFor="team-create-leader" className="block text-sm font-medium text-gray-900 mb-1">
                {t('teams.leader')}
              </label>
              <select
                id="team-create-leader"
                value={form.leader}
                onChange={(e) => setForm((prev) => ({ ...prev, leader: e.target.value }))}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="">{t('teams.noLeader')}</option>
                {(members ?? []).map((m) => (
                  <option key={m.user.id} value={m.user.id}>
                    {m.user.full_name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="team-create-desc" className="block text-sm font-medium text-gray-900 mb-1">
              {t('teams.descriptionField')}
            </label>
            <textarea
              id="team-create-desc"
              rows={3}
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>

          <div>
            <label htmlFor="team-create-axes" className="block text-sm font-medium text-gray-900 mb-1">
              {t('teams.researchAxes')}
            </label>
            <textarea
              id="team-create-axes"
              rows={3}
              value={form.research_axes_text}
              onChange={(e) => setForm((prev) => ({ ...prev, research_axes_text: e.target.value }))}
              placeholder={t('teams.researchAxesHint')}
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
            <p className="text-xs text-gray-500 mt-1">{t('teams.researchAxesHint')}</p>
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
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
      {!isLoading && !error && (!teams || teams.length === 0) && (
        <p className="text-gray-500 italic">{t('common.noResults')}</p>
      )}
      {teams && teams.length > 0 && (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {teams.map((team) => (
            <article key={team.id} className="border p-5 rounded-lg shadow-sm bg-white flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <h2 className="text-xl font-semibold text-gray-900">
                  <Link to={`/equipes/${team.slug}`} className="hover:text-primary-600 transition-colors">
                    {team.name}
                    {team.acronym ? ` (${team.acronym})` : ''}
                  </Link>
                </h2>
                {team.leader && (
                  <p className="text-sm text-gray-700">
                    <strong>{t('teams.leader')} :</strong> {team.leader.full_name}
                  </p>
                )}
                {team.description && <p className="text-gray-700 text-sm line-clamp-4">{team.description}</p>}
                {team.research_axes?.length > 0 && (
                  <div className="pt-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1">
                      {t('teams.researchAxes')}
                    </h3>
                    <ul className="list-disc list-inside text-sm text-gray-700 space-y-0.5">
                      {team.research_axes.map((axis, idx) => (
                        <li key={idx}>{axis}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-gray-100">
                <Link
                  to={`/equipes/${team.slug}`}
                  className="text-sm font-medium text-primary-600 hover:underline"
                >
                  {t('teams.viewTeam')} →
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
