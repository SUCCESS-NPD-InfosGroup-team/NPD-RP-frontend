import { useState } from 'react'
import type { NoticeUser } from '../../services/noticeSettings.types'

interface ExclusionPickerProps {
  /** Destinatarios que aún reciben el aviso */
  candidates: readonly NoticeUser[]
  onExclude: (user: NoticeUser) => void
}

const optionOf = (user: NoticeUser) => `${user.fullName} · ${user.email}`

/** Buscador de la lista de exclusión: elige a un destinatario por nombre o correo (CA-03). */
export function ExclusionPicker({ candidates, onExclude }: Readonly<ExclusionPickerProps>) {
  const [query, setQuery] = useState('')
  const [error, setError] = useState<string | null>(null)

  const exclude = () => {
    const text = query.trim().toLowerCase()
    const user = candidates.find((candidate) =>
      [optionOf(candidate), candidate.fullName, candidate.email].some((value) => value.toLowerCase() === text),
    )
    if (!user) {
      setError('Elige a una persona de la lista de destinatarios.')
      return
    }
    onExclude(user)
    setQuery('')
    setError(null)
  }

  return (
    <div className="avisos-picker">
      <input
        type="search"
        aria-label="Buscar destinatario por nombre o correo"
        placeholder="Buscar destinatario por nombre o correo…"
        list="avisos-candidates"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') exclude()
        }}
      />
      <datalist id="avisos-candidates">
        {candidates.map((candidate) => (
          <option key={candidate.userId} value={optionOf(candidate)} />
        ))}
      </datalist>
      <button type="button" className="avisos-button" onClick={exclude}>
        Excluir
      </button>
      {error && <span className="avisos-field-error">{error}</span>}
    </div>
  )
}
