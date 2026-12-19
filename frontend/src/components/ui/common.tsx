import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string
  subtitle?: string
  actions?: ReactNode
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">{title}</h1>
        {subtitle && <p className="mt-2 text-gray-600">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function LoadingState() {
  const { t } = useTranslation()
  return (
    <div className="py-12 text-center text-gray-500">
      <div className="inline-block w-6 h-6 border-2 border-primary-600 border-t-transparent rounded-full animate-spin mb-2" />
      <p className="text-sm">{t('common.loading')}</p>
    </div>
  )
}

export function ErrorBanner({ message }: { message?: string }) {
  const { t } = useTranslation()
  return (
    <div className="rounded-lg bg-red-50 border border-red-200 text-red-800 px-4 py-3 text-sm mb-4">
      {message || t('common.error')}
    </div>
  )
}

export function SuccessBanner({ message }: { message: string }) {
  return (
    <div className="rounded-lg bg-green-50 border border-green-200 text-green-800 px-4 py-3 text-sm mb-4">
      {message}
    </div>
  )
}

export function EmptyState({ message }: { message: string }) {
  return (
    <div className="rounded-xl border border-dashed border-gray-300 bg-gray-50 py-12 px-4 text-center text-gray-500">
      {message}
    </div>
  )
}

export function Badge({
  children,
  variant = 'gray',
}: {
  children: ReactNode
  variant?: 'blue' | 'green' | 'yellow' | 'red' | 'gray'
}) {
  const classes = {
    blue: 'bg-primary-100 text-primary-700',
    green: 'bg-green-100 text-green-800',
    yellow: 'bg-yellow-100 text-yellow-800',
    red: 'bg-red-100 text-red-800',
    gray: 'bg-gray-100 text-gray-700',
  }[variant]
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${classes}`}>
      {children}
    </span>
  )
}

/** Extracts a readable error message from an Axios/DRF error response. */
export function extractApiError(err: unknown, fallback: string): string {
  const data = (err as { response?: { data?: unknown } })?.response?.data
  if (!data) return fallback
  if (typeof data === 'string') return data
  if (typeof data === 'object') {
    const obj = data as Record<string, unknown>
    if (typeof obj.detail === 'string') return obj.detail
    const firstKey = Object.keys(obj)[0]
    if (firstKey) {
      const val = obj[firstKey]
      if (Array.isArray(val) && val.length > 0) return `${firstKey}: ${String(val[0])}`
      if (typeof val === 'string') return `${firstKey}: ${val}`
    }
  }
  return fallback
}
