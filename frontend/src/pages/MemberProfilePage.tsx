import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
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
  SuccessBanner,
} from '@/components/ui/common'
import type {
  MemberProfile,
  MemberWork,
  PaginatedResponse,
  Publication,
  VisibilityLevel,
  WorkCategory,
  WorkStatus,
} from '@/types'

function VisibilitySelect({
  value,
  onChange,
}: {
  value: VisibilityLevel
  onChange: (val: VisibilityLevel) => void
}) {
  const { t } = useTranslation()
  return (
    <select
      aria-label={t('members.visibility.label')}
      value={value}
      onChange={(e) => onChange(e.target.value as VisibilityLevel)}
      className="rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs bg-gray-50"
    >
      <option value="public">{t('members.visibility.public')}</option>
      <option value="internal">{t('members.visibility.internal')}</option>
      <option value="private">{t('members.visibility.private')}</option>
    </select>
  )
}

export default function MemberProfilePage() {
  const { slug } = useParams<{ slug: string }>()
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { user, isApproved, isDirector, isSiteAdmin } = useAuth()

  const [editingProfile, setEditingProfile] = useState(false)
  const [profileSuccess, setProfileSuccess] = useState('')
  const [profileError, setProfileError] = useState('')
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [formState, setFormState] = useState<Partial<MemberProfile>>({})

  // Work form state
  const [showWorkForm, setShowWorkForm] = useState(false)
  const [editingWork, setEditingWork] = useState<MemberWork | null>(null)
  const [workError, setWorkError] = useState('')
  const [workForm, setWorkForm] = useState({
    category: 'project' as WorkCategory,
    title: '',
    description: '',
    role: '',
    status: 'ongoing' as WorkStatus,
    start_date: '',
    end_date: '',
    institution_or_partner: '',
    include_in_cv: true,
    visibility: 'public' as VisibilityLevel,
    order: 0,
  })

  const { data: profile, isLoading, isError } = useQuery<MemberProfile>({
    queryKey: ['profile', slug],
    queryFn: async () => (await api.get<MemberProfile>(`/auth/profiles/${slug}/`)).data,
    enabled: Boolean(slug),
  })

  const { data: worksData } = useQuery<PaginatedResponse<MemberWork>>({
    queryKey: ['works', slug],
    queryFn: async () =>
      (await api.get<PaginatedResponse<MemberWork>>(`/works/?member_slug=${slug}&page_size=100`)).data,
    enabled: Boolean(slug),
  })

  const { data: pubsData } = useQuery<PaginatedResponse<Publication>>({
    queryKey: ['publications', 'author', slug],
    queryFn: async () =>
      (await api.get<PaginatedResponse<Publication>>(`/publications/?author=${slug}&page_size=100`)).data,
    enabled: Boolean(slug),
  })

  const canEdit = Boolean(
    profile && isApproved && (user.id === profile.user_id || isDirector || isSiteAdmin)
  )

  const openProfileEditor = () => {
    if (!profile) return
    setFormState({
      bio: profile.bio || '',
      bio_visibility: profile.bio_visibility || 'public',
      photo_visibility: profile.photo_visibility || 'public',
      contact_email: profile.contact_email || '',
      email_visibility: profile.email_visibility || 'internal',
      phone: profile.phone || '',
      phone_visibility: profile.phone_visibility || 'private',
      office_location: profile.office_location || '',
      office_location_visibility: profile.office_location_visibility || 'internal',
      research_domains: profile.research_domains || '',
      research_domains_visibility: profile.research_domains_visibility || 'public',
      orcid_id: profile.orcid_id || '',
      google_scholar_url: profile.google_scholar_url || '',
      researchgate_url: profile.researchgate_url || '',
      linkedin_url: profile.linkedin_url || '',
      website_url: profile.website_url || '',
      links_visibility: profile.links_visibility || 'public',
    })
    setPhotoFile(null)
    setProfileError('')
    setProfileSuccess('')
    setEditingProfile(true)
  }

  const saveProfileMutation = useMutation({
    mutationFn: async () => {
      const fd = new FormData()
      Object.entries(formState).forEach(([key, val]) => {
        if (val !== undefined && val !== null) fd.append(key, String(val))
      })
      if (photoFile) fd.append('photo', photoFile)
      await api.patch(`/auth/profiles/${slug}/`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['profile', slug] })
      queryClient.invalidateQueries({ queryKey: ['profiles'] })
      setEditingProfile(false)
      setProfileSuccess(t('members.profileSaved'))
    },
    onError: (err) => setProfileError(extractApiError(err, t('common.error'))),
  })

  const resetWorkForm = () => {
    setEditingWork(null)
    setWorkForm({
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
      order: 0,
    })
    setWorkError('')
    setShowWorkForm(false)
  }

  const openEditWork = (work: MemberWork) => {
    setEditingWork(work)
    setWorkForm({
      category: work.category,
      title: work.title,
      description: work.description || '',
      role: work.role || '',
      status: work.status,
      start_date: work.start_date || '',
      end_date: work.end_date || '',
      institution_or_partner: work.institution_or_partner || '',
      include_in_cv: work.include_in_cv,
      visibility: work.visibility,
      order: work.order,
    })
    setWorkError('')
    setShowWorkForm(true)
  }

  const saveWorkMutation = useMutation({
    mutationFn: async () => {
      const payload: Record<string, unknown> = {
        ...workForm,
        start_date: workForm.start_date || null,
        end_date: workForm.end_date || null,
      }
      if (!editingWork && profile && (isDirector || isSiteAdmin) && user.id !== profile.user_id) {
        payload.member = profile.user_id
      }
      if (editingWork) {
        await api.patch(`/works/${editingWork.id}/`, payload)
      } else {
        await api.post('/works/', payload)
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['works', slug] })
      resetWorkForm()
    },
    onError: (err) => setWorkError(extractApiError(err, t('common.error'))),
  })

  const deleteWorkMutation = useMutation({
    mutationFn: async (id: number) => api.delete(`/works/${id}/`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['works', slug] }),
  })

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12">
        <LoadingState />
      </div>
    )
  }

  if (isError || !profile) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12">
        <ErrorBanner message={t('common.notFound')} />
        <Link to="/membres" className="text-primary-600 hover:underline text-sm">
          {t('common.back')}
        </Link>
      </div>
    )
  }

  const works = worksData?.results ?? []
  const publications = pubsData?.results ?? []

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <Link to="/membres" className="text-sm text-primary-600 hover:underline inline-block">
        ← {t('members.title')}
      </Link>

      {profileSuccess && <SuccessBanner message={profileSuccess} />}

      {/* Profile Header */}
      <div className="bg-white border border-gray-200 rounded-xl p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col sm:flex-row gap-6 items-start">
          {profile.photo ? (
            <img
              src={profile.photo}
              alt={profile.full_name}
              className="w-28 h-28 rounded-full object-cover shrink-0 border border-gray-200"
            />
          ) : (
            <div className="w-28 h-28 rounded-full bg-primary-100 text-primary-700 font-bold text-3xl flex items-center justify-center shrink-0">
              {profile.full_name.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="flex-1 min-w-0">
            <h1 className="text-3xl font-bold text-gray-900">{profile.full_name}</h1>
            <div className="flex flex-wrap gap-2 mt-2">
              {profile.member_type && (
                <Badge variant="blue">{t(`members.type.${profile.member_type}`)}</Badge>
              )}
              {profile.team && (
                <Link to={`/equipes/${profile.team.slug}`}>
                  <Badge variant="gray">{profile.team.name}</Badge>
                </Link>
              )}
            </div>
            <div className="mt-4 space-y-1 text-sm text-gray-600">
              {profile.email && (
                <p>
                  <span className="font-medium">{t('members.email')} :</span>{' '}
                  <a href={`mailto:${profile.email}`} className="text-primary-600 hover:underline">
                    {profile.email}
                  </a>
                </p>
              )}
              {profile.phone && (
                <p>
                  <span className="font-medium">{t('members.phone')} :</span> {profile.phone}
                </p>
              )}
              {profile.office_location && (
                <p>
                  <span className="font-medium">{t('members.office')} :</span>{' '}
                  {profile.office_location}
                </p>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <a
              href={`/api/auth/profiles/${profile.slug}/cv/`}
              className="px-4 py-2 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700 transition-colors"
            >
              {t('members.downloadCV')}
            </a>
            {canEdit && (
              <button
                type="button"
                onClick={openProfileEditor}
                className="px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50"
              >
                {t('members.editProfile')}
              </button>
            )}
          </div>
        </div>

        {/* Bio, Research domains, Links */}
        {(profile.bio || profile.research_domains || profile.orcid_id || profile.google_scholar_url || profile.researchgate_url || profile.linkedin_url || profile.website_url) && (
          <div className="mt-6 pt-6 border-t border-gray-100 grid grid-cols-1 md:grid-cols-2 gap-6">
            {profile.bio && (
              <div>
                <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-2">
                  {t('members.bio')}
                </h2>
                <p className="text-gray-700 text-sm whitespace-pre-line">{profile.bio}</p>
              </div>
            )}
            <div className="space-y-4">
              {profile.research_domains && (
                <div>
                  <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-2">
                    {t('members.researchDomains')}
                  </h2>
                  <p className="text-gray-700 text-sm whitespace-pre-line">
                    {profile.research_domains}
                  </p>
                </div>
              )}
              {(profile.orcid_id || profile.google_scholar_url || profile.researchgate_url || profile.linkedin_url || profile.website_url) && (
                <div>
                  <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-2">
                    {t('members.links')}
                  </h2>
                  <div className="flex flex-wrap gap-2 text-sm">
                    {profile.orcid_id && (
                      <a
                        href={`https://orcid.org/${profile.orcid_id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1 bg-gray-100 rounded hover:bg-gray-200 text-primary-700"
                      >
                        {t('members.orcid')}
                      </a>
                    )}
                    {profile.google_scholar_url && (
                      <a
                        href={profile.google_scholar_url}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1 bg-gray-100 rounded hover:bg-gray-200 text-primary-700"
                      >
                        {t('members.googleScholar')}
                      </a>
                    )}
                    {profile.researchgate_url && (
                      <a
                        href={profile.researchgate_url}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1 bg-gray-100 rounded hover:bg-gray-200 text-primary-700"
                      >
                        {t('members.researchGate')}
                      </a>
                    )}
                    {profile.linkedin_url && (
                      <a
                        href={profile.linkedin_url}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1 bg-gray-100 rounded hover:bg-gray-200 text-primary-700"
                      >
                        {t('members.linkedIn')}
                      </a>
                    )}
                    {profile.website_url && (
                      <a
                        href={profile.website_url}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1 bg-gray-100 rounded hover:bg-gray-200 text-primary-700"
                      >
                        {t('members.website')}
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Profile Editor */}
      {editingProfile && (
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault()
            setProfileError('')
            saveProfileMutation.mutate()
          }}
          className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm space-y-5"
        >
          <div>
            <h2 className="text-lg font-semibold text-gray-900">{t('members.editProfile')}</h2>
            <p className="text-xs text-gray-500 mt-1">{t('members.privacyNotice')}</p>
          </div>
          {profileError && <ErrorBanner message={profileError} />}

          {/* Photo */}
          <div className="flex flex-col sm:flex-row sm:items-end gap-3 justify-between">
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t('members.photo')}
              </label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
                className="text-sm"
              />
              <p className="text-xs text-gray-500 mt-1">{t('members.photoHelp')}</p>
            </div>
            <VisibilitySelect
              value={formState.photo_visibility || 'public'}
              onChange={(val) => setFormState({ ...formState, photo_visibility: val })}
            />
          </div>

          {/* Bio */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-sm font-medium text-gray-700">{t('members.bio')}</label>
              <VisibilitySelect
                value={formState.bio_visibility || 'public'}
                onChange={(val) => setFormState({ ...formState, bio_visibility: val })}
              />
            </div>
            <textarea
              rows={3}
              value={formState.bio || ''}
              onChange={(e) => setFormState({ ...formState, bio: e.target.value })}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
          </div>

          {/* Contact Email */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-sm font-medium text-gray-700">{t('members.email')}</label>
              <VisibilitySelect
                value={formState.email_visibility || 'internal'}
                onChange={(val) => setFormState({ ...formState, email_visibility: val })}
              />
            </div>
            <input
              type="email"
              value={formState.contact_email || ''}
              onChange={(e) => setFormState({ ...formState, contact_email: e.target.value })}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
          </div>

          {/* Phone */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-sm font-medium text-gray-700">{t('members.phone')}</label>
              <VisibilitySelect
                value={formState.phone_visibility || 'private'}
                onChange={(val) => setFormState({ ...formState, phone_visibility: val })}
              />
            </div>
            <input
              type="text"
              value={formState.phone || ''}
              onChange={(e) => setFormState({ ...formState, phone: e.target.value })}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
          </div>

          {/* Office */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-sm font-medium text-gray-700">{t('members.office')}</label>
              <VisibilitySelect
                value={formState.office_location_visibility || 'internal'}
                onChange={(val) => setFormState({ ...formState, office_location_visibility: val })}
              />
            </div>
            <input
              type="text"
              value={formState.office_location || ''}
              onChange={(e) => setFormState({ ...formState, office_location: e.target.value })}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
          </div>

          {/* Research domains */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-sm font-medium text-gray-700">
                {t('members.researchDomains')}
              </label>
              <VisibilitySelect
                value={formState.research_domains_visibility || 'public'}
                onChange={(val) => setFormState({ ...formState, research_domains_visibility: val })}
              />
            </div>
            <textarea
              rows={2}
              value={formState.research_domains || ''}
              onChange={(e) => setFormState({ ...formState, research_domains: e.target.value })}
              placeholder={t('members.domainsHelp')}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
          </div>

          {/* External links */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-gray-700">{t('members.links')}</span>
              <VisibilitySelect
                value={formState.links_visibility || 'public'}
                onChange={(val) => setFormState({ ...formState, links_visibility: val })}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder={t('members.orcid')}
                value={formState.orcid_id || ''}
                onChange={(e) => setFormState({ ...formState, orcid_id: e.target.value })}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
              <input
                type="url"
                placeholder={t('members.googleScholar')}
                value={formState.google_scholar_url || ''}
                onChange={(e) => setFormState({ ...formState, google_scholar_url: e.target.value })}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
              <input
                type="url"
                placeholder={t('members.researchGate')}
                value={formState.researchgate_url || ''}
                onChange={(e) => setFormState({ ...formState, researchgate_url: e.target.value })}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
              <input
                type="url"
                placeholder={t('members.linkedIn')}
                value={formState.linkedin_url || ''}
                onChange={(e) => setFormState({ ...formState, linkedin_url: e.target.value })}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
              <input
                type="url"
                placeholder={t('members.website')}
                value={formState.website_url || ''}
                onChange={(e) => setFormState({ ...formState, website_url: e.target.value })}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm sm:col-span-2"
              />
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saveProfileMutation.isPending}
              className="px-4 py-2 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700 disabled:opacity-50"
            >
              {saveProfileMutation.isPending ? t('common.saving') : t('members.saveProfile')}
            </button>
            <button
              type="button"
              onClick={() => setEditingProfile(false)}
              className="px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50"
            >
              {t('common.cancel')}
            </button>
          </div>
        </form>
      )}

      {/* Works section */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-2xl font-bold text-gray-900">{t('members.works')}</h2>
          {canEdit && (
            <button
              type="button"
              onClick={() => {
                resetWorkForm()
                setShowWorkForm(true)
              }}
              className="px-4 py-2 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700"
            >
              {t('members.worksSection.addWork')}
            </button>
          )}
        </div>

        {showWorkForm && (
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault()
              setWorkError('')
              saveWorkMutation.mutate()
            }}
            className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm mb-6 space-y-4"
          >
            <h3 className="font-semibold text-gray-900">
              {editingWork ? t('members.worksSection.editWork') : t('members.worksSection.addWork')}
            </h3>
            {workError && <ErrorBanner message={workError} />}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={workForm.category}
                onChange={(e) => setWorkForm({ ...workForm, category: e.target.value as WorkCategory })}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
              >
                <option value="project">{t('members.worksSection.categories.project')}</option>
                <option value="internship">{t('members.worksSection.categories.internship')}</option>
                <option value="supervision">{t('members.worksSection.categories.supervision')}</option>
              </select>
              <select
                value={workForm.status}
                onChange={(e) => setWorkForm({ ...workForm, status: e.target.value as WorkStatus })}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
              >
                <option value="ongoing">{t('members.worksSection.statuses.ongoing')}</option>
                <option value="completed">{t('members.worksSection.statuses.completed')}</option>
              </select>
              <VisibilitySelect
                value={workForm.visibility}
                onChange={(val) => setWorkForm({ ...workForm, visibility: val })}
              />
            </div>
            <input
              type="text"
              required
              placeholder={t('members.worksSection.title')}
              value={workForm.title}
              onChange={(e) => setWorkForm({ ...workForm, title: e.target.value })}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder={t('members.worksSection.role')}
                value={workForm.role}
                onChange={(e) => setWorkForm({ ...workForm, role: e.target.value })}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder={t('members.worksSection.institution')}
                value={workForm.institution_or_partner}
                onChange={(e) => setWorkForm({ ...workForm, institution_or_partner: e.target.value })}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
              <input
                type="date"
                value={workForm.start_date}
                onChange={(e) => setWorkForm({ ...workForm, start_date: e.target.value })}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
              <input
                type="date"
                value={workForm.end_date}
                onChange={(e) => setWorkForm({ ...workForm, end_date: e.target.value })}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
            </div>
            <textarea
              rows={2}
              placeholder={t('members.worksSection.description')}
              value={workForm.description}
              onChange={(e) => setWorkForm({ ...workForm, description: e.target.value })}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
            <label className="inline-flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={workForm.include_in_cv}
                onChange={(e) => setWorkForm({ ...workForm, include_in_cv: e.target.checked })}
                className="rounded border-gray-300"
              />
              {t('members.worksSection.includeInCv')}
            </label>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={saveWorkMutation.isPending}
                className="px-4 py-2 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700"
              >
                {t('common.save')}
              </button>
              <button
                type="button"
                onClick={resetWorkForm}
                className="px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50"
              >
                {t('common.cancel')}
              </button>
            </div>
          </form>
        )}

        {works.length === 0 ? (
          <EmptyState message={t('members.noWorks')} />
        ) : (
          <div className="space-y-3">
            {works.map((work) => (
              <div
                key={work.id}
                className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="blue">
                      {t(`members.worksSection.categories.${work.category}`)}
                    </Badge>
                    <Badge variant={work.status === 'ongoing' ? 'yellow' : 'green'}>
                      {t(`members.worksSection.statuses.${work.status}`)}
                    </Badge>
                    {canEdit && (
                      <Badge variant="gray">{t(`members.visibility.${work.visibility}`)}</Badge>
                    )}
                  </div>
                  {canEdit && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => openEditWork(work)}
                        className="text-xs text-primary-600 hover:underline"
                      >
                        {t('common.edit')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(t('members.worksSection.deleteConfirm'))) {
                            deleteWorkMutation.mutate(work.id)
                          }
                        }}
                        className="text-xs text-red-600 hover:underline"
                      >
                        {t('common.delete')}
                      </button>
                    </div>
                  )}
                </div>
                <h3 className="font-semibold text-gray-900">{work.title}</h3>
                {(work.role || work.institution_or_partner || work.start_date) && (
                  <p className="text-xs text-gray-500 mt-1">
                    {[work.role, work.institution_or_partner, work.start_date && `${work.start_date} – ${work.end_date || '…'}`]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                )}
                {work.description && <p className="text-sm text-gray-700 mt-2">{work.description}</p>}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Publications linked automatically */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-2xl font-bold text-gray-900">{t('members.publications')}</h2>
          <a
            href={`/api/publications/bibtex/?author=${encodeURIComponent(profile.slug)}`}
            className="text-sm text-primary-600 hover:underline font-medium"
          >
            {t('publications.exportFilteredBibtex')}
          </a>
        </div>
        {publications.length === 0 ? (
          <EmptyState message={t('members.noPublications')} />
        ) : (
          <div className="divide-y divide-gray-200 bg-white border border-gray-200 rounded-xl shadow-sm">
            {publications.map((pub) => (
              <div key={pub.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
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
                <a
                  href={`/api/publications/${pub.id}/bibtex/`}
                  className="text-xs font-medium px-3 py-1.5 border border-gray-300 rounded hover:bg-gray-50 shrink-0"
                >
                  {t('publications.exportBibtex')}
                </a>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
