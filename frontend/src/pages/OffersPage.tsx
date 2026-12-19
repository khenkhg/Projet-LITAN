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
} from '@/components/ui/common'
import type { OfferItem, OfferStatus, OfferType, PaginatedResponse, Team } from '@/types'

const OFFER_TYPES: OfferType[] = ['stage', 'pfe', 'these', 'postdoc']

export default function OffersPage() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { user, isApproved, isDirector, isSiteAdmin, isTeamLeader } = useAuth()
  const canManageSite = isApproved && (isDirector || isSiteAdmin)
  const canReview = canManageSite || (isApproved && isTeamLeader)

  const [tab, setTab] = useState<'public' | 'mine' | 'to_review'>('public')
  const [typeFilter, setTypeFilter] = useState('')
  const [teamFilter, setTeamFilter] = useState('')

  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<OfferItem | null>(null)
  const [formError, setFormError] = useState('')
  const [form, setForm] = useState({
    title: '',
    offer_type: 'pfe' as OfferType,
    team_id: '',
    description: '',
    requirements: '',
    duration: '',
    deadline: '',
    contact_email: '',
  })

  const { data: teamsData } = useQuery<PaginatedResponse<Team>>({
    queryKey: ['teams'],
    queryFn: async () => (await api.get<PaginatedResponse<Team>>('/teams/?page_size=50')).data,
  })

  const { data: offersData, isLoading } = useQuery<PaginatedResponse<OfferItem>>({
    queryKey: ['offers', tab, typeFilter, teamFilter],
    queryFn: async () => {
      const params = new URLSearchParams({ page_size: '100' })
      if (typeFilter) params.set('offer_type', typeFilter)
      if (teamFilter) params.set('team', teamFilter)
      if (tab === 'mine') params.set('mine', '1')
      if (tab === 'to_review') params.set('to_review', '1')
      if (tab === 'public') params.set('status', 'validated')
      return (await api.get<PaginatedResponse<OfferItem>>(`/offers/?${params.toString()}`)).data
    },
  })

  const teams = teamsData?.results ?? []
  const todayStr = new Date().toISOString().slice(0, 10)
  // On public tab, backend already filters expired & unvalidated offers;
  // for logged-in supervisors viewing the public tab, ensure only validated non-expired show there.
  const offers = (offersData?.results ?? []).filter((o) =>
    tab === 'public' ? o.status === 'validated' && o.deadline >= todayStr : true
  )

  const resetForm = () => {
    setEditing(null)
    setForm({
      title: '',
      offer_type: 'pfe',
      team_id: teams[0] ? String(teams[0].id) : '',
      description: '',
      requirements: '',
      duration: '',
      deadline: '',
      contact_email: user.email || '',
    })
    setFormError('')
    setShowForm(false)
  }

  const openEdit = (offer: OfferItem) => {
    setEditing(offer)
    setForm({
      title: offer.title,
      offer_type: offer.offer_type,
      team_id: String(offer.team_id),
      description: offer.description,
      requirements: offer.requirements || '',
      duration: offer.duration || '',
      deadline: offer.deadline,
      contact_email: offer.contact_email,
    })
    setFormError('')
    setShowForm(true)
  }

  const saveMutation = useMutation({
    mutationFn: async (initialStatus: OfferStatus) => {
      const payload = {
        ...form,
        team_id: Number(form.team_id),
        status: editing ? undefined : initialStatus,
      }
      if (editing) {
        await api.patch(`/offers/${editing.id}/`, payload)
      } else {
        await api.post('/offers/', payload)
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['offers'] })
      resetForm()
      setTab('mine')
    },
    onError: (err) => setFormError(extractApiError(err, t('common.error'))),
  })

  const actionMutation = useMutation({
    mutationFn: async ({ id, action }: { id: number; action: 'submit' | 'validate' | 'reject' }) =>
      api.post(`/offers/${id}/${action}/`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['offers'] }),
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => api.delete(`/offers/${id}/`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['offers'] }),
  })

  const statusVariant = (s: OfferStatus) => {
    if (s === 'validated') return 'green'
    if (s === 'pending_review') return 'yellow'
    if (s === 'rejected') return 'red'
    return 'gray'
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <PageHeader
        title={t('offers.title')}
        subtitle={t('offers.subtitle')}
        actions={
          isApproved && (
            <button
              type="button"
              onClick={() => {
                resetForm()
                setShowForm(true)
              }}
              className="px-4 py-2 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700"
            >
              {t('offers.addOffer')}
            </button>
          )
        }
      />

      {/* Tabs */}
      {isApproved && (
        <div className="flex flex-wrap gap-2 mb-6 border-b border-gray-200 pb-3">
          <button
            type="button"
            onClick={() => setTab('public')}
            className={`px-4 py-2 text-sm font-medium rounded-lg ${
              tab === 'public' ? 'bg-primary-700 text-white' : 'text-gray-700 hover:bg-gray-100'
            }`}
          >
            {t('offers.tabs.public')}
          </button>
          <button
            type="button"
            onClick={() => setTab('mine')}
            className={`px-4 py-2 text-sm font-medium rounded-lg ${
              tab === 'mine' ? 'bg-primary-700 text-white' : 'text-gray-700 hover:bg-gray-100'
            }`}
          >
            {t('offers.tabs.mine')}
          </button>
          {canReview && (
            <button
              type="button"
              onClick={() => setTab('to_review')}
              className={`px-4 py-2 text-sm font-medium rounded-lg ${
                tab === 'to_review' ? 'bg-primary-700 text-white' : 'text-gray-700 hover:bg-gray-100'
              }`}
            >
              {t('offers.tabs.toReview')}
            </button>
          )}
        </div>
      )}

      {/* Offer creation/edit form */}
      {showForm && (
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault()
            setFormError('')
            saveMutation.mutate('pending_review')
          }}
          className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm mb-8 space-y-4"
        >
          <h2 className="text-lg font-semibold text-gray-900">
            {editing ? t('offers.editOffer') : t('offers.addOffer')}
          </h2>
          {formError && <ErrorBanner message={formError} />}
          <input
            type="text"
            required
            placeholder={t('offers.form.title')}
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={form.offer_type}
              onChange={(e) => setForm({ ...form, offer_type: e.target.value as OfferType })}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
            >
              {OFFER_TYPES.map((tp) => (
                <option key={tp} value={tp}>
                  {t(`offers.type.${tp}`)}
                </option>
              ))}
            </select>
            <select
              required
              value={form.team_id}
              onChange={(e) => setForm({ ...form, team_id: e.target.value })}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
            >
              <option value="">{t('offers.form.team')}</option>
              {teams.map((tm) => (
                <option key={tm.id} value={tm.id}>
                  {tm.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder={t('offers.form.duration')}
              value={form.duration}
              onChange={(e) => setForm({ ...form, duration: e.target.value })}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                {t('offers.form.deadline')}
              </label>
              <input
                type="date"
                required
                value={form.deadline}
                onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                {t('offers.form.contactEmail')}
              </label>
              <input
                type="email"
                required
                value={form.contact_email}
                onChange={(e) => setForm({ ...form, contact_email: e.target.value })}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <textarea
            rows={4}
            required
            placeholder={t('offers.form.description')}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
          />
          <textarea
            rows={2}
            placeholder={t('offers.form.requirements')}
            value={form.requirements}
            onChange={(e) => setForm({ ...form, requirements: e.target.value })}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={saveMutation.isPending}
              className="px-4 py-2 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700 disabled:opacity-50"
            >
              {editing ? t('common.save') : t('offers.form.submitNow')}
            </button>
            {!editing && (
              <button
                type="button"
                disabled={saveMutation.isPending}
                onClick={() => saveMutation.mutate('draft')}
                className="px-4 py-2 border border-primary-300 text-primary-700 text-sm font-medium rounded-lg hover:bg-primary-50"
              >
                {t('offers.form.saveDraft')}
              </button>
            )}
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

      {/* Filters */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 mb-6 flex flex-wrap gap-4">
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm min-w-[180px]"
        >
          <option value="">{t('offers.allTypes')}</option>
          {OFFER_TYPES.map((tp) => (
            <option key={tp} value={tp}>
              {t(`offers.type.${tp}`)}
            </option>
          ))}
        </select>
        <select
          value={teamFilter}
          onChange={(e) => setTeamFilter(e.target.value)}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm min-w-[200px]"
        >
          <option value="">{t('offers.allTeams')}</option>
          {teams.map((tm) => (
            <option key={tm.id} value={tm.slug}>
              {tm.name}
            </option>
          ))}
        </select>
      </div>

      {/* Offers list */}
      {isLoading ? (
        <LoadingState />
      ) : offers.length === 0 ? (
        <EmptyState message={t('offers.noOffers')} />
      ) : (
        <div className="space-y-4">
          {offers.map((offer) => {
            const isOwner = isApproved && offer.supervisor_id === user.id
            const canValidateThis =
              canManageSite ||
              (isApproved && teams.some((tm) => tm.id === offer.team_id && tm.leader === user.id))
            const isExpired = offer.deadline < todayStr
            return (
              <article
                key={offer.id}
                className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm"
              >
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <Badge variant="blue">{t(`offers.type.${offer.offer_type}`)}</Badge>
                  <Badge variant="gray">{offer.team_name}</Badge>
                  {tab !== 'public' && (
                    <Badge variant={statusVariant(offer.status)}>
                      {t(`offers.status.${offer.status}`)}
                    </Badge>
                  )}
                  {isExpired && <Badge variant="red">{t('offers.expired')}</Badge>}
                </div>
                <h2 className="text-xl font-semibold text-gray-900">{offer.title}</h2>
                <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-gray-500 mt-2">
                  <span>
                    <strong>{t('offers.supervisor')} :</strong>{' '}
                    {offer.supervisor_slug ? (
                      <Link
                        to={`/membres/${offer.supervisor_slug}`}
                        className="text-primary-600 hover:underline"
                      >
                        {offer.supervisor_name}
                      </Link>
                    ) : (
                      offer.supervisor_name || '—'
                    )}
                  </span>
                  {offer.duration && (
                    <span>
                      <strong>{t('offers.duration')} :</strong> {offer.duration}
                    </span>
                  )}
                  <span>
                    <strong>{t('offers.deadline')} :</strong>{' '}
                    {new Date(offer.deadline).toLocaleDateString('fr-FR')}
                  </span>
                </div>
                <p className="text-sm text-gray-700 mt-3 whitespace-pre-line">{offer.description}</p>
                {offer.requirements && (
                  <p className="text-xs text-gray-600 mt-2">
                    <strong>{t('offers.requirements')} :</strong> {offer.requirements}
                  </p>
                )}

                <div className="mt-4 pt-4 border-t border-gray-100 flex flex-wrap gap-2">
                  <a
                    href={`mailto:${offer.contact_email}?subject=${encodeURIComponent(offer.title)}`}
                    className="px-4 py-1.5 bg-primary-600 text-white text-xs font-medium rounded-lg hover:bg-primary-700"
                  >
                    {t('offers.contactSupervisor')}
                  </a>
                  {(isOwner || canValidateThis) && (
                    <button
                      type="button"
                      onClick={() => openEdit(offer)}
                      className="px-3 py-1.5 text-xs font-medium border border-gray-300 rounded-lg hover:bg-gray-50"
                    >
                      {t('common.edit')}
                    </button>
                  )}
                  {(isOwner || canValidateThis) &&
                    (offer.status === 'draft' || offer.status === 'rejected') && (
                      <button
                        type="button"
                        onClick={() => actionMutation.mutate({ id: offer.id, action: 'submit' })}
                        className="px-3 py-1.5 text-xs font-medium border border-primary-300 text-primary-700 rounded-lg hover:bg-primary-50"
                      >
                        {t('offers.submit')}
                      </button>
                    )}
                  {canValidateThis && offer.status === 'pending_review' && (
                    <>
                      <button
                        type="button"
                        onClick={() => actionMutation.mutate({ id: offer.id, action: 'validate' })}
                        className="px-3 py-1.5 text-xs font-medium bg-green-600 text-white rounded-lg hover:bg-green-700"
                      >
                        {t('offers.validate')}
                      </button>
                      <button
                        type="button"
                        onClick={() => actionMutation.mutate({ id: offer.id, action: 'reject' })}
                        className="px-3 py-1.5 text-xs font-medium bg-red-600 text-white rounded-lg hover:bg-red-700"
                      >
                        {t('offers.reject')}
                      </button>
                    </>
                  )}
                  {(isOwner || canValidateThis) && (
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(t('offers.deleteConfirm'))) {
                          deleteMutation.mutate(offer.id)
                        }
                      }}
                      className="px-3 py-1.5 text-xs font-medium border border-red-200 text-red-700 rounded-lg hover:bg-red-50"
                    >
                      {t('common.delete')}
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
