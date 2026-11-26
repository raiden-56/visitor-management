import { Box, Button, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import type { ColumnDef } from '@tanstack/react-table';
import { Archive, ArchiveRestore, Ban, Check, ChevronRight, Trash2, UserPlus, UsersRound } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router-dom';
import { purposeLabel, visitStatusMeta, visitorTypeLabel } from '@/app/config/labels';
import { useAppDispatch, useAppSelector } from '@/app/store';
import { selectOrgDepartments, selectOrgUsers, selectScopedVisits, selectOrgVisitors } from '@/app/store/selectors';
import { VisitorAvatar } from '@/components/common/Avatars';
import { useConfirm } from '@/components/common/ConfirmDialog';
import { PageHeader } from '@/components/common/Layout';
import { VisitStatusBadge, Badge } from '@/components/common/StatusBadge';
import { DataTable, FilterSelect } from '@/components/tables/DataTable';
import { VisitDrawer } from '@/components/visitor/VisitDrawer';
import { useAsyncAction, useCan, useSessionUser } from '@/hooks';
import { archiveVisitors, deleteVisitors } from '@/services/actions';
import type { Visit, VisitPurpose, VisitStatus, Visitor, VisitorType } from '@/types';
import { fmtDate, fmtDay, fmtTime, fullName } from '@/utils/format';
import { rowSearchText, useVisitRows, type VisitRow } from '@/features/visits/useVisitRows';
import { useVisitActions } from '@/features/visits/useVisitActions';
import { canApprove, canCancel } from '@/features/visits/domain';

const opts = <T extends string>(rec: Record<T, string | { label: string }>) =>
  (Object.keys(rec) as T[]).map((k) => ({ value: k, label: typeof rec[k] === 'string' ? (rec[k] as string) : (rec[k] as { label: string }).label }));

function VisitsTable() {
  const user = useSessionUser();
  const isUser = user?.baseRole === 'USER';
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState<VisitStatus | 'ALL'>((params.get('status') as VisitStatus) || 'ALL');
  const [type, setType] = useState<VisitorType | 'ALL'>('ALL');
  const [purpose, setPurpose] = useState<VisitPurpose | 'ALL'>('ALL');
  const [dept, setDept] = useState<string | 'ALL'>('ALL');
  const [host, setHost] = useState<string | 'ALL'>('ALL');
  const [facility, setFacility] = useState<string | 'ALL'>('ALL');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const departments = useAppSelector(selectOrgDepartments);
  const users = useAppSelector(selectOrgUsers);
  const facilities = useAppSelector((s) => s.workspace.facilities.filter((f) => f.organizationId === s.session.user?.organizationId));
  const va = useVisitActions();
  const [selId, setSelId] = useState<string | null>(null);
  const navigate = useNavigate();

  const filter = useCallback(
    (v: Visit) =>
      (status === 'ALL' || v.status === status) &&
      (purpose === 'ALL' || v.purpose === purpose) &&
      (dept === 'ALL' || v.departmentId === dept) &&
      (host === 'ALL' || v.hostUserId === host) &&
      (facility === 'ALL' || v.facilityId === facility) &&
      (!from || Date.parse(v.expectedStart) >= Date.parse(from)) &&
      (!to || Date.parse(v.expectedStart) <= Date.parse(to) + 86_400_000),
    [status, purpose, dept, host, facility, from, to],
  );
  const rows = useVisitRows(filter).filter((r) => type === 'ALL' || r.visitor.visitorType === type);
  const selected = rows.find((r) => r.visit.id === selId) ?? null;

  const columns = useMemo<ColumnDef<VisitRow, any>[]>(
    () => [
      {
        id: 'visitor',
        header: 'Visitor',
        accessorFn: (r) => r.name,
        meta: { filter: true },
        cell: ({ row: { original: r } }) => (
          <Stack direction="row" alignItems="center" gap={3} sx={{ minWidth: 200 }}>
            <VisitorAvatar visitor={r.visitor} size={34} />
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="body2" fontWeight={600} noWrap>{r.name}</Typography>
              <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
                {r.visitor.company ?? visitorTypeLabel[r.visitor.visitorType]}
              </Typography>
            </Box>
          </Stack>
        ),
      },
      { id: 'status', header: 'Status', accessorFn: (r) => visitStatusMeta[r.visit.status].label, cell: ({ row }) => <VisitStatusBadge status={row.original.visit.status} /> },
      {
        id: 'when',
        header: 'Visit',
        accessorFn: (r) => r.visit.expectedStart,
        cell: ({ row: { original: r } }) => (
          <Box>
            <Typography variant="body2" className="tabular">{fmtDay(r.visit.expectedStart)}</Typography>
            <Typography variant="caption" color="text.secondary" className="tabular">{fmtTime(r.visit.expectedStart)} – {fmtTime(r.visit.expectedEnd)}</Typography>
          </Box>
        ),
      },
      { id: 'host', header: 'Host', accessorFn: (r) => fullName(r.host), meta: { filter: true } },
      { id: 'department', header: 'Department', accessorFn: (r) => r.department?.name ?? '—', meta: { filter: true } },
      { id: 'purpose', header: 'Purpose', accessorFn: (r) => purposeLabel[r.visit.purpose] },
      { id: 'type', header: 'Visitor type', accessorFn: (r) => visitorTypeLabel[r.visitor.visitorType] },
      { id: 'code', header: 'Pass no.', accessorFn: (r) => r.visit.visitCode, cell: ({ getValue }) => <Typography variant="body2" sx={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{getValue()}</Typography> },
      { id: 'go', header: '', enableSorting: false, enableHiding: false, size: 32, cell: () => <ChevronRight size={16} style={{ opacity: 0.35 }} /> },
    ],
    [],
  );

  const bulk = [
    { label: 'Approve pending', icon: Check, onClick: (sel: VisitRow[]) => va.actions.bulkApprove(sel.map((r) => r.visit).filter((v) => canApprove(v) && va.can.approve(v))) },
    { label: 'Cancel', icon: Ban, tone: 'danger' as const, onClick: (sel: VisitRow[]) => va.actions.bulkCancel(sel.map((r) => r.visit).filter((v) => canCancel(v) && va.can.cancel(v))) },
  ];

  const clear = () => { setStatus('ALL'); setType('ALL'); setPurpose('ALL'); setDept('ALL'); setHost('ALL'); setFacility('ALL'); setFrom(''); setTo(''); setParams({}); };
  const anyFilter = status !== 'ALL' || type !== 'ALL' || purpose !== 'ALL' || dept !== 'ALL' || host !== 'ALL' || facility !== 'ALL' || from || to;

  return (
    <>
      <DataTable
        data={rows}
        columns={columns}
        getRowId={(r) => r.visit.id}
        searchText={rowSearchText}
        searchPlaceholder="Search name, phone, company, pass no…"
        onRowClick={(r) => setSelId(r.visit.id)}
        initialSort={[{ id: 'when', desc: true }]}
        initialHidden={{ type: false, code: false, purpose: isUser }}
        exportName="visitors"
        bulkActions={bulk}
        exportRows={(rs) => rs.map((r) => ({ 'Pass no.': r.visit.visitCode, Visitor: r.name, Company: r.visitor.company ?? '', Type: visitorTypeLabel[r.visitor.visitorType], Status: visitStatusMeta[r.visit.status].label, Date: fmtDate(r.visit.expectedStart), Time: fmtTime(r.visit.expectedStart), Host: fullName(r.host), Department: r.department?.name ?? '', Purpose: purposeLabel[r.visit.purpose] }))}
        empty={{ icon: UsersRound, title: isUser ? 'No visitors yet' : 'No visitors registered yet.', description: isUser ? 'Your upcoming visits will appear here.' : 'Register a visitor to get started.', action: <Button variant="contained" startIcon={<UserPlus size={16} />} onClick={() => navigate('/app/visitors/new')}>Register visitor</Button> }}
        renderCard={(r) => (
          <Stack direction="row" gap={3} alignItems="center">
            <VisitorAvatar visitor={r.visitor} size={42} />
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Stack direction="row" justifyContent="space-between" gap={2}>
                <Typography variant="body2" fontWeight={600} noWrap>{r.name}</Typography>
                <VisitStatusBadge status={r.visit.status} size="xs" />
              </Stack>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }} noWrap>
                {fmtDay(r.visit.expectedStart)} · {fmtTime(r.visit.expectedStart)} · {fullName(r.host)}
              </Typography>
            </Box>
          </Stack>
        )}
        toolbar={
          <>
            <FilterSelect label="Status" value={status} onChange={setStatus} options={opts(visitStatusMeta)} width={170} />
            <FilterSelect label="Type" value={type} onChange={setType} options={opts(visitorTypeLabel)} />
            <FilterSelect label="Purpose" value={purpose} onChange={setPurpose} options={opts(purposeLabel)} width={150} />
            {!isUser && <FilterSelect label="Department" value={dept} onChange={setDept} options={departments.map((d) => ({ value: d.id, label: d.name }))} width={170} />}
            {!isUser && <FilterSelect label="Host" value={host} onChange={setHost} options={users.filter((u) => u.status === 'ACTIVE').map((u) => ({ value: u.id, label: `${u.firstName} ${u.lastName}` }))} width={160} />}
            {!isUser && facilities.length > 1 && <FilterSelect label="Facility" value={facility} onChange={setFacility} options={facilities.map((f) => ({ value: f.id, label: f.name }))} width={170} />}
            <Stack direction="row" gap={1} alignItems="center">
              <TextField type="date" size="small" value={from} onChange={(e) => setFrom(e.target.value)} inputProps={{ 'aria-label': 'From date', style: { paddingBlock: 7 } }} sx={{ width: 148 }} />
              <Typography variant="caption" color="text.secondary">to</Typography>
              <TextField type="date" size="small" value={to} onChange={(e) => setTo(e.target.value)} inputProps={{ 'aria-label': 'To date', style: { paddingBlock: 7 } }} sx={{ width: 148 }} />
            </Stack>
            {anyFilter && <Button size="small" onClick={clear}>Clear filters</Button>}
          </>
        }
      />
      <VisitDrawer row={selected} onClose={() => setSelId(null)} va={va} />
      {va.dialogs}
    </>
  );
}

