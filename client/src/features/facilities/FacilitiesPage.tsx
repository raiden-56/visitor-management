import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, Typography } from '@mui/material';
import type { ColumnDef } from '@tanstack/react-table';
import { Building, ChevronRight, Plus } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@/app/store';
import { PageHeader } from '@/components/common/Layout';
import { EntityStatusBadge } from '@/components/common/StatusBadge';
import { DataTable, FilterSelect } from '@/components/tables/DataTable';
import { useAsyncAction, useLookups } from '@/hooks';
import { saveFacility } from '@/services/actions';
import type { EntityStatus, Facility } from '@/types';
import { fullName } from '@/utils/format';
import { font } from '@/theme/tokens';

export const blankFacility = (orgId = ''): Facility => ({ id: `new_${Date.now()}`, organizationId: orgId, name: '', code: '', address: '', city: '', timezone: 'Asia/Kolkata', contactPhone: '', workingHours: { start: '09:00', end: '18:00', days: 'Mon–Fri' }, status: 'ACTIVE', createdAt: new Date().toISOString() });

export function FacilityDialog({ facility, onClose }: { facility: Facility | null; onClose: () => void }) {
  const [d, setD] = useState<Facility | null>(facility);
  const orgs = useAppSelector((s) => s.workspace.organizations);
  const admins = useAppSelector((s) => s.workspace.users.filter((u) => u.organizationId === d?.organizationId && u.role === 'ADMIN'));
  const dispatch = useAppDispatch();
  const { run, pending } = useAsyncAction();
  useEffect(() => setD(facility), [facility]);
  if (!d) return <Dialog open={false} />;
  const set = (k: keyof Facility) => (e: React.ChangeEvent<HTMLInputElement>) => setD({ ...d, [k]: e.target.value });
  const valid = d.name.trim() && d.code.trim() && d.organizationId;
  return (
    <Dialog open={!!facility} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{d.id.startsWith('new_') ? 'Add facility' : 'Edit facility'}</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 4, mt: 2 }}>
          <TextField select label="Organization *" value={d.organizationId} onChange={(e) => setD({ ...d, organizationId: e.target.value, adminUserId: undefined })} sx={{ gridColumn: { sm: 'span 2' } }}>
            {orgs.map((o) => <MenuItem key={o.id} value={o.id}>{o.name}</MenuItem>)}
          </TextField>
          <TextField label="Facility name *" value={d.name} onChange={set('name')} />
          <TextField label="Facility code *" value={d.code} onChange={(e) => setD({ ...d, code: e.target.value.toUpperCase().slice(0, 10) })} />
          <TextField label="Address" value={d.address} onChange={set('address')} sx={{ gridColumn: { sm: 'span 2' } }} />
          <TextField label="City" value={d.city} onChange={set('city')} />
          <TextField select label="Time zone" value={d.timezone} onChange={set('timezone')}>{['Asia/Kolkata', 'Asia/Dubai', 'Asia/Singapore', 'Europe/London'].map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}</TextField>
          <TextField label="Contact number" value={d.contactPhone} onChange={set('contactPhone')} />
          <TextField select label="Facility administrator" value={d.adminUserId ?? ''} onChange={(e) => setD({ ...d, adminUserId: e.target.value || undefined })}>
            <MenuItem value="">Unassigned</MenuItem>
            {admins.map((a) => <MenuItem key={a.id} value={a.id}>{fullName(a)}</MenuItem>)}
          </TextField>
          <TextField type="time" label="Opens" value={d.workingHours.start} onChange={(e) => setD({ ...d, workingHours: { ...d.workingHours, start: e.target.value } })} InputLabelProps={{ shrink: true }} />
          <TextField type="time" label="Closes" value={d.workingHours.end} onChange={(e) => setD({ ...d, workingHours: { ...d.workingHours, end: e.target.value } })} InputLabelProps={{ shrink: true }} />
          <TextField select label="Status" value={d.status} onChange={(e) => setD({ ...d, status: e.target.value as EntityStatus })}><MenuItem value="ACTIVE">Active</MenuItem><MenuItem value="INACTIVE">Inactive</MenuItem></TextField>
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 6, pb: 5 }}>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={!valid || pending} onClick={async () => { const r = await run(() => dispatch(saveFacility(d)), 'Facility saved'); if (r) onClose(); }}>Save</Button>
      </DialogActions>
    </Dialog>
  );
}

