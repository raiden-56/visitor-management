import { Alert, Box, Button, Stack, TextField, Typography } from '@mui/material';
import { KeyRound, Save } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/store';
import { selectRoles } from '@/app/store/selectors';
import { PersonAvatar } from '@/components/common/Avatars';
import { DetailList, PageHeader, Panel } from '@/components/common/Layout';
import { Badge } from '@/components/common/StatusBadge';
import { useAsyncAction, useIsDemo, useLookups, useSessionUser } from '@/hooks';
import { resetUserPassword, saveUser } from '@/services/actions';
import { fmtDate } from '@/utils/format';
import type { User } from '@/types';

export default function ProfilePage() {
  const session = useSessionUser()!;
  const user = useAppSelector((s) => s.workspace.users.find((u) => u.id === session.id));
  const roles = useAppSelector(selectRoles);
  const l = useLookups();
  const demo = useIsDemo();
  const dispatch = useAppDispatch();
  const { run, pending } = useAsyncAction();
  const [d, setD] = useState<User | undefined>(user);
  useEffect(() => setD(user), [user]);
  if (!user || !d) return null;
  const dirty = JSON.stringify(d) !== JSON.stringify(user);
  return (
    <>
      <PageHeader title="Profile" />
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '320px minmax(0,1fr)' }, gap: 5, alignItems: 'start' }}>
        <Panel>
          <Stack alignItems="center" textAlign="center">
            <PersonAvatar name={`${user.firstName} ${user.lastName}`} size={88} />
            <Typography variant="h5" sx={{ mt: 4 }}>{user.firstName} {user.lastName}</Typography>
            <Typography variant="body2" color="text.secondary">{user.designation}</Typography>
            <Box sx={{ mt: 3 }}><Badge tone="info" dot={false}>{roles.find((r) => r.id === user.role)?.name}</Badge></Box>
          </Stack>
          <Box sx={{ mt: 6 }}>
            <DetailList columns={1} items={[{ label: 'Organization', value: user.organizationId ? l.organizations[user.organizationId]?.name : 'Platform' }, { label: 'Department', value: user.departmentId ? l.departments[user.departmentId]?.name : '—' }, { label: 'Facility', value: user.facilityId ? l.facilities[user.facilityId]?.name : '—' }, { label: 'Member since', value: fmtDate(user.createdAt) }]} />
          </Box>
        </Panel>
        <Stack gap={5}>
          <Panel title="Personal details">
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 4 }}>
              <TextField label="First name" value={d.firstName} onChange={(e) => setD({ ...d, firstName: e.target.value })} />
              <TextField label="Last name" value={d.lastName} onChange={(e) => setD({ ...d, lastName: e.target.value })} />
              <TextField label="Email" value={d.email} disabled helperText="Contact an admin to change your sign-in email" />
              <TextField label="Phone" value={d.phone} onChange={(e) => setD({ ...d, phone: e.target.value })} />
              <TextField label="Designation" value={d.designation} onChange={(e) => setD({ ...d, designation: e.target.value })} />
            </Box>
            <Stack direction="row" justifyContent="flex-end" gap={2} sx={{ mt: 4 }}>
              <Button disabled={!dirty} onClick={() => setD(user)}>Discard</Button>
              <Button variant="contained" startIcon={<Save size={15} />} disabled={!dirty || pending || !d.firstName.trim() || !d.lastName.trim()} onClick={() => run(() => dispatch(saveUser(d)), 'Profile updated')}>Save</Button>
            </Stack>
          </Panel>
          <Panel title="Password & security">
            {demo && <Alert severity="info" sx={{ mb: 4 }}>Demo accounts have no password. In a real workspace you'll receive a reset link by email.</Alert>}
            <Button variant="outlined" startIcon={<KeyRound size={15} />} onClick={() => run(() => dispatch(resetUserPassword(user.id)), `Password reset link sent to ${user.email}`)}>Send me a password reset link</Button>
          </Panel>
        </Stack>
      </Box>
    </>
  );
}
