import { Box, Button, IconButton, ListItemIcon, Menu, MenuItem, Stack, Typography } from '@mui/material';
import type { ColumnDef } from '@tanstack/react-table';
import { Ban, CheckCircle2, KeyRound, MoreHorizontal, Pencil, UserPlus, Users as UsersIcon, UserRound } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@/app/store';
import { selectOrgUsers, selectRoles } from '@/app/store/selectors';
import { UserAvatar } from '@/components/common/Avatars';
import { useConfirm } from '@/components/common/ConfirmDialog';
import { PageHeader } from '@/components/common/Layout';
import { Badge, EntityStatusBadge } from '@/components/common/StatusBadge';
import { DataTable, FilterSelect } from '@/components/tables/DataTable';
import { useAsyncAction, useCan, useLookups, useSessionUser } from '@/hooks';
import { resetUserPassword, setUserStatus } from '@/services/actions';
import type { EntityStatus, User } from '@/types';
import { fromNow } from '@/utils/format';
import { blankUser, UserDialog } from './UserDialog';

export default function UsersPage({ platform }: { platform?: boolean }) {
  const me = useSessionUser()!;
  const users = useAppSelector(selectOrgUsers);
  const roles = useAppSelector(selectRoles);
  const orgs = useAppSelector((s) => s.workspace.organizations);
  const l = useLookups();
  const canCreate = useCan('users:create');
  const canEdit = useCan('users:edit');
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { run } = useAsyncAction();
  const { confirm, dialog } = useConfirm();
  const [editing, setEditing] = useState<User | null>(null);
  const [menu, setMenu] = useState<{ el: HTMLElement; u: User } | null>(null);
  const [role, setRole] = useState<string>('ALL');
  const [status, setStatus] = useState<EntityStatus | 'ALL'>('ALL');
  const [org, setOrg] = useState<string>('ALL');
  const [dept, setDept] = useState<string>('ALL');

  const data = users.filter((u) => (role === 'ALL' || u.role === role) && (status === 'ALL' || u.status === status) && (org === 'ALL' || u.organizationId === org) && (dept === 'ALL' || u.departmentId === dept));
  const roleName = (id: string) => roles.find((r) => r.id === id)?.name ?? id;

  const changeStatus = async (u: User, s: EntityStatus) => {
    if (s !== 'ACTIVE') {
      const ok = await confirm({ title: `${s === 'SUSPENDED' ? 'Suspend' : 'Deactivate'} ${u.firstName} ${u.lastName}?`, description: 'They are signed out immediately and cannot sign in until reactivated. Their visit history is kept.', confirmLabel: s === 'SUSPENDED' ? 'Suspend' : 'Deactivate', tone: 'danger' });
      if (ok === null) return;
    }
    await run(() => dispatch(setUserStatus(u.id, s)), `${u.firstName} is now ${s.toLowerCase()}`);
  };

  const columns = useMemo<ColumnDef<User, any>[]>(
    () => [
      {
        id: 'name',
        header: 'Name',
        accessorFn: (u) => `${u.firstName} ${u.lastName}`,
        cell: ({ row: { original: u } }) => (
          <Stack direction="row" alignItems="center" gap={3}>
            <UserAvatar user={u} size={32} />
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="body2" fontWeight={600} noWrap>{u.firstName} {u.lastName}{u.id === me.id && <Typography component="span" variant="caption" color="text.secondary"> (you)</Typography>}</Typography>
              <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>{u.email}</Typography>
            </Box>
          </Stack>
        ),
      },
      { id: 'role', header: 'Role', accessorFn: (u) => roleName(u.role), cell: ({ getValue, row }) => <Badge tone={row.original.role === 'SUPER_ADMIN' ? 'active' : row.original.role === 'ADMIN' ? 'info' : 'neutral'} dot={false}>{getValue()}</Badge> },
      ...(platform ? [{ id: 'org', header: 'Organization', accessorFn: (u: User) => (u.organizationId ? l.organizations[u.organizationId]?.name : 'Platform') ?? '—' } as ColumnDef<User, any>] : []),
      { id: 'dept', header: 'Department', accessorFn: (u) => (u.departmentId ? l.departments[u.departmentId]?.name : '—') ?? '—' },
      { id: 'status', header: 'Status', accessorFn: (u) => u.status, cell: ({ row }) => <EntityStatusBadge status={row.original.status} /> },
      { id: 'login', header: 'Last sign-in', accessorFn: (u) => u.lastLoginAt ?? '', cell: ({ getValue }) => <Typography variant="body2" color="text.secondary">{getValue() ? fromNow(getValue()) : 'Never'}</Typography> },
      {
        id: 'menu',
        header: '',
        enableSorting: false,
        enableHiding: false,
        size: 40,
        cell: ({ row }) => (canEdit ? <IconButton size="small" aria-label="User actions" onClick={(e) => { e.stopPropagation(); setMenu({ el: e.currentTarget, u: row.original }); }}><MoreHorizontal size={16} /></IconButton> : null),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [platform, l, roles, canEdit, me.id],
  );

  return (
    <>
      <PageHeader
        title={platform ? 'Global Users' : 'Users'}
        description={platform ? 'Every user across all organizations.' : 'People who can sign in, host visitors and run the desk.'}
        actions={canCreate && <Button variant="contained" startIcon={<UserPlus size={16} />} onClick={() => setEditing(blankUser(platform ? null : me.organizationId, me.facilityId))}>Invite user</Button>}
      />
      <DataTable
        data={data}
        columns={columns}
        getRowId={(u) => u.id}
        searchText={(u) => `${u.firstName} ${u.lastName} ${u.email} ${u.designation}`}
        searchPlaceholder="Search people…"
        onRowClick={(u) => (platform ? canEdit && setEditing(u) : navigate(`/app/users/${u.id}`))}
        initialSort={[{ id: 'name', desc: false }]}
        exportName={platform ? 'global-users' : 'users'}
        exportRows={(rs) => rs.map((u) => ({ Name: `${u.firstName} ${u.lastName}`, Email: u.email, Role: roleName(u.role), Organization: u.organizationId ? l.organizations[u.organizationId]?.name ?? '' : 'Platform', Department: u.departmentId ? l.departments[u.departmentId]?.name ?? '' : '', Status: u.status, 'Last sign-in': u.lastLoginAt ?? '' }))}
        bulkActions={canEdit ? [
          { label: 'Activate', icon: CheckCircle2, onClick: (sel) => run(async () => { for (const u of sel) await dispatch(setUserStatus(u.id, 'ACTIVE')); }, `${sel.length} activated`) },
          { label: 'Deactivate', icon: Ban, tone: 'danger', onClick: async (sel) => { const ok = await confirm({ title: `Deactivate ${sel.length} users?`, confirmLabel: 'Deactivate', tone: 'danger' }); if (ok === null) return; await run(async () => { for (const u of sel.filter((x) => x.id !== me.id)) await dispatch(setUserStatus(u.id, 'INACTIVE')); }, 'Users deactivated'); } },
        ] : undefined}
        empty={{ icon: UsersIcon, title: 'No users found.' }}
        renderCard={(u) => (
          <Stack direction="row" gap={3} alignItems="center">
            <UserAvatar user={u} size={38} />
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="body2" fontWeight={600} noWrap>{u.firstName} {u.lastName}</Typography>
              <Typography variant="caption" color="text.secondary">{roleName(u.role)} · {u.designation}</Typography>
            </Box>
            <EntityStatusBadge status={u.status} />
          </Stack>
        )}
        toolbar={
          <>
            <FilterSelect label="Role" value={role} onChange={setRole} options={roles.filter((r) => platform || r.baseRole !== 'SUPER_ADMIN').map((r) => ({ value: r.id, label: r.name }))} />
            <FilterSelect label="Status" value={status} onChange={setStatus} options={[{ value: 'ACTIVE', label: 'Active' }, { value: 'INACTIVE', label: 'Inactive' }, { value: 'SUSPENDED', label: 'Suspended' }]} />
            {platform ? (
              <FilterSelect label="Organization" value={org} onChange={setOrg} options={orgs.map((o) => ({ value: o.id, label: o.name }))} width={200} />
            ) : (
              <FilterSelect label="Department" value={dept} onChange={setDept} options={Object.values(l.departments).filter((d) => d.organizationId === me.organizationId).map((d) => ({ value: d.id, label: d.name }))} width={180} />
            )}
          </>
        }
      />
      <Menu anchorEl={menu?.el} open={!!menu} onClose={() => setMenu(null)}>
        {menu && [
          !platform && <MenuItem key="v" onClick={() => { navigate(`/app/users/${menu.u.id}`); setMenu(null); }}><ListItemIcon><UserRound size={16} /></ListItemIcon>View details</MenuItem>,
          <MenuItem key="e" onClick={() => { setEditing(menu.u); setMenu(null); }}><ListItemIcon><Pencil size={16} /></ListItemIcon>Edit</MenuItem>,
          <MenuItem key="r" onClick={async () => { const u = menu.u; setMenu(null); await run(() => dispatch(resetUserPassword(u.id)), `Password reset link sent to ${u.email}`); }}><ListItemIcon><KeyRound size={16} /></ListItemIcon>Send password reset</MenuItem>,
          menu.u.status === 'ACTIVE'
            ? <MenuItem key="d" disabled={menu.u.id === me.id} onClick={() => { const u = menu.u; setMenu(null); void changeStatus(u, platform ? 'SUSPENDED' : 'INACTIVE'); }}><ListItemIcon><Ban size={16} /></ListItemIcon>{platform ? 'Suspend' : 'Deactivate'}</MenuItem>
            : <MenuItem key="a" onClick={() => { const u = menu.u; setMenu(null); void changeStatus(u, 'ACTIVE'); }}><ListItemIcon><CheckCircle2 size={16} /></ListItemIcon>Activate</MenuItem>,
        ]}
      </Menu>
      <UserDialog user={editing} onClose={() => setEditing(null)} platform={platform} />
      {dialog}
    </>
  );
}
