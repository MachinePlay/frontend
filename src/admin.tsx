import { type ReactNode } from 'react'
import { NavLink } from 'react-router'

const PAGES = [
  { to: '/admin', label: 'Resources' },
  { to: '/admin/activity', label: 'Activity' },
] as const

/** The admin pages' title: each page's name, the current one lit. */
export function AdminNav() {
  return (
    <span className="flex gap-5">
      {PAGES.map(({ to, label }) => (
        <NavLink
          key={to}
          to={to}
          end
          className={({ isActive }) =>
            `transition-colors ${isActive ? 'text-fg' : 'text-faint hover:text-muted'}`
          }
        >
          {label}
        </NavLink>
      ))}
    </span>
  )
}

export function Section({ children }: { children: ReactNode }) {
  return <section className="flex flex-col gap-4">{children}</section>
}

export function Table({
  head,
  align,
  widths = 'w-full min-w-[560px]',
  children,
}: {
  head: string[]
  align: ('left' | 'right')[]
  widths?: string
  children: ReactNode
}) {
  return (
    <div className="overflow-x-auto">
      <table className={`${widths} border-collapse text-sm`}>
        <thead>
          <tr className="border-b border-line">
            {head.map((h, i) => (
              <th
                key={i}
                className={`whitespace-nowrap pb-2 pr-4 text-xs font-normal text-faint last:pr-0 ${align[i] === 'right' ? 'text-right' : 'text-left'}`}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

export function Td({
  children,
  right = false,
  num = false,
  muted = false,
  className = '',
  title,
}: {
  children?: ReactNode
  right?: boolean
  num?: boolean
  muted?: boolean
  className?: string
  title?: string
}) {
  return (
    <td
      title={title}
      className={`whitespace-nowrap py-2.5 pr-4 align-middle last:pr-0 ${right ? 'text-right' : ''} ${num ? 'num' : ''} ${muted ? 'text-muted' : ''} ${className}`}
    >
      {children}
    </td>
  )
}