export default function FacilitiesPage() {
  const facilities = useAppSelector((s) => s.workspace.facilities);
  const visits = useAppSelector((s) => s.workspace.visits);
  const l = useLookups();
  const navigate = useNavigate();
  const [edit, setEdit] = useState<Facility | null>(null);
  const [org, setOrg] = useState('ALL');
  const today = useMemo(() => visits.filter((v) => new Date(v.expectedStart).toDateString() === new Date().toDateString()).reduce<Record<string, number>>((a, v) => ((a[v.facilityId] = (a[v.facilityId] ?? 0) + 1), a), {}), [visits]);
  const columns = useMemo<ColumnDef<Facility, any>[]>(
    () => [
      { id: 'name', header: 'Facility', accessorFn: (f) => f.name, cell: ({ row: { original: f } }) => <Box><Typography variant="body2" fontWeight={600}>{f.name}</Typography><Typography variant="caption" color="text.secondary" sx={{ fontFamily: font.mono }}>{f.code}</Typography></Box> },
      { id: 'org', header: 'Organization', accessorFn: (f) => l.organizations[f.organizationId]?.name ?? '—' },
      { id: 'city', header: 'City', accessorFn: (f) => f.city },
      { id: 'hours', header: 'Hours', accessorFn: (f) => `${f.workingHours.start}–${f.workingHours.end}`, cell: ({ row }) => <Typography variant="body2" className="tabular">{row.original.workingHours.start}–{row.original.workingHours.end} · {row.original.workingHours.days}</Typography> },
      { id: 'admin', header: 'Administrator', accessorFn: (f) => (f.adminUserId ? fullName(l.users[f.adminUserId]) : 'Unassigned') },
      { id: 'today', header: 'Visits today', accessorFn: (f) => today[f.id] ?? 0 },
      { id: 'status', header: 'Status', accessorFn: (f) => f.status, cell: ({ row }) => <EntityStatusBadge status={row.original.status} /> },
      { id: 'go', header: '', enableSorting: false, enableHiding: false, size: 32, cell: () => <ChevronRight size={16} style={{ opacity: 0.35 }} /> },
    ],
    [l, today],
  );
  return (
    <>
      <PageHeader title="Facilities" description="Physical sites across all organizations." actions={<Button variant="contained" startIcon={<Plus size={16} />} onClick={() => setEdit(blankFacility())}>Add facility</Button>} />
      <DataTable
        data={facilities.filter((f) => org === 'ALL' || f.organizationId === org)}
        columns={columns}
        getRowId={(f) => f.id}
        searchText={(f) => `${f.name} ${f.code} ${f.city} ${f.address}`}
        onRowClick={(f) => navigate(`/platform/facilities/${f.id}`)}
        exportName="facilities"
        exportRows={(rs) => rs.map((f) => ({ Code: f.code, Name: f.name, Organization: l.organizations[f.organizationId]?.name ?? '', City: f.city, Address: f.address, Hours: `${f.workingHours.start}-${f.workingHours.end}`, Status: f.status }))}
        empty={{ icon: Building, title: 'No facilities' }}
        renderCard={(f) => <Stack direction="row" alignItems="center" gap={3}><Box sx={{ flex: 1 }}><Typography variant="body2" fontWeight={600}>{f.name}</Typography><Typography variant="caption" color="text.secondary">{l.organizations[f.organizationId]?.name} · {f.city}</Typography></Box><EntityStatusBadge status={f.status} /></Stack>}
        toolbar={<FilterSelect label="Organization" value={org} onChange={setOrg} options={Object.values(l.organizations).map((o) => ({ value: o.id, label: o.name }))} width={210} />}
      />
      <FacilityDialog facility={edit} onClose={() => setEdit(null)} />
    </>
  );
}
