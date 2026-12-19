import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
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
  SuccessBanner,
} from '@/components/ui/common'
import type {
  DOIImportPreview,
  MemberProfile,
  PaginatedResponse,
  Publication,
  PublicationAuthor,
  PublicationType,
  Team,
} from '@/types'

const PUB_TYPES: PublicationType[] = [
  'journal',
  'conference',
  'book_chapter',
  'thesis',
  'patent',
  'preprint',
  'other',
]

export default function PublicationsPage() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { user, isApproved, isDirector, isSiteAdmin } = useAuth()
  const canManageSite = isApproved && (isDirector || isSiteAdmin)

  // Filters
  const [teamFilter, setTeamFilter] = useState('')
  const [authorFilter, setAuthorFilter] = useState('')
  const [yearFilter, setYearFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState('')

  // Form modal/panel
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<Publication | null>(null)
  const [doiInput, setDoiInput] = useState('')
  const [doiMessage, setDoiMessage] = useState('')
  const [doiWarning, setDoiWarning] = useState('')
  const [formError, setFormError] = useState('')

  const [form, setForm] = useState({
    title: '',
    publication_type: 'journal' as PublicationType,
    year: new Date().getFullYear(),
    publication_date: '',
    venue: '',
    volume: '',
    issue: '',
    pages: '',
    doi: '',
    url: '',
    abstract: '',
  })
  const [authors, setAuthors] = useState<PublicationAuthor[]>([
    { author_name: '', member: null, order: 1 },
  ])

  const buildFilterQuery = () => {
    const params = new URLSearchParams()
    if (teamFilter) params.set('team', teamFilter)
    if (authorFilter.trim()) params.set('author', authorFilter.trim())
    if (yearFilter) params.set('year', yearFilter)
    if (typeFilter) params.set('type', typeFilter)
    return params
  }

  const { data: pubsData, isLoading } = useQuery<PaginatedResponse<Publication>>({
    queryKey: ['publications', teamFilter, authorFilter, yearFilter, typeFilter],
    queryFn: async () => {
      const params = buildFilterQuery()
      params.set('page_size', '100')
      return (await api.get<PaginatedResponse<Publication>>(`/publications/?${params.toString()}`)).data
    },
  })

  const { data: yearsData } = useQuery<number[]>({
    queryKey: ['publications', 'years'],
    queryFn: async () => (await api.get<number[]>('/publications/years/')).data,
  })

  const { data: teamsData } = useQuery<PaginatedResponse<Team>>({
    queryKey: ['teams'],
    queryFn: async () => (await api.get<PaginatedResponse<Team>>('/teams/?page_size=50')).data,
  })

  const { data: membersData } = useQuery<PaginatedResponse<MemberProfile>>({
    queryKey: ['profiles', 'all'],
    queryFn: async () => (await api.get<PaginatedResponse<MemberProfile>>('/auth/profiles/?page_size=200')).data,
    enabled: showForm,
  })

  const resetForm = () => {
    setEditing(null)
    setDoiInput('')
    setDoiMessage('')
    setDoiWarning('')
    setFormError('')
    setForm({
      title: '',
      publication_type: 'journal',
      year: new Date().getFullYear(),
      publication_date: '',
      venue: '',
      volume: '',
      issue: '',
      pages: '',
      doi: '',
      url: '',
      abstract: '',
    })
    setAuthors([
      {
        author_name: user.full_name || '',
        member: user.id ?? null,
        order: 1,
      },
    ])
    setShowForm(false)
  }

  const openEdit = (pub: Publication) => {
    setEditing(pub)
    setDoiInput('')
    setDoiMessage('')
    setDoiWarning('')
    setFormError('')
    setForm({
      title: pub.title,
      publication_type: pub.publication_type,
      year: pub.year,
      publication_date: pub.publication_date || '',
      venue: pub.venue || '',
      volume: pub.volume || '',
      issue: pub.issue || '',
      pages: pub.pages || '',
      doi: pub.doi || '',
      url: pub.url || '',
      abstract: pub.abstract || '',
    })
    setAuthors(
      pub.authors.length > 0
        ? pub.authors.map((a, idx) => ({
            author_name: a.author_name,
            member: a.member ?? a.member_id ?? null,
            order: a.order ?? idx + 1,
          }))
        : [{ author_name: '', member: null, order: 1 }]
    )
    setShowForm(true)
  }

  const doiImportMutation = useMutation({
    mutationFn: async () =>
      (await api.post<DOIImportPreview>('/publications/doi-import/', { doi: doiInput })).data,
    onSuccess: (preview) => {
      setForm({
        title: preview.title || '',
        publication_type: preview.publication_type || 'other',
        year: preview.year || new Date().getFullYear(),
        publication_date: preview.publication_date || '',
        venue: preview.venue || '',
        volume: preview.volume || '',
        issue: preview.issue || '',
        pages: preview.pages || '',
        doi: preview.doi || '',
        url: preview.url || '',
        abstract: preview.abstract || '',
      })
      setAuthors(
        preview.authors?.length > 0
          ? preview.authors.map((a, idx) => ({
              author_name: a.author_name,
              member: a.member ?? null,
              order: a.order ?? idx + 1,
            }))
          : [{ author_name: '', member: null, order: 1 }]
      )
      setDoiMessage(t('publications.doiPreviewNotice'))
      setDoiWarning(preview.already_exists ? t('publications.doiAlreadyExists') : '')
      setFormError('')
    },
    onError: (err) => setFormError(extractApiError(err, t('common.error'))),
  })

  const saveMutation = useMutation({
    mutationFn: async () => {
      const cleanedAuthors = authors
        .filter((a) => a.author_name.trim() !== '')
        .map((a, idx) => ({
          author_name: a.author_name.trim(),
          member: a.member || null,
          order: idx + 1,
        }))
      const payload = {
        ...form,
        year: Number(form.year),
        publication_date: form.publication_date || null,
        doi: form.doi.trim() || null,
        authors: cleanedAuthors,
      }
      if (editing) {
        await api.patch(`/publications/${editing.id}/`, payload)
      } else {
        await api.post('/publications/', payload)
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['publications'] })
      queryClient.invalidateQueries({ queryKey: ['team'] })
      resetForm()
    },
    onError: (err) => setFormError(extractApiError(err, t('common.error'))),
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => api.delete(`/publications/${id}/`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['publications'] }),
  })

  const publications = pubsData?.results ?? []
  const teams = teamsData?.results ?? []
  const years = yearsData ?? []
  const members = membersData?.results ?? []
  const bibtexListUrl = `/api/publications/bibtex/?${buildFilterQuery().toString()}`

  const canModifyPublication = (pub: Publication) => {
    if (!isApproved) return false
    if (canManageSite) return true
    if (pub.created_by === user.id) return true
    if (pub.authors.some((a) => (a.member ?? a.member_id) === user.id)) return true
    return false
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <PageHeader
        title={t('publications.title')}
        subtitle={t('publications.subtitle')}
        actions={
          <>
            <a
              href={bibtexListUrl}
              className="px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50"
            >
              {t('publications.exportFilteredBibtex')}
            </a>
            {isApproved && (
              <button
                type="button"
                onClick={() => {
                  resetForm()
                  setShowForm(true)
                }}
                className="px-4 py-2 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700"
              >
                {t('publications.addPublication')}
              </button>
            )}
          </>
        }
      />

      {/* Add/Edit form with DOI preview */}
      {showForm && (
        <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm mb-8 space-y-6">
          <h2 className="text-xl font-semibold text-gray-900">
            {editing ? t('publications.editPublication') : t('publications.addPublication')}
          </h2>

          {/* DOI Crossref preview */}
          {!editing && (
            <div className="bg-primary-50 border border-primary-200 rounded-lg p-4 space-y-3">
              <label className="block text-sm font-medium text-primary-900">
                {t('publications.importDOI')}
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={doiInput}
                  onChange={(e) => setDoiInput(e.target.value)}
                  placeholder={t('publications.doiPlaceholder')}
                  className="flex-1 rounded-lg border border-primary-200 bg-white px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  disabled={!doiInput.trim() || doiImportMutation.isPending}
                  onClick={() => doiImportMutation.mutate()}
                  className="px-4 py-2 bg-primary-700 text-white text-sm font-medium rounded-lg hover:bg-primary-800 disabled:opacity-50"
                >
                  {doiImportMutation.isPending
                    ? t('publications.fetchingDOI')
                    : t('publications.fetchDOI')}
                </button>
              </div>
              {doiMessage && <SuccessBanner message={doiMessage} />}
              {doiWarning && <ErrorBanner message={doiWarning} />}
            </div>
          )}

          {formError && <ErrorBanner message={formError} />}

          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault()
              setFormError('')
              saveMutation.mutate()
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t('publications.form.title')}
              </label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {t('publications.form.type')}
                </label>
                <select
                  value={form.publication_type}
                  onChange={(e) =>
                    setForm({ ...form, publication_type: e.target.value as PublicationType })
                  }
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                >
                  {PUB_TYPES.map((tp) => (
                    <option key={tp} value={tp}>
                      {t(`publications.type.${tp}`)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {t('publications.form.year')}
                </label>
                <input
                  type="number"
                  required
                  value={form.year}
                  onChange={(e) => setForm({ ...form, year: Number(e.target.value) })}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {t('publications.form.publicationDate')}
                </label>
                <input
                  type="date"
                  value={form.publication_date}
                  onChange={(e) => setForm({ ...form, publication_date: e.target.value })}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {t('publications.form.venue')}
                </label>
                <input
                  type="text"
                  value={form.venue}
                  onChange={(e) => setForm({ ...form, venue: e.target.value })}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {t('publications.form.volume')}
                </label>
                <input
                  type="text"
                  value={form.volume}
                  onChange={(e) => setForm({ ...form, volume: e.target.value })}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {t('publications.form.issue')}
                </label>
                <input
                  type="text"
                  value={form.issue}
                  onChange={(e) => setForm({ ...form, issue: e.target.value })}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {t('publications.form.pages')}
                </label>
                <input
                  type="text"
                  value={form.pages}
                  onChange={(e) => setForm({ ...form, pages: e.target.value })}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {t('publications.form.doi')}
                </label>
                <input
                  type="text"
                  value={form.doi}
                  onChange={(e) => setForm({ ...form, doi: e.target.value })}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {t('publications.form.url')}
                </label>
                <input
                  type="url"
                  value={form.url}
                  onChange={(e) => setForm({ ...form, url: e.target.value })}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t('publications.form.abstract')}
              </label>
              <textarea
                rows={3}
                value={form.abstract}
                onChange={(e) => setForm({ ...form, abstract: e.target.value })}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
            </div>

            {/* Authors */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-gray-700">
                  {t('publications.authors')}
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setAuthors([...authors, { author_name: '', member: null, order: authors.length + 1 }])
                  }
                  className="text-xs font-medium text-primary-600 hover:underline"
                >
                  + {t('publications.addAuthor')}
                </button>
              </div>
              {authors.map((author, idx) => (
                <div key={idx} className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    required
                    placeholder={t('publications.authorNamePlaceholder')}
                    value={author.author_name}
                    onChange={(e) => {
                      const next = [...authors]
                      next[idx] = { ...next[idx], author_name: e.target.value }
                      setAuthors(next)
                    }}
                    className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm"
                  />
                  <select
                    aria-label={t('publications.linkMember')}
                    value={author.member ?? ''}
                    onChange={(e) => {
                      const next = [...authors]
                      next[idx] = {
                        ...next[idx],
                        member: e.target.value ? Number(e.target.value) : null,
                      }
                      setAuthors(next)
                    }}
                    className="sm:w-64 rounded-lg border border-gray-300 px-3 py-2 text-sm"
                  >
                    <option value="">{t('publications.externalAuthor')}</option>
                    {members.map((m) => (
                      <option key={m.user_id} value={m.user_id}>
                        {m.full_name}
                      </option>
                    ))}
                  </select>
                  {authors.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setAuthors(authors.filter((_, i) => i !== idx))}
                      className="px-3 py-2 text-xs text-red-600 border border-red-200 rounded-lg hover:bg-red-50"
                    >
                      {t('common.delete')}
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="flex gap-2 pt-2">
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
        </div>
      )}

      {/* Filters */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 mb-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">
            {t('publications.filterByTeam')}
          </label>
          <select
            value={teamFilter}
            onChange={(e) => setTeamFilter(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
          >
            <option value="">{t('publications.all')}</option>
            {teams.map((tm) => (
              <option key={tm.id} value={tm.slug}>
                {tm.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">
            {t('publications.filterByAuthor')}
          </label>
          <input
            type="text"
            value={authorFilter}
            onChange={(e) => setAuthorFilter(e.target.value)}
            placeholder={t('common.search')}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">
            {t('publications.filterByYear')}
          </label>
          <select
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
          >
            <option value="">{t('publications.all')}</option>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">
            {t('publications.filterByType')}
          </label>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
          >
            <option value="">{t('publications.all')}</option>
            {PUB_TYPES.map((tp) => (
              <option key={tp} value={tp}>
                {t(`publications.type.${tp}`)}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={() => {
            setTeamFilter('')
            setAuthorFilter('')
            setYearFilter('')
            setTypeFilter('')
          }}
          className="px-3 py-2 border border-gray-300 text-gray-700 text-sm rounded-lg hover:bg-gray-50"
        >
          {t('publications.resetFilters')}
        </button>
      </div>

      {/* Results */}
      {isLoading ? (
        <LoadingState />
      ) : publications.length === 0 ? (
        <EmptyState message={t('publications.noPublications')} />
      ) : (
        <div className="space-y-4">
          {publications.map((pub) => (
            <article
              key={pub.id}
              className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm"
            >
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <Badge variant="blue">{t(`publications.type.${pub.publication_type}`)}</Badge>
                <span className="text-xs font-semibold text-gray-600">{pub.year}</span>
                {pub.teams.map((tm) => (
                  <Link key={tm.id} to={`/equipes/${tm.slug}`}>
                    <Badge variant="gray">{tm.acronym || tm.name}</Badge>
                  </Link>
                ))}
              </div>
              <h2 className="text-lg font-semibold text-gray-900">{pub.title}</h2>
              <p className="text-sm text-gray-600 mt-1">
                {pub.authors.map((a, idx) => (
                  <span key={`${a.author_name}-${idx}`}>
                    {idx > 0 && ', '}
                    {a.member_slug ? (
                      <Link
                        to={`/membres/${a.member_slug}`}
                        className="text-primary-700 hover:underline font-medium"
                      >
                        {a.author_name}
                      </Link>
                    ) : (
                      <span>{a.author_name}</span>
                    )}
                  </span>
                ))}
              </p>
              {(pub.venue || pub.doi) && (
                <p className="text-xs text-gray-500 mt-1">
                  {pub.venue}
                  {pub.volume ? `, vol. ${pub.volume}` : ''}
                  {pub.issue ? `(${pub.issue})` : ''}
                  {pub.pages ? `, pp. ${pub.pages}` : ''}
                  {pub.doi && (
                    <>
                      {' · '}
                      <a
                        href={`https://doi.org/${pub.doi}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-primary-600 hover:underline"
                      >
                        DOI: {pub.doi}
                      </a>
                    </>
                  )}
                </p>
              )}
              <div className="mt-4 pt-3 border-t border-gray-100 flex flex-wrap gap-2">
                <a
                  href={`/api/publications/${pub.id}/bibtex/`}
                  className="px-3 py-1.5 text-xs font-medium border border-gray-300 rounded hover:bg-gray-50"
                >
                  {t('publications.exportBibtex')}
                </a>
                {pub.url && (
                  <a
                    href={pub.url}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 text-xs font-medium border border-primary-200 text-primary-700 rounded hover:bg-primary-50"
                  >
                    URL
                  </a>
                )}
                {canModifyPublication(pub) && (
                  <>
                    <button
                      type="button"
                      onClick={() => openEdit(pub)}
                      className="px-3 py-1.5 text-xs font-medium border border-gray-300 rounded hover:bg-gray-50"
                    >
                      {t('common.edit')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(t('publications.deleteConfirm'))) {
                          deleteMutation.mutate(pub.id)
                        }
                      }}
                      className="px-3 py-1.5 text-xs font-medium border border-red-200 text-red-700 rounded hover:bg-red-50"
                    >
                      {t('common.delete')}
                    </button>
                  </>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
