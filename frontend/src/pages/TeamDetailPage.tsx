import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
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
import type { PaginatedResponse, Publication, Team } from '@/types'

interface RedirectInfo {
  is_redirect: boolean
  target_slug: string
  team_name: string
  team_id: number
}

export default function TeamDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { user, isApproved, isDirector, isSiteAdmin } = useAuth()

  const [editing, setEditing] = useState(false)
  const [description, setDescription] = useState('')
  const [axesText, setAxesText] = useState('')
  const [error, setError] = useState('')

  // Check for slug redirects first (rename/merge support)
  const { data: redirectInfo } = useQuery<RedirectInfo>({
    queryKey: ['team-slug-check', slug],
    queryFn: async () => (await api.get<RedirectInfo>(`/teams/slug/${slug}/`)).data,
    enabled: Boolean(slug),
    retry: false,
  })

  useEffect(() => {
    if (redirectInfo?.is_redirect && redirectInfo.target_slug && redirectInfo.target_slug !== slug) {
      navigate(`/equipes/${redirectInfo.target_slug}`, { replace: true })
    }
  }, [redirectInfo, slug, navigate])

  const effectiveSlug = redirectInfo?.target_slug || slug

  const { data: team, isLoading, isError } = useQuery<Team>({
    queryKey: ['team', effectiveSlug],
    queryFn: async () => (await api.get<Team>(`/teams/${effectiveSlug}/`)).data,
    enabled: Boolean(effectiveSlug) && !redirectInfo?.is_redirect,
  })

  const { data: pubsData } = useQuery<PaginatedResponse<Publication>>({
    queryKey: ['publications', 'team', effectiveSlug],
    queryFn: async () =>
      (await api.get<PaginatedResponse<Publication>>(`/publications/?team=${effectiveSlug}&page_size=50`)).data,
    enabled: Boolean(effectiveSlug) && !redirectInfo?.is_redirect,
  })

  const canEdit = Boolean(
    team &&
      isApproved &&
      (isDirector || isSiteAdmin || team.leader === user.id)
  )

  const openEditor = () => {
    if (!team) return
    setDescription(team.description || '')
    setAxesText((team.research_axes || []).join('\n'))
    setError('')
    setEditing(true)
  }

  const updateMutation = useMutation({
    mutationFn: async () => {
      const axes = axesText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
      await api.patch(`/teams/${team!.slug}/`, {
        description,
        research_axes: axes,
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['team', effectiveSlug] })
      queryClient.invalidateQueries({ queryKey: ['teams'] })
      setEditing(false)
    },
    onError: (err) => setError(extractApiError(err, t('common.error'))),
  })

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    setError('')
    updateMutation.mutate()
  }

  if (redirectInfo?.is_redirect) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 text-center text-gray-600">
        {t('teams.redirectNotice', { name: redirectInfo.team_name })}
      </div>
    )
  }

  if (isLoading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-12">
        <LoadingState />
      </div>
    )
  }

  if (isError || !team) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12">
        <ErrorBanner message={t('common.notFound')} />
        <Link to="/equipes" className="text-primary-600 hover:underline text-sm">
          {t('common.back')}
        </Link>
      </div>
    )
  }

  const publications = pubsData?.results ?? []
  const members = team.members ?? []

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div>
        <Link to="/equipes" className="text-sm text-primary-600 hover:underline inline-block mb-4">
          ← {t('teams.title')}
        </Link>
        <PageHeader
          title={team.acronym ? `${team.name} (${team.acronym})` : team.name}
          subtitle={`${t('teams.leader')} : ${team.leader_name || t('teams.noLeader')}`}
          actions={
            canEdit && (
              <button
                type="button"
                onClick={openEditor}
                className="px-4 py-2 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700"
              >
                {t('teams.editTeam')}
              </button>
            )
          }
        />
      </div>

      {editing && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm space-y-4"
        >
          <h2 className="text-lg font-semibold text-gray-900">{t('teams.editTeam')}</h2>
          {error && <ErrorBanner message={error} />}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('teams.form.description')}
            </label>
            <textarea
              rows={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('teams.researchAxes')}
            </label>
            <textarea
              rows={4}
              value={axesText}
              onChange={(e) => setAxesText(e.target.value)}
              placeholder={t('teams.axesPlaceholder')}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={updateMutation.isPending}
              className="px-4 py-2 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700 disabled:opacity-50"
            >
              {updateMutation.isPending ? t('common.saving') : t('common.save')}
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50"
            >
              {t('common.cancel')}
            </button>
          </div>
        </form>
      )}

      {/* Description & axes */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900 mb-3">
            {t('teams.form.description')}
          </h2>
          <p className="text-gray-700 whitespace-pre-line leading-relaxed">
            {team.description || '—'}
          </p>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900 mb-3">
            {t('teams.researchAxes')}
          </h2>
          {team.research_axes?.length > 0 ? (
            <ul className="space-y-2 list-disc list-inside text-sm text-gray-700">
              {team.research_axes.map((axis, idx) => (
                <li key={idx}>{axis}</li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-gray-500">—</p>
          )}
        </div>
      </div>

      {/* Members */}
      <section>
        <h2 className="text-2xl font-bold text-gray-900 mb-4">{t('teams.teamMembers')}</h2>
        {members.length === 0 ? (
          <EmptyState message={t('teams.noMembers')} />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {members.map((m) => (
              <Link
                key={m.id}
                to={m.profile_slug ? `/membres/${m.profile_slug}` : '#'}
                className="bg-white border border-gray-200 rounded-xl p-4 flex items-center gap-4 hover:border-primary-400 transition-colors"
              >
                {m.photo ? (
                  <img
                    src={m.photo}
                    alt={m.full_name}
                    className="w-12 h-12 rounded-full object-cover shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-primary-100 text-primary-700 font-semibold flex items-center justify-center shrink-0">
                    {m.full_name.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="font-medium text-gray-900 truncate">{m.full_name}</p>
                  {m.role_in_team && (
                    <p className="text-xs text-gray-500 truncate">{m.role_in_team}</p>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Publications */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-2xl font-bold text-gray-900">{t('teams.teamPublications')}</h2>
          <a
            href={`/api/publications/bibtex/?team=${encodeURIComponent(team.slug)}`}
            className="text-sm text-primary-600 hover:underline font-medium"
          >
            {t('publications.exportFilteredBibtex')}
          </a>
        </div>
        {publications.length === 0 ? (
          <EmptyState message={t('teams.noPublications')} />
        ) : (
          <div className="divide-y divide-gray-200 bg-white border border-gray-200 rounded-xl shadow-sm">
            {publications.map((pub) => (
              <div key={pub.id} className="p-5">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <Badge variant="blue">{t(`publications.type.${pub.publication_type}`)}</Badge>
                  <span className="text-xs font-semibold text-gray-600">{pub.year}</span>
                </div>
                <h3 className="font-semibold text-gray-900">{pub.title}</h3>
                <p className="text-sm text-gray-600 mt-1">
                  {pub.authors.map((a) => a.author_name).join(', ')}
                  {pub.venue ? ` — ${pub.venue}` : ''}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
