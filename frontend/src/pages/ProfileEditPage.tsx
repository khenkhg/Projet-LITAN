import { useEffect, useState, FormEvent, ChangeEvent } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import axios from 'axios'
import { useAuth } from '@/hooks/useAuth'
import { useMyProfile, VisibilityLevel } from '@/hooks/useMembers'
import MemberWorksSection from '@/components/profile/MemberWorksSection'

interface ProfileFormState {
  bio: string
  contact_email: string
  phone: string
  office_location: string
  research_domains: string
  orcid_id: string
  google_scholar_url: string
  researchgate_url: string
  linkedin_url: string
  website_url: string
  photo_visibility: VisibilityLevel
  bio_visibility: VisibilityLevel
  email_visibility: VisibilityLevel
  phone_visibility: VisibilityLevel
  office_location_visibility: VisibilityLevel
  research_domains_visibility: VisibilityLevel
  links_visibility: VisibilityLevel
}

const EMPTY_FORM: ProfileFormState = {
  bio: '',
  contact_email: '',
  phone: '',
  office_location: '',
  research_domains: '',
  orcid_id: '',
  google_scholar_url: '',
  researchgate_url: '',
  linkedin_url: '',
  website_url: '',
  photo_visibility: 'public',
  bio_visibility: 'public',
  email_visibility: 'internal',
  phone_visibility: 'private',
  office_location_visibility: 'internal',
  research_domains_visibility: 'public',
  links_visibility: 'public',
}

const VISIBILITY_OPTIONS: VisibilityLevel[] = ['public', 'internal', 'private']

function VisibilitySelect({
  id,
  value,
  onChange,
  label,
}: {
  id: string
  value: VisibilityLevel
  onChange: (val: VisibilityLevel) => void
  label: string
}) {
  const { t } = useTranslation()
  return (
    <select
      id={id}
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value as VisibilityLevel)}
      className="border border-gray-300 rounded px-2.5 py-1 text-xs bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-primary-500"
    >
      {VISIBILITY_OPTIONS.map((opt) => (
        <option key={opt} value={opt}>
          {t(`members.visibility.${opt}`)}
        </option>
      ))}
    </select>
  )
}

