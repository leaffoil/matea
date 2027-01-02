import { useEffect } from 'react'

export function useScrollReveal() {
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return

    const tracked = new WeakSet<Element>()
    let observer: IntersectionObserver | null = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          const element = entry.target as HTMLElement
          element.dataset.revealState = 'visible'
          observer?.unobserve(element)
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
    )

    const setup = () => {
      document.querySelectorAll<HTMLElement>('[data-reveal]').forEach((element) => {
        if (tracked.has(element)) return
        tracked.add(element)
        if (element.dataset.revealState === 'visible') return
        if (element.getBoundingClientRect().top >= window.innerHeight) {
          element.dataset.revealState = 'hidden'
          observer?.observe(element)
        } else {
          element.dataset.revealState = 'visible'
        }
      })
    }

    setup()
    const mutations = new MutationObserver(setup)
    mutations.observe(document.body, { childList: true, subtree: true })

    return () => {
      observer?.disconnect()
      observer = null
      mutations.disconnect()
      document.querySelectorAll<HTMLElement>('[data-reveal-state="hidden"]').forEach((element) => {
        delete element.dataset.revealState
      })
    }
  }, [])
}