function VisitorDirectory() {
  const visitors = useAppSelector(selectOrgVisitors);
  const visits = useAppSelector(selectScopedVisits);
  const [showArchived, setShowArchived] = useState(false);
  const canDelete = useCan('visitors:delete');
  const canEdit = useCan('visitors:edit');
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { run } = useAsyncAction();
  const { confirm, dialog } = useConfirm();

  const stats = useMemo(() => {
    const m = new Map<string, { count: number; last?: string }>();
    for (const v of visits) {
      const s = m.get(v.visitorId) ?? { count: 0 };
      s.count++;
      if (!s.last || v.expectedStart > s.last) s.last = v.expectedStart;
      m.set(v.visitorId, s);
    }
    return m;
  }, [visits]);

  const data = visitors.filter((v) => !!v.archived === showArchived);
  const columns = useMemo<ColumnDef<Visitor, any>[]>(
    () => [
      {
        id: 'name',
        header: 'Visitor',
        accessorFn: (v) => `${v.firstName} ${v.lastName}`,
        cell: ({ row: { original: v } }) => (
          <Stack direction="row" alignItems="center" gap={3}>
            <VisitorAvatar visitor={v} size={34} />
            <Box>
              <Typography variant="body2" fontWeight={600}>{v.firstName} {v.lastName}</Typography>
              <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'var(--font-mono)' }}>{v.visitorCode}</Typography>
            </Box>
          </Stack>
        ),
      },
      { id: 'company', header: 'Company', accessorFn: (v) => v.company ?? '—' },
      { id: 'type', header: 'Type', accessorFn: (v) => visitorTypeLabel[v.visitorType] },
      { id: 'phone', header: 'Phone', accessorFn: (v) => v.phone },
      { id: 'visits', header: 'Visits', accessorFn: (v) => stats.get(v.id)?.count ?? 0, cell: ({ getValue }) => <Stack direction="row" gap={2} alignItems="center"><span className="tabular">{getValue()}</span>{getValue() >= 5 && <Badge tone="active" size="xs">Frequent</Badge>}</Stack> },
      { id: 'last', header: 'Last visit', accessorFn: (v) => stats.get(v.id)?.last ?? '', cell: ({ getValue }) => fmtDate(getValue() || undefined) },
    ],
    [stats],
  );

  const bulk = [
    ...(canEdit
      ? [
          showArchived
            ? { label: 'Restore', icon: ArchiveRestore, onClick: (sel: Visitor[]) => run(() => dispatch(archiveVisitors(sel.map((s) => s.id), false)), `${sel.length} restored`) }
            : { label: 'Archive', icon: Archive, onClick: (sel: Visitor[]) => run(() => dispatch(archiveVisitors(sel.map((s) => s.id))), `${sel.length} archived`) },
        ]
      : []),
    ...(canDelete
      ? [
          {
            label: 'Delete',
            icon: Trash2,
            tone: 'danger' as const,
            onClick: async (sel: Visitor[]) => {
              const ok = await confirm({ title: `Delete ${sel.length} visitor record(s)?`, description: 'Visitor details, photos and visit history are permanently removed. This cannot be undone.', confirmLabel: 'Delete permanently', tone: 'danger', typeToConfirm: 'DELETE' });
              if (ok === null) return;
              await run(() => dispatch(deleteVisitors(sel.map((s) => s.id))), 'Records deleted');
            },
          },
        ]
      : []),
  ];

  return (
    <>
      <DataTable
        data={data}
        columns={columns}
        getRowId={(v) => v.id}
        searchText={(v) => `${v.firstName} ${v.lastName} ${v.phone} ${v.company ?? ''} ${v.visitorCode} ${v.email ?? ''}`}
        searchPlaceholder="Search the visitor directory…"
        onRowClick={(v) => navigate(`/app/visitors/${v.id}`)}
        initialSort={[{ id: 'last', desc: true }]}
        bulkActions={bulk.length ? bulk : undefined}
        exportName="visitor-directory"
        exportRows={(rs) => rs.map((v) => ({ ID: v.visitorCode, Name: `${v.firstName} ${v.lastName}`, Company: v.company ?? '', Type: visitorTypeLabel[v.visitorType], Phone: v.phone, Email: v.email ?? '', City: v.city ?? '', Visits: stats.get(v.id)?.count ?? 0 }))}
        empty={{ icon: showArchived ? Archive : UsersRound, title: showArchived ? 'No archived visitors' : 'No visitors registered yet.' }}
        renderCard={(v) => (
          <Stack direction="row" gap={3} alignItems="center">
            <VisitorAvatar visitor={v} size={40} />
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="body2" fontWeight={600}>{v.firstName} {v.lastName}</Typography>
              <Typography variant="caption" color="text.secondary">{v.company ?? visitorTypeLabel[v.visitorType]} · {stats.get(v.id)?.count ?? 0} visits</Typography>
            </Box>
          </Stack>
        )}
        toolbar={<Button size="small" variant={showArchived ? 'contained' : 'outlined'} color={showArchived ? 'secondary' : undefined} startIcon={<Archive size={14} />} onClick={() => setShowArchived((s) => !s)}>{showArchived ? 'Showing archived' : 'Archived'}</Button>}
      />
      {dialog}
    </>
  );
}

export default function VisitorsPage() {
  const user = useSessionUser();
  const isUser = user?.baseRole === 'USER';
  const [tab, setTab] = useState(0);
  return (
    <>
      <PageHeader
        title={isUser ? 'My Visitors' : 'Visitor Management'}
        description={isUser ? 'Everyone you host or have registered.' : 'Every visit across your facilities — search, filter and act in one place.'}
        actions={
          <>
            <Button component={RouterLink} to="/app/invitations/new" variant="outlined">Invite visitor</Button>
            <Button component={RouterLink} to="/app/visitors/new" variant="contained" startIcon={<UserPlus size={16} />}>Register visitor</Button>
          </>
        }
      />
      {!isUser && (
        <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 5 }}>
          <Tab label="Visits" />
          <Tab label="Visitor directory" />
        </Tabs>
      )}
      {tab === 0 ? <VisitsTable /> : <VisitorDirectory />}
    </>
  );
}
