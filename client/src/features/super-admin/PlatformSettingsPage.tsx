import { Alert, Box, Button, FormControlLabel, MenuItem, Stack, Switch, Tab, Tabs, TextField, Typography } from '@mui/material';
import { Save } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/store';
import { PageHeader, Panel } from '@/components/common/Layout';
import { useAsyncAction } from '@/hooks';
import { savePlatformSettings } from '@/services/actions';
import type { PlatformSettings } from '@/types';

const TABS = ['Branding', 'Authentication', 'Notification providers', 'Storage', 'Audit', 'Maintenance'] as const;

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '260px minmax(0, 420px)' }, gap: { xs: 2, md: 6 }, py: 4, borderBottom: 1, borderColor: 'divider', '&:last-of-type': { borderBottom: 0 } }}>
      <Box><Typography variant="body2" fontWeight={600}>{label}</Typography>{hint && <Typography variant="caption" color="text.secondary">{hint}</Typography>}</Box>
      <Box>{children}</Box>
    </Box>
  );
}

export default function PlatformSettingsPage() {
  const saved = useAppSelector((s) => s.workspace.platformSettings);
  const dispatch = useAppDispatch();
  const { run, pending } = useAsyncAction();
  const [tab, setTab] = useState(0);
  const [s, setS] = useState<PlatformSettings>(saved);
  useEffect(() => setS(saved), [saved]);
  const dirty = JSON.stringify(s) !== JSON.stringify(saved);
  const up = <K extends keyof PlatformSettings>(k: K, patch: Partial<PlatformSettings[K]>) => setS((x) => ({ ...x, [k]: { ...(x[k] as object), ...patch } }));
  const sw = (checked: boolean, onChange: (v: boolean) => void, label: string) => <FormControlLabel control={<Switch checked={checked} onChange={(e) => onChange(e.target.checked)} />} label={<Typography variant="body2">{label}</Typography>} />;

  return (
    <>
      <PageHeader title="Platform Settings" description="Global configuration that applies to every organization." />
      <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" sx={{ mb: 5 }}>{TABS.map((t) => <Tab key={t} label={t} />)}</Tabs>
      <Panel>
        {tab === 0 && (<>
          <Field label="Product name"><TextField value={s.branding.productName} onChange={(e) => up('branding', { productName: e.target.value })} /></Field>
          <Field label="Support email"><TextField value={s.branding.supportEmail} onChange={(e) => up('branding', { supportEmail: e.target.value })} /></Field>
          <Field label="Tenant branding" hint="Let organizations set their own colours and pass footer">{sw(s.branding.allowTenantBranding, (v) => up('branding', { allowTenantBranding: v }), 'Allow organization branding')}</Field>
        </>)}
        {tab === 1 && (<>
          <Field label="Session timeout" hint="Idle time before the access token is not refreshed"><TextField type="number" value={s.auth.sessionMinutes} onChange={(e) => up('auth', { sessionMinutes: Number(e.target.value) })} InputProps={{ endAdornment: <Typography variant="caption" color="text.secondary">min</Typography> }} /></Field>
          <Field label="Remember-me duration"><TextField type="number" value={s.auth.refreshDays} onChange={(e) => up('auth', { refreshDays: Number(e.target.value) })} InputProps={{ endAdornment: <Typography variant="caption" color="text.secondary">days</Typography> }} /></Field>
          <Field label="Password rules"><Stack gap={2}><TextField type="number" label="Minimum length" value={s.auth.passwordMinLength} onChange={(e) => up('auth', { passwordMinLength: Math.max(8, Number(e.target.value)) })} />{sw(s.auth.requireSymbols, (v) => up('auth', { requireSymbols: v }), 'Require a symbol')}</Stack></Field>
          <Field label="Lockout" hint="Failed attempts before a 15-minute lock"><TextField type="number" value={s.auth.lockoutAttempts} onChange={(e) => up('auth', { lockoutAttempts: Number(e.target.value) })} /></Field>
          <Field label="Multi-factor authentication">{sw(s.auth.mfaForAdmins, (v) => up('auth', { mfaForAdmins: v }), 'Require MFA for admins (OTP provider needed)')}</Field>
          <Field label="Single sign-on" hint="Requires OAuth client credentials in server environment"><Stack>{sw(s.auth.ssoGoogle, (v) => up('auth', { ssoGoogle: v }), 'Google Workspace')}{sw(s.auth.ssoMicrosoft, (v) => up('auth', { ssoMicrosoft: v }), 'Microsoft Entra ID')}</Stack></Field>
        </>)}
        {tab === 2 && (<>
          <Alert severity="info" sx={{ mb: 2 }}>API keys and passwords are never stored or shown here — set them as server environment variables (see .env.example).</Alert>
          <Field label="Email provider"><TextField select value={s.notifications.emailProvider} onChange={(e) => up('notifications', { emailProvider: e.target.value as PlatformSettings['notifications']['emailProvider'] })}>{['NONE', 'SMTP', 'SES', 'SENDGRID'].map((p) => <MenuItem key={p} value={p}>{p === 'NONE' ? 'Disabled' : p}</MenuItem>)}</TextField></Field>
          <Field label="From address"><TextField value={s.notifications.emailFrom} onChange={(e) => up('notifications', { emailFrom: e.target.value })} /></Field>
          <Field label="SMS provider"><TextField select value={s.notifications.smsProvider} onChange={(e) => up('notifications', { smsProvider: e.target.value as PlatformSettings['notifications']['smsProvider'] })}>{['NONE', 'TWILIO', 'MSG91', 'GUPSHUP'].map((p) => <MenuItem key={p} value={p}>{p === 'NONE' ? 'Disabled' : p}</MenuItem>)}</TextField></Field>
          <Field label="WhatsApp provider"><TextField select value={s.notifications.whatsappProvider} onChange={(e) => up('notifications', { whatsappProvider: e.target.value as PlatformSettings['notifications']['whatsappProvider'] })}>{['NONE', 'META_CLOUD', 'GUPSHUP'].map((p) => <MenuItem key={p} value={p}>{p === 'NONE' ? 'Disabled' : p.replace('_', ' ')}</MenuItem>)}</TextField></Field>
        </>)}
        {tab === 3 && (<>
          <Field label="Image storage" hint="Where visitor photos are stored"><TextField select value={s.storage.provider} onChange={(e) => up('storage', { provider: e.target.value as PlatformSettings['storage']['provider'] })}><MenuItem value="LOCAL">Local server disk (development)</MenuItem><MenuItem value="S3">Amazon S3</MenuItem><MenuItem value="CLOUDINARY">Cloudinary</MenuItem></TextField></Field>
          {s.storage.provider !== 'LOCAL' && <Field label="Bucket / folder"><TextField value={s.storage.bucket} onChange={(e) => up('storage', { bucket: e.target.value })} /></Field>}
          <Field label="Maximum photo size"><TextField type="number" value={s.storage.maxPhotoMb} onChange={(e) => up('storage', { maxPhotoMb: Math.min(10, Math.max(1, Number(e.target.value))) })} InputProps={{ endAdornment: <Typography variant="caption" color="text.secondary">MB</Typography> }} /></Field>
        </>)}
        {tab === 4 && (<>
          <Field label="Retention"><TextField select value={s.audit.retentionDays} onChange={(e) => up('audit', { retentionDays: Number(e.target.value) })}>{[180, 365, 730, 2555].map((d) => <MenuItem key={d} value={d}>{d >= 365 ? `${Math.round(d / 365)} years` : `${d} days`}</MenuItem>)}</TextField></Field>
          <Field label="Export">{sw(s.audit.exportEnabled, (v) => up('audit', { exportEnabled: v }), 'Allow admins to export audit logs')}</Field>
          <Field label="IP addresses" hint="Stored with every audit entry">{sw(s.audit.logIpAddresses, (v) => up('audit', { logIpAddresses: v }), 'Record client IP addresses')}</Field>
        </>)}
        {tab === 5 && (<>
          <Field label="Maintenance mode" hint="Shows the maintenance page to everyone except Super Admins">{sw(s.maintenanceMode, (v) => setS({ ...s, maintenanceMode: v }), 'Enable maintenance mode')}</Field>
          {s.maintenanceMode && <Alert severity="warning">Reception desks will not be able to check visitors in while maintenance mode is on.</Alert>}
        </>)}
        <Stack direction="row" justifyContent="flex-end" gap={2} sx={{ mt: 5 }}>
          <Button disabled={!dirty} onClick={() => setS(saved)}>Discard</Button>
          <Button variant="contained" startIcon={<Save size={15} />} disabled={!dirty || pending} onClick={() => run(() => dispatch(savePlatformSettings(s, TABS[tab].toLowerCase())), 'Platform settings saved')}>Save changes</Button>
        </Stack>
      </Panel>
    </>
  );
}
