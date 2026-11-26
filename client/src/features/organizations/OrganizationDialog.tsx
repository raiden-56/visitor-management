import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/store';
import { PLANS } from '@/app/config/plans';
import { useAsyncAction } from '@/hooks';
import { saveOrganization } from '@/services/actions';
import type { Organization, PlanId } from '@/types';

export const blankOrg = (): Organization => ({
  id: `new_${Date.now()}`, name: '', code: '', industry: '', address: '', city: '', contactEmail: '', contactPhone: '', status: 'ACTIVE', plan: 'BASIC',
  renewsAt: new Date(Date.now() + 365 * 86_400_000).toISOString(), createdAt: new Date().toISOString(), brandColor: '#246B45',
});

const SWATCHES = ['#246B45', '#2F6566', '#9C5B3B', '#6B6F9E', '#7A6A2E', '#8A4B5C', '#3D5A80', '#202622'];

export function OrganizationDialog({ org, onClose }: { org: Organization | null; onClose: () => void }) {
  const [d, setD] = useState<Organization | null>(org);
  const [touched, setTouched] = useState(false);
  const all = useAppSelector((s) => s.workspace.organizations);
  const dispatch = useAppDispatch();
  const { run, pending } = useAsyncAction();
  useEffect(() => { setD(org); setTouched(false); }, [org]);
  if (!d) return <Dialog open={false} />;
  const codeTaken = all.some((o) => o.code === d.code && o.id !== d.id);
  const errs = { name: !d.name.trim() && 'Required', code: !/^[A-Z0-9]{2,6}$/.test(d.code) ? '2–6 letters or digits' : codeTaken ? 'Code already in use' : '', email: !/^\S+@\S+\.\S+$/.test(d.contactEmail) && 'Valid email required' };
  const valid = !Object.values(errs).some(Boolean);
  const set = (k: keyof Organization) => (e: React.ChangeEvent<HTMLInputElement>) => setD({ ...d, [k]: e.target.value });
  const isNew = d.id.startsWith('new_');
  return (
    <Dialog open={!!org} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{isNew ? 'Create organization' : 'Edit organization'}</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '2fr 1fr' }, gap: 4, mt: 2 }}>
          <TextField label="Organization name *" value={d.name} onChange={set('name')} error={touched && !!errs.name} helperText={(touched && errs.name) || ' '} autoFocus />
          <TextField label="Code *" value={d.code} onChange={(e) => setD({ ...d, code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) })} error={touched && !!errs.code} helperText={(touched && errs.code) || ' '} />
          <TextField label="Industry" value={d.industry} onChange={set('industry')} />
          <TextField label="City" value={d.city} onChange={set('city')} />
          <TextField label="Address" value={d.address} onChange={set('address')} sx={{ gridColumn: { sm: 'span 2' } }} />
          <TextField label="Contact email *" value={d.contactEmail} onChange={set('contactEmail')} error={touched && !!errs.email} helperText={(touched && errs.email) || ' '} />
          <TextField label="Contact number" value={d.contactPhone} onChange={set('contactPhone')} />
          <TextField select label="Subscription plan" value={d.plan} onChange={(e) => setD({ ...d, plan: e.target.value as PlanId })}>
            {Object.values(PLANS).map((p) => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
          </TextField>
          <Box>
            <Typography variant="caption" color="text.secondary">Logo colour</Typography>
            <Stack direction="row" gap={1} sx={{ mt: 1 }} flexWrap="wrap">
              {SWATCHES.map((c) => <Box key={c} component="button" aria-label={`Colour ${c}`} onClick={() => setD({ ...d, brandColor: c })} sx={{ all: 'unset', cursor: 'pointer', width: 22, height: 22, borderRadius: '6px', bgcolor: c, outline: d.brandColor === c ? '2px solid' : 'none', outlineColor: 'text.primary', outlineOffset: 2 }} />)}
            </Stack>
          </Box>
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 6, pb: 5 }}>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={pending} onClick={async () => { setTouched(true); if (!valid) return; const r = await run(() => dispatch(saveOrganization({ ...d, name: d.name.trim() })), isNew ? 'Organization created' : 'Organization updated'); if (r) onClose(); }}>
          {isNew ? 'Create' : 'Save'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
