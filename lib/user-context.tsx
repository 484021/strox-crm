'use client'

import { createContext, useContext } from 'react'

interface UserContextValue {
  email: string
}

const UserContext = createContext<UserContextValue>({ email: '' })

export function UserProvider({
  email,
  children,
}: {
  email: string
  children: React.ReactNode
}) {
  return <UserContext.Provider value={{ email }}>{children}</UserContext.Provider>
}

export function useUser() {
  return useContext(UserContext)
}
