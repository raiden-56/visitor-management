import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography } from '@mui/material';
import { ArrowDownRight, ArrowUpRight, Check } from 'lucide-react';
import { useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/store';
import { PLANS, formatINR } from '@/app/config/plans';
import { PageHeader, Panel } from '@/components/common/Layout';
import { Meter } from '@/components/common/Stats';
import { Badge, EntityStatusBadge } from '@/components/common/StatusBadge';
import { useAsyncAction } from '@/hooks';
import { saveOrganization } from '@/services/actions';
import type { Organization, PlanId } from '@/types';
import { fmtDate } from '@/utils/format';
import { font, palette } from '@/theme/tokens';

const ORDER: PlanId[] = ['FREE', 'BASIC', 'PROFESSIONAL', 'ENTERPRISE'];

export default function SubscriptionsPage() {
  const w = useAppSelector((s) => s.workspace);
  const dispatch = useAppDispatch();
  const { run, pending } = useAsyncAction();
  const [change, setChange] = useState<{ org: Organization; plan: PlanId } | null>(null);

  const usage = (o: Organization) => ({
    users: w.users.filter((u) => u.organizationId === o.id).length,
    facilities: w.facilities.filter((f) => f.organizationId === o.id).length,
    visits: w.visits.filter((v) => v.organizationId === o.id && Date.parse(v.expectedStart) > Date.now() - 30 * 86_400_000).length,
  });

  return (
    <>
      <PageHeader title="Subscriptions" description="Plans, limits and renewals for every organization." />
      <Alert severity="info" sx={{ mb: 5 }}>Billing is not connected yet. Plan changes update entitlements immediately; invoicing will be handled by the payment provider once configured (see server/src/modules/subscriptions).</Alert>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', xl: 'repeat(4, 1fr)' }, gap: 4, mb: 8 }}>
        {ORDER.map((id) => {
          const p = PLANS[id];
          const n = w.organizations.filter((o) => o.plan === id).length;
          const featured = id === 'PROFESSIONAL';
          return (
            <Box key={id} sx={{ borderRadius: '14px', border: 1, borderColor: featured ? 'primary.main' : 'divider', bgcolor: featured ? palette.deepGreen : 'background.paper', color: featured ? '#F7F7F3' : 'text.primary', p: 5 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center">
                <Typography variant="h6" sx={{ color: 'inherit' }}>{p.name}</Typography>
                <Typography variant="caption" sx={{ color: featured ? palette.lime : 'text.secondary' }}>{n} org{n === 1 ? '' : 's'}</Typography>
              </Stack>
              <Typography sx={{ fontSize: 26, fontWeight: 650, mt: 2, color: 'inherit' }} className="tabular">{formatINR(p.priceMonthly)}{p.priceMonthly > 0 && <Typography component="span" sx={{ fontSize: 13, opacity: 0.7, ml: 1 }}>/mo</Typography>}</Typography>
              <Typography variant="caption" sx={{ display: 'block', mt: 2, opacity: 0.75, fontFamily: font.mono }}>
                {p.limits.users >= 100000 ? 'Unlimited' : p.limits.users} users · {p.limits.facilities >= 1000 ? 'Unlimited' : p.limits.facilities} sites
              </Typography>
              <Stack gap={1.5} sx={{ mt: 4 }}>
                {p.features.map((f) => <Stack key={f} direction="row" gap={2} alignItems="center"><Check size={14} color={featured ? palette.lime : '#2E8B57'} /><Typography variant="body2" sx={{ color: 'inherit' }}>{f}</Typography></Stack>)}
              </Stack>
            </Box>
          );
        })}
      </Box>

      <Typography variant="h5" sx={{ mb: 4 }}>Organization subscriptions</Typography>
      <Stack gap={3}>
        {w.organizations.map((o) => {
          const u = usage(o);
          const p = PLANS[o.plan];
          const idx = ORDER.indexOf(o.plan);
          const renewSoon = Date.parse(o.renewsAt) - Date.now() < 30 * 86_400_000;
          return (
            <Panel key={o.id}>
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1.2fr 2fr auto' }, gap: 6, alignItems: 'center' }}>
                <Box>
                  <Stack direction="row" gap={2} alignItems="center"><Typography variant="h6">{o.name}</Typography><EntityStatusBadge status={o.status} /></Stack>
                  <Stack direction="row" gap={2} alignItems="center" sx={{ mt: 1 }}>
                    <Badge tone="info" dot={false} size="xs">{p.name}</Badge>
                    <Typography variant="caption" color={renewSoon ? 'warning.dark' : 'text.secondary'} fontWeight={renewSoon ? 600 : 400}>{Date.parse(o.renewsAt) < Date.now() ? `Lapsed ${fmtDate(o.renewsAt)}` : `Renews ${fmtDate(o.renewsAt)}`}</Typography>
                  </Stack>
                </Box>
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
                  {([['Users', u.users, p.limits.users], ['Facilities', u.facilities, p.limits.facilities], ['Visits / 30d', u.visits, p.limits.visitorsPerMonth]] as const).map(([l, v, max]) => (
                    <Box key={l}>
                      <Stack direction="row" justifyContent="space-between"><Typography variant="caption" color="text.secondary">{l}</Typography><Typography variant="caption" className="tabular">{v}/{max >= 100000 ? '∞' : max}</Typography></Stack>
                      <Box sx={{ mt: 1 }}><Meter value={v} max={max} color={v / max > 0.85 ? 'warning.main' : 'primary.main'} /></Box>
                    </Box>
                  ))}
                </Box>
                <Stack direction="row" gap={2}>
                  <Button size="small" variant="outlined" startIcon={<ArrowDownRight size={14} />} disabled={idx === 0} onClick={() => setChange({ org: o, plan: ORDER[idx - 1] })}>Downgrade</Button>
                  <Button size="small" variant="contained" startIcon={<ArrowUpRight size={14} />} disabled={idx === ORDER.length - 1} onClick={() => setChange({ org: o, plan: ORDER[idx + 1] })}>Upgrade</Button>
                </Stack>
              </Box>
            </Panel>
          );
        })}
      </Stack>

      <Dialog open={!!change} onClose={() => setChange(null)} maxWidth="xs" fullWidth>
        {change && (() => {
          const u = usage(change.org);
          const to = PLANS[change.plan];
          const over = u.users > to.limits.users || u.facilities > to.limits.facilities;
          return (
            <>
              <DialogTitle>Change plan for {change.org.name}</DialogTitle>
              <DialogContent>
                <Typography variant="body2" color="text.secondary">{PLANS[change.org.plan].name} → <b>{to.name}</b> ({formatINR(to.priceMonthly)}/mo). Entitlements change immediately.</Typography>
                {over && <Alert severity="warning" sx={{ mt: 4 }}>This organization exceeds the {to.name} limits ({u.users} users, {u.facilities} facilities). They won't be able to add more until usage is reduced.</Alert>}
              </DialogContent>
              <DialogActions sx={{ px: 6, pb: 5 }}>
                <Button onClick={() => setChange(null)}>Cancel</Button>
                <Button variant="contained" disabled={pending} onClick={async () => { await run(() => dispatch(saveOrganization({ ...change.org, plan: change.plan })), `${change.org.name} moved to ${to.name}`); setChange(null); }}>Confirm change</Button>
              </DialogActions>
            </>
          );
        })()}
      </Dialog>
    </>
  );
}