export default function ProfileEditPage() {
  const { t } = useTranslation()
  const { user, isAuthenticated, isApproved, isLoading: authLoading } = useAuth()
  const { profile, isLoading: profileLoading, error, updateProfile, isUpdating } = useMyProfile(
    isApproved ? user.id : undefined
  )

  const [form, setForm] = useState<ProfileFormState>(EMPTY_FORM)
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [saveSuccess, setSaveSuccess] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  useEffect(() => {
    if (!profile) return
    setForm({
      bio: profile.bio ?? '',
      contact_email: profile.contact_email ?? '',
      phone: profile.phone ?? '',
      office_location: profile.office_location ?? '',
      research_domains: profile.research_domains ?? '',
      orcid_id: profile.orcid_id ?? '',
      google_scholar_url: profile.google_scholar_url ?? '',
      researchgate_url: profile.researchgate_url ?? '',
      linkedin_url: profile.linkedin_url ?? '',
      website_url: profile.website_url ?? '',
      photo_visibility: profile.photo_visibility ?? 'public',
      bio_visibility: profile.bio_visibility ?? 'public',
      email_visibility: profile.email_visibility ?? 'internal',
      phone_visibility: profile.phone_visibility ?? 'private',
      office_location_visibility: profile.office_location_visibility ?? 'internal',
      research_domains_visibility: profile.research_domains_visibility ?? 'public',
      links_visibility: profile.links_visibility ?? 'public',
    })
  }, [profile])

  if (authLoading || (isApproved && profileLoading)) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <p className="text-gray-500 italic">{t('common.loading')}</p>
      </div>
    )
  }

  if (!isAuthenticated) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold text-gray-900">{t('members.editProfile')}</h1>
        <p className="text-gray-600">{t('profile.loginRequired')}</p>
        <a
          href="/accounts/google/login/"
          className="inline-block px-5 py-2.5 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700"
        >
          {t('auth.loginWithGoogle')}
        </a>
      </div>
    )
  }

  if (!isApproved) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold text-gray-900">{t('members.editProfile')}</h1>
        <p className="text-gray-600">
          {user.status === 'rejected' ? t('auth.rejectedMessage') : t('auth.pendingMessage')}
        </p>
        <Link to="/" className="text-primary-600 hover:underline text-sm">
          {t('common.back')}
        </Link>
      </div>
    )
  }

  const updateField = <K extends keyof ProfileFormState>(key: K, value: ProfileFormState[K]) => {
    setSaveSuccess(false)
    setSaveError(null)
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const handlePhotoChange = (e: ChangeEvent<HTMLInputElement>) => {
    setSaveSuccess(false)
    setSaveError(null)
    setPhotoFile(e.target.files?.[0] ?? null)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setSaveSuccess(false)
    setSaveError(null)

    try {
      if (photoFile) {
        const fd = new FormData()
        Object.entries(form).forEach(([k, v]) => fd.append(k, v))
        fd.append('photo', photoFile)
        await updateProfile(fd)
        setPhotoFile(null)
      } else {
        await updateProfile({ ...form })
      }
      setSaveSuccess(true)
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.data && typeof err.response.data === 'object') {
        const messages = Object.entries(err.response.data as Record<string, unknown>)
          .map(([field, val]) => `${field}: ${Array.isArray(val) ? val.join(' ') : String(val)}`)
          .join(' · ')
        setSaveError(messages || t('profile.saveError'))
      } else {
        setSaveError(t('profile.saveError'))
      }
    }
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-2">
        <h1 className="text-3xl font-bold text-gray-900">{t('members.editProfile')}</h1>
        <div className="flex items-center gap-3">
          {user.id && (
            <a
              href={`/api/auth/profiles/${user.id}/cv/`}
              className="px-3 py-1.5 border border-primary-600 text-primary-700 rounded text-sm font-medium hover:bg-primary-50 transition-colors"
            >
              {t('members.downloadCV')}
            </a>
          )}
          <Link to="/membres" className="text-sm text-primary-600 hover:underline">
            {t('common.back')}
          </Link>
        </div>
      </div>
      <p className="text-sm text-gray-600 mb-6">{t('profile.privacyHint')}</p>

      {error && <p className="text-red-600 mb-4">{t('common.error')}</p>}

      {saveSuccess && (
        <div role="status" className="mb-6 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          {t('profile.saveSuccess')}
        </div>
      )}
      {saveError && (
        <div role="alert" className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {saveError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6 bg-white border rounded-lg p-6 shadow-sm">
        {/* Photo */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="profile-photo" className="text-sm font-medium text-gray-900">
              {t('profile.photo')}
            </label>
            <VisibilitySelect
              id="photo_visibility"
              value={form.photo_visibility}
              onChange={(v) => updateField('photo_visibility', v)}
              label={`${t('profile.visibilityLabel')} - ${t('profile.photo')}`}
            />
          </div>
          <div className="flex items-center gap-4">
            {profile?.photo && (
              <img
                src={profile.photo}
                alt={profile.user.full_name}
                className="w-16 h-16 rounded-full object-cover border"
              />
            )}
            <input
              id="profile-photo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handlePhotoChange}
              className="text-sm text-gray-700"
            />
          </div>
          <p className="text-xs text-gray-500">{t('profile.photoHint')}</p>
        </div>

        {/* Bio */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="bio" className="text-sm font-medium text-gray-900">
              {t('members.bio')}
            </label>
            <VisibilitySelect
              id="bio_visibility"
              value={form.bio_visibility}
              onChange={(v) => updateField('bio_visibility', v)}
              label={`${t('profile.visibilityLabel')} - ${t('members.bio')}`}
            />
          </div>
          <textarea
            id="bio"
            rows={4}
            value={form.bio}
            onChange={(e) => updateField('bio', e.target.value)}
            className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>

        {/* Research domains */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="research_domains" className="text-sm font-medium text-gray-900">
              {t('members.researchDomains')}
            </label>
            <VisibilitySelect
              id="research_domains_visibility"
              value={form.research_domains_visibility}
              onChange={(v) => updateField('research_domains_visibility', v)}
              label={`${t('profile.visibilityLabel')} - ${t('members.researchDomains')}`}
            />
          </div>
          <textarea
            id="research_domains"
            rows={2}
            value={form.research_domains}
            onChange={(e) => updateField('research_domains', e.target.value)}
            className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>

        {/* Contact email */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="contact_email" className="text-sm font-medium text-gray-900">
              {t('contact.email')}
            </label>
            <VisibilitySelect
              id="email_visibility"
              value={form.email_visibility}
              onChange={(v) => updateField('email_visibility', v)}
              label={`${t('profile.visibilityLabel')} - ${t('contact.email')}`}
            />
          </div>
          <input
            id="contact_email"
            type="email"
            value={form.contact_email}
            onChange={(e) => updateField('contact_email', e.target.value)}
            className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>

        {/* Phone */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="phone" className="text-sm font-medium text-gray-900">
              {t('contact.phone')}
            </label>
            <VisibilitySelect
              id="phone_visibility"
              value={form.phone_visibility}
              onChange={(v) => updateField('phone_visibility', v)}
              label={`${t('profile.visibilityLabel')} - ${t('contact.phone')}`}
            />
          </div>
          <input
            id="phone"
            type="tel"
            value={form.phone}
            onChange={(e) => updateField('phone', e.target.value)}
            className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>

        {/* Office */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="office_location" className="text-sm font-medium text-gray-900">
              {t('profile.office')}
            </label>
            <VisibilitySelect
              id="office_location_visibility"
              value={form.office_location_visibility}
              onChange={(v) => updateField('office_location_visibility', v)}
              label={`${t('profile.visibilityLabel')} - ${t('profile.office')}`}
            />
          </div>
          <input
            id="office_location"
            type="text"
            value={form.office_location}
            onChange={(e) => updateField('office_location', e.target.value)}
            className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>

        {/* Links group */}
        <fieldset className="border border-gray-200 rounded-lg p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <legend className="text-sm font-semibold text-gray-900">{t('members.links')}</legend>
            <VisibilitySelect
              id="links_visibility"
              value={form.links_visibility}
              onChange={(v) => updateField('links_visibility', v)}
              label={`${t('profile.visibilityLabel')} - ${t('members.links')}`}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="orcid_id" className="block text-xs font-medium text-gray-700 mb-1">
                {t('profile.orcid')}
              </label>
              <input
                id="orcid_id"
                type="text"
                placeholder="0000-0000-0000-0000"
                value={form.orcid_id}
                onChange={(e) => updateField('orcid_id', e.target.value)}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
            <div>
              <label htmlFor="google_scholar_url" className="block text-xs font-medium text-gray-700 mb-1">
                {t('profile.googleScholar')}
              </label>
              <input
                id="google_scholar_url"
                type="url"
                value={form.google_scholar_url}
                onChange={(e) => updateField('google_scholar_url', e.target.value)}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
            <div>
              <label htmlFor="researchgate_url" className="block text-xs font-medium text-gray-700 mb-1">
                {t('profile.researchGate')}
              </label>
              <input
                id="researchgate_url"
                type="url"
                value={form.researchgate_url}
                onChange={(e) => updateField('researchgate_url', e.target.value)}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
            <div>
              <label htmlFor="linkedin_url" className="block text-xs font-medium text-gray-700 mb-1">
                {t('profile.linkedin')}
              </label>
              <input
                id="linkedin_url"
                type="url"
                value={form.linkedin_url}
                onChange={(e) => updateField('linkedin_url', e.target.value)}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="website_url" className="block text-xs font-medium text-gray-700 mb-1">
                {t('profile.website')}
              </label>
              <input
                id="website_url"
                type="url"
                value={form.website_url}
                onChange={(e) => updateField('website_url', e.target.value)}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
          </div>
        </fieldset>

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="submit"
            disabled={isUpdating}
            className="px-5 py-2.5 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 transition-colors disabled:opacity-50"
          >
            {isUpdating ? t('common.loading') : t('common.save')}
          </button>
        </div>
      </form>

      <MemberWorksSection enabled={isApproved} />
    </div>
  )
}
