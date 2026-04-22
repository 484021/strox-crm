'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { MANUAL_INTERACTION_TYPES, InteractionType } from '@/lib/types'
import { INTERACTION_BODY_MAX_LENGTH } from '@/lib/constants'

const TYPE_LABELS: Record<InteractionType, string> = {
  call: 'Call',
  email: 'Email',
  visit: 'Visit',
  note: 'Note',
  status_change: 'Status Change',
}

interface InteractionLogFormProps {
  onSubmit: (type: string, body: string) => void
  isLoading: boolean
}

export function InteractionLogForm({ onSubmit, isLoading }: InteractionLogFormProps) {
  const [type, setType] = useState<InteractionType>('note')
  const [body, setBody] = useState('')

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!body.trim()) return
    onSubmit(type, body)
    setBody('')
  }

  const remaining = INTERACTION_BODY_MAX_LENGTH - body.length

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <Select value={type} onValueChange={(v) => setType(v as InteractionType)}>
        <SelectTrigger className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {MANUAL_INTERACTION_TYPES.map((t) => (
            <SelectItem key={t} value={t}>
              {TYPE_LABELS[t]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <div className="space-y-1">
        <Textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Add notes…"
          rows={3}
          maxLength={INTERACTION_BODY_MAX_LENGTH}
          className="resize-none text-sm"
          required
        />
        <p className={`text-xs text-right ${remaining < 100 ? 'text-destructive' : 'text-muted-foreground'}`}>
          {remaining} characters remaining
        </p>
      </div>

      <Button type="submit" size="sm" disabled={isLoading || !body.trim()} className="w-full">
        {isLoading ? 'Saving…' : 'Save log'}
      </Button>
    </form>
  )
}
