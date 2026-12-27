import { useState, FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import axios from 'axios'
import { useAuth } from '@/hooks/useAuth'
import { useTeams } from '@/hooks/useTeams'
import { Offer, useOffers } from '@/hooks/useOffers'

const OFFER_TYPES = ['stage', 'pfe', 'these', 'postdoc'] as const

const STATUS_BADGE: Record<string, string> = {
  draft: 'bg-gray-100 text-gray-700',
  pending_review: 'bg-yellow-100 text-yellow-800',
  validated: 'bg-green-100 text-green-800',
  rejected: 'bg-red-100 text-red-800',
}

interface OfferFormState {
  title: string
  offer_type: string
  team: string
  duration: string
  deadline: string
  contact_email: string
  description: string
  requirements: string
}

const makeEmptyForm = (defaultEmail = '', defaultTeam = ''): OfferFormState => ({
  title: '',
  offer_type: 'stage',
  team: defaultTeam,
  duration: '',
  deadline: '',
  contact_email: defaultEmail,
  description: '',
  requirements: '',
})

/** Format an ISO YYYY-MM-DD date string in the active locale without timezone shift. */
function formatDeadline(value: string, locale: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return value
  const [, year, month, day] = match
  return new Date(Date.UTC(Number(year), Number(month) - 1, Number(day))).toLocaleDateString(
    locale,
    { timeZone: 'UTC' },
  )
}

export default function OffersPage() {
  const { t, i18n } = useTranslation()
  const { user, isApproved, isDirector, isSiteAdmin } = useAuth()
  const { teams } = useTeams()
  const {
    offers,
    isLoading,
    error,
    createOffer,
    updateOffer,
    deleteOffer,
    submitOffer,
    validateOffer,
    rejectOffer,
    isSaving,
    isTransitioning,
  } = useOffers()

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState<OfferFormState>(() => makeEmptyForm())
  const [formError, setFormError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const todayStr = new Date().toISOString().slice(0, 10)

  const canValidate = (offer: Offer) => {
    if (!isApproved || !user.id) return false
    if (isDirector || isSiteAdmin) return true
    const team = teams?.find((tm) => tm.id === offer.team)
    return Boolean(team?.leader && team.leader.id === user.id)
  }

  const canManage = (offer: Offer) => {
    if (!isApproved || !user.id) return false
    return canValidate(offer) || offer.supervisor === user.id
  }

  const openCreate = () => {
    setEditingId(null)
    setForm(makeEmptyForm(user.email ?? '', teams?.[0] ? String(teams[0].id) : ''))
    setFormError(null)
    setShowForm(true)
  }

  const openEdit = (offer: Offer) => {
    setEditingId(offer.id)
    setForm({
      title: offer.title,
      offer_type: offer.offer_type,
      team: offer.team ? String(offer.team) : '',
      duration: offer.duration ?? '',
      deadline: offer.deadline ?? '',
      contact_email: offer.contact_email ?? '',
      description: offer.description ?? '',
      requirements: offer.requirements ?? '',
    })
    setFormError(null)
    setShowForm(true)
  }

  const saveForm = async (statusToSet?: 'draft' | 'pending_review') => {
    setFormError(null)
    if (!form.title.trim() || !form.team || !form.deadline || !form.contact_email.trim() || !form.description.trim()) {
      setFormError(t('offers.validationError'))
      return
    }
    const payload = {
      title: form.title.trim(),
      offer_type: form.offer_type,
      team: Number(form.team),
      duration: form.duration.trim(),
      deadline: form.deadline,
      contact_email: form.contact_email.trim(),
      description: form.description.trim(),
      requirements: form.requirements.trim(),
      ...(statusToSet ? { status: statusToSet } : {}),
    }
    try {
      if (editingId) {
        await updateOffer({ id: editingId, data: payload })
      } else {
        await createOffer(payload)
      }
      setShowForm(false)
      setEditingId(null)
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.data && typeof err.response.data === 'object') {
        const msg = Object.entries(err.response.data as Record<string, unknown>)
          .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(' ') : String(v)}`)
          .join(' · ')
        setFormError(msg || t('offers.saveError'))
      } else {
        setFormError(t('offers.saveError'))
      }
    }
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    saveForm(editingId ? undefined : 'pending_review')
  }

  const runAction = async (fn: () => Promise<unknown>) => {
    setActionError(null)
    try {
      await fn()
    } catch {
      setActionError(t('offers.saveError'))
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h1 className="text-3xl font-bold text-gray-900">{t('offers.title')}</h1>
        {isApproved && (
          <button
            type="button"
            onClick={openCreate}
            className="px-4 py-2 bg-primary-600 text-white rounded text-sm font-medium hover:bg-primary-700 transition-colors"
          >
            {t('offers.addOffer')}
          </button>
        )}
      </div>

      {actionError && (
        <div role="alert" className="mb-4 rounded border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-800">
          {actionError}
        </div>
      )}

      {showForm && isApproved && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-primary-200 rounded-lg p-6 shadow-sm mb-8 space-y-4"
        >
          <h2 className="text-xl font-semibold text-gray-900">
            {editingId ? t('offers.editOffer') : t('offers.addOffer')}
          </h2>

          {formError && (
            <div role="alert" className="rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {formError}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="offer-title" className="block text-sm font-medium text-gray-800 mb-1">
                {t('offers.titleField')} *
              </label>
              <input
                id="offer-title"
                required
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="offer-type" className="block text-sm font-medium text-gray-800 mb-1">
                {t('offers.typeLabel')} *
              </label>
              <select
                id="offer-type"
                value={form.offer_type}
                onChange={(e) => setForm((p) => ({ ...p, offer_type: e.target.value }))}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm bg-white"
              >
                {OFFER_TYPES.map((tp) => (
                  <option key={tp} value={tp}>
                    {t(`offers.type.${tp}`)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="offer-team" className="block text-sm font-medium text-gray-800 mb-1">
                {t('offers.team')} *
              </label>
              <select
                id="offer-team"
                required
                value={form.team}
                onChange={(e) => setForm((p) => ({ ...p, team: e.target.value }))}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm bg-white"
              >
                <option value="">—</option>
                {(teams ?? []).map((tm) => (
                  <option key={tm.id} value={String(tm.id)}>
                    {tm.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="offer-duration" className="block text-sm font-medium text-gray-800 mb-1">
                {t('offers.duration')}
              </label>
              <input
                id="offer-duration"
                value={form.duration}
                onChange={(e) => setForm((p) => ({ ...p, duration: e.target.value }))}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="offer-deadline" className="block text-sm font-medium text-gray-800 mb-1">
                {t('offers.deadline')} *
              </label>
              <input
                id="offer-deadline"
                type="date"
                required
                value={form.deadline}
                onChange={(e) => setForm((p) => ({ ...p, deadline: e.target.value }))}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="offer-email" className="block text-sm font-medium text-gray-800 mb-1">
                {t('contact.email')} *
              </label>
              <input
                id="offer-email"
                type="email"
                required
                value={form.contact_email}
                onChange={(e) => setForm((p) => ({ ...p, contact_email: e.target.value }))}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="offer-desc" className="block text-sm font-medium text-gray-800 mb-1">
                {t('offers.descriptionField')} *
              </label>
              <textarea
                id="offer-desc"
                rows={3}
                required
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="offer-req" className="block text-sm font-medium text-gray-800 mb-1">
                {t('offers.requirements')}
              </label>
              <textarea
                id="offer-req"
                rows={2}
                value={form.requirements}
                onChange={(e) => setForm((p) => ({ ...p, requirements: e.target.value }))}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-2">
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
            {!editingId && (
              <button
                type="button"
                disabled={isSaving}
                onClick={() => saveForm('draft')}
                className="px-4 py-2 border border-primary-600 text-primary-700 rounded text-sm font-medium hover:bg-primary-50 disabled:opacity-50"
              >
                {t('offers.saveDraft')}
              </button>
            )}
            <button
              type="submit"
              disabled={isSaving}
              className="px-4 py-2 bg-primary-600 text-white rounded text-sm font-medium hover:bg-primary-700 disabled:opacity-50"
            >
              {isSaving ? t('common.loading') : editingId ? t('common.save') : t('offers.submitForReview')}
            </button>
          </div>
        </form>
      )}

      {isLoading && <p className="text-gray-500 italic">{t('common.loading')}</p>}
      {error && <p className="text-red-500">{t('common.error')}</p>}
      {!isLoading && !error && (!offers || offers.length === 0) && (
        <p className="text-gray-500 italic">{t('offers.noOffers')}</p>
      )}
      {!isLoading && !error && offers && offers.length > 0 && (
        <div className="grid gap-6">
          {offers.map((offer) => {
            const isExpired = Boolean(offer.deadline && offer.deadline < todayStr)
            return (
              <article key={offer.id} className="border p-5 rounded-lg shadow-sm bg-white space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-xl font-semibold text-gray-900">{offer.title}</h2>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-primary-50 text-primary-700">
                      {t(`offers.type.${offer.offer_type}`, offer.offer_type)}
                    </span>
                    {isApproved && (
                      <span
                        className={`text-xs font-medium px-2.5 py-1 rounded-full ${
                          STATUS_BADGE[offer.status] ?? 'bg-gray-100 text-gray-700'
                        }`}
                      >
                        {t(`offers.status.${offer.status}`, offer.status)}
                      </span>
                    )}
                    {isExpired && (
                      <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-gray-200 text-gray-700">
                        {t('offers.expired')}
                      </span>
                    )}
                  </div>
                </div>
                <p className="text-gray-700 text-sm whitespace-pre-line">{offer.description}</p>
                {offer.requirements && (
                  <p className="text-gray-600 text-sm">
                    <strong>{t('offers.requirements')} :</strong> {offer.requirements}
                  </p>
                )}
                <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-gray-600 pt-1">
                  {offer.supervisor_name && (
                    <span>
                      <strong>{t('offers.supervisor')} :</strong> {offer.supervisor_name}
                    </span>
                  )}
                  {offer.team_name && (
                    <span>
                      <strong>{t('offers.team')} :</strong> {offer.team_name}
                    </span>
                  )}
                  {offer.duration && (
                    <span>
                      <strong>{t('offers.duration')} :</strong> {offer.duration}
                    </span>
                  )}
                  <span>
                    <strong>{t('offers.deadline')} :</strong> {formatDeadline(offer.deadline, i18n.language)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  {offer.contact_email && (
                    <a
                      href={`mailto:${offer.contact_email}`}
                      className="inline-block px-4 py-1.5 bg-primary-600 text-white rounded text-sm hover:bg-primary-700 transition-colors"
                    >
                      {t('offers.contactSupervisor')}
                    </a>
                  )}
                  {canManage(offer) && (
                    <>
                      {(offer.status === 'draft' || offer.status === 'rejected') && (
                        <button
                          type="button"
                          disabled={isTransitioning}
                          onClick={() => runAction(() => submitOffer(offer.id))}
                          className="px-3 py-1.5 border border-primary-600 text-primary-700 rounded text-xs font-medium hover:bg-primary-50 disabled:opacity-50"
                        >
                          {t('offers.submitForReview')}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEdit(offer)}
                        className="px-3 py-1.5 border border-gray-300 text-gray-700 rounded text-xs hover:bg-gray-50"
                      >
                        {t('common.edit')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(t('offers.confirmDelete'))) {
                            runAction(() => deleteOffer(offer.id))
                          }
                        }}
                        className="px-3 py-1.5 border border-red-200 text-red-700 rounded text-xs hover:bg-red-50"
                      >
                        {t('common.delete')}
                      </button>
                    </>
                  )}
                  {canValidate(offer) && offer.status !== 'validated' && (
                    <button
                      type="button"
                      disabled={isTransitioning}
                      onClick={() => runAction(() => validateOffer(offer.id))}
                      className="px-3 py-1.5 bg-green-600 text-white rounded text-xs font-medium hover:bg-green-700 disabled:opacity-50"
                    >
                      {t('offers.validate')}
                    </button>
                  )}
                  {canValidate(offer) && offer.status !== 'rejected' && (
                    <button
                      type="button"
                      disabled={isTransitioning}
                      onClick={() => runAction(() => rejectOffer(offer.id))}
                      className="px-3 py-1.5 bg-red-600 text-white rounded text-xs font-medium hover:bg-red-700 disabled:opacity-50"
                    >
                      {t('offers.reject')}
                    </button>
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
