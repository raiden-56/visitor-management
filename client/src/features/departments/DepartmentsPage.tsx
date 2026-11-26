import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, MenuItem, Stack, TextField, Tooltip, Typography } from '@mui/material';
import { motion } from 'framer-motion';
import { Network, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/store';
import { selectOrgDepartments, selectOrgUsers, selectScopedVisits } from '@/app/store/selectors';
import { AvatarStack, UserAvatar } from '@/components/common/Avatars';
import { useConfirm } from '@/components/common/ConfirmDialog';
import { PageHeader, Panel } from '@/components/common/Layout';
import { EmptyState } from '@/components/common/States';
import { Meter } from '@/components/common/Stats';
import { useAsyncAction, useCan, useSessionUser } from '@/hooks';
import { deleteDepartment, saveDepartment } from '@/services/actions';
import type { Department } from '@/types';
import { fullName } from '@/utils/format';

export default function DepartmentsPage() {
  const me = useSessionUser()!;
  const departments = useAppSelector(selectOrgDepartments);
  const users = useAppSelector(selectOrgUsers);
  const visits = useAppSelector(selectScopedVisits);
  const canCreate = useCan('departments:create');
  const canEdit = useCan('departments:edit');
  const canDelete = useCan('departments:delete');
  const dispatch = useAppDispatch();
  const { run, pending } = useAsyncAction();
  const { confirm, dialog } = useConfirm();
  const [edit, setEdit] = useState<Department | null>(null);

  const month = Date.now() - 30 * 86_400_000;
  const stats = departments.map((d) => ({
    d,
    members: users.filter((u) => u.departmentId === d.id),
    visits: visits.filter((v) => v.departmentId === d.id && Date.parse(v.expectedStart) > month && Date.parse(v.expectedStart) < Date.now()).length,
  }));
  const max = Math.max(1, ...stats.map((s) => s.visits));
  const nameTaken = edit && departments.some((d) => d.name.trim().toLowerCase() === edit.name.trim().toLowerCase() && d.id !== edit.id);

  return (
    <>
      <PageHeader title="Departments" description="Hosts are grouped by department for routing approvals and reporting." actions={canCreate && <Button variant="contained" startIcon={<Plus size={16} />} onClick={() => setEdit({ id: `new_${Date.now()}`, organizationId: me.organizationId!, name: '', code: '', floor: '' })}>Add department</Button>} />
      {stats.length === 0 ? (
        <Panel><EmptyState icon={Network} title="No departments yet" description="Add departments so hosts and visits can be grouped." /></Panel>
      ) : (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)', xl: 'repeat(3, 1fr)' }, gap: 4 }}>
          {stats.map(({ d, members, visits: n }, i) => (
            <motion.div key={d.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
              <Panel>
                <Stack direction="row" alignItems="flex-start" gap={3}>
                  <Box sx={{ px: 2, py: 1, borderRadius: '7px', bgcolor: 'surface.sunken', fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 600 }}>{d.code}</Box>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="h6">{d.name}</Typography>
                    <Typography variant="caption" color="text.secondary">{d.floor || 'No location set'}</Typography>
                  </Box>
                  {canEdit && <Tooltip title="Edit"><IconButton size="small" onClick={() => setEdit(d)}><Pencil size={15} /></IconButton></Tooltip>}
                  {canDelete && (
                    <Tooltip title="Delete">
                      <IconButton
                        size="small"
                        onClick={async () => {
                          if (members.length) {
                            await confirm({ title: 'Department has members', description: `Move the ${members.length} member(s) of ${d.name} to another department before deleting it.`, confirmLabel: 'OK' });
                            return;
                          }
                          const ok = await confirm({ title: `Delete ${d.name}?`, description: 'Past visits keep their department label in reports.', confirmLabel: 'Delete', tone: 'danger' });
                          if (ok !== null) await run(() => dispatch(deleteDepartment(d.id)), 'Department deleted');
                        }}
                      >
                        <Trash2 size={15} />
                      </IconButton>
                    </Tooltip>
                  )}
                </Stack>
                <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mt: 5 }}>
                  <AvatarStack names={members.map((m) => ({ name: fullName(m) }))} />
                  <Typography variant="caption" color="text.secondary">{members.length} member{members.length === 1 ? '' : 's'}</Typography>
                </Stack>
                <Box sx={{ mt: 5 }}>
                  <Stack direction="row" justifyContent="space-between" sx={{ mb: 1.5 }}>
                    <Typography variant="caption" color="text.secondary">Visitors, last 30 days</Typography>
                    <Typography variant="caption" fontWeight={650} className="tabular">{n}</Typography>
                  </Stack>
                  <Meter value={n} max={max} />
                </Box>
                {d.headUserId && (
                  <Stack direction="row" alignItems="center" gap={2} sx={{ mt: 4, pt: 4, borderTop: 1, borderColor: 'divider' }}>
                    <UserAvatar user={users.find((u) => u.id === d.headUserId)} size={22} />
                    <Typography variant="caption" color="text.secondary">Head: {fullName(users.find((u) => u.id === d.headUserId))}</Typography>
                  </Stack>
                )}
              </Panel>
            </motion.div>
          ))}
        </Box>
      )}
      <Dialog open={!!edit} onClose={() => setEdit(null)} maxWidth="xs" fullWidth>
        {edit && (
          <>
            <DialogTitle>{edit.id.startsWith('new_') ? 'Add department' : 'Edit department'}</DialogTitle>
            <DialogContent>
              <Stack gap={4} sx={{ mt: 2 }}>
                <TextField label="Name *" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} error={!!nameTaken} helperText={nameTaken ? 'A department with this name exists' : ' '} autoFocus />
                <TextField label="Code *" value={edit.code} onChange={(e) => setEdit({ ...edit, code: e.target.value.toUpperCase().slice(0, 6) })} helperText="Short code shown on reports, e.g. ENG" />
                <TextField label="Location" value={edit.floor ?? ''} onChange={(e) => setEdit({ ...edit, floor: e.target.value })} placeholder="e.g. 5th floor, Tower B" />
                <TextField select label="Department head" value={edit.headUserId ?? ''} onChange={(e) => setEdit({ ...edit, headUserId: e.target.value || undefined })}>
                  <MenuItem value="">None</MenuItem>
                  {users.filter((u) => u.status === 'ACTIVE').map((u) => <MenuItem key={u.id} value={u.id}>{fullName(u)}</MenuItem>)}
                </TextField>
              </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 6, pb: 5 }}>
              <Button onClick={() => setEdit(null)}>Cancel</Button>
              <Button variant="contained" disabled={!edit.name.trim() || !edit.code.trim() || !!nameTaken || pending} onClick={async () => { const r = await run(() => dispatch(saveDepartment({ ...edit, name: edit.name.trim() })), 'Department saved'); if (r) setEdit(null); }}>Save</Button>
            </DialogActions>
          </>
        )}
      </Dialog>
      {dialog}
    </>
  );
}
