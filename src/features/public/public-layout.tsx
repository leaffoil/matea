import type { ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { useScrollReveal } from './use-scroll-reveal'

const focusClass =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2'

export function PublicLayout({
  children,
  hideHeader = false,
  reserveBottomBar = false,
}: {
  children: ReactNode
  hideHeader?: boolean
  reserveBottomBar?: boolean
}) {
  useScrollReveal()

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {hideHeader ? null : (
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
            <Link
              to="/"
              className={`inline-flex items-center gap-2 rounded-md text-lg font-semibold text-slate-900 ${focusClass}`}
            >
              <img
                src="/matea-logo.png"
                alt=""
                width={278}
                height={256}
                className="h-8 w-auto shrink-0"
              />
              <span>Matea</span>
            </Link>
            <nav aria-label="Primary">
              <NavLink
                to="/properties"
                className={({ isActive }) =>
                  `rounded-md px-3 py-1.5 text-sm font-medium ${
                    isActive ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
                  } ${focusClass}`
                }
              >
                Browse properties
              </NavLink>
            </nav>
          </div>
        </header>
      )}
      <main
        className={`mx-auto max-w-6xl px-4 sm:px-6 ${
          hideHeader
            ? 'pb-6 pt-[max(1rem,env(safe-area-inset-top))] sm:pt-[max(2rem,env(safe-area-inset-top))]'
            : 'py-6'
        }`}
      >
        {children}
      </main>
      <footer
        className={`border-t border-slate-200 bg-white pt-3 text-sm text-slate-500 ${
          reserveBottomBar ? 'pb-[calc(4.75rem+env(safe-area-inset-bottom))] lg:pb-3' : 'pb-3'
        }`}
      >
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-4 sm:px-6">
          <Link to="/properties" className={`rounded-md hover:underline ${focusClass}`}>
            Browse properties
          </Link>
          <Link
            to="/privacy"
            target="_blank"
            rel="noopener"
            className={`rounded-md hover:underline ${focusClass}`}
          >
            Privacy Notice
          </Link>
        </div>
      </footer>
    </div>
  )
}
