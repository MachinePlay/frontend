import { useState, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import {
  engineUrl,
  isDeletedLogin,
  measureDisk,
  profileUrl,
  type DockerOut,
  type HostOut,
  type ResourcesOut,
} from '../api'
import { useAuth } from '../auth-context'
import { Segmented } from '../controls'
import { formatBytes, formatCount, formatDuration } from '../format'
import { pageMeta, siteTitle } from '../meta'
import { queries } from '../queries'
import { button, link, panel } from '../styles'
import { ErrorText, Hint, Loading, LoadError, Meter, Page, PageHeader, SectionHeader, TimeAgo } from '../ui'
import { useAction } from '../useAction'
import NotFound from './NotFound'
import type { Route } from './+types/Admin'

export const meta: Route.MetaFunction = () =>
  pageMeta({ title: siteTitle('Admin'), noindex: true })

// Below this much free disk, an upload or a Mongo compaction can fill it.
const LOW_DISK_BYTES = 2 * 1024 ** 3

export default function Admin() {
  const { user, loading, login } = useAuth()
  if (loading) return <Loading />
  if (!user) {
    return (
      <Page className="items-center sm:!pt-36">
        <button type="button" onClick={login} className={`${button.primary} h-[34px] px-4`}>
          Sign in with GitHub
        </button>
      </Page>
    )
  }
  if (!user.is_admin) return <NotFound />
  return <Dashboard />
}

function Dashboard() {
  const { data, error, refetch, dataUpdatedAt } = useQuery(queries.resources())
  if (error) return <LoadError what="resources" error={error} onRetry={() => void refetch()} />
  if (!data) return <Loading />
  const { host } = data
  return (
    <Page>
      <PageHeader
        title="Resources"
        subtitle={
          <span className="num">
            {host.hostname} · {host.cpus} {host.cpus === 1 ? 'core' : 'cores'} · up{' '}
            {formatDuration(host.uptime_seconds)} · load {host.load.map((l) => l.toFixed(2)).join(' ')}
          </span>
        }
      >
        <span className="text-meta text-faint">
          Updated <TimeAgo iso={new Date(dataUpdatedAt).toISOString()} />
        </span>
      </PageHeader>
      <Machine host={host} />
      <DiskBreakdown data={data} />
      <Users users={data.users} />
      <Images data={data} />
      <Services host={host} />
      <Database mongo={data.mongo} />
    </Page>
  )
}

function Section({ children }: { children: ReactNode }) {
  return <section className="flex flex-col gap-4">{children}</section>
}

function Bar({ value, max }: { value: number; max: number }) {
  return (
    <div className="h-[3px] min-w-8 overflow-hidden rounded-sm bg-track">
      <div className="h-full bg-muted" style={{ width: `${max ? Math.min(100, (100 * value) / max) : 0}%` }} />
    </div>
  )
}

const pct = (part: number, whole: number) => (whole ? (100 * part) / whole : 0)

function Machine({ host }: { host: HostOut }) {
  const { disk, memory } = host
  const memUsed = memory.total_bytes - memory.available_bytes
  const swapUsed = memory.swap_total_bytes - memory.swap_free_bytes
  return (
    <Section>
      <div className={`${panel} grid grid-cols-1 gap-6 p-5 sm:grid-cols-3`}>
        <Meter
          large
          label="Disk"
          percent={pct(disk.used_bytes, disk.total_bytes)}
          detail={`${formatBytes(disk.free_bytes)} free of ${formatBytes(disk.total_bytes)}`}
        />
        <Meter
          large
          label="Memory"
          percent={pct(memUsed, memory.total_bytes)}
          detail={`${formatBytes(memory.available_bytes)} available of ${formatBytes(memory.total_bytes)}`}
        />
        <Meter
          large
          label="Swap"
          percent={pct(swapUsed, memory.swap_total_bytes)}
          detail={`${formatBytes(swapUsed)} used of ${formatBytes(memory.swap_total_bytes)}`}
        />
      </div>
      {disk.free_bytes < LOW_DISK_BYTES && (
        <ErrorText>Only {formatBytes(disk.free_bytes)} of disk left.</ErrorText>
      )}
    </Section>
  )
}

function DiskBreakdown({ data }: { data: ResourcesOut }) {
  const queryClient = useQueryClient()
  const { busy, error, run } = useAction()
  const usage = data.disk_usage
  const used = data.host.disk.used_bytes
  const known = usage.paths.reduce((sum, p) => sum + (p.bytes ?? 0), 0)
  const rows = [...usage.paths]
    .sort((a, b) => (b.bytes ?? -1) - (a.bytes ?? -1))
    .map((p) => ({ label: p.path, bytes: p.bytes }))
  if (usage.measured_at && used > known) rows.push({ label: 'Everything else', bytes: used - known })

  const remeasure = () =>
    run(async () => {
      await measureDisk()
      await queryClient.invalidateQueries({ queryKey: queries.resources().queryKey })
    })

  return (
    <Section>
      <SectionHeader title="Disk">
        <span className="text-meta text-faint">
          {usage.measuring ? (
            'Measuring…'
          ) : usage.measured_at ? (
            <>
              Measured <TimeAgo iso={usage.measured_at} />
            </>
          ) : null}
        </span>
        <button
          type="button"
          className={button.small}
          disabled={busy || usage.measuring}
          onClick={() => void remeasure()}
        >
          Measure again
        </button>
      </SectionHeader>
      {error && <ErrorText>{error}</ErrorText>}
      {rows.length === 0 ? (
        <Hint>None of the configured directories exist here.</Hint>
      ) : (
        <Table head={['Directory', '', 'Size']} align={['left', 'left', 'right']} widths="w-full">
          {rows.map((r) => (
            <tr key={r.label} className="border-b border-line-row">
              <Td className="font-mono text-meta">{r.label}</Td>
              <Td className="w-[45%]">{r.bytes !== null && <Bar value={r.bytes} max={used} />}</Td>
              <Td right num>
                {r.bytes === null ? '—' : formatBytes(r.bytes)}
              </Td>
            </tr>
          ))}
        </Table>
      )}
    </Section>
  )
}

function Users({ users }: { users: ResourcesOut['users'] }) {
  const max = Math.max(...users.map((u) => u.registry_bytes), 0)
  return (
    <Section>
      <SectionHeader title="By user" count={users.length} />
      <Table
        head={['User', 'Engines', 'Versions', 'Registry', '', 'Only theirs', 'Games', 'Game data', 'Tournaments', 'Runners']}
        align={['left', 'right', 'right', 'right', 'left', 'right', 'right', 'right', 'right', 'right']}
      >
        {users.map((u) => (
          <tr key={u.login} className="border-b border-line-row">
            <Td>
              {isDeletedLogin(u.login) ? (
                <span className="text-faint">{u.login}</span>
              ) : (
                <Link to={profileUrl(u.login)} className="text-fg transition-colors hover:text-muted">
                  {u.login}
                </Link>
              )}
            </Td>
            <Td right num muted>{u.engines || ''}</Td>
            <Td right num muted>{u.versions || ''}</Td>
            <Td right num>{u.registry_bytes ? formatBytes(u.registry_bytes) : ''}</Td>
            <Td className="w-24">{u.registry_bytes > 0 && <Bar value={u.registry_bytes} max={max} />}</Td>
            <Td right num muted>{u.registry_exclusive_bytes ? formatBytes(u.registry_exclusive_bytes) : ''}</Td>
            <Td right num muted>{u.games ? formatCount(u.games) : ''}</Td>
            <Td right num muted>{u.game_bytes ? formatBytes(u.game_bytes) : ''}</Td>
            <Td right num muted>{u.tournaments || ''}</Td>
            <Td right num muted>{u.runners || ''}</Td>
          </tr>
        ))}
      </Table>
      <p className="text-meta text-faint">
        Registry is the compressed layers of a user's live versions; a base layer two users share
        counts for both. Only theirs is what deleting all their engines would free once the
        registry's weekly GC runs.
      </p>
    </Section>
  )
}

type ImageFilter = 'all' | 'stale'

function Images({ data }: { data: ResourcesOut }) {
  const [filter, setFilter] = useState<ImageFilter>('all')
  const { registry, docker } = data
  return (
    <Section>
      <SectionHeader title="Images" count={docker?.images.length}>
        {docker && (
          <Segmented
            label="Images"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'All' },
              { value: 'stale', label: 'No live version' },
            ]}
          />
        )}
      </SectionHeader>
      <p className="text-sm text-muted">
        {registry.configured ? (
          <>
            The registry holds{' '}
            <span className="num text-fg">{formatBytes(registry.referenced_bytes)}</span> for{' '}
            {registry.versions} live versions
            {registry.missing_versions > 0 && (
              <span className="text-loss">, {registry.missing_versions} of them missing from it</span>
            )}
            .
          </>
        ) : (
          'No registry configured (REGISTRY_API_URL).'
        )}{' '}
        {docker && <DockerSummary docker={docker} />}
      </p>
      {docker ? <ImageTable docker={docker} filter={filter} /> : <Hint>Docker isn't reachable from the backend.</Hint>}
    </Section>
  )
}

