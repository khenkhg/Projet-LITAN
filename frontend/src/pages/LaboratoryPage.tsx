import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import api from '@/services/api'
import { LoadingState, PageHeader } from '@/components/ui/common'
import type { LabSettings } from '@/types'

export default function LaboratoryPage() {
  const { t } = useTranslation()

  const { data: settings, isLoading } = useQuery<LabSettings>({
    queryKey: ['lab-settings'],
    queryFn: async () => (await api.get<LabSettings>('/lab-settings/')).data,
  })

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12">
        <LoadingState />
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <PageHeader title={settings?.name || t('lab.title')} />
      <div className="bg-white border border-gray-200 rounded-xl p-8 shadow-sm space-y-6">
        <div className="prose max-w-none text-gray-700 whitespace-pre-line leading-relaxed">
          {settings?.presentation || t('lab.defaultPresentation')}
        </div>
        <div className="pt-6 border-t border-gray-100 flex flex-wrap gap-3">
          <Link
            to="/equipes"
            className="px-5 py-2.5 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700 transition-colors"
          >
            {t('lab.viewTeams')}
          </Link>
          <Link
            to="/contact"
            className="px-5 py-2.5 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 transition-colors"
          >
            {t('nav.contact')}
          </Link>
        </div>
      </div>
    </div>
  )
}
