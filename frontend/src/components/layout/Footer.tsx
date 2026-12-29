import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useLabSettings } from '@/hooks/useLabSettings'

export default function Footer() {
  const { t } = useTranslation()
  const { settings } = useLabSettings()
  const year = new Date().getFullYear()
  const contactEmail = settings?.contact_email || 'litan@estin.dz'

  return (
    <footer className="bg-gray-900 text-gray-300 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Lab identity */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 bg-primary-500 rounded flex items-center justify-center">
                <span className="text-white font-bold text-sm">L</span>
              </div>
              <span className="text-white font-semibold">{settings?.name || t('nav.brand')}</span>
            </div>
            <p className="text-sm">{t('footer.address')}</p>
          </div>

          {/* Quick links */}
          <div>
            <h3 className="text-white font-medium mb-3 text-sm uppercase tracking-wider">
              {t('footer.quickLinks')}
            </h3>
            <ul className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
              {[
                { label: t('nav.laboratory'), path: '/laboratoire' },
                { label: t('nav.teams'), path: '/equipes' },
                { label: t('nav.members'), path: '/membres' },
                { label: t('nav.news'), path: '/actualites' },
                { label: t('nav.publications'), path: '/publications' },
                { label: t('nav.equipment'), path: '/equipements' },
                { label: t('nav.offers'), path: '/offres' },
                { label: t('nav.links'), path: '/liens' },
                { label: t('nav.contact'), path: '/contact' },
              ].map(({ label, path }) => (
                <li key={path}>
                  <Link to={path} className="hover:text-white transition-colors">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h3 className="text-white font-medium mb-3 text-sm uppercase tracking-wider">
              {t('contact.title')}
            </h3>
            <address className="not-italic text-sm space-y-1">
              <p>{settings?.address || t('footer.shortAddress')}</p>
              <p>
                <a href={`mailto:${contactEmail}`} className="hover:text-white transition-colors">
                  {contactEmail}
                </a>
              </p>
            </address>
          </div>
        </div>

        <div className="border-t border-gray-700 mt-8 pt-6 text-xs text-gray-400 text-center">
          {t('footer.rights', { year })}
        </div>
      </div>
    </footer>
  )
}