const isStale = (i: DockerOut['images'][number]) => i.version === null && i.containers === 0

function DockerSummary({ docker }: { docker: DockerOut }) {
  const stale = docker.images.filter(isStale)
  return (
    <>
      Docker on this host keeps <span className="num text-fg">{formatBytes(docker.layers_bytes)}</span> of
      layers and runs {docker.running_containers}{' '}
      {docker.running_containers === 1 ? 'container' : 'containers'}.
      {stale.length > 0 && (
        <>
          {' '}
          {stale.length} unused {stale.length === 1 ? 'image belongs' : 'images belong'} to no live
          version; at least{' '}
          <span className="num text-fg">{formatBytes(stale.reduce((s, i) => s + i.unique_bytes, 0))}</span>{' '}
          of it is theirs alone.
        </>
      )}
    </>
  )
}

function ImageTable({ docker, filter }: { docker: DockerOut; filter: ImageFilter }) {
  const images = filter === 'stale' ? docker.images.filter(isStale) : docker.images
  if (images.length === 0) return <Hint>No images</Hint>
  return (
    <Table
      head={['Image', 'Engine version', 'Size', 'Unique', 'Created']}
      align={['left', 'left', 'right', 'right', 'right']}
    >
      {images.map((i) => (
        <tr key={i.id} className="border-b border-line-row">
          <Td className="max-w-[320px] truncate font-mono text-meta" title={i.name}>
            {i.name}
            {i.containers > 0 && <span className="ml-2 font-sans text-xs text-faint">in use</span>}
          </Td>
          <Td>
            {i.version ? (
              <Link
                to={engineUrl({ owner_login: i.version.owner_login, name: i.version.engine })}
                className={link}
              >
                {i.version.owner_login}/{i.version.engine}{' '}
                <span className="num text-xs text-faint">{i.version.version}</span>
              </Link>
            ) : (
              <span className="text-faint">—</span>
            )}
          </Td>
          <Td right num>{formatBytes(i.size_bytes)}</Td>
          <Td right num muted>{formatBytes(i.unique_bytes)}</Td>
          <Td right muted className="text-meta">
            <TimeAgo iso={i.created} />
          </Td>
        </tr>
      ))}
    </Table>
  )
}

