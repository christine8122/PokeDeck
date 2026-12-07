'use client'

import { useRouter } from 'next/navigation'

import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'

export function LogoutButton() {
  const router = useRouter()

  const logout = async () => {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/auth/login')
  }

  return (
    <Button variant="outline" onClick={logout} 
    className="border-[#1B3CBF] bg-white text-[#1B3CBF] hover:bg-[#1B3CBF]/10 hover:text-[#1B3CBF]"
    >
      Sign out
    </Button>
  )
}
