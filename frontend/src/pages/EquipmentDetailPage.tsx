import { useState, FormEvent, ChangeEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import axios from 'axios'
import { useAuth } from '@/hooks/useAuth'
import { useEquipment, useEquipmentItem, type EquipmentPhoto } from '@/hooks/useEquipment'

interface EditEquipmentState {
  name: string
  category: string
  description: string
  location: string
  booking_url: string
  is_operational: boolean
  specs_text: string
}

function parseSpecs(raw: string): Record<string, string> {
  const result: Record<string, string> = {}
  for (const line of raw.split('\n')) {
    const idx = line.indexOf(':')
    if (idx === -1) continue
    const key = line.slice(0, idx).trim()
    const val = line.slice(idx + 1).trim()
    if (key) result[key] = val
  }
  return result
}

function specsToText(specs?: Record<string, string | number | boolean>): string {
  if (!specs) return ''
  return Object.entries(specs)
    .map(([k, v]) => `${k}: ${String(v)}`)
    .join('\n')
}

function safeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

function extractApiError(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err) && err.response?.data && typeof err.response.data === 'object') {
    const msg = Object.entries(err.response.data as Record<string, unknown>)
      .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(' ') : String(v)}`)
      .join(' · ')
    return msg || fallback
  }
  return fallback
}

export default function EquipmentDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const { isApproved, isDirector, isSiteAdmin } = useAuth()
  const { data: item, isLoading, error } = useEquipmentItem(id)
  const {
    updateEquipment,
    isUpdating,
    deleteEquipment,
    isDeleting,
    uploadPhoto,
    isUploadingPhoto,
    deletePhoto,
    isDeletingPhoto,
  } = useEquipment()

  const canManage = isApproved && (isDirector || isSiteAdmin)

  const [isEditing, setIsEditing] = useState(false)
  const [form, setForm] = useState<EditEquipmentState | null>(null)
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [photoCaption, setPhotoCaption] = useState('')
  const [photoPrimary, setPhotoPrimary] = useState(false)
  const [photoOrder, setPhotoOrder] = useState('0')
  const [feedback, setFeedback] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [photoError, setPhotoError] = useState<string | null>(null)

  const openEdit = () => {
    if (!item) return
    setForm({
      name: item.name,
      category: item.category ?? '',
      description: item.description ?? '',
      location: item.location ?? '',
      booking_url: item.booking_url ?? '',
      is_operational: item.is_operational,
      specs_text: specsToText(item.specifications),
    })
    setFeedback(null)
    setFormError(null)
    setIsEditing(true)
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    if (!item || !form) return
    setFormError(null)
    setFeedback(null)

    const name = form.name.trim()
    if (!name) {
      setFormError(t('equipment.nameRequired'))
      return
    }
    const bookingUrl = form.booking_url.trim()
    if (bookingUrl && !safeHttpUrl(bookingUrl)) {
      setFormError(t('equipment.invalidBookingUrl'))
      return
    }

    try {
      await updateEquipment({
        id: item.id,
        data: {
          name,
          category: form.category.trim(),
          description: form.description.trim(),
          location: form.location.trim(),
          booking_url: bookingUrl || null,
          is_operational: form.is_operational,
          specifications: parseSpecs(form.specs_text),
        },
      })
      setIsEditing(false)
      setForm(null)
      setFeedback(t('equipment.updateSuccess'))
    } catch (err) {
      setFormError(extractApiError(err, t('equipment.saveError')))
    }
  }

  const handleDeleteEquipment = async () => {
    if (!item) return
    if (!window.confirm(t('equipment.confirmDelete', { name: item.name }))) {
      return
    }
    setFormError(null)
    try {
      await deleteEquipment(item.id)
      navigate('/equipements', { replace: true })
    } catch (err) {
      setFormError(extractApiError(err, t('equipment.deleteError')))
    }
  }

  const handlePhotoUpload = async (e: FormEvent) => {
    e.preventDefault()
    if (!item) return
    setPhotoError(null)
    setFeedback(null)

    if (!photoFile) {
      setPhotoError(t('equipment.photoRequired'))
      return
    }
    const parsedOrder = Number.parseInt(photoOrder, 10)
    try {
      await uploadPhoto({
        equipmentId: item.id,
        image: photoFile,
        caption: photoCaption.trim(),
        is_primary: photoPrimary,
        order: Number.isNaN(parsedOrder) || parsedOrder < 0 ? 0 : parsedOrder,
      })
      setPhotoFile(null)
      setPhotoCaption('')
      setPhotoPrimary(false)
      setPhotoOrder('0')
      setFeedback(t('equipment.photoUploadSuccess'))
    } catch (err) {
      setPhotoError(extractApiError(err, t('equipment.photoUploadError')))
    }
  }

  const handleDeletePhoto = async (photo: EquipmentPhoto) => {
    if (!item) return
    if (!window.confirm(t('equipment.confirmDeletePhoto'))) {
      return
    }
    setPhotoError(null)
    setFeedback(null)
    try {
      await deletePhoto({ equipmentId: item.id, photoId: photo.id })
      setFeedback(t('equipment.photoDeleteSuccess'))
    } catch (err) {
      setPhotoError(extractApiError(err, t('equipment.photoDeleteError')))
    }
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="mb-6">
        <Link
          to="/equipements"
          className="inline-flex items-center text-sm font-medium text-primary-700 hover:underline"
        >
          ← {t('equipment.backToList')}
        </Link>
      </div>

      {isLoading && <p className="text-gray-500 italic">{t('common.loading')}</p>}
      {error && <p className="text-red-500">{t('common.error')}</p>}

      {feedback && (
        <div role="status" className="mb-6 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          {feedback}
        </div>
      )}
      {formError && !isEditing && (
        <div role="alert" className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {formError}
        </div>
      )}

      {!isLoading && !error && item && (
        <article className="bg-white border rounded-lg shadow-sm p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">{item.name}</h1>
              {item.category && (
                <p className="text-sm text-gray-600 mt-1">
                  <strong>{t('equipment.category')} :</strong> {item.category}
                </p>
              )}
              {item.location && (
                <p className="text-sm text-gray-600 mt-0.5">
                  <strong>{t('equipment.location')} :</strong> {item.location}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`text-xs px-3 py-1 rounded-full font-medium ${
                  item.is_operational
                    ? 'bg-green-100 text-green-800'
                    : 'bg-red-100 text-red-800'
                }`}
              >
                {item.is_operational ? t('equipment.operational') : t('equipment.unavailable')}
              </span>
              {canManage && !isEditing && (
                <>
                  <button
                    type="button"
                    onClick={openEdit}
                    className="px-3 py-1.5 border border-gray-300 text-gray-700 rounded text-xs font-medium hover:bg-gray-50"
                  >
                    {t('common.edit')}
                  </button>
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={handleDeleteEquipment}
                    className="px-3 py-1.5 border border-red-300 text-red-700 rounded text-xs font-medium hover:bg-red-50 disabled:opacity-50"
                  >
                    {t('common.delete')}
                  </button>
                </>
              )}
            </div>
          </div>

          {isEditing && form && (
            <form onSubmit={handleSave} className="border rounded-lg p-5 bg-gray-50 space-y-4">
              <h2 className="text-lg font-semibold text-gray-900">{t('equipment.editEquipment')}</h2>
              {formError && (
                <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                  {formError}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="eq-edit-name" className="block text-sm font-medium text-gray-900 mb-1">
                    {t('equipment.nameField')} *
                  </label>
                  <input
                    id="eq-edit-name"
                    type="text"
                    required
                    maxLength={200}
                    value={form.name}
                    onChange={(e) => setForm((prev) => prev && { ...prev, name: e.target.value })}
                    className="w-full border border-gray-300 rounded px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                </div>
                <div>
                  <label htmlFor="eq-edit-cat" className="block text-sm font-medium text-gray-900 mb-1">
                    {t('equipment.category')}
                  </label>
                  <input
                    id="eq-edit-cat"
                    type="text"
                    maxLength={100}
                    value={form.category}
                    onChange={(e) => setForm((prev) => prev && { ...prev, category: e.target.value })}
                    className="w-full border border-gray-300 rounded px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="eq-edit-loc" className="block text-sm font-medium text-gray-900 mb-1">
                    {t('equipment.location')}
                  </label>
                  <input
                    id="eq-edit-loc"
                    type="text"
                    maxLength={100}
                    value={form.location}
                    onChange={(e) => setForm((prev) => prev && { ...prev, location: e.target.value })}
                    className="w-full border border-gray-300 rounded px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                </div>
                <div>
                  <label htmlFor="eq-edit-booking" className="block text-sm font-medium text-gray-900 mb-1">
                    {t('equipment.bookingUrlField')}
                  </label>
                  <input
                    id="eq-edit-booking"
                    type="url"
                    placeholder="https://"
                    value={form.booking_url}
                    onChange={(e) => setForm((prev) => prev && { ...prev, booking_url: e.target.value })}
                    className="w-full border border-gray-300 rounded px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="eq-edit-desc" className="block text-sm font-medium text-gray-900 mb-1">
                  {t('equipment.descriptionField')}
                </label>
                <textarea
                  id="eq-edit-desc"
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm((prev) => prev && { ...prev, description: e.target.value })}
                  className="w-full border border-gray-300 rounded px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>

              <div>
                <label htmlFor="eq-edit-specs" className="block text-sm font-medium text-gray-900 mb-1">
                  {t('equipment.specifications')}
                </label>
                <textarea
                  id="eq-edit-specs"
                  rows={4}
                  value={form.specs_text}
                  onChange={(e) => setForm((prev) => prev && { ...prev, specs_text: e.target.value })}
                  className="w-full border border-gray-300 rounded px-3 py-2 text-sm font-mono bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
                <p className="text-xs text-gray-500 mt-1">{t('equipment.specsHint')}</p>
              </div>

              <label htmlFor="eq-edit-op" className="flex items-center gap-2 text-sm text-gray-900">
                <input
                  id="eq-edit-op"
                  type="checkbox"
                  checked={form.is_operational}
                  onChange={(e) => setForm((prev) => prev && { ...prev, is_operational: e.target.checked })}
                  className="h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                />
                {t('equipment.operational')}
              </label>

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditing(false)
                    setForm(null)
                    setFormError(null)
                  }}
                  className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-white"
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

          {item.description && (
            <section className="space-y-2">
              <p className="text-gray-700 whitespace-pre-line leading-relaxed">
                {item.description}
              </p>
            </section>
          )}

          {/* Photos section */}
          {(item.photos?.length > 0 || canManage) && (
            <section className="space-y-4">
              <h2 className="text-xl font-semibold text-gray-900">{t('equipment.photos')}</h2>

              {photoError && (
                <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                  {photoError}
                </div>
              )}

              {item.photos && item.photos.length > 0 && (
                <div className="grid gap-4 sm:grid-cols-2">
                  {item.photos.map((photo) => (
                    <figure
                      key={photo.id}
                      className="border rounded-lg overflow-hidden bg-gray-50 flex flex-col"
                    >
                      <img
                        src={photo.image}
                        alt={photo.caption || item.name}
                        className="w-full h-64 object-cover"
                      />
                      <figcaption className="px-3 py-2 text-xs text-gray-600 flex items-center justify-between gap-2">
                        <span>
                          {photo.caption || t('equipment.photoDefaultCaption')}
                          {photo.is_primary ? ` · ${t('equipment.primaryPhoto')}` : ''}
                        </span>
                        {canManage && (
                          <button
                            type="button"
                            disabled={isDeletingPhoto}
                            onClick={() => handleDeletePhoto(photo)}
                            className="px-2 py-0.5 border border-red-300 text-red-700 rounded hover:bg-red-50 disabled:opacity-50 shrink-0"
                          >
                            {t('common.delete')}
                          </button>
                        )}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              )}

              {canManage && (
                <form onSubmit={handlePhotoUpload} className="border rounded-lg p-4 bg-gray-50 space-y-3">
                  <h3 className="text-sm font-semibold text-gray-900">{t('equipment.addPhoto')}</h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="eq-photo-file" className="block text-xs font-medium text-gray-700 mb-1">
                        {t('equipment.photoFileField')} *
                      </label>
                      <input
                        id="eq-photo-file"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e: ChangeEvent<HTMLInputElement>) => {
                          setPhotoError(null)
                          setPhotoFile(e.target.files?.[0] ?? null)
                        }}
                        className="text-sm text-gray-700 w-full"
                      />
                    </div>
                    <div>
                      <label htmlFor="eq-photo-caption" className="block text-xs font-medium text-gray-700 mb-1">
                        {t('equipment.photoCaptionField')}
                      </label>
                      <input
                        id="eq-photo-caption"
                        type="text"
                        maxLength={200}
                        value={photoCaption}
                        onChange={(e) => setPhotoCaption(e.target.value)}
                        className="w-full border border-gray-300 rounded px-3 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-4">
                    <label htmlFor="eq-photo-primary" className="flex items-center gap-2 text-xs text-gray-800">
                      <input
                        id="eq-photo-primary"
                        type="checkbox"
                        checked={photoPrimary}
                        onChange={(e) => setPhotoPrimary(e.target.checked)}
                        className="h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                      />
                      {t('equipment.primaryPhoto')}
                    </label>
                    <div className="flex items-center gap-2">
                      <label htmlFor="eq-photo-order" className="text-xs font-medium text-gray-700">
                        {t('equipment.photoOrderField')}
                      </label>
                      <input
                        id="eq-photo-order"
                        type="number"
                        min={0}
                        value={photoOrder}
                        onChange={(e) => setPhotoOrder(e.target.value)}
                        className="w-20 border border-gray-300 rounded px-2 py-1 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={isUploadingPhoto}
                      className="ml-auto px-4 py-1.5 bg-primary-600 text-white rounded text-xs font-medium hover:bg-primary-700 disabled:opacity-50"
                    >
                      {isUploadingPhoto ? t('common.loading') : t('equipment.uploadPhoto')}
                    </button>
                  </div>
                  <p className="text-xs text-gray-500">{t('equipment.photoHint')}</p>
                </form>
              )}
            </section>
          )}

          {item.specifications && Object.keys(item.specifications).length > 0 && (
            <section className="space-y-3">
              <h2 className="text-xl font-semibold text-gray-900">
                {t('equipment.specifications')}
              </h2>
              <div className="overflow-x-auto border rounded-lg">
                <table className="min-w-full divide-y divide-gray-200 text-sm">
                  <tbody className="divide-y divide-gray-100 bg-white">
                    {Object.entries(item.specifications).map(([key, val]) => (
                      <tr key={key}>
                        <th
                          scope="row"
                          className="px-4 py-2.5 text-left font-medium text-gray-700 bg-gray-50 w-1/3"
                        >
                          {key}
                        </th>
                        <td className="px-4 py-2.5 text-gray-900">{String(val)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <div className="pt-4 border-t border-gray-100">
            <p className="text-sm text-gray-500">{t('equipment.bookingComingSoon')}</p>
          </div>
        </article>
      )}
    </div>
  )
}
