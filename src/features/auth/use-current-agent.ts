import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useAuth } from './auth-context'

export function useCurrentAgent() {
  const { user } = useAuth()
  const userId = user?.id

  return useQuery({
    queryKey: ['current-agent', userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      if (!userId) return null

      const { data, error } = await supabase
        .from('agents')
        .select('id, slug, full_name, email, phone, is_active')
        .eq('user_id', userId)
        .maybeSingle()

      if (error) throw error
      return data
    },
  })
}
