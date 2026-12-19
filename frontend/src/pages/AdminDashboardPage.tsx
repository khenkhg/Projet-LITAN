import { useEffect, useState, type FormEvent } from 'react'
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
  LabSettings,
  MemberProfile,
  MemberType,
  NewsItem,
  OfferItem,
  PaginatedResponse,
  PendingUser,
  Team,
} from '@/types'

type AdminTab = 'pending' | 'teams' | 'settings' | 'news' | 'offers'

export default function AdminDashboardPage() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { isApproved, isDirector, isSiteAdmin, isLoading: authLoading } = useAuth()
  const canManage = isApproved && (isDirector || isSiteAdmin)

  const [tab, setTab] = useState<AdminTab>('pending')
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')

  // Per-row approval selections
  const [approvalType, setApprovalType] = useState<Record<number, MemberType>>({})
  const [approvalTeam, setApprovalTeam] = useState<Record<number, string>>({})

  // Team create/edit/merge
  const [editingTeam, setEditingTeam] = useState<Team | null>(null)
  const [teamForm, setTeamForm] = useState({
    name: '',
    slug: '',
    acronym: '',
    description: '',
    leader_id: '',
  })
  const [mergeSource, setMergeSource] = useState<Team | null>(null)
  const [mergeTargetId, setMergeTargetId] = useState('')
  const [keepSourceLeader, setKeepSourceLeader] = useState(false)

  // Lab settings
  const [settingsForm, setSettingsForm] = useState<Partial<LabSettings>>({})

  const { data: pendingUsers, isLoading: pendingLoading } = useQuery<PendingUser[]>({
    queryKey: ['admin', 'pending'],
    queryFn: async () => (await api.get<PendingUser[]>('/auth/pending/')).data,
    enabled: canManage,
  })

  const { data: teamsData } = useQuery<PaginatedResponse<Team>>({
    queryKey: ['teams'],
    queryFn: async () => (await api.get<PaginatedResponse<Team>>('/teams/?page_size=100')).data,
    enabled: canManage,
  })

  const { data: membersData } = useQuery<PaginatedResponse<MemberProfile>>({
    queryKey: ['profiles', 'all'],
    queryFn: async () =>
      (await api.get<PaginatedResponse<MemberProfile>>('/auth/profiles/?page_size=200')).data,
    enabled: canManage,
  })

  const { data: labSettings } = useQuery<LabSettings>({
    queryKey: ['lab-settings'],
    queryFn: async () => (await api.get<LabSettings>('/lab-settings/')).data,
    enabled: canManage,
  })

  const { data: newsData } = useQuery<PaginatedResponse<NewsItem>>({
    queryKey: ['news', 'admin'],
    queryFn: async () => (await api.get<PaginatedResponse<NewsItem>>('/news/?page_size=100')).data,
    enabled: canManage && tab === 'news',
  })

  const { data: offersData } = useQuery<PaginatedResponse<OfferItem>>({
    queryKey: ['offers', 'admin'],
    queryFn: async () =>
      (await api.get<PaginatedResponse<OfferItem>>('/offers/?to_review=1&page_size=100')).data,
    enabled: canManage && tab === 'offers',
  })

  useEffect(() => {
    if (labSettings) {
      setSettingsForm(labSettings)
    }
  }, [labSettings])

  const approveMutation = useMutation({
    mutationFn: async (userId: number) =>
      api.post(`/auth/approve/${userId}/`, {
        member_type: approvalType[userId] || 'permanent',
        team_id: approvalTeam[userId] ? Number(approvalTeam[userId]) : null,
      }),
    onSuccess: () => {
      setFeedback(t('admin.approvedSuccess'))
      setError('')
      queryClient.invalidateQueries({ queryKey: ['admin', 'pending'] })
      queryClient.invalidateQueries({ queryKey: ['profiles'] })
    },
    onError: (err) => setError(extractApiError(err, t('common.error'))),
  })

  const rejectMutation = useMutation({
    mutationFn: async (userId: number) => api.post(`/auth/reject/${userId}/`),
    onSuccess: () => {
      setFeedback(t('admin.rejectedSuccess'))
      setError('')
      queryClient.invalidateQueries({ queryKey: ['admin', 'pending'] })
    },
    onError: (err) => setError(extractApiError(err, t('common.error'))),
  })

  const saveTeamMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: teamForm.name,
        slug: teamForm.slug,
        acronym: teamForm.acronym,
        description: teamForm.description,
        leader_id: teamForm.leader_id ? Number(teamForm.leader_id) : null,
      }
      if (editingTeam) {
        await api.patch(`/teams/${editingTeam.slug}/`, payload)
      } else {
        await api.post('/teams/', payload)
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teams'] })
      setEditingTeam(null)
      setTeamForm({ name: '', slug: '', acronym: '', description: '', leader_id: '' })
      setError('')
    },
    onError: (err) => setError(extractApiError(err, t('common.error'))),
  })

  const deleteTeamMutation = useMutation({
    mutationFn: async (slug: string) => api.delete(`/teams/${slug}/`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['teams'] }),
    onError: (err) => setError(extractApiError(err, t('common.error'))),
  })

  const mergeTeamMutation = useMutation({
    mutationFn: async () => {
      if (!mergeSource || !mergeTargetId) return
      await api.post(`/teams/${mergeSource.slug}/merge-into/`, {
        target_team_id: Number(mergeTargetId),
        keep_source_leader: keepSourceLeader,
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teams'] })
      setMergeSource(null)
      setMergeTargetId('')
      setKeepSourceLeader(false)
      setError('')
    },
    onError: (err) => setError(extractApiError(err, t('common.error'))),
  })

  const saveSettingsMutation = useMutation({
    mutationFn: async () => api.patch('/lab-settings/', settingsForm),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lab-settings'] })
      setFeedback(t('lab.saved'))
      setError('')
    },
    onError: (err) => setError(extractApiError(err, t('common.error'))),
  })

  const toggleNewsMutation = useMutation({
    mutationFn: async (slug: string) => api.post(`/news/${slug}/toggle-publish/`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['news'] }),
  })

  const offerActionMutation = useMutation({
    mutationFn: async ({ id, action }: { id: number; action: 'validate' | 'reject' }) =>
      api.post(`/offers/${id}/${action}/`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['offers'] }),
  })

  if (authLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12">
        <LoadingState />
      </div>
    )
  }

  if (!canManage) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <ErrorBanner message={t('auth.forbidden')} />
      </div>
    )
  }

  const teams = teamsData?.results ?? []
  const members = membersData?.results ?? []

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <PageHeader title={t('admin.title')} subtitle={t('admin.subtitle')} />

      {feedback && <SuccessBanner message={feedback} />}
      {error && <ErrorBanner message={error} />}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 mb-8 border-b border-gray-200 pb-3">
        {(['pending', 'teams', 'settings', 'news', 'offers'] as AdminTab[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setTab(key)
              setFeedback('')
              setError('')
            }}
            className={`px-4 py-2 text-sm font-medium rounded-lg ${
              tab === key ? 'bg-primary-700 text-white' : 'text-gray-700 hover:bg-gray-100'
            }`}
          >
            {t(`admin.tabs.${key}`)}
          </button>
        ))}
      </div>

      {/* Pending accounts */}
      {tab === 'pending' && (
        <div>
          {pendingLoading ? (
            <LoadingState />
          ) : !pendingUsers || pendingUsers.length === 0 ? (
            <EmptyState message={t('admin.noPending')} />
          ) : (
            <div className="space-y-3">
              {pendingUsers.map((u) => (
                <div
                  key={u.id}
                  className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div>
                    <p className="font-semibold text-gray-900">
                      {u.first_name || u.last_name ? `${u.first_name} ${u.last_name}`.trim() : u.email}
                    </p>
                    <p className="text-sm text-gray-600">{u.email}</p>
                    <p className="text-xs text-gray-400 mt-1">
                      {t('admin.joinedOn')} {new Date(u.date_joined).toLocaleDateString('fr-FR')}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={t('admin.memberType')}
                      value={approvalType[u.id] || 'permanent'}
                      onChange={(e) =>
                        setApprovalType({ ...approvalType, [u.id]: e.target.value as MemberType })
                      }
                      className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs"
                    >
                      <option value="permanent">{t('members.type.permanent')}</option>
                      <option value="associate">{t('members.type.associate')}</option>
                    </select>
                    <select
                      aria-label={t('admin.assignTeam')}
                      value={approvalTeam[u.id] || ''}
                      onChange={(e) => setApprovalTeam({ ...approvalTeam, [u.id]: e.target.value })}
                      className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs"
                    >
                      <option value="">{t('admin.noTeam')}</option>
                      {teams.map((tm) => (
                        <option key={tm.id} value={tm.id}>
                          {tm.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => approveMutation.mutate(u.id)}
                      className="px-3 py-1.5 bg-green-600 text-white text-xs font-medium rounded-lg hover:bg-green-700"
                    >
                      {t('admin.approve')}
                    </button>
                    <button
                      type="button"
                      onClick={() => rejectMutation.mutate(u.id)}
                      className="px-3 py-1.5 bg-red-600 text-white text-xs font-medium rounded-lg hover:bg-red-700"
                    >
                      {t('admin.reject')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Teams management */}
      {tab === 'teams' && (
        <div className="space-y-8">
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault()
              saveTeamMutation.mutate()
            }}
            className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm space-y-4"
          >
            <h2 className="text-lg font-semibold text-gray-900">
              {editingTeam ? t('teams.editTeam') : t('teams.createTeam')}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                placeholder={t('teams.form.name')}
                value={teamForm.name}
                onChange={(e) => setTeamForm({ ...teamForm, name: e.target.value })}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                placeholder={t('teams.form.slug')}
                value={teamForm.slug}
                onChange={(e) => setTeamForm({ ...teamForm, slug: e.target.value })}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder={t('teams.form.acronym')}
                value={teamForm.acronym}
                onChange={(e) => setTeamForm({ ...teamForm, acronym: e.target.value })}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
            </div>
            <select
              value={teamForm.leader_id}
              onChange={(e) => setTeamForm({ ...teamForm, leader_id: e.target.value })}
              className="w-full sm:w-80 rounded-lg border border-gray-300 px-3 py-2 text-sm"
            >
              <option value="">{t('teams.noLeader')}</option>
              {members.map((m) => (
                <option key={m.user_id} value={m.user_id}>
                  {m.full_name}
                </option>
              ))}
            </select>
            <textarea
              rows={2}
              placeholder={t('teams.form.description')}
              value={teamForm.description}
              onChange={(e) => setTeamForm({ ...teamForm, description: e.target.value })}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                className="px-4 py-2 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700"
              >
                {editingTeam ? t('common.save') : t('common.create')}
              </button>
              {editingTeam && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingTeam(null)
                    setTeamForm({ name: '', slug: '', acronym: '', description: '', leader_id: '' })
                  }}
                  className="px-4 py-2 border border-gray-300 text-sm rounded-lg"
                >
                  {t('common.cancel')}
                </button>
              )}
            </div>
          </form>

          {mergeSource && (
            <form
              onSubmit={(e: FormEvent) => {
                e.preventDefault()
                mergeTeamMutation.mutate()
              }}
              className="bg-yellow-50 border border-yellow-300 rounded-xl p-6 space-y-3"
            >
              <h3 className="font-semibold text-yellow-900">
                {t('teams.mergeTeam')} : {mergeSource.name}
              </h3>
              <p className="text-xs text-yellow-800">{t('teams.mergeConfirm')}</p>
              <div className="flex flex-wrap items-center gap-3">
                <select
                  required
                  value={mergeTargetId}
                  onChange={(e) => setMergeTargetId(e.target.value)}
                  className="rounded-lg border border-yellow-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">{t('teams.mergeTarget')}</option>
                  {teams
                    .filter((tm) => tm.id !== mergeSource.id)
                    .map((tm) => (
                      <option key={tm.id} value={tm.id}>
                        {tm.name}
                      </option>
                    ))}
                </select>
                <label className="inline-flex items-center gap-2 text-xs text-yellow-900">
                  <input
                    type="checkbox"
                    checked={keepSourceLeader}
                    onChange={(e) => setKeepSourceLeader(e.target.checked)}
                  />
                  {t('teams.keepSourceLeader')}
                </label>
                <button
                  type="submit"
                  className="px-4 py-2 bg-yellow-700 text-white text-xs font-medium rounded-lg hover:bg-yellow-800"
                >
                  {t('common.confirm')}
                </button>
                <button
                  type="button"
                  onClick={() => setMergeSource(null)}
                  className="px-3 py-2 border border-yellow-400 text-xs rounded-lg"
                >
                  {t('common.cancel')}
                </button>
              </div>
            </form>
          )}

          <div className="divide-y divide-gray-200 bg-white border border-gray-200 rounded-xl shadow-sm">
            {teams.map((tm) => (
              <div
                key={tm.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="font-semibold text-gray-900">
                    {tm.name} {tm.acronym ? `(${tm.acronym})` : ''}
                  </p>
                  <p className="text-xs text-gray-500">
                    /{tm.slug} · {t('teams.leader')} : {tm.leader_name || t('teams.noLeader')}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTeam(tm)
                      setTeamForm({
                        name: tm.name,
                        slug: tm.slug,
                        acronym: tm.acronym || '',
                        description: tm.description || '',
                        leader_id: tm.leader ? String(tm.leader) : '',
                      })
                    }}
                    className="px-3 py-1.5 text-xs border border-gray-300 rounded-lg hover:bg-gray-50"
                  >
                    {t('common.edit')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMergeSource(tm)}
                    className="px-3 py-1.5 text-xs border border-yellow-300 text-yellow-800 rounded-lg hover:bg-yellow-50"
                  >
                    {t('teams.mergeTeam')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(t('teams.deleteConfirm'))) {
                        deleteTeamMutation.mutate(tm.slug)
                      }
                    }}
                    className="px-3 py-1.5 text-xs border border-red-200 text-red-700 rounded-lg hover:bg-red-50"
                  >
                    {t('common.delete')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Lab Settings */}
      {tab === 'settings' && (
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault()
            saveSettingsMutation.mutate()
          }}
          className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm space-y-4"
        >
          <h2 className="text-lg font-semibold text-gray-900">{t('lab.editSettings')}</h2>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t('lab.name')}</label>
            <input
              type="text"
              required
              value={settingsForm.name || ''}
              onChange={(e) => setSettingsForm({ ...settingsForm, name: e.target.value })}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('lab.presentation')}
            </label>
            <textarea
              rows={6}
              value={settingsForm.presentation || ''}
              onChange={(e) => setSettingsForm({ ...settingsForm, presentation: e.target.value })}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t('lab.contactEmail')}
              </label>
              <input
                type="email"
                value={settingsForm.contact_email || ''}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, contact_email: e.target.value })
                }
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t('lab.contactPhone')}
              </label>
              <input
                type="text"
                value={settingsForm.contact_phone || ''}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, contact_phone: e.target.value })
                }
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('lab.address')}
            </label>
            <textarea
              rows={2}
              value={settingsForm.address || ''}
              onChange={(e) => setSettingsForm({ ...settingsForm, address: e.target.value })}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('lab.mapEmbedUrl')}
            </label>
            <input
              type="url"
              value={settingsForm.map_embed_url || ''}
              onChange={(e) =>
                setSettingsForm({ ...settingsForm, map_embed_url: e.target.value })
              }
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={saveSettingsMutation.isPending}
            className="px-5 py-2 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700 disabled:opacity-50"
          >
            {saveSettingsMutation.isPending ? t('common.saving') : t('common.save')}
          </button>
        </form>
      )}

      {/* News moderation */}
      {tab === 'news' && (
        <div className="divide-y divide-gray-200 bg-white border border-gray-200 rounded-xl shadow-sm">
          {(newsData?.results ?? []).length === 0 ? (
            <div className="p-8">
              <EmptyState message={t('news.empty')} />
            </div>
          ) : (
            (newsData?.results ?? []).map((item) => (
              <div
                key={item.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Badge variant={item.is_published ? 'green' : 'yellow'}>
                      {item.is_published ? t('news.published') : t('news.draft')}
                    </Badge>
                    <Badge variant="gray">{item.team_name || t('news.labWide')}</Badge>
                  </div>
                  <p className="font-semibold text-gray-900">{item.title}</p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleNewsMutation.mutate(item.slug)}
                  className="px-3 py-1.5 text-xs border border-primary-300 text-primary-700 rounded-lg hover:bg-primary-50"
                >
                  {item.is_published ? t('news.unpublish') : t('news.publish')}
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* Offers validation */}
      {tab === 'offers' && (
        <div className="divide-y divide-gray-200 bg-white border border-gray-200 rounded-xl shadow-sm">
          {(offersData?.results ?? []).length === 0 ? (
            <div className="p-8">
              <EmptyState message={t('offers.noOffers')} />
            </div>
          ) : (
            (offersData?.results ?? []).map((offer) => (
              <div
                key={offer.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Badge variant="blue">{t(`offers.type.${offer.offer_type}`)}</Badge>
                    <Badge variant="gray">{offer.team_name}</Badge>
                  </div>
                  <p className="font-semibold text-gray-900">{offer.title}</p>
                  <p className="text-xs text-gray-500">
                    {offer.supervisor_name} · {t('offers.deadline')} : {offer.deadline}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => offerActionMutation.mutate({ id: offer.id, action: 'validate' })}
                    className="px-3 py-1.5 text-xs bg-green-600 text-white rounded-lg hover:bg-green-700"
                  >
                    {t('offers.validate')}
                  </button>
                  <button
                    type="button"
                    onClick={() => offerActionMutation.mutate({ id: offer.id, action: 'reject' })}
                    className="px-3 py-1.5 text-xs bg-red-600 text-white rounded-lg hover:bg-red-700"
                  >
                    {t('offers.reject')}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}
