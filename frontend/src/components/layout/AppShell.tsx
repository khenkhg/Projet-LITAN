import { useEffect, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import Header from './Header'
import Footer from './Footer'

interface AppShellProps {
  children: ReactNode
}

/**
 * AppShell wraps every page with the persistent Header and Footer.
 * The main element grows to fill remaining vertical space (flex-col min-h-screen).
 */
export default function AppShell({ children }: AppShellProps) {
  const { t, i18n } = useTranslation()

  useEffect(() => {
    document.documentElement.lang = i18n.language.startsWith('en') ? 'en' : 'fr'
  }, [i18n.language])

  return (
    <div className="flex flex-col min-h-screen">
      {/* Accessibility: skip navigation for keyboard users */}
      <a href="#main-content" className="skip-link">
        {t('nav.skipToContent')}
      </a>
      <Header />
      <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>
      <Footer />
    </div>
  )
}
