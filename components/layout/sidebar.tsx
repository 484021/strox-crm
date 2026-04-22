'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Map, List, BarChart2 } from 'lucide-react'

const NAV_ITEMS = [
  { href: '/', icon: Map, label: 'Map' },
  { href: '/list', icon: List, label: 'Pipeline List' },
  { href: '/analytics', icon: BarChart2, label: 'Analytics' },
] as const

export function Sidebar() {
  const pathname = usePathname()

  return (
    <aside className="w-14 flex-shrink-0 border-r bg-background flex flex-col items-center py-3 gap-1">
      {NAV_ITEMS.map(({ href, icon: Icon, label }) => {
        const isActive = href === '/' ? pathname === '/' : pathname.startsWith(href)
        return (
          <Link
            key={href}
            href={href}
            title={label}
            aria-label={label}
            className={`flex items-center justify-center w-10 h-10 rounded-md transition-colors ${
              isActive
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            }`}
          >
            <Icon className="h-5 w-5" />
          </Link>
        )
      })}
    </aside>
  )
}
