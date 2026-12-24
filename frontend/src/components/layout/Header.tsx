import { useEffect, useLayoutEffect, useRef, useState } from 'react'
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

const FIT_BUFFER_PX = 24

export default function Header() {
  const { t, i18n } = useTranslation()
  const {
    user,
    isAuthenticated,
    isPending,
    isApproved,
    isDirector,
    isSiteAdmin,
    logout,
    isLoggingOut,
  } = useAuth()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [showDesktopMenu, setShowDesktopMenu] = useState(false)

  const rowRef = useRef<HTMLDivElement>(null)
  const measureRef = useRef<HTMLDivElement>(null)

  const canManageAccounts = isAuthenticated && isApproved && (isDirector || isSiteAdmin)
  const isEn = i18n.language.startsWith('en')
  const isFr = !isEn
  const displayName = user.first_name || user.email || ''

  const measureFit = () => {
    const rowEl = rowRef.current
    const measureEl = measureRef.current
    if (!rowEl || !measureEl) return

    const availableWidth = rowEl.clientWidth
    const requiredWidth = measureEl.getBoundingClientRect().width
    const fits = availableWidth > 0 && requiredWidth + FIT_BUFFER_PX <= availableWidth

    setShowDesktopMenu(fits)
  }

  // Re-measure before paint when language or auth content changes.
  useLayoutEffect(() => {
    measureFit()
  }, [i18n.language, isAuthenticated, isPending, canManageAccounts, displayName])

  // Re-measure on viewport/container resize and once web fonts finish loading.
  useEffect(() => {
    const rowEl = rowRef.current
    if (!rowEl) return

    const observer = new ResizeObserver(() => measureFit())
    observer.observe(rowEl)
    if (measureRef.current) {
      observer.observe(measureRef.current)
    }

    window.addEventListener('resize', measureFit)
    if (typeof document !== 'undefined' && 'fonts' in document) {
      document.fonts.ready.then(measureFit).catch(() => {})
    }

    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measureFit)
    }
  }, [])

  // Close the mobile drawer automatically if the desktop menu becomes visible.
  useEffect(() => {
    if (showDesktopMenu && mobileOpen) {
      setMobileOpen(false)
    }
  }, [showDesktopMenu, mobileOpen])

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `px-2.5 py-2 rounded text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
      isActive
        ? 'bg-primary-700 text-white'
        : 'text-gray-700 hover:bg-primary-50 hover:text-primary-700'
    }`

  const mobileNavLinkClass = ({ isActive }: { isActive: boolean }) =>
    `px-3 py-2 rounded text-sm font-medium whitespace-nowrap transition-colors ${
      isActive
        ? 'bg-primary-700 text-white'
        : 'text-gray-700 hover:bg-primary-50 hover:text-primary-700'
    }`

  return (
    <header className="bg-white border-b border-gray-200 sticky top-0 z-40 shadow-sm">
      <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8">
        <div ref={rowRef} className="flex items-center justify-between gap-4 h-16 min-w-0">
          {/* Logo & lab name */}
          <Link to="/" className="flex items-center gap-3 shrink-0 whitespace-nowrap">
            <div className="w-9 h-9 bg-primary-700 rounded flex items-center justify-center shrink-0">
              <span className="text-white font-bold text-sm">L</span>
            </div>
            <span className="font-semibold text-gray-900 hidden sm:inline">
              {t('nav.brand')}
            </span>
          </Link>

          {showDesktopMenu ? (
            <>
              {/* Desktop navigation — rendered only when all items fit without scrolling */}
              <nav
                aria-label={t('nav.mainNavigation')}
                className="flex items-center gap-1 shrink-0"
              >
                {NAV_ITEMS.map(({ key, path }) => (
                  <NavLink key={path} to={path} className={navLinkClass} end={path === '/'}>
                    {t(key)}
                  </NavLink>
                ))}
                {/* Language switcher */}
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
              </nav>

              {/* Auth controls */}
              <div className="flex items-center gap-3 shrink-0 whitespace-nowrap">
                {isAuthenticated ? (
                  <div className="flex items-center gap-3 shrink-0">
                    {isPending ? (
                      <Link
                        to="/en-attente"
                        className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 hover:bg-yellow-200 transition-colors whitespace-nowrap shrink-0"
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
                          {displayName}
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
                    className="px-4 py-2 bg-primary-600 text-white text-sm font-medium rounded hover:bg-primary-700 transition-colors inline-flex items-center whitespace-nowrap shrink-0"
                  >
                    <span>{t('auth.loginWithGoogle')}</span>
                  </a>
                )}
              </div>
            </>
          ) : (
            /* Mobile / compact hamburger when full desktop row would overflow */
            <button
              type="button"
              aria-label={mobileOpen ? t('nav.closeMenu') : t('nav.openMenu')}
              aria-expanded={mobileOpen}
              aria-controls="mobile-menu"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="p-2 rounded text-gray-600 hover:bg-gray-100 shrink-0"
            >
              {mobileOpen ? (
                <svg aria-hidden="true" className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg aria-hidden="true" className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Off-screen non-interactive clone used only to measure exact desktop row width */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 -top-[9999px] overflow-hidden"
      >
        <div
          ref={measureRef}
          className="invisible select-none inline-flex w-max items-center justify-between gap-4 h-16 whitespace-nowrap"
        >
        <div className="flex items-center gap-3 shrink-0">
          <div className="w-9 h-9 rounded shrink-0" />
          <span className="font-semibold text-gray-900">{t('nav.brand')}</span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {NAV_ITEMS.map(({ key, path }) => (
            <span key={path} className="px-2.5 py-2 rounded text-sm font-medium whitespace-nowrap shrink-0">
              {t(key)}
            </span>
          ))}
          <span className="inline-flex items-center px-2.5 py-1 rounded text-xs font-medium shrink-0">
            EN
          </span>
          <span className="inline-flex items-center px-2.5 py-1 rounded text-xs font-medium shrink-0">
            FR
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {isAuthenticated ? (
            <div className="flex items-center gap-3 shrink-0">
              {isPending ? (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap shrink-0">
                  <span className="mr-1">⏳</span>
                  {t('auth.pendingBadge')}
                </span>
              ) : (
                <>
                  {canManageAccounts && (
                    <span className="px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap shrink-0">
                      {t('nav.directorAccounts')}
                    </span>
                  )}
                  <span className="text-sm font-medium whitespace-nowrap shrink-0">
                    {displayName}
                  </span>
                </>
              )}
              <span className="px-3 py-1.5 border text-xs font-medium rounded whitespace-nowrap shrink-0">
                {t('nav.logout')}
              </span>
            </div>
          ) : (
            <span className="px-4 py-2 text-sm font-medium rounded inline-flex items-center whitespace-nowrap shrink-0">
              {t('auth.loginWithGoogle')}
            </span>
          )}
        </div>
        </div>
      </div>

      {/* Mobile / compact drawer */}
      {!showDesktopMenu && mobileOpen && (
        <nav
          id="mobile-menu"
          aria-label={t('nav.mobileNavigation')}
          className="border-t border-gray-200 bg-white"
        >
          <div className="px-4 py-3 flex flex-col gap-1">
            {NAV_ITEMS.map(({ key, path }) => (
              <NavLink
                key={path}
                to={path}
                className={mobileNavLinkClass}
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
