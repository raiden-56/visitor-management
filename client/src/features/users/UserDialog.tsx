import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, TextField } from '@mui/material';
import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/store';
import { selectRoles } from '@/app/store/selectors';
import { useAsyncAction, useSessionUser } from '@/hooks';
import { saveUser } from '@/services/actions';
import type { User } from '@/types';

export function blankUser(orgId: string | null, facilityId?: string): User {
  return { id: `new_${Date.now()}`, organizationId: orgId, facilityId, firstName: '', lastName: '', email: '', phone: '', role: 'USER', status: 'ACTIVE', designation: '', createdAt: new Date().toISOString() };
}

export function UserDialog({ user, onClose, platform }: { user: User | null; onClose: () => void; platform?: boolean }) {
  const [d, setD] = useState<User | null>(user);
  const [touched, setTouched] = useState(false);
  const me = useSessionUser()!;
  const roles = useAppSelector(selectRoles);
  const orgs = useAppSelector((s) => s.workspace.organizations);
  const departments = useAppSelector((s) => s.workspace.departments.filter((x) => x.organizationId === d?.organizationId));
  const facilities = useAppSelector((s) => s.workspace.facilities.filter((x) => x.organizationId === d?.organizationId));
  const users = useAppSelector((s) => s.workspace.users);
  const dispatch = useAppDispatch();
  const { run, pending } = useAsyncAction();
  useEffect(() => {
    setD(user);
    setTouched(false);
  }, [user]);
  if (!d) return <Dialog open={false} />;

  // Admins can only assign roles within their own scope (never Super Admin).
  const assignable = roles.filter((r) => platform || r.baseRole !== 'SUPER_ADMIN');
  const emailTaken = users.some((u) => u.email.toLowerCase() === d.email.trim().toLowerCase() && u.id !== d.id);
  const errs = {
    firstName: !d.firstName.trim() && 'Required',
    lastName: !d.lastName.trim() && 'Required',
    email: !/^\S+@\S+\.\S+$/.test(d.email) ? 'Enter a valid email' : emailTaken ? 'A user with this email already exists' : '',
    org: platform && d.role !== 'SUPER_ADMIN' && !d.organizationId && 'Select an organization',
  };
  const valid = !Object.values(errs).some(Boolean);
  const set = (k: keyof User) => (e: React.ChangeEvent<HTMLInputElement>) => setD({ ...d, [k]: e.target.value });
  const isNew = d.id.startsWith('new_');
  const selfDemotion = d.id === me.id && d.role !== me.role;

  return (
    <Dialog open={!!user} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{isNew ? 'Invite user' : 'Edit user'}</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 4, mt: 2 }}>
          <TextField label="First name *" value={d.firstName} onChange={set('firstName')} error={touched && !!errs.firstName} helperText={(touched && errs.firstName) || ' '} />
          <TextField label="Last name *" value={d.lastName} onChange={set('lastName')} error={touched && !!errs.lastName} helperText={(touched && errs.lastName) || ' '} />
          <TextField label="Work email *" type="email" value={d.email} onChange={set('email')} error={touched && !!errs.email} helperText={(touched && errs.email) || ' '} sx={{ gridColumn: { sm: 'span 2' } }} />
          <TextField label="Phone" value={d.phone} onChange={set('phone')} />
          <TextField label="Designation" value={d.designation} onChange={set('designation')} />
          <TextField select label="Role" value={d.role} onChange={(e) => setD({ ...d, role: e.target.value as User['role'], organizationId: e.target.value === 'SUPER_ADMIN' ? null : d.organizationId })}>
            {assignable.map((r) => <MenuItem key={r.id} value={r.id}>{r.name}</MenuItem>)}
          </TextField>
          {platform ? (
            <TextField select label="Organization" value={d.organizationId ?? ''} disabled={d.role === 'SUPER_ADMIN'} onChange={(e) => setD({ ...d, organizationId: e.target.value || null, departmentId: undefined, facilityId: undefined })} error={touched && !!errs.org} helperText={(touched && errs.org) || ' '}>
              {orgs.map((o) => <MenuItem key={o.id} value={o.id}>{o.name}</MenuItem>)}
            </TextField>
          ) : (
            <TextField select label="Department" value={d.departmentId ?? ''} onChange={(e) => setD({ ...d, departmentId: e.target.value || undefined })}>
              <MenuItem value="">None</MenuItem>
              {departments.map((x) => <MenuItem key={x.id} value={x.id}>{x.name}</MenuItem>)}
            </TextField>
          )}
          {platform && d.organizationId && (
            <TextField select label="Department" value={d.departmentId ?? ''} onChange={(e) => setD({ ...d, departmentId: e.target.value || undefined })}>
              <MenuItem value="">None</MenuItem>
              {departments.map((x) => <MenuItem key={x.id} value={x.id}>{x.name}</MenuItem>)}
            </TextField>
          )}
          {d.organizationId && (
            <TextField select label="Facility" value={d.facilityId ?? ''} onChange={(e) => setD({ ...d, facilityId: e.target.value || undefined })}>
              {facilities.map((x) => <MenuItem key={x.id} value={x.id}>{x.name}</MenuItem>)}
            </TextField>
          )}
        </Box>
        {isNew && <Alert severity="info" sx={{ mt: 3 }}>An invitation email with a sign-in link will be sent. Passwords are never set by admins.</Alert>}
        {selfDemotion && <Alert severity="warning" sx={{ mt: 3 }}>You are changing your own role. You may lose access to this page.</Alert>}
      </DialogContent>
      <DialogActions sx={{ px: 6, pb: 5 }}>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          disabled={pending}
          onClick={async () => {
            setTouched(true);
            if (!valid) return;
            const r = await run(() => dispatch(saveUser({ ...d, email: d.email.trim().toLowerCase(), firstName: d.firstName.trim(), lastName: d.lastName.trim() })), isNew ? `Invitation sent to ${d.email}` : 'User updated');
            if (r) onClose();
          }}
        >
          {isNew ? 'Send invite' : 'Save'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
