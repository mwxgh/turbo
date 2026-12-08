import { Badge } from '@repo/ui/components/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@repo/ui/components/table'
import { cn } from '@repo/ui/lib/utils'
import { formatDateTime } from '@repo/utils'

import { EmptyState } from '@/components/dashboard'
import type { ScheduleRow, ServiceStatus } from '@/lib/queries/admin'

/** Green dot + "Đang chạy", or red + "Không thấy". */
export function UpBadge({ up, label }: { up: boolean; label?: string }) {
  return (
    <Badge variant={up ? 'secondary' : 'destructive'} className="gap-1.5">
      <span
        aria-hidden="true"
        className={cn(
          'size-1.5 rounded-full',
          up ? 'bg-emerald-500' : 'bg-destructive',
        )}
      />
      {label ?? (up ? 'Đang chạy' : 'Không thấy')}
    </Badge>
  )
}

/** api / socket / worker: up when an instance sent a heartbeat in the last 30 s. */
export function ServiceList({ services }: { services: ServiceStatus[] }) {
  return (
    <ul className="flex flex-col divide-y">
      {services.map(({ service, up, instances }) => (
        <li
          key={service}
          className="flex flex-wrap items-center justify-between gap-2 py-2"
        >
          <span className="flex flex-col">
            <span className="font-medium">{service}</span>
            <span className="text-xs text-muted-foreground">
              {up
                ? `${instances.length} instance · chạy từ ${formatDateTime(
                    instances[0]?.startedAt ?? '',
                  )}`
                : 'Không có heartbeat'}
            </span>
          </span>
          <UpBadge up={up} />
        </li>
      ))}
    </ul>
  )
}

const time = (iso: string | null | undefined) =>
  iso ? formatDateTime(iso) : '—'

/** Cron jobs published by the worker, with their last run. */
export function ScheduleTable({ rows }: { rows: ScheduleRow[] }) {
  if (!rows.length)
    return (
      <EmptyState>
        Chưa có lịch chạy: worker chưa chạy hoặc chưa công bố danh sách job.
      </EmptyState>
    )
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Job</TableHead>
          <TableHead>Lịch</TableHead>
          <TableHead>Lần tới</TableHead>
          <TableHead>Lần gần nhất</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.name}>
            <TableCell className="font-medium">{row.name}</TableCell>
            <TableCell className="font-mono text-xs">
              {row.cron ?? '—'}
            </TableCell>
            <TableCell className="tabular-nums">
              {time(row.nextRunAt)}
            </TableCell>
            <TableCell>
              {row.lastRun ? (
                <span className="flex flex-col gap-1">
                  <span className="flex items-center gap-2 tabular-nums">
                    <UpBadge
                      up={row.lastRun.ok}
                      label={row.lastRun.ok ? 'OK' : 'Lỗi'}
                    />
                    {time(row.lastRun.at)} · {row.lastRun.durationMs} ms
                  </span>
                  {(row.lastRun.error ?? row.lastRun.summary) && (
                    <span
                      className={cn(
                        'text-xs',
                        row.lastRun.ok
                          ? 'text-muted-foreground'
                          : 'text-destructive',
                      )}
                    >
                      {row.lastRun.error ?? row.lastRun.summary}
                    </span>
                  )}
                </span>
              ) : (
                <span className="text-muted-foreground">Chưa chạy</span>
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
