import { Box, Button, Stack, Typography } from '@mui/material';
import type { ColumnDef } from '@tanstack/react-table';
import { Building2, ChevronRight, Plus } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAppSelector } from '@/app/store';
import { PLANS } from '@/app/config/plans';
import { PageHeader } from '@/components/common/Layout';
import { Badge, EntityStatusBadge } from '@/components/common/StatusBadge';
import { DataTable, FilterSelect } from '@/components/tables/DataTable';
import type { EntityStatus, Organization, PlanId } from '@/types';
import { fmtDate } from '@/utils/format';
import { font } from '@/theme/tokens';
import { blankOrg, OrganizationDialog } from './OrganizationDialog';

export default function OrganizationsPage() {
  const w = useAppSelector((s) => s.workspace);
  const navigate = useNavigate();
  const location = useLocation();
  const [edit, setEdit] = useState<Organization | null>(null);
  const [status, setStatus] = useState<EntityStatus | 'ALL'>('ALL');
  const [plan, setPlan] = useState<PlanId | 'ALL'>('ALL');
  useEffect(() => {
    if ((location.state as { create?: boolean } | null)?.create) setEdit(blankOrg());
  }, [location.state]);

  const count = useMemo(() => {
    const c = (list: { organizationId: string | null }[]) => list.reduce<Record<string, number>>((a, x) => ((a[x.organizationId ?? ''] = (a[x.organizationId ?? ''] ?? 0) + 1), a), {});
    return { users: c(w.users), facilities: c(w.facilities), visits: c(w.visits.filter((v) => Date.parse(v.expectedStart) > Date.now() - 30 * 86_400_000)) };
  }, [w]);

  const columns = useMemo<ColumnDef<Organization, any>[]>(
    () => [
      { id: 'name', header: 'Organization', accessorFn: (o) => o.name, cell: ({ row: { original: o } }) => <Stack direction="row" gap={3} alignItems="center"><Box sx={{ width: 32, height: 32, borderRadius: '8px', bgcolor: o.brandColor, color: '#fff', display: 'grid', placeItems: 'center', fontSize: 10, fontWeight: 700, fontFamily: font.mono }}>{o.code}</Box><Box><Typography variant="body2" fontWeight={600}>{o.name}</Typography><Typography variant="caption" color="text.secondary">{o.industry}</Typography></Box></Stack> },
      { id: 'city', header: 'City', accessorFn: (o) => o.city },
      { id: 'plan', header: 'Plan', accessorFn: (o) => PLANS[o.plan].name, cell: ({ getValue }) => <Badge tone="neutral" dot={false}>{getValue()}</Badge> },
      { id: 'facilities', header: 'Facilities', accessorFn: (o) => count.facilities[o.id] ?? 0 },
      { id: 'users', header: 'Users', accessorFn: (o) => count.users[o.id] ?? 0 },
      { id: 'visits', header: 'Visits (30d)', accessorFn: (o) => count.visits[o.id] ?? 0 },
      { id: 'status', header: 'Status', accessorFn: (o) => o.status, cell: ({ row }) => <EntityStatusBadge status={row.original.status} /> },
      { id: 'created', header: 'Created', accessorFn: (o) => o.createdAt, cell: ({ getValue }) => fmtDate(getValue()) },
      { id: 'go', header: '', enableSorting: false, enableHiding: false, size: 32, cell: () => <ChevronRight size={16} style={{ opacity: 0.35 }} /> },
    ],
    [count],
  );

  return (
    <>
      <PageHeader title="Organizations" description="Every tenant on the platform. Each organization's data is fully isolated." actions={<Button variant="contained" startIcon={<Plus size={16} />} onClick={() => setEdit(blankOrg())}>New organization</Button>} />
      <DataTable
        data={w.organizations.filter((o) => (status === 'ALL' || o.status === status) && (plan === 'ALL' || o.plan === plan))}
        columns={columns}
        getRowId={(o) => o.id}
        searchText={(o) => `${o.name} ${o.code} ${o.city} ${o.industry} ${o.contactEmail}`}
        searchPlaceholder="Search organizations…"
        onRowClick={(o) => navigate(`/platform/organizations/${o.id}`)}
        initialSort={[{ id: 'name', desc: false }]}
        exportName="organizations"
        exportRows={(rs) => rs.map((o) => ({ Code: o.code, Name: o.name, Industry: o.industry, City: o.city, Plan: PLANS[o.plan].name, Status: o.status, Users: count.users[o.id] ?? 0, Facilities: count.facilities[o.id] ?? 0, Created: fmtDate(o.createdAt) }))}
        empty={{ icon: Building2, title: 'No organizations yet', action: <Button variant="contained" onClick={() => setEdit(blankOrg())}>Create organization</Button> }}
        renderCard={(o) => <Stack direction="row" alignItems="center" gap={3}><Box sx={{ width: 36, height: 36, borderRadius: '9px', bgcolor: o.brandColor, color: '#fff', display: 'grid', placeItems: 'center', fontSize: 10, fontWeight: 700 }}>{o.code}</Box><Box sx={{ flex: 1 }}><Typography variant="body2" fontWeight={600}>{o.name}</Typography><Typography variant="caption" color="text.secondary">{PLANS[o.plan].name} · {count.users[o.id] ?? 0} users</Typography></Box><EntityStatusBadge status={o.status} /></Stack>}
        toolbar={<><FilterSelect label="Status" value={status} onChange={setStatus} options={[{ value: 'ACTIVE', label: 'Active' }, { value: 'SUSPENDED', label: 'Suspended' }, { value: 'INACTIVE', label: 'Inactive' }]} /><FilterSelect label="Plan" value={plan} onChange={setPlan} options={Object.values(PLANS).map((p) => ({ value: p.id, label: p.name }))} /></>}
      />
      <OrganizationDialog org={edit} onClose={() => setEdit(null)} />
    </>
  );
}
