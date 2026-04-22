'use client'

import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { useUser } from '@/lib/user-context'
import { Button } from '@/components/ui/button'
import { LogOut } from 'lucide-react'

export function TopNav() {
  const { email } = useUser()
  const supabase = createClient()
  const router = useRouter()

  async function handleSignOut() {
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  return (
    <header className="flex items-center justify-between px-4 h-12 border-b bg-background flex-shrink-0">
      <span className="font-semibold text-sm tracking-tight">STROX CRM</span>

      <div className="flex items-center gap-3">
        <span className="text-xs text-muted-foreground hidden sm:block">{email}</span>
        <Button variant="ghost" size="icon" onClick={handleSignOut} aria-label="Sign out">
          <LogOut className="h-4 w-4" />
        </Button>
      </div>
    </header>
  )
}
