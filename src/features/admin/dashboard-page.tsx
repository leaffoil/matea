import { useCurrentAgent } from '@/features/auth/use-current-agent'

export function DashboardPage() {
  const { data: agent } = useCurrentAgent()

  return (
    <section>
      <h1 className="text-2xl font-semibold text-slate-900">Welcome, {agent?.full_name}</h1>
      <p className="mt-2 text-slate-600">The dashboard is ready. Property management comes next.</p>
    </section>
  )
}
