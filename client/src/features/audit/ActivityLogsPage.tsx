import { Box, Stack, TextField, Typography } from '@mui/material';
import type { ColumnDef } from '@tanstack/react-table';
import { ScrollText, ShieldAlert } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useAppSelector } from '@/app/store';
import { UserAvatar } from '@/components/common/Avatars';
import { PageHeader } from '@/components/common/Layout';
import { KpiStrip } from '@/components/common/Stats';
import { Badge } from '@/components/common/StatusBadge';
import { DataTable, FilterSelect } from '@/components/tables/DataTable';
import { useLookups, useSessionUser } from '@/hooks';
import type { AuditLog } from '@/types';
import { actorName, fmtDate, fmtTime, fullName } from '@/utils/format';

const SECURITY = ['auth.failed_login', 'organization.suspended', 'user.suspended', 'visit.force_checkout', 'incident.reported', 'visitor.deleted', 'role.updated'];

export default function ActivityLogsPage({ platform }: { platform?: boolean }) {
  const me = useSessionUser()!;
  const logs = useAppSelector((s) => (platform ? s.workspace.auditLogs : s.workspace.auditLogs.filter((a) => a.organizationId === me.organizationId)));
  const l = useLookups();
  const [entity, setEntity] = useState('ALL');
  const [userF, setUserF] = useState('ALL');
  const [org, setOrg] = useState('ALL');
  const [from, setFrom] = useState('');
  const [securityOnly, setSecurityOnly] = useState<'ALL' | 'SECURITY'>('ALL');

  const entities = [...new Set(logs.map((x) => x.entityType))].sort();
  const actors = [...new Set(logs.map((x) => x.userId))];
  const data = logs.filter((a) => (entity === 'ALL' || a.entityType === entity) && (userF === 'ALL' || a.userId === userF) && (org === 'ALL' || a.organizationId === org) && (!from || Date.parse(a.createdAt) >= Date.parse(from)) && (securityOnly === 'ALL' || SECURITY.some((s) => a.action.startsWith(s))));

  const columns = useMemo<ColumnDef<AuditLog, any>[]>(
    () => [
      { id: 'at', header: 'Date & time', accessorFn: (a) => a.createdAt, cell: ({ getValue }) => <Box><Typography variant="body2" className="tabular">{fmtDate(getValue())}</Typography><Typography variant="caption" color="text.secondary" className="tabular">{fmtTime(getValue())}</Typography></Box> },
      { id: 'user', header: 'User', accessorFn: (a) => actorName(a.userId, l.users), cell: ({ row }) => <Stack direction="row" gap={2} alignItems="center"><UserAvatar user={l.users[row.original.userId]} size={24} /><Typography variant="body2">{actorName(row.original.userId, l.users)}</Typography></Stack> },
      { id: 'action', header: 'Action', accessorFn: (a) => a.action, cell: ({ getValue }) => <Badge tone={SECURITY.some((s) => String(getValue()).startsWith(s)) ? 'error' : 'neutral'} dot={false} size="xs"><span style={{ fontFamily: 'var(--font-mono)' }}>{getValue()}</span></Badge>, meta: { filter: true } },
      { id: 'entity', header: 'Entity', accessorFn: (a) => `${a.entityType} · ${a.entityId}`, cell: ({ row }) => <Typography variant="body2" sx={{ fontFamily: 'var(--font-mono)', fontSize: 12 }} noWrap>{row.original.entityType} · {row.original.entityId.slice(0, 18)}</Typography> },
      { id: 'desc', header: 'Description', accessorFn: (a) => a.description, meta: { filter: true } },
      ...(platform ? [{ id: 'org', header: 'Organization', accessorFn: (a: AuditLog) => (a.organizationId ? l.organizations[a.organizationId]?.name : 'Platform') ?? '' } as ColumnDef<AuditLog, any>] : []),
      { id: 'ip', header: 'IP address', accessorFn: (a) => a.ipAddress ?? '—', cell: ({ getValue }) => <Typography variant="caption" sx={{ fontFamily: 'var(--font-mono)' }}>{getValue()}</Typography> },
    ],
    [l, platform],
  );

  const failed = logs.filter((a) => a.action === 'auth.failed_login').length;
  return (
    <>
      <PageHeader title={platform ? 'Audit & Security' : 'Activity Logs'} description="An immutable record of every sensitive action. Logs cannot be edited or deleted from the app." />
      {platform && (
        <Box sx={{ mb: 5 }}>
          <KpiStrip items={[{ label: 'Events (all time)', value: logs.length }, { label: 'Security events', value: logs.filter((a) => SECURITY.some((s) => a.action.startsWith(s))).length, icon: ShieldAlert }, { label: 'Failed sign-ins', value: failed }, { label: 'Admin actions', value: logs.filter((a) => /^(user|settings|role|organization|subscription)\./.test(a.action)).length }]} />
        </Box>
      )}
      <DataTable
        data={data}
        columns={columns}
        getRowId={(a) => a.id}
        searchText={(a) => `${a.action} ${a.description} ${actorName(a.userId, l.users)} ${a.entityId} ${a.ipAddress ?? ''}`}
        searchPlaceholder="Search logs…"
        initialSort={[{ id: 'at', desc: true }]}
        initialHidden={{ entity: !platform }}
        pageSize={25}
        exportName={platform ? 'platform-audit-log' : 'activity-log'}
        exportRows={(rs) => rs.map((a) => ({ Time: a.createdAt, User: actorName(a.userId, l.users), Action: a.action, Entity: a.entityType, 'Entity ID': a.entityId, Description: a.description, IP: a.ipAddress ?? '' }))}
        empty={{ icon: ScrollText, title: 'No activity recorded yet' }}
        renderCard={(a) => (
          <Box>
            <Typography variant="body2"><b>{actorName(a.userId, l.users)}</b> {a.description}</Typography>
            <Typography variant="caption" color="text.secondary">{fmtDate(a.createdAt)} {fmtTime(a.createdAt)} · {a.action}</Typography>
          </Box>
        )}
        toolbar={
          <>
            <FilterSelect label="Entity" value={entity} onChange={setEntity} options={entities.map((e) => ({ value: e, label: e }))} />
            <FilterSelect label="User" value={userF} onChange={setUserF} options={actors.map((id) => ({ value: id, label: fullName(l.users[id]) }))} />
            {platform && <FilterSelect label="Org" value={org} onChange={setOrg} options={Object.values(l.organizations).map((o) => ({ value: o.id, label: o.name }))} width={180} />}
            <FilterSelect label="Type" value={securityOnly} onChange={setSecurityOnly} options={[{ value: 'SECURITY', label: 'Security only' }]} width={150} />
            <TextField type="date" size="small" value={from} onChange={(e) => setFrom(e.target.value)} inputProps={{ 'aria-label': 'Since date', style: { paddingBlock: 7 } }} sx={{ width: 150 }} />
          </>
        }
      />
    </>
  );
}
