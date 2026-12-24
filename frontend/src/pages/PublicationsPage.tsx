import { useState, useEffect, FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import axios from 'axios'
import { useAuth } from '@/hooks/useAuth'
import { useTeams } from '@/hooks/useTeams'
import { useMembers } from '@/hooks/useMembers'
import {
  buildPublicationQuery,
  Publication,
  PublicationAuthorInput,
  PublicationFilters,
  usePublications,
} from '@/hooks/usePublications'

const PUB_TYPES = [
  'journal',
  'conference',
  'book_chapter',
  'thesis',
  'patent',
  'preprint',
  'other',
] as const

interface FormState {
  title: string
  publication_type: string
  year: string
  venue: string
  volume: string
  issue: string
  pages: string
  doi: string
  url: string
  abstract: string
  teams: number[]
  authors: { author_name: string; member: string }[]
}

const makeEmptyForm = (): FormState => ({
  title: '',
  publication_type: 'journal',
  year: String(new Date().getFullYear()),
  venue: '',
  volume: '',
  issue: '',
  pages: '',
  doi: '',
  url: '',
  abstract: '',
  teams: [],
  authors: [{ author_name: '', member: '' }],
})

export default function PublicationsPage() {
  const { t } = useTranslation()
  const [searchParams, setSearchParams] = useSearchParams()
  const { user, isApproved, isDirector, isSiteAdmin } = useAuth()
  const { teams } = useTeams()
  const { members } = useMembers()

  const teamFromUrl = searchParams.get('team') || undefined
  const [filters, setFilters] = useState<PublicationFilters>(() =>
    teamFromUrl ? { team: teamFromUrl } : {}
  )

  useEffect(() => {
    setFilters((prev) => {
      if (prev.team === teamFromUrl) return prev
      return { ...prev, team: teamFromUrl }
    })
  }, [teamFromUrl])
  const [authorDraft, setAuthorDraft] = useState('')
  const {
    publications,
    isLoading,
    error,
    createPublication,
    updatePublication,
    deletePublication,
    importDOIs,
    isImportingDOI,
    isSaving,
  } = usePublications(filters)

  const [showForm, setShowForm] = useState(false)
  const [showDOIForm, setShowDOIForm] = useState(false)
  const [doiInput, setDoiInput] = useState('')
  const [doiResult, setDoiResult] = useState<{
    imported: string[]
    failed: { doi: string; reason: string }[]
  } | null>(null)
  const [doiError, setDoiError] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState<FormState>(makeEmptyForm)
  const [formError, setFormError] = useState<string | null>(null)

  const filterQs = buildPublicationQuery(filters)
  const bibtexExportHref = filterQs
    ? `/api/publications/bibtex/?download=1&${filterQs}`
    : '/api/publications/bibtex/?download=1'

  const canEdit = (pub: Publication) => {
    if (!isApproved || !user.id) return false
    if (isDirector || isSiteAdmin) return true
    if (pub.created_by === user.id) return true
    return pub.authors?.some((a) => a.member?.id === user.id) ?? false
  }

  const openCreate = () => {
    setEditingId(null)
    setForm(makeEmptyForm())
    setFormError(null)
    setShowForm(true)
  }

  const openEdit = (pub: Publication) => {
    setEditingId(pub.id)
    setForm({
      title: pub.title,
      publication_type: pub.publication_type,
      year: pub.year ? String(pub.year) : '',
      venue: pub.venue ?? '',
      volume: pub.volume ?? '',
      issue: pub.issue ?? '',
      pages: pub.pages ?? '',
      doi: pub.doi ?? '',
      url: pub.url ?? '',
      abstract: pub.abstract ?? '',
      teams: pub.teams ?? [],
      authors:
        pub.authors?.length > 0
          ? pub.authors.map((a) => ({
              author_name: a.author_name,
              member: a.member ? String(a.member.id) : '',
            }))
          : [{ author_name: '', member: '' }],
    })
    setFormError(null)
    setShowForm(true)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setFormError(null)

    const yearNum = Number(form.year)
    if (!form.title.trim() || !yearNum || Number.isNaN(yearNum)) {
      setFormError(t('publications.validationError'))
      return
    }

    const authorsData: PublicationAuthorInput[] = form.authors
      .map((a) => ({
        author_name: a.author_name.trim(),
        member: a.member ? Number(a.member) : null,
      }))
      .filter((a) => a.author_name.length > 0)

    const payload = {
      title: form.title.trim(),
      publication_type: form.publication_type,
      year: yearNum,
      venue: form.venue.trim(),
      volume: form.volume.trim(),
      issue: form.issue.trim(),
      pages: form.pages.trim(),
      doi: form.doi.trim() || null,
      url: form.url.trim(),
      abstract: form.abstract.trim(),
      ...(form.teams.length > 0 ? { teams: form.teams } : editingId ? { teams: [] } : {}),
      authors_data: authorsData,
    }

    try {
      if (editingId) {
        await updatePublication({ id: editingId, data: payload })
      } else {
        await createPublication(payload)
      }
      setShowForm(false)
      setEditingId(null)
      setForm(makeEmptyForm())
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.data && typeof err.response.data === 'object') {
        const msg = Object.entries(err.response.data as Record<string, unknown>)
          .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(' ') : String(v)}`)
          .join(' · ')
        setFormError(msg || t('publications.saveError'))
      } else {
        setFormError(t('publications.saveError'))
      }
    }
  }

  const handleDelete = async (id: number) => {
    if (!window.confirm(t('publications.confirmDelete'))) return
    try {
      await deletePublication(id)
    } catch {
      setFormError(t('publications.saveError'))
    }
  }

  const toggleTeam = (teamId: number) => {
    setForm((prev) => ({
      ...prev,
      teams: prev.teams.includes(teamId)
        ? prev.teams.filter((id) => id !== teamId)
        : [...prev.teams, teamId],
    }))
  }

  const handleDOIImport = async (e: FormEvent) => {
    e.preventDefault()
    setDoiError(null)
    setDoiResult(null)
    const dois = doiInput
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean)
    if (dois.length === 0) {
      setDoiError(t('publications.doiEmptyError'))
      return
    }
    try {
      const res = await importDOIs(dois)
      setDoiResult({ imported: res.imported, failed: res.failed })
      if (res.imported.length > 0 && res.failed.length === 0) {
        setDoiInput('')
      }
    } catch {
      setDoiError(t('publications.doiImportError'))
    }
  }

  const resetFilters = () => {
    setFilters({})
    setAuthorDraft('')
    const next = new URLSearchParams(searchParams)
    next.delete('team')
    setSearchParams(next, { replace: true })
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h1 className="text-3xl font-bold text-gray-900">{t('publications.title')}</h1>
        <div className="flex flex-wrap gap-2">
          {isApproved && (
            <>
              <button
                type="button"
                onClick={openCreate}
                className="px-4 py-2 bg-primary-600 text-white rounded text-sm font-medium hover:bg-primary-700 transition-colors"
              >
                {t('publications.addPublication')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDOIForm((prev) => !prev)
                  setDoiError(null)
                  setDoiResult(null)
                }}
                className="px-4 py-2 border border-primary-600 text-primary-700 rounded text-sm font-medium hover:bg-primary-50 transition-colors"
              >
                {t('publications.importDOI')}
              </button>
            </>
          )}
          <a
            href={bibtexExportHref}
            className="px-4 py-2 border border-primary-600 text-primary-700 rounded text-sm font-medium hover:bg-primary-50 transition-colors"
          >
            {t('publications.exportBibtex')}
          </a>
        </div>
      </div>

      {/* Filter bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          setFilters((prev) => ({ ...prev, author: authorDraft.trim() || undefined }))
        }}
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 bg-white border rounded-lg p-4 shadow-sm mb-6"
      >
        <select
          aria-label={t('publications.filterByTeam')}
          value={filters.team ?? ''}
          onChange={(e) => {
            const val = e.target.value || undefined
            setFilters((prev) => ({ ...prev, team: val }))
            const next = new URLSearchParams(searchParams)
            if (val) {
              next.set('team', val)
            } else {
              next.delete('team')
            }
            setSearchParams(next, { replace: true })
          }}
          className="border border-gray-300 rounded px-3 py-2 text-sm bg-white"
        >
          <option value="">{t('publications.allTeams')}</option>
          {(teams ?? []).map((tm) => (
            <option key={tm.id} value={tm.slug}>
              {tm.acronym ? `${tm.acronym} — ${tm.name}` : tm.name}
            </option>
          ))}
        </select>

        <input
          type="text"
          aria-label={t('publications.filterByAuthor')}
          placeholder={t('publications.filterByAuthor')}
          value={authorDraft}
          onChange={(e) => setAuthorDraft(e.target.value)}
          className="border border-gray-300 rounded px-3 py-2 text-sm"
        />

        <input
          type="number"
          min="1900"
          max="2100"
          aria-label={t('publications.filterByYear')}
          placeholder={t('publications.filterByYear')}
          value={filters.year ?? ''}
          onChange={(e) => setFilters((prev) => ({ ...prev, year: e.target.value || undefined }))}
          className="border border-gray-300 rounded px-3 py-2 text-sm"
        />

        <select
          aria-label={t('publications.filterByType')}
          value={filters.type ?? ''}
          onChange={(e) => setFilters((prev) => ({ ...prev, type: e.target.value || undefined }))}
          className="border border-gray-300 rounded px-3 py-2 text-sm bg-white"
        >
          <option value="">{t('publications.allTypes')}</option>
          {PUB_TYPES.map((tp) => (
            <option key={tp} value={tp}>
              {t(`publications.type.${tp}`)}
            </option>
          ))}
        </select>

        <div className="flex gap-2">
          <button
            type="submit"
            className="flex-1 px-3 py-2 bg-primary-600 text-white rounded text-sm font-medium hover:bg-primary-700"
          >
            {t('common.search')}
          </button>
          <button
            type="button"
            onClick={resetFilters}
            className="px-3 py-2 border border-gray-300 text-gray-700 rounded text-sm hover:bg-gray-50"
          >
            {t('publications.resetFilters')}
          </button>
        </div>
      </form>

      {/* Crossref DOI Import Form */}
      {showDOIForm && isApproved && (
        <form
          onSubmit={handleDOIImport}
          className="bg-white border border-primary-200 rounded-lg p-5 shadow-sm mb-6 space-y-3"
        >
          <h2 className="text-lg font-semibold text-gray-900">{t('publications.importDOI')}</h2>
          <p className="text-xs text-gray-600">{t('publications.doiHint')}</p>
          <textarea
            rows={3}
            aria-label={t('publications.importDOI')}
            placeholder="10.1038/s41586-020-2649-2"
            value={doiInput}
            onChange={(e) => setDoiInput(e.target.value)}
            className="w-full border border-gray-300 rounded px-3 py-2 text-sm font-mono"
          />
          {doiError && (
            <div role="alert" className="rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {doiError}
            </div>
          )}
          {doiResult && (
            <div className="rounded border border-gray-200 bg-gray-50 px-3 py-2 text-sm space-y-1">
              {doiResult.imported.length > 0 && (
                <p className="text-green-700 font-medium">
                  {t('publications.doiImportedCount', { count: doiResult.imported.length })}
                </p>
              )}
              {doiResult.failed.length > 0 && (
                <ul className="text-red-700 list-disc list-inside text-xs">
                  {doiResult.failed.map((f, i) => (
                    <li key={i}>
                      <span className="font-mono">{f.doi}</span> : {f.reason}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowDOIForm(false)}
              className="px-4 py-2 border border-gray-300 text-gray-700 rounded text-sm hover:bg-gray-50"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={isImportingDOI}
              className="px-4 py-2 bg-primary-600 text-white rounded text-sm font-medium hover:bg-primary-700 disabled:opacity-50"
            >
              {isImportingDOI ? t('common.loading') : t('publications.importDOI')}
            </button>
          </div>
        </form>
      )}

      {/* Manual Add / Edit Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-primary-200 rounded-lg p-6 shadow-sm mb-8 space-y-4"
        >
          <h2 className="text-xl font-semibold text-gray-900">
            {editingId ? t('publications.editPublication') : t('publications.addPublication')}
          </h2>

          {formError && (
            <div role="alert" className="rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {formError}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="pub-title" className="block text-sm font-medium text-gray-800 mb-1">
                {t('publications.titleField')} *
              </label>
              <input
                id="pub-title"
                required
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="pub-type" className="block text-sm font-medium text-gray-800 mb-1">
                {t('publications.typeLabel')} *
              </label>
              <select
                id="pub-type"
                value={form.publication_type}
                onChange={(e) => setForm((p) => ({ ...p, publication_type: e.target.value }))}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm bg-white"
              >
                {PUB_TYPES.map((tp) => (
                  <option key={tp} value={tp}>
                    {t(`publications.type.${tp}`)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="pub-year" className="block text-sm font-medium text-gray-800 mb-1">
                {t('publications.year')} *
              </label>
              <input
                id="pub-year"
                type="number"
                required
                min="1900"
                max="2100"
                value={form.year}
                onChange={(e) => setForm((p) => ({ ...p, year: e.target.value }))}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="pub-venue" className="block text-sm font-medium text-gray-800 mb-1">
                {t('publications.venue')}
              </label>
              <input
                id="pub-venue"
                value={form.venue}
                onChange={(e) => setForm((p) => ({ ...p, venue: e.target.value }))}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="pub-volume" className="block text-sm font-medium text-gray-800 mb-1">
                {t('publications.volume')}
              </label>
              <input
                id="pub-volume"
                value={form.volume}
                onChange={(e) => setForm((p) => ({ ...p, volume: e.target.value }))}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="pub-issue" className="block text-sm font-medium text-gray-800 mb-1">
                  {t('publications.issue')}
                </label>
                <input
                  id="pub-issue"
                  value={form.issue}
                  onChange={(e) => setForm((p) => ({ ...p, issue: e.target.value }))}
                  className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="pub-pages" className="block text-sm font-medium text-gray-800 mb-1">
                  {t('publications.pages')}
                </label>
                <input
                  id="pub-pages"
                  value={form.pages}
                  onChange={(e) => setForm((p) => ({ ...p, pages: e.target.value }))}
                  className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label htmlFor="pub-doi" className="block text-sm font-medium text-gray-800 mb-1">
                {t('publications.doi')}
              </label>
              <input
                id="pub-doi"
                value={form.doi}
                onChange={(e) => setForm((p) => ({ ...p, doi: e.target.value }))}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="pub-url" className="block text-sm font-medium text-gray-800 mb-1">
                {t('publications.url')}
              </label>
              <input
                id="pub-url"
                type="url"
                value={form.url}
                onChange={(e) => setForm((p) => ({ ...p, url: e.target.value }))}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="pub-abstract" className="block text-sm font-medium text-gray-800 mb-1">
                {t('publications.abstract')}
              </label>
              <textarea
                id="pub-abstract"
                rows={3}
                value={form.abstract}
                onChange={(e) => setForm((p) => ({ ...p, abstract: e.target.value }))}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
              />
            </div>
          </div>

          {/* Authors */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-gray-800">{t('publications.authors')}</span>
              <button
                type="button"
                onClick={() =>
                  setForm((p) => ({ ...p, authors: [...p.authors, { author_name: '', member: '' }] }))
                }
                className="text-xs text-primary-600 hover:underline font-medium"
              >
                + {t('publications.addAuthor')}
              </button>
            </div>
            {form.authors.map((author, idx) => (
              <div key={idx} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto] items-center">
                <input
                  type="text"
                  placeholder={t('publications.authorNamePlaceholder')}
                  value={author.author_name}
                  onChange={(e) => {
                    const next = [...form.authors]
                    next[idx] = { ...next[idx], author_name: e.target.value }
                    setForm((p) => ({ ...p, authors: next }))
                  }}
                  className="border border-gray-300 rounded px-3 py-1.5 text-sm"
                />
                <select
                  aria-label={t('publications.linkedMember')}
                  value={author.member}
                  onChange={(e) => {
                    const memberId = e.target.value
                    const matched = members?.find((m) => String(m.user.id) === memberId)
                    const next = [...form.authors]
                    next[idx] = {
                      member: memberId,
                      author_name: next[idx].author_name || matched?.user.full_name || '',
                    }
                    setForm((p) => ({ ...p, authors: next }))
                  }}
                  className="border border-gray-300 rounded px-3 py-1.5 text-sm bg-white"
                >
                  <option value="">{t('publications.externalAuthor')}</option>
                  {(members ?? []).map((m) => (
                    <option key={m.user.id} value={String(m.user.id)}>
                      {m.user.full_name}
                    </option>
                  ))}
                </select>
                {form.authors.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setForm((p) => ({
                        ...p,
                        authors: p.authors.filter((_, i) => i !== idx),
                      }))
                    }
                    className="text-xs text-red-600 hover:underline px-2"
                  >
                    {t('common.delete')}
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* Teams */}
          {teams && teams.length > 0 && (
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-gray-800">{t('publications.teams')}</legend>
              <p className="text-xs text-gray-500">{t('publications.teamsAutoHint')}</p>
              <div className="flex flex-wrap gap-3">
                {teams.map((tm) => (
                  <label key={tm.id} className="inline-flex items-center gap-1.5 text-sm text-gray-700">
                    <input
                      type="checkbox"
                      checked={form.teams.includes(tm.id)}
                      onChange={() => toggleTeam(tm.id)}
                    />
                    {tm.acronym || tm.name}
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setShowForm(false)
                setEditingId(null)
              }}
              className="px-4 py-2 border border-gray-300 text-gray-700 rounded text-sm hover:bg-gray-50"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-4 py-2 bg-primary-600 text-white rounded text-sm font-medium hover:bg-primary-700 disabled:opacity-50"
            >
              {isSaving ? t('common.loading') : t('common.save')}
            </button>
          </div>
        </form>
      )}

      {isLoading && <p className="text-gray-500 italic">{t('common.loading')}</p>}
      {error && <p className="text-red-500">{t('common.error')}</p>}
      {!isLoading && !error && (!publications || publications.length === 0) && (
        <p className="text-gray-500 italic">{t('common.noResults')}</p>
      )}
      {!isLoading && !error && publications && publications.length > 0 && (
        <div className="space-y-6">
          {publications.map((pub) => (
            <article key={pub.id} className="border p-5 rounded-lg shadow-sm bg-white space-y-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h2 className="text-xl font-semibold text-gray-900">{pub.title}</h2>
                {canEdit(pub) && (
                  <div className="flex gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(pub)}
                      className="text-xs px-2.5 py-1 border border-gray-300 rounded text-gray-700 hover:bg-gray-50"
                    >
                      {t('common.edit')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(pub.id)}
                      className="text-xs px-2.5 py-1 border border-red-200 rounded text-red-700 hover:bg-red-50"
                    >
                      {t('common.delete')}
                    </button>
                  </div>
                )}
              </div>
              {pub.authors?.length > 0 && (
                <p className="text-sm text-gray-700">
                  <strong>{t('publications.authors')} :</strong>{' '}
                  {pub.authors.map((a) => a.author_name).join(', ')}
                </p>
              )}
              {pub.team_details?.length > 0 && (
                <p className="text-sm text-gray-700">
                  <strong>{t('publications.teams')} :</strong>{' '}
                  {pub.team_details.map((tm) => tm.acronym || tm.name).join(', ')}
                </p>
              )}
              {pub.abstract && <p className="text-gray-700 text-sm">{pub.abstract}</p>}
              <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-gray-600 pt-1">
                <span>
                  <strong>{t('publications.typeLabel')} :</strong>{' '}
                  {t(`publications.type.${pub.publication_type}`, pub.publication_type)}
                </span>
                {pub.year && (
                  <span>
                    <strong>{t('publications.year')} :</strong> {pub.year}
                  </span>
                )}
                {pub.venue && (
                  <span>
                    <strong>{t('publications.venue')} :</strong> {pub.venue}
                  </span>
                )}
                {pub.doi && (
                  <span>
                    <strong>{t('publications.doi')} :</strong> {pub.doi}
                  </span>
                )}
                {pub.url && (
                  <a
                    href={pub.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary-600 hover:underline"
                  >
                    {t('publications.url')}
                  </a>
                )}
                <a
                  href={`/api/publications/${pub.id}/bibtex/?download=1`}
                  className="text-primary-600 hover:underline"
                >
                  BibTeX
                </a>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
