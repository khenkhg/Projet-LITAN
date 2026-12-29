import { useState, FormEvent } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import axios from 'axios'
import { useAuth } from '@/hooks/useAuth'
import { useMembers } from '@/hooks/useMembers'
import { usePublications } from '@/hooks/usePublications'
import { TeamMember, TeamUpdatePayload, useTeamBySlug, useTeams } from '@/hooks/useTeams'

interface EditTeamFormState {
  name: string
  slug: string
  acronym: string
  description: string
  research_axes_text: string
  leader: string
}

export default function TeamDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const { user, isApproved, isDirector, isSiteAdmin } = useAuth()
  const { team, redirectToSlug, isLoading, error } = useTeamBySlug(slug)
  const {
    updateTeam,
    isUpdating,
    deleteTeam,
    isDeleting,
    addTeamMember,
    isAddingMember,
    updateTeamMember,
    isUpdatingMember,
    removeTeamMember,
    isRemovingMember,
  } = useTeams()
  const { members: allMembers } = useMembers()
  const {
    publications,
    isLoading: pubsLoading,
    error: pubsError,
  } = usePublications(team ? { team: team.slug } : {})

  const [isEditing, setIsEditing] = useState(false)
  const [form, setForm] = useState<EditTeamFormState | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)

  const [showAddMember, setShowAddMember] = useState(false)
  const [newMemberId, setNewMemberId] = useState('')
  const [newMemberRole, setNewMemberRole] = useState('')
  const [editingMemberId, setEditingMemberId] = useState<number | null>(null)
  const [editingMemberRole, setEditingMemberRole] = useState('')
  const [memberFeedback, setMemberFeedback] = useState<string | null>(null)
  const [memberError, setMemberError] = useState<string | null>(null)

  if (redirectToSlug) {
    return <Navigate to={`/equipes/${redirectToSlug}`} replace />
  }

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <p className="text-gray-500 italic">{t('common.loading')}</p>
      </div>
    )
  }

  if (error || !team) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-4">
        <p className="text-red-600">{t('teams.notFound')}</p>
        <Link to="/equipes" className="text-primary-600 hover:underline text-sm">
          ← {t('teams.backToList')}
        </Link>
      </div>
    )
  }

  const isDirOrAdmin = isApproved && (isDirector || isSiteAdmin)
  const isOwnLeader = isApproved && Boolean(user.id) && team.leader?.id === user.id
  const canEdit = isDirOrAdmin || isOwnLeader

  const openEdit = () => {
    setForm({
      name: team.name,
      slug: team.slug,
      acronym: team.acronym ?? '',
      description: team.description ?? '',
      research_axes_text: (team.research_axes ?? []).join('\n'),
      leader: team.leader ? String(team.leader.id) : '',
    })
    setFeedback(null)
    setFormError(null)
    setIsEditing(true)
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    if (!form) return
    setFormError(null)
    setFeedback(null)

    const research_axes = form.research_axes_text
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)

    const payload: TeamUpdatePayload = {
      description: form.description.trim(),
      research_axes,
    }

    if (isDirOrAdmin) {
      const trimmedName = form.name.trim()
      const trimmedSlug = form.slug.trim()
      if (!trimmedName || !trimmedSlug) {
        setFormError(t('teams.requiredFieldsError'))
        return
      }
      payload.name = trimmedName
      payload.slug = trimmedSlug
      payload.acronym = form.acronym.trim()
      payload.leader = form.leader ? Number(form.leader) : null
    }

    try {
      const updated = await updateTeam({ id: team.id, payload })
      setIsEditing(false)
      setForm(null)
      setFeedback(t('teams.updateSuccess'))
      if (updated.slug && updated.slug !== slug) {
        navigate(`/equipes/${updated.slug}`, { replace: true })
      }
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

  const handleDelete = async () => {
    if (!window.confirm(t('teams.confirmDelete', { name: team.name }))) {
      return
    }
    setFormError(null)
    setFeedback(null)
    try {
      await deleteTeam(team.id)
      navigate('/equipes', { replace: true })
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.data && typeof err.response.data === 'object') {
        const detail = (err.response.data as { detail?: string }).detail
        setFormError(detail || t('teams.deleteError'))
      } else {
        setFormError(t('teams.deleteError'))
      }
    }
  }

  const teamMembers = team.members ?? []
  const teamPubs = publications ?? []
  const currentMemberIds = new Set(teamMembers.map((m) => m.id))
  const availableMembers = (allMembers ?? []).filter((m) => !currentMemberIds.has(m.user.id))

  const extractDetailError = (err: unknown, fallback: string): string => {
    if (axios.isAxiosError(err) && err.response?.data && typeof err.response.data === 'object') {
      const data = err.response.data as Record<string, unknown>
      if (typeof data.detail === 'string') return data.detail
      const msg = Object.entries(data)
        .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(' ') : String(v)}`)
        .join(' · ')
      return msg || fallback
    }
    return fallback
  }

  const handleAddMember = async (e: FormEvent) => {
    e.preventDefault()
    setMemberError(null)
    setMemberFeedback(null)
    if (!newMemberId) {
      setMemberError(t('teams.selectMemberError'))
      return
    }
    try {
      await addTeamMember({
        teamId: team.id,
        userId: Number(newMemberId),
        role_in_team: newMemberRole.trim(),
      })
      setNewMemberId('')
      setNewMemberRole('')
      setShowAddMember(false)
      setMemberFeedback(t('teams.memberAddedSuccess'))
    } catch (err) {
      setMemberError(extractDetailError(err, t('teams.memberActionError')))
    }
  }

  const handleSaveMemberRole = async (member: TeamMember) => {
    setMemberError(null)
    setMemberFeedback(null)
    try {
      await updateTeamMember({
        teamId: team.id,
        userId: member.id,
        role_in_team: editingMemberRole.trim(),
      })
      setEditingMemberId(null)
      setEditingMemberRole('')
      setMemberFeedback(t('teams.memberUpdatedSuccess'))
    } catch (err) {
      setMemberError(extractDetailError(err, t('teams.memberActionError')))
    }
  }

  const handleRemoveMember = async (member: TeamMember) => {
    if (!window.confirm(t('teams.confirmRemoveMember', { name: member.full_name }))) {
      return
    }
    setMemberError(null)
    setMemberFeedback(null)
    try {
      await removeTeamMember({ teamId: team.id, userId: member.id })
      if (editingMemberId === member.id) {
        setEditingMemberId(null)
        setEditingMemberRole('')
      }
      setMemberFeedback(t('teams.memberRemovedSuccess'))
    } catch (err) {
      setMemberError(extractDetailError(err, t('teams.memberActionError')))
    }
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div>
        <Link to="/equipes" className="text-sm text-primary-600 hover:underline">
          ← {t('teams.backToList')}
        </Link>

        <div className="flex flex-wrap items-start justify-between gap-4 mt-3">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              {team.name}
              {team.acronym ? ` (${team.acronym})` : ''}
            </h1>
            {team.leader && (
              <p className="text-sm text-gray-700 mt-1">
                <strong>{t('teams.leader')} :</strong> {team.leader.full_name}
              </p>
            )}
          </div>

          {canEdit && !isEditing && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={openEdit}
                className="px-4 py-2 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 transition-colors"
              >
                {t('teams.editTeam')}
              </button>
              {isDirOrAdmin && (
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={handleDelete}
                  className="px-4 py-2 border border-red-300 text-red-700 rounded-lg text-sm font-medium hover:bg-red-50 transition-colors disabled:opacity-50"
                >
                  {t('teams.deleteTeam')}
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {feedback && (
        <div role="status" className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          {feedback}
        </div>
      )}
      {formError && !isEditing && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {formError}
        </div>
      )}

      {isEditing && form && (
        <form onSubmit={handleSave} className="bg-white border rounded-lg p-6 shadow-sm space-y-4">
          <h2 className="text-lg font-semibold text-gray-900">{t('teams.editTeam')}</h2>

          {formError && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {formError}
            </div>
          )}

          {isDirOrAdmin && (
            <>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label htmlFor="team-edit-name" className="block text-sm font-medium text-gray-900 mb-1">
                    {t('teams.nameField')} *
                  </label>
                  <input
                    id="team-edit-name"
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm((prev) => prev && { ...prev, name: e.target.value })}
                    className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                </div>
                <div>
                  <label htmlFor="team-edit-acronym" className="block text-sm font-medium text-gray-900 mb-1">
                    {t('teams.acronymField')}
                  </label>
                  <input
                    id="team-edit-acronym"
                    type="text"
                    maxLength={20}
                    value={form.acronym}
                    onChange={(e) => setForm((prev) => prev && { ...prev, acronym: e.target.value })}
                    className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="team-edit-slug" className="block text-sm font-medium text-gray-900 mb-1">
                    {t('teams.slugField')} *
                  </label>
                  <input
                    id="team-edit-slug"
                    type="text"
                    required
                    value={form.slug}
                    onChange={(e) => setForm((prev) => prev && { ...prev, slug: e.target.value })}
                    className="w-full border border-gray-300 rounded px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                </div>
                <div>
                  <label htmlFor="team-edit-leader" className="block text-sm font-medium text-gray-900 mb-1">
                    {t('teams.leader')}
                  </label>
                  <select
                    id="team-edit-leader"
                    value={form.leader}
                    onChange={(e) => setForm((prev) => prev && { ...prev, leader: e.target.value })}
                    className="w-full border border-gray-300 rounded px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
                  >
                    <option value="">{t('teams.noLeader')}</option>
                    {(allMembers ?? []).map((m) => (
                      <option key={m.user.id} value={m.user.id}>
                        {m.user.full_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </>
          )}

          <div>
            <label htmlFor="team-edit-desc" className="block text-sm font-medium text-gray-900 mb-1">
              {t('teams.descriptionField')}
            </label>
            <textarea
              id="team-edit-desc"
              rows={5}
              value={form.description}
              onChange={(e) => setForm((prev) => prev && { ...prev, description: e.target.value })}
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>

          <div>
            <label htmlFor="team-edit-axes" className="block text-sm font-medium text-gray-900 mb-1">
              {t('teams.researchAxes')}
            </label>
            <textarea
              id="team-edit-axes"
              rows={4}
              value={form.research_axes_text}
              onChange={(e) => setForm((prev) => prev && { ...prev, research_axes_text: e.target.value })}
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
            <p className="text-xs text-gray-500 mt-1">{t('teams.researchAxesHint')}</p>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setIsEditing(false)
                setForm(null)
                setFormError(null)
              }}
              className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={isUpdating}
              className="px-5 py-2 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 disabled:opacity-50"
            >
              {isUpdating ? t('common.loading') : t('common.save')}
            </button>
          </div>
        </form>
      )}

      {/* Summary & research axes */}
      <section className="bg-white border rounded-lg p-6 shadow-sm space-y-5">
        <div>
          <h2 className="text-xl font-semibold text-gray-900 mb-2">{t('teams.summary')}</h2>
          {team.description ? (
            <p className="text-gray-700 whitespace-pre-line">{team.description}</p>
          ) : (
            <p className="text-gray-500 italic">{t('teams.noDescription')}</p>
          )}
        </div>

        {team.research_axes?.length > 0 && (
          <div>
            <h2 className="text-xl font-semibold text-gray-900 mb-2">{t('teams.researchAxes')}</h2>
            <ul className="list-disc list-inside text-gray-700 space-y-1">
              {team.research_axes.map((axis, idx) => (
                <li key={idx}>{axis}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Active approved members */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-bold text-gray-900">{t('teams.teamMembers')}</h2>
          {isDirOrAdmin && !showAddMember && (
            <button
              type="button"
              onClick={() => {
                setNewMemberId('')
                setNewMemberRole('')
                setMemberError(null)
                setMemberFeedback(null)
                setShowAddMember(true)
              }}
              className="px-4 py-2 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 transition-colors"
            >
              {t('teams.addMember')}
            </button>
          )}
        </div>

        {memberFeedback && (
          <div role="status" className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
            {memberFeedback}
          </div>
        )}
        {memberError && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {memberError}
          </div>
        )}

        {isDirOrAdmin && showAddMember && (
          <form onSubmit={handleAddMember} className="bg-white border rounded-lg p-5 shadow-sm space-y-4">
            <h3 className="text-base font-semibold text-gray-900">{t('teams.addMember')}</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="team-add-member" className="block text-sm font-medium text-gray-900 mb-1">
                  {t('teams.memberField')} *
                </label>
                <select
                  id="team-add-member"
                  required
                  value={newMemberId}
                  onChange={(e) => setNewMemberId(e.target.value)}
                  className="w-full border border-gray-300 rounded px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
                >
                  <option value="">{t('teams.selectMemberPlaceholder')}</option>
                  {availableMembers.map((m) => (
                    <option key={m.user.id} value={m.user.id}>
                      {m.user.full_name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="team-add-role" className="block text-sm font-medium text-gray-900 mb-1">
                  {t('teams.roleInTeamField')}
                </label>
                <input
                  id="team-add-role"
                  type="text"
                  maxLength={100}
                  placeholder={t('teams.roleInTeamPlaceholder')}
                  value={newMemberRole}
                  onChange={(e) => setNewMemberRole(e.target.value)}
                  className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowAddMember(false)
                  setMemberError(null)
                }}
                className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50"
              >
                {t('common.cancel')}
              </button>
              <button
                type="submit"
                disabled={isAddingMember}
                className="px-5 py-2 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 disabled:opacity-50"
              >
                {isAddingMember ? t('common.loading') : t('teams.addMember')}
              </button>
            </div>
          </form>
        )}

        {teamMembers.length === 0 ? (
          <p className="text-gray-500 italic">{t('teams.noMembers')}</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {teamMembers.map((member) => {
              const isEditingRole = editingMemberId === member.id
              return (
                <article key={member.id} className="bg-white border rounded-lg p-4 shadow-sm flex flex-col gap-3">
                  <div className="flex items-start gap-3">
                    {member.photo ? (
                      <img
                        src={member.photo}
                        alt={member.full_name}
                        className="w-12 h-12 rounded-full object-cover border shrink-0"
                      />
                    ) : (
                      <div
                        aria-hidden="true"
                        className="w-12 h-12 rounded-full bg-primary-100 text-primary-700 flex items-center justify-center font-semibold shrink-0"
                      >
                        {(member.first_name?.[0] || member.last_name?.[0] || '?').toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 space-y-0.5">
                      <h3 className="text-base font-semibold text-gray-900 break-words">
                        {member.slug ? (
                          <Link
                            to={`/membres/${member.slug}`}
                            className="hover:text-primary-600 hover:underline"
                          >
                            {member.full_name}
                          </Link>
                        ) : (
                          member.full_name
                        )}
                      </h3>
                      {member.role_in_team && !isEditingRole && (
                        <p className="text-sm text-gray-600">{member.role_in_team}</p>
                      )}
                      {member.member_type && (
                        <span className="inline-block text-xs px-2 py-0.5 rounded bg-gray-100 text-gray-700">
                          {t(`members.type.${member.member_type}`)}
                        </span>
                      )}
                      {member.research_domains && (
                        <p className="text-xs text-gray-600 pt-1 line-clamp-2">{member.research_domains}</p>
                      )}
                    </div>
                  </div>

                  {isDirOrAdmin && isEditingRole && (
                    <div className="space-y-2 pt-2 border-t border-gray-100">
                      <label htmlFor={`role-input-${member.id}`} className="sr-only">
                        {t('teams.roleInTeamField')}
                      </label>
                      <input
                        id={`role-input-${member.id}`}
                        type="text"
                        maxLength={100}
                        placeholder={t('teams.roleInTeamPlaceholder')}
                        value={editingMemberRole}
                        onChange={(e) => setEditingMemberRole(e.target.value)}
                        className="w-full border border-gray-300 rounded px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary-500"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingMemberId(null)
                            setEditingMemberRole('')
                          }}
                          className="px-2.5 py-1 border border-gray-300 text-gray-700 rounded text-xs hover:bg-gray-50"
                        >
                          {t('common.cancel')}
                        </button>
                        <button
                          type="button"
                          disabled={isUpdatingMember}
                          onClick={() => handleSaveMemberRole(member)}
                          className="px-2.5 py-1 bg-primary-600 text-white rounded text-xs font-medium hover:bg-primary-700 disabled:opacity-50"
                        >
                          {t('common.save')}
                        </button>
                      </div>
                    </div>
                  )}

                  {isDirOrAdmin && !isEditingRole && (
                    <div className="flex flex-wrap items-center gap-2 pt-2 mt-auto border-t border-gray-100">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMemberId(member.id)
                          setEditingMemberRole(member.role_in_team ?? '')
                          setMemberError(null)
                          setMemberFeedback(null)
                        }}
                        className="px-2.5 py-1 border border-gray-300 text-gray-700 rounded text-xs font-medium hover:bg-gray-50"
                      >
                        {t('teams.editRole')}
                      </button>
                      <button
                        type="button"
                        disabled={isRemovingMember}
                        onClick={() => handleRemoveMember(member)}
                        className="px-2.5 py-1 border border-red-300 text-red-700 rounded text-xs font-medium hover:bg-red-50 disabled:opacity-50"
                      >
                        {t('teams.removeMember')}
                      </button>
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        )}
      </section>

      {/* Team publications */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-bold text-gray-900">{t('teams.publications')}</h2>
          <Link
            to={`/publications?team=${encodeURIComponent(team.slug)}`}
            className="text-sm font-medium text-primary-600 hover:underline"
          >
            {t('teams.viewAllPublications')} →
          </Link>
        </div>

        {pubsLoading && <p className="text-gray-500 italic">{t('common.loading')}</p>}
        {pubsError && <p className="text-red-600">{t('common.error')}</p>}
        {!pubsLoading && !pubsError && teamPubs.length === 0 && (
          <p className="text-gray-500 italic">{t('teams.noPublications')}</p>
        )}
        {!pubsLoading && !pubsError && teamPubs.length > 0 && (
          <ul className="space-y-3">
            {teamPubs.map((pub) => (
              <li key={pub.id} className="bg-white border rounded-lg p-4 shadow-sm space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-gray-600">
                  <span className="px-2 py-0.5 rounded bg-primary-50 text-primary-700 font-medium">
                    {t(`publications.type.${pub.publication_type}`)}
                  </span>
                  {pub.year && <span>{pub.year}</span>}
                </div>
                <h3 className="font-semibold text-gray-900">{pub.title}</h3>
                {pub.authors?.length > 0 && (
                  <p className="text-sm text-gray-600">
                    {pub.authors.map((a) => a.author_name).join(', ')}
                  </p>
                )}
                {pub.venue && <p className="text-xs text-gray-500 italic">{pub.venue}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
