import { Alert, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Tooltip, Typography } from '@mui/material';
import { Lock, Plus, Save, ShieldCheck, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/store';
import { selectRoles } from '@/app/store/selectors';
import { LOCKED_SUPER_ADMIN, MODULES } from '@/app/config/permissions';
import { useConfirm } from '@/components/common/ConfirmDialog';
import { PageHeader, Panel } from '@/components/common/Layout';
import { Badge } from '@/components/common/StatusBadge';
import { useAsyncAction } from '@/hooks';
import { deleteRole, saveRole } from '@/services/actions';
import type { Permission, PermissionAction, Role, RoleDefinition } from '@/types';

const ACTIONS: PermissionAction[] = ['view', 'create', 'edit', 'delete', 'approve'];

export default function RolesPage() {
  const roles = useAppSelector(selectRoles);
  const users = useAppSelector((s) => s.workspace.users);
  const dispatch = useAppDispatch();
  const { run, pending } = useAsyncAction();
  const { confirm, dialog } = useConfirm();
  const [selId, setSelId] = useState<string>(roles[1]?.id ?? roles[0].id);
  const saved = roles.find((r) => r.id === selId) ?? roles[0];
  const [draft, setDraft] = useState<RoleDefinition>(saved);
  const [creating, setCreating] = useState<{ name: string; base: Role; copy: string } | null>(null);
  useEffect(() => setDraft(saved), [saved]);
  const dirty = JSON.stringify(draft.permissions.slice().sort()) !== JSON.stringify(saved.permissions.slice().sort()) || draft.name !== saved.name || draft.description !== saved.description;
  const isSuper = draft.id === 'SUPER_ADMIN';
  const memberCount = useMemo(() => users.reduce<Record<string, number>>((a, u) => ((a[u.role] = (a[u.role] ?? 0) + 1), a), {}), [users]);

  const toggle = (p: Permission) => {
    if (isSuper && LOCKED_SUPER_ADMIN.includes(p)) return;
    setDraft((d) => ({ ...d, permissions: d.permissions.includes(p) ? d.permissions.filter((x) => x !== p) : [...d.permissions, p] }));
  };
  const modules = MODULES.filter((m) => !m.platformOnly || draft.baseRole === 'SUPER_ADMIN');

  return (
    <>
      <PageHeader title="Roles & Permissions" description="Define what each role can do, module by module. Changes apply on the user's next request." actions={<Button variant="contained" startIcon={<Plus size={16} />} onClick={() => setCreating({ name: '', base: 'ADMIN', copy: 'CUSTOM_RECEPTION' })}>New role</Button>} />
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '280px minmax(0,1fr)' }, gap: 5, alignItems: 'start' }}>
        <Panel padded={false}>
          {roles.map((r) => (
            <Box key={r.id} component="button" onClick={() => setSelId(r.id)} aria-current={r.id === selId} sx={{ all: 'unset', boxSizing: 'border-box', width: '100%', display: 'block', px: 5, py: 3.5, cursor: 'pointer', borderTop: 1, borderColor: 'divider', borderLeft: '3px solid', borderLeftColor: r.id === selId ? 'primary.main' : 'transparent', bgcolor: r.id === selId ? 'surface.sunken' : 'transparent', '&:first-of-type': { borderTop: 0 }, '&:hover': { bgcolor: 'surface.sunken' }, '&:focus-visible': { outline: 2, outlineColor: 'primary.main', outlineOffset: -2 } }}>
              <Stack direction="row" alignItems="center" gap={2}>
                <Typography variant="body2" fontWeight={600} sx={{ flex: 1 }}>{r.name}</Typography>
                {r.builtIn ? <Badge tone="neutral" dot={false} size="xs">Built-in</Badge> : <Badge tone="info" dot={false} size="xs">Custom</Badge>}
              </Stack>
              <Typography variant="caption" color="text.secondary">{memberCount[r.id] ?? 0} users · {r.permissions.length} permissions</Typography>
            </Box>
          ))}
        </Panel>
        <Panel
          title={<Stack direction="row" gap={2} alignItems="center" component="span"><ShieldCheck size={18} />{draft.name}</Stack>}
          subtitle={draft.description}
          action={
            <Stack direction="row" gap={2}>
              {!draft.builtIn && (
                <Button color="error" size="small" startIcon={<Trash2 size={14} />} onClick={async () => { const r = await confirm({ title: `Delete role ${draft.name}?`, description: (memberCount[draft.id] ?? 0) > 0 ? `${memberCount[draft.id]} users have this role. Reassign them first.` : 'This cannot be undone.', confirmLabel: 'Delete', tone: 'danger' }); if (r === null) return; const ok = await run(() => dispatch(deleteRole(draft.id)), 'Role deleted'); if (ok !== undefined) setSelId('ADMIN'); }}>Delete</Button>
              )}
              <Button size="small" disabled={!dirty} onClick={() => setDraft(saved)}>Discard</Button>
              <Button size="small" variant="contained" startIcon={<Save size={14} />} disabled={!dirty || pending} onClick={() => run(() => dispatch(saveRole(draft)), `${draft.name} permissions saved`)}>Save</Button>
            </Stack>
          }
          padded={false}
        >
          {isSuper && <Alert severity="info" icon={<Lock size={16} />} sx={{ mx: 5, mb: 3 }}>Role management and platform settings are locked for Super Admin so the platform can't be locked out.</Alert>}
          {!draft.builtIn && (
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 2fr' }, gap: 3, px: 5, pb: 4 }}>
              <TextField label="Role name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
              <TextField label="Description" value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
            </Box>
          )}
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small" sx={{ minWidth: 560 }}>
              <TableHead>
                <TableRow>
                  <TableCell sx={{ pl: 5 }}>Module</TableCell>
                  {ACTIONS.map((a) => <TableCell key={a} align="center" sx={{ textTransform: 'capitalize' }}>{a}</TableCell>)}
                </TableRow>
              </TableHead>
              <TableBody>
                {modules.map((m) => (
                  <TableRow key={m.id} hover>
                    <TableCell sx={{ pl: 5, fontWeight: 550 }}>{m.label}</TableCell>
                    {ACTIONS.map((a) => {
                      const p = `${m.id}:${a}` as Permission;
                      if (!m.actions.includes(a)) return <TableCell key={a} align="center" sx={{ color: 'text.disabled' }}>—</TableCell>;
                      const locked = isSuper && LOCKED_SUPER_ADMIN.includes(p);
                      return (
                        <TableCell key={a} align="center">
                          <Tooltip title={locked ? 'Locked' : ''}>
                            <span><Checkbox checked={draft.permissions.includes(p)} disabled={locked} onChange={() => toggle(p)} inputProps={{ 'aria-label': `${m.label} ${a}` }} /></span>
                          </Tooltip>
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        </Panel>
      </Box>

      <Dialog open={!!creating} onClose={() => setCreating(null)} maxWidth="xs" fullWidth>
        {creating && (
          <>
            <DialogTitle>New custom role</DialogTitle>
            <DialogContent>
              <Stack gap={4} sx={{ mt: 2 }}>
                <TextField label="Role name *" value={creating.name} onChange={(e) => setCreating({ ...creating, name: e.target.value })} autoFocus />
                <TextField select label="Experience" value={creating.base} onChange={(e) => setCreating({ ...creating, base: e.target.value as Role })} helperText="Which navigation the role sees. Custom roles cannot be Super Admin.">
                  <MenuItem value="USER">User (host)</MenuItem>
                  <MenuItem value="ADMIN">Admin (facility)</MenuItem>
                </TextField>
                <TextField select label="Start from" value={creating.copy} onChange={(e) => setCreating({ ...creating, copy: e.target.value })}>
                  {roles.filter((r) => r.baseRole !== 'SUPER_ADMIN').map((r) => <MenuItem key={r.id} value={r.id}>{r.name}</MenuItem>)}
                </TextField>
              </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 6, pb: 5 }}>
              <Button onClick={() => setCreating(null)}>Cancel</Button>
              <Button
                variant="contained"
                disabled={!creating.name.trim() || roles.some((r) => r.name.toLowerCase() === creating.name.trim().toLowerCase())}
                onClick={async () => {
                  const id = `CUSTOM_${creating.name.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_')}` as RoleDefinition['id'];
                  const base = roles.find((r) => r.id === creating.copy)!;
                  await run(() => dispatch(saveRole({ id, name: creating.name.trim(), description: `Custom role based on ${base.name}`, builtIn: false, baseRole: creating.base, permissions: base.permissions.filter((p) => !MODULES.find((m) => p.startsWith(m.id + ':'))?.platformOnly) })), 'Role created');
                  setSelId(id);
                  setCreating(null);
                }}
              >
                Create role
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
      {dialog}
    </>
  );
}
