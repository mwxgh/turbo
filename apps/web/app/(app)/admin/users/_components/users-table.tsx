'use client'

import { useCallback, useMemo } from 'react'

import { Lock, LockOpen, LogOut, UserCog } from 'pulsoicon-react'

import type { Role } from '@repo/types'
import { Badge } from '@repo/ui/components/badge'
import {
  DataTable,
  actionsColumn,
  dataTableColumns,
  useListTable,
} from '@repo/ui/components/data-table'
import { formatDateTime } from '@repo/utils'

import { useAdminAction } from '@/app/(app)/admin/_components/use-admin-action'
import { type ConfirmOptions, useConfirm } from '@/components/confirm-dialog'
import type { ActionState } from '@/lib/action-toast'
import {
  disableUser,
  enableUser,
  revokeUserSessions,
  setUserRole,
} from '@/lib/admin-actions'
import { type AdminUser, adminUsersQueryOptions } from '@/lib/queries/admin'

const col = dataTableColumns<AdminUser>()

const ROLE_LABEL: Record<Role, string> = { USER: 'Người dùng', ADMIN: 'Admin' }

const who = (user: AdminUser) =>
  user.email ?? user.username ?? user.name ?? user.id

/** Every account: search, filter by role, lock / unlock, change role, sign out everywhere. */
export function UsersTable({ currentUserId }: { currentUserId: string }) {
  const [confirm, confirmDialog] = useConfirm()
  const act = useAdminAction()

  /** A menu action: confirm (unless `options` is null), run, toast, refresh. */
  const ask = useCallback(
    (
      options: ConfirmOptions | null,
      action: () => Promise<ActionState>,
      messages: { success: string; error: string },
    ) =>
      () =>
        void (async () => {
          if (options && !(await confirm(options))) return
          await act(action(), messages)
        })(),
    [confirm, act],
  )

  const columns = useMemo(
    () =>
      col.columns([
        col.accessor('email', {
          header: 'Tài khoản',
          enableSorting: true,
          cell: ({ row }) => (
            <span className="flex flex-col">
              <span className="font-medium">{who(row.original)}</span>
              {(row.original.name || row.original.username) && (
                <span className="text-xs text-muted-foreground">
                  {[
                    row.original.name,
                    row.original.username && `@${row.original.username}`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              )}
            </span>
          ),
        }),
        col.accessor('role', {
          header: 'Quyền',
          enableSorting: true,
          meta: {
            filterVariant: 'select',
            filterOptions: (Object.keys(ROLE_LABEL) as Role[]).map((value) => ({
              value,
              label: ROLE_LABEL[value],
            })),
          },
          cell: ({ getValue }) => (
            <Badge variant={getValue() === 'ADMIN' ? 'default' : 'outline'}>
              {ROLE_LABEL[getValue()]}
            </Badge>
          ),
        }),
        col.accessor('disabledAt', {
          header: 'Trạng thái',
          meta: { filterVariant: 'dateRange', filterLabel: 'Ngày khoá' },
          cell: ({ getValue }) => {
            const at = getValue()
            return at ? (
              <Badge variant="destructive" title={formatDateTime(at)}>
                Đã khoá
              </Badge>
            ) : (
              <span className="text-muted-foreground">Hoạt động</span>
            )
          },
        }),
        col.accessor('activeSessions', {
          header: 'Phiên',
          cell: ({ getValue }) => (
            <span className="tabular-nums">{getValue()}</span>
          ),
        }),
        col.accessor('createdAt', {
          header: 'Tạo lúc',
          enableSorting: true,
          meta: { filterVariant: 'dateRange' },
          cell: ({ getValue }) => (
            <time
              dateTime={getValue()}
              className="text-muted-foreground tabular-nums"
            >
              {formatDateTime(getValue())}
            </time>
          ),
        }),
        actionsColumn<AdminUser>((user) => {
          // The api refuses changes to one's own account; don't offer them
          if (user.id === currentUserId) return []
          const name = who(user)
          const admin = user.role === 'ADMIN'
          return [
            {
              label: admin ? 'Bỏ quyền admin' : 'Cấp quyền admin',
              icon: <UserCog />,
              onClick: ask(
                {
                  title: admin
                    ? `Bỏ quyền admin của ${name}?`
                    : `Cấp quyền admin cho ${name}?`,
                  description: admin
                    ? 'Người đó bị đăng xuất khỏi mọi thiết bị ngay.'
                    : 'Có hiệu lực khi phiên của người đó được làm mới (vài phút).',
                  confirm: admin ? 'Bỏ quyền' : 'Cấp quyền',
                },
                () => setUserRole(user.id, admin ? 'USER' : 'ADMIN'),
                { success: 'Đã đổi quyền', error: 'Không đổi được quyền' },
              ),
            },
            {
              label: 'Đăng xuất mọi thiết bị',
              icon: <LogOut />,
              onClick: ask(
                {
                  title: `Đăng xuất ${name} khỏi mọi thiết bị?`,
                  description: 'Người dùng phải đăng nhập lại.',
                  confirm: 'Đăng xuất',
                },
                () => revokeUserSessions(user.id),
                {
                  success: 'Đã đăng xuất mọi phiên',
                  error: 'Không đăng xuất được',
                },
              ),
            },
            user.disabledAt
              ? {
                  label: 'Mở khoá',
                  icon: <LockOpen />,
                  onClick: ask(null, () => enableUser(user.id), {
                    success: 'Đã mở khoá tài khoản',
                    error: 'Không mở khoá được',
                  }),
                }
              : {
                  label: 'Khoá tài khoản',
                  icon: <Lock />,
                  variant: 'destructive',
                  onClick: ask(
                    {
                      title: `Khoá tài khoản ${name}?`,
                      description:
                        'Không đăng nhập được nữa; mọi phiên đang mở kết thúc ngay. Mở khoá lại được.',
                      confirm: 'Khoá',
                      destructive: true,
                    },
                    () => disableUser(user.id),
                    {
                      success: 'Đã khoá tài khoản',
                      error: 'Không khoá được tài khoản',
                    },
                  ),
                },
          ]
        }),
      ]),
    [currentUserId, ask],
  )

  const list = useListTable({
    columns,
    listQuery: adminUsersQueryOptions,
    getRowId: (user) => user.id,
  })

  return (
    <>
      {confirmDialog}
      <DataTable
        list={list}
        searchPlaceholder="Tìm email, username, tên…"
        emptyMessage="Không có tài khoản nào"
      />
    </>
  )
}
