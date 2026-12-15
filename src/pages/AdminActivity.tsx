import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { profileUrl, type AdminUserOut } from '../api'
import { AdminNav, Section, Table, Td } from '../admin'
import { pageMeta, siteTitle } from '../meta'
import { queries } from '../queries'
import { DateText, Loading, LoadError, Page, PageHeader, SectionHeader } from '../ui'
import type { Route } from './+types/AdminActivity'

export const meta: Route.MetaFunction = () =>
  pageMeta({ title: siteTitle('Admin activity'), noindex: true })

export default function AdminActivity() {
  const { data, error, refetch } = useQuery(queries.adminUsers())
  if (error) return <LoadError what="users" error={error} onRetry={() => void refetch()} />
  if (!data) return <Loading />
  return (
    <Page>
      <PageHeader title={<AdminNav />} />
      <Users users={data} />
    </Page>
  )
}

function Users({ users }: { users: AdminUserOut[] }) {
  return (
    <Section>
      <SectionHeader title="Users" count={users.length} />
      <Table head={['User', 'Name', 'GitHub', 'Joined']} align={['left', 'left', 'left', 'right']}>
        {users.map((u) => (
          <tr key={u.login} className="border-b border-line-row">
            <Td>
              <Link
                to={profileUrl(u.login)}
                className="flex items-center gap-2.5 text-fg transition-colors hover:text-muted"
              >
                {u.avatar_url ? (
                  <img src={u.avatar_url} alt="" className="h-5 w-5 rounded-full border border-line-strong" />
                ) : (
                  <span className="h-5 w-5 rounded-full border border-line-strong bg-track" />
                )}
                {u.login}
                {u.is_admin && <span className="text-xs text-faint">admin</span>}
              </Link>
            </Td>
            <Td muted>{u.name}</Td>
            <Td>
              {u.github_login ? (
                <a
                  href={`https://github.com/${u.github_login}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-muted transition-colors hover:text-fg"
                >
                  {u.github_login}
                </a>
              ) : (
                <span className="text-faint">—</span>
              )}
            </Td>
            <Td right muted>
              <DateText iso={u.created_at} />
            </Td>
          </tr>
        ))}
      </Table>
    </Section>
  )
}