function Services({ host }: { host: HostOut }) {
  const total = host.memory.total_bytes
  return (
    <Section>
      <SectionHeader title="Memory by service" />
      {host.services.length === 0 ? (
        <Hint>No cgroup stats on this host.</Hint>
      ) : (
        <Table head={['Service', '', 'Memory', 'Swap']} align={['left', 'left', 'right', 'right']}>
          {host.services.slice(0, 15).map((s) => (
            <tr key={s.name} className="border-b border-line-row">
              <Td className="font-mono text-meta">{s.name}</Td>
              <Td className="w-[40%]">
                <Bar value={s.memory_bytes} max={total} />
              </Td>
              <Td right num>{formatBytes(s.memory_bytes)}</Td>
              <Td right num muted>{s.swap_bytes ? formatBytes(s.swap_bytes) : ''}</Td>
            </tr>
          ))}
        </Table>
      )}
    </Section>
  )
}

function Database({ mongo }: { mongo: ResourcesOut['mongo'] }) {
  return (
    <Section>
      <SectionHeader title="Database" count={mongo.collections.length} />
      <p className="text-sm text-muted">
        <span className="num text-fg">{formatBytes(mongo.data_bytes)}</span> of documents in{' '}
        <span className="num text-fg">{formatBytes(mongo.storage_bytes)}</span> on disk, plus{' '}
        <span className="num text-fg">{formatBytes(mongo.index_bytes)}</span> of indexes. Mongo's
        directory also holds its journal and diagnostics.
      </p>
      <Table
        head={['Collection', 'Documents', 'Data', 'On disk', 'Indexes']}
        align={['left', 'right', 'right', 'right', 'right']}
      >
        {mongo.collections.map((c) => (
          <tr key={c.name} className="border-b border-line-row">
            <Td className="font-mono text-meta">{c.name}</Td>
            <Td right num muted>{formatCount(c.count)}</Td>
            <Td right num>{formatBytes(c.data_bytes)}</Td>
            <Td right num muted>{formatBytes(c.storage_bytes)}</Td>
            <Td right num muted>{formatBytes(c.index_bytes)}</Td>
          </tr>
        ))}
      </Table>
    </Section>
  )
}

function Table({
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

function Td({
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
