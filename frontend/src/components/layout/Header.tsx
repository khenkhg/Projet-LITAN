import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/hooks/useAuth'

/** Navigation items rendered both in the desktop bar and mobile drawer. */
const NAV_ITEMS = [
  { key: 'nav.home', path: '/' },
  { key: 'nav.laboratory', path: '/laboratoire' },
  { key: 'nav.teams', path: '/equipes' },
  { key: 'nav.members', path: '/membres' },
  { key: 'nav.news', path: '/actualites' },
  { key: 'nav.publications', path: '/publications' },
  { key: 'nav.equipment', path: '/equipements' },
  { key: 'nav.offers', path: '/offres' },
  { key: 'nav.links', path: '/liens' },
  { key: 'nav.contact', path: '/contact' },
] as const

export default function Header() {
  const { t, i18n } = useTranslation()
  const { user, isAuthenticated, isPending, isApproved, isDirector, isSiteAdmin, logout, isLoggingOut } = useAuth()
  const [mobileOpen, setMobileOpen] = useState(false)
  const canManageAccounts = isAuthenticated && isApproved && (isDirector || isSiteAdmin)
  const isEn = i18n.language.startsWith('en')
  const isFr = !isEn

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `px-2.5 py-1.5 rounded text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
      isActive
        ? 'bg-primary-700 text-white'
        : 'text-gray-700 hover:bg-primary-50 hover:text-primary-700'
    }`

  return (
    <header className="bg-white border-b border-gray-200 sticky top-0 z-40 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-3 h-16">
          {/* Logo & lab name */}
          <Link to="/" className="flex items-center gap-3 shrink-0 whitespace-nowrap">
            <div className="w-9 h-9 bg-primary-700 rounded flex items-center justify-center shrink-0">
              <span className="text-white font-bold text-sm">L</span>
            </div>
            <span className="font-semibold text-gray-900 hidden sm:block">
              {t('nav.brand')}
            </span>
          </Link>

          {/* Desktop navigation (horizontally scrollable with custom thin scrollbar) */}
          <nav
            aria-label={t('nav.mainNavigation')}
            onFocus={(e) => {
              if (e.target instanceof HTMLElement) {
                e.target.scrollIntoView({ block: 'nearest', inline: 'nearest' })
              }
            }}
            className="hidden lg:flex items-center gap-1 flex-1 min-w-0 h-16 overflow-x-auto nav-scrollbar pt-1 px-1 scroll-px-2"
          >
            {NAV_ITEMS.map(({ key, path }) => (
              <NavLink key={path} to={path} className={navLinkClass} end={path === '/'}>
                {t(key)}
              </NavLink>
            ))}
          </nav>

          {/* Language switcher & auth controls (never squeezed) */}
          <div className="hidden lg:flex items-center gap-3 shrink-0 whitespace-nowrap">
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                aria-label={t('nav.languageLabel')}
                aria-pressed={isEn}
                onClick={() => i18n.changeLanguage('en')}
                className={`inline-flex items-center shrink-0 whitespace-nowrap px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                  isEn
                    ? 'bg-primary-700 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                aria-label={t('nav.languageLabel')}
                aria-pressed={isFr}
                onClick={() => i18n.changeLanguage('fr')}
                className={`inline-flex items-center shrink-0 whitespace-nowrap px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                  isFr
                    ? 'bg-primary-700 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                FR
              </button>
            </div>

            {isAuthenticated ? (
              <div className="flex items-center gap-3 shrink-0 whitespace-nowrap">
                {isPending ? (
                  <Link
                    to="/en-attente"
                    className="inline-flex items-center shrink-0 whitespace-nowrap px-2.5 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 hover:bg-yellow-200 transition-colors"
                  >
                    <span aria-hidden="true" className="mr-1">⏳</span>
                    {t('auth.pendingBadge')}
                  </Link>
                ) : (
                  <>
                    {canManageAccounts && (
                      <Link
                        to="/direction/comptes"
                        className="px-2.5 py-1 rounded text-xs font-medium bg-primary-50 text-primary-700 hover:bg-primary-100 transition-colors whitespace-nowrap shrink-0"
                      >
                        {t('nav.directorAccounts')}
                      </Link>
                    )}
                    <Link
                      to="/mon-profil"
                      className="text-sm font-medium text-gray-700 hover:text-primary-700 whitespace-nowrap shrink-0"
                      title={t('nav.myProfile')}
                    >
                      {user.first_name || user.email}
                    </Link>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => logout()}
                  disabled={isLoggingOut}
                  className="px-3 py-1.5 border border-gray-300 text-gray-700 text-xs font-medium rounded hover:bg-gray-50 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  {t('nav.logout')}
                </button>
              </div>
            ) : (
              <a
                href="/accounts/google/login/"
                className="px-4 py-2 bg-primary-600 text-white text-sm font-medium rounded hover:bg-primary-700 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <span>{t('auth.loginWithGoogle')}</span>
              </a>
            )}
          </div>

          {/* Mobile hamburger */}
          <button
            type="button"
            aria-label={mobileOpen ? t('nav.closeMenu') : t('nav.openMenu')}
            aria-expanded={mobileOpen}
            aria-controls="mobile-menu"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="lg:hidden p-2 rounded text-gray-600 hover:bg-gray-100 shrink-0"
          >
            {mobileOpen ? (
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : (
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <nav
          id="mobile-menu"
          aria-label={t('nav.mobileNavigation')}
          className="lg:hidden border-t border-gray-200 bg-white"
        >
          <div className="px-4 py-3 flex flex-col gap-1">
            {NAV_ITEMS.map(({ key, path }) => (
              <NavLink
                key={path}
                to={path}
                className={navLinkClass}
                end={path === '/'}
                onClick={() => setMobileOpen(false)}
              >
                {t(key)}
              </NavLink>
            ))}
            <div className="flex items-center gap-2 px-3 pt-2 border-t border-gray-100 mt-2">
              <button
                type="button"
                aria-label={t('nav.languageLabel')}
                aria-pressed={isFr}
                onClick={() => i18n.changeLanguage('fr')}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                  isFr
                    ? 'bg-primary-700 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                FR
              </button>
              <button
                type="button"
                aria-label={t('nav.languageLabel')}
                aria-pressed={isEn}
                onClick={() => i18n.changeLanguage('en')}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                  isEn
                    ? 'bg-primary-700 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                EN
              </button>
            </div>
            <div className="pt-3 border-t border-gray-100 mt-2">
              {isAuthenticated ? (
                <div className="flex flex-col gap-2">
                  <div className="text-sm font-medium text-gray-700 px-3">
                    {user.full_name || user.email}
                    {isPending && (
                      <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded text-xs bg-yellow-100 text-yellow-800">
                        {t('auth.pendingBadge')}
                      </span>
                    )}
                  </div>
                  {!isPending && canManageAccounts && (
                    <Link
                      to="/direction/comptes"
                      onClick={() => setMobileOpen(false)}
                      className="px-3 py-2 text-sm text-primary-700 font-medium hover:bg-primary-50 rounded"
                    >
                      {t('nav.directorAccounts')}
                    </Link>
                  )}
                  {!isPending && (
                    <Link
                      to="/mon-profil"
                      onClick={() => setMobileOpen(false)}
                      className="px-3 py-2 text-sm text-gray-700 font-medium hover:bg-gray-50 rounded"
                    >
                      {t('nav.myProfile')}
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false)
                      logout()
                    }}
                    className="w-full text-left px-3 py-2 text-sm text-red-600 font-medium hover:bg-red-50 rounded"
                  >
                    {t('nav.logout')}
                  </button>
                </div>
              ) : (
                <a
                  href="/accounts/google/login/"
                  className="block px-3 py-2 bg-primary-600 text-white text-sm font-medium rounded text-center"
                >
                  {t('auth.loginWithGoogle')}
                </a>
              )}
            </div>
          </div>
        </nav>
      )}
    </header>
  )
}
