import { Alert, Box, Button, Chip, Divider, FormControlLabel, MenuItem, Stack, Switch, Tab, Tabs, TextField, Typography, useMediaQuery, useTheme } from '@mui/material';
import { QrCode, Save } from 'lucide-react';
import { LobbyPosterDialog } from '@/features/self-service/LobbyPoster';
import { useEffect, useMemo, useState } from 'react';
import { visitorTypeLabel } from '@/app/config/labels';
import { useAppDispatch, useAppSelector } from '@/app/store';
import { selectOrgSettings } from '@/app/store/selectors';
import { PageHeader, Panel } from '@/components/common/Layout';
import { useAsyncAction, useCan, useSessionUser } from '@/hooks';
import { saveFacility, saveOrganization, saveSettings } from '@/services/actions';
import type { Facility, Organization, OrgSettings, VisitorType } from '@/types';
import { VisitorTicket } from '@/features/visitor-pass/VisitorTicket';
import { useVisitRows } from '@/features/visits/useVisitRows';

const SECTIONS = [
  { id: 'general', label: 'Organization' },
  { id: 'facility', label: 'Facility' },
  { id: 'visitor', label: 'Visitor policy' },
  { id: 'approval', label: 'Approval rules' },
  { id: 'checkin', label: 'Check-in rules' },
  { id: 'selfService', label: 'Self-registration' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'security', label: 'Security & privacy' },
  { id: 'branding', label: 'Branding & pass' },
] as const;
type SectionId = (typeof SECTIONS)[number]['id'];

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '260px minmax(0,1fr)' }, gap: { xs: 2, md: 6 }, py: 4, borderBottom: 1, borderColor: 'divider', '&:last-of-type': { borderBottom: 0 } }}>
      <Box>
        <Typography variant="body2" fontWeight={600}>{label}</Typography>
        {hint && <Typography variant="caption" color="text.secondary">{hint}</Typography>}
      </Box>
      <Box sx={{ maxWidth: 520 }}>{children}</Box>
    </Box>
  );
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return <FormControlLabel control={<Switch checked={checked} onChange={(e) => onChange(e.target.checked)} />} label={<Typography variant="body2">{label}</Typography>} />;
}

export default function SettingsPage() {
  const me = useSessionUser()!;
  const saved = useAppSelector(selectOrgSettings);
  const org = useAppSelector((s) => s.workspace.organizations.find((o) => o.id === me.organizationId));
  const facility = useAppSelector((s) => s.workspace.facilities.find((f) => f.id === me.facilityId));
  const canEdit = useCan('settings:edit');
  const dispatch = useAppDispatch();
  const { run, pending } = useAsyncAction();
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up('md'));
  const [section, setSection] = useState<SectionId>('general');
  const [poster, setPoster] = useState(false);
  const [s, setS] = useState<OrgSettings>(saved);
  const [o, setO] = useState<Organization | undefined>(org);
  const [f, setF] = useState<Facility | undefined>(facility);
  const sample = useVisitRows().find((r) => r.visit.status === 'APPROVED');

  useEffect(() => setS(saved), [saved]);
  useEffect(() => setO(org), [org]);
  useEffect(() => setF(facility), [facility]);

  const dirty = useMemo(() => JSON.stringify(s) !== JSON.stringify(saved) || JSON.stringify(o) !== JSON.stringify(org) || JSON.stringify(f) !== JSON.stringify(facility), [s, saved, o, org, f, facility]);
  const up = <K extends keyof OrgSettings>(k: K, patch: Partial<OrgSettings[K]>) => setS((x) => ({ ...x, [k]: { ...x[k], ...patch } }));

  const save = async () => {
    await run(async () => {
      if (o && JSON.stringify(o) !== JSON.stringify(org)) await dispatch(saveOrganization(o));
      if (f && JSON.stringify(f) !== JSON.stringify(facility)) await dispatch(saveFacility(f));
      if (JSON.stringify(s) !== JSON.stringify(saved)) await dispatch(saveSettings(me.organizationId!, s, section));
    }, 'Settings saved');
  };

  const body = (() => {
    switch (section) {
      case 'general':
        return o && (
          <>
            <Row label="Organization name"><TextField value={o.name} onChange={(e) => setO({ ...o, name: e.target.value })} disabled={!canEdit} /></Row>
            <Row label="Address"><TextField value={o.address} onChange={(e) => setO({ ...o, address: e.target.value })} disabled={!canEdit} multiline /></Row>
            <Row label="Contact"><Stack direction={{ xs: 'column', sm: 'row' }} gap={3}><TextField label="Email" value={o.contactEmail} onChange={(e) => setO({ ...o, contactEmail: e.target.value })} disabled={!canEdit} /><TextField label="Phone" value={o.contactPhone} onChange={(e) => setO({ ...o, contactPhone: e.target.value })} disabled={!canEdit} /></Stack></Row>
            <Row label="Time zone"><TextField select value={s.general.timezone} onChange={(e) => up('general', { timezone: e.target.value })} disabled={!canEdit}>{['Asia/Kolkata', 'Asia/Dubai', 'Asia/Singapore', 'Europe/London', 'America/New_York'].map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}</TextField></Row>
            <Row label="Date format"><TextField select value={s.general.dateFormat} onChange={(e) => up('general', { dateFormat: e.target.value })} disabled={!canEdit}>{['DD MMM YYYY', 'DD/MM/YYYY', 'YYYY-MM-DD', 'MM/DD/YYYY'].map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}</TextField></Row>
            <Row label="Language"><TextField select value={s.general.language} onChange={(e) => up('general', { language: e.target.value })} disabled={!canEdit}><MenuItem value="en-IN">English (India)</MenuItem><MenuItem value="en-GB">English (UK)</MenuItem><MenuItem value="hi-IN" disabled>हिन्दी — coming soon</MenuItem></TextField></Row>
          </>
        );
      case 'facility':
        return f && (
          <>
            <Row label="Facility name"><TextField value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} disabled={!canEdit} /></Row>
            <Row label="Address"><TextField value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} disabled={!canEdit} multiline /></Row>
            <Row label="Working hours" hint="Visits outside these hours need admin approval"><Stack direction="row" gap={3}><TextField type="time" label="Opens" value={f.workingHours.start} onChange={(e) => setF({ ...f, workingHours: { ...f.workingHours, start: e.target.value } })} InputLabelProps={{ shrink: true }} /><TextField type="time" label="Closes" value={f.workingHours.end} onChange={(e) => setF({ ...f, workingHours: { ...f.workingHours, end: e.target.value } })} InputLabelProps={{ shrink: true }} /><TextField label="Days" value={f.workingHours.days} onChange={(e) => setF({ ...f, workingHours: { ...f.workingHours, days: e.target.value } })} /></Stack></Row>
            <Row label="Reception phone"><TextField value={f.contactPhone} onChange={(e) => setF({ ...f, contactPhone: e.target.value })} /></Row>
          </>
        );
      case 'visitor':
        return (
          <>
            <Row label="Default visitor type"><TextField select value={s.visitor.defaultVisitorType} onChange={(e) => up('visitor', { defaultVisitorType: e.target.value as VisitorType })}>{Object.entries(visitorTypeLabel).map(([k, v]) => <MenuItem key={k} value={k}>{v}</MenuItem>)}</TextField></Row>
            <Row label="Mandatory fields"><Stack><Toggle checked={s.visitor.photoRequired} onChange={(v) => up('visitor', { photoRequired: v })} label="Visitor photograph is required" /><Toggle checked={s.visitor.emailRequired} onChange={(v) => up('visitor', { emailRequired: v })} label="Email address is required" /></Stack></Row>
            <Row label="Identity documents" hint="Only collect IDs when your organization genuinely needs them."><TextField select value={s.visitor.idDocumentCollection} onChange={(e) => up('visitor', { idDocumentCollection: e.target.value as OrgSettings['visitor']['idDocumentCollection'] })}><MenuItem value="OFF">Do not collect</MenuItem><MenuItem value="OPTIONAL">Optional</MenuItem><MenuItem value="REQUIRED">Required</MenuItem></TextField></Row>
            <Row label="Maximum visit duration"><TextField type="number" value={s.visitor.maxVisitHours} onChange={(e) => up('visitor', { maxVisitHours: Math.max(1, Math.min(24, Number(e.target.value))) })} InputProps={{ endAdornment: <Typography variant="caption" color="text.secondary">hours</Typography> }} /></Row>
            <Row label="Privacy notice" hint="Shown to every visitor before registration"><TextField multiline minRows={3} value={s.visitor.consentText} onChange={(e) => up('visitor', { consentText: e.target.value })} /></Row>
          </>
        );
      case 'approval':
        return (
          <>
            <Row label="Approval requirement"><TextField select value={s.approval.mode} onChange={(e) => up('approval', { mode: e.target.value as OrgSettings['approval']['mode'] })}><MenuItem value="ALL">Every visit needs approval</MenuItem><MenuItem value="POLICY">Based on rules below</MenuItem><MenuItem value="NONE">No approval needed</MenuItem></TextField></Row>
            <Row label="Auto-approve visitor types" hint="These types are cleared without a host decision">
              <Stack direction="row" gap={1.5} flexWrap="wrap">
                {(Object.keys(visitorTypeLabel) as VisitorType[]).map((t) => {
                  const on = s.approval.autoApproveTypes.includes(t);
                  return <Chip key={t} label={visitorTypeLabel[t]} color={on ? 'primary' : 'default'} variant={on ? 'filled' : 'outlined'} disabled={s.approval.mode !== 'POLICY'} onClick={() => up('approval', { autoApproveTypes: on ? s.approval.autoApproveTypes.filter((x) => x !== t) : [...s.approval.autoApproveTypes, t] })} />;
                })}
              </Stack>
            </Row>
            <Row label="Approvers"><Stack><Toggle checked={s.approval.hostSelfApprove} onChange={(v) => up('approval', { hostSelfApprove: v })} label="Visits registered by the host are pre-approved" /><Toggle checked={s.approval.adminCanApprove} onChange={(v) => up('approval', { adminCanApprove: v })} label="Admins can approve on behalf of hosts" /></Stack></Row>
            <Row label="Escalation" hint="Highlight requests waiting longer than this"><TextField type="number" value={s.approval.escalateAfterMinutes} onChange={(e) => up('approval', { escalateAfterMinutes: Number(e.target.value) })} InputProps={{ endAdornment: <Typography variant="caption" color="text.secondary">minutes</Typography> }} /></Row>
          </>
        );
      case 'checkin':
        return (
          <>
            <Row label="Early arrival window"><TextField type="number" value={s.checkin.earlyArrivalMinutes} onChange={(e) => up('checkin', { earlyArrivalMinutes: Number(e.target.value) })} InputProps={{ endAdornment: <Typography variant="caption" color="text.secondary">minutes</Typography> }} /></Row>
            <Row label="Automatic check-out" hint="Visitors still checked in are closed out at this hour"><TextField type="number" value={s.checkin.autoCheckoutHour} onChange={(e) => up('checkin', { autoCheckoutHour: Math.max(0, Math.min(23, Number(e.target.value))) })} InputProps={{ endAdornment: <Typography variant="caption" color="text.secondary">:00</Typography> }} /></Row>
            <Row label="Identity verification"><Toggle checked={s.checkin.requirePhotoAtCheckin} onChange={(v) => up('checkin', { requirePhotoAtCheckin: v })} label="Require a photo before check-in" /></Row>
          </>
        );
      case 'selfService':
        return (
          <>
            <Row label="Walk-in self-registration" hint="Visitors scan a QR code at the gate or use a lobby tablet to register themselves.">
              <Stack>
                <Toggle checked={s.selfService.enabled} onChange={(v) => up('selfService', { enabled: v })} label="Allow visitors to register themselves" />
                <Toggle checked={s.selfService.allowUnknownHost} onChange={(v) => up('selfService', { allowUnknownHost: v })} label="Allow “I don't know who I'm meeting” (routes to the department head or reception)" />
              </Stack>
            </Row>
            <Row label="Entrance kiosk" hint="What visitors can do on their own at the entrance tablet">
              <Stack>
                <Toggle checked={s.selfService.selfCheckIn} onChange={(v) => up('selfService', { selfCheckIn: v })} label="Visitors with an invitation or approved pass can check themselves in" />
                <Toggle checked={s.selfService.selfCheckOut} onChange={(v) => up('selfService', { selfCheckOut: v })} label="Visitors can sign themselves out (“I'm leaving”)" />
              </Stack>
            </Row>
            <Row label="Admission" hint="How new walk-ins are let in">
              <Stack gap={2}>
                <Toggle checked={s.selfService.admitWithoutApproval} onChange={(v) => up('selfService', { admitWithoutApproval: v })} label="Visitor-book mode: admit walk-ins immediately and notify the host" />
                {s.selfService.admitWithoutApproval ? (
                  <Alert severity="warning" sx={{ py: 0 }}>Like a paper visitor book, anyone who registers is signed in straight away. Use only where a guard or receptionist can see the entrance.</Alert>
                ) : (
                  <Alert severity="info" sx={{ py: 0 }}>New walk-ins wait for host approval. Their pass stays provisional until then.</Alert>
                )}
              </Stack>
            </Row>
            <Row label="Welcome message"><TextField value={s.selfService.welcomeMessage} onChange={(e) => up('selfService', { welcomeMessage: e.target.value.slice(0, 200) })} multiline /></Row>
            <Row label="Lobby QR & kiosk" hint="Print the poster for your gate or open kiosk mode on a lobby tablet.">
              <Button variant="outlined" startIcon={<QrCode size={15} />} onClick={() => setPoster(true)} disabled={!saved.selfService.enabled}>Show QR poster & kiosk</Button>
              {!saved.selfService.enabled && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>Enable and save first.</Typography>}
            </Row>
          </>
        );
      case 'notifications':
        return (
          <>
            <Row label="Channels" hint="Email, SMS and WhatsApp send through the providers configured by your platform admin.">
              <Stack>
                <Toggle checked={s.notifications.inApp} onChange={(v) => up('notifications', { inApp: v })} label="In-app notifications" />
                <Toggle checked={s.notifications.email} onChange={(v) => up('notifications', { email: v })} label="Email" />
                <Toggle checked={s.notifications.sms} onChange={(v) => up('notifications', { sms: v })} label="SMS" />
                <Toggle checked={s.notifications.whatsapp} onChange={(v) => up('notifications', { whatsapp: v })} label="WhatsApp (requires Business API)" />
              </Stack>
            </Row>
            <Row label="Host alerts"><Toggle checked={s.notifications.notifyHostOnCheckout} onChange={(v) => up('notifications', { notifyHostOnCheckout: v })} label="Notify host when their visitor checks out" /></Row>
          </>
        );
      case 'security':
        return (
          <>
            <Row label="Session timeout"><TextField select value={s.security.sessionMinutes} onChange={(e) => up('security', { sessionMinutes: Number(e.target.value) })}>{[15, 30, 60, 240, 480].map((m) => <MenuItem key={m} value={m}>{m < 60 ? `${m} minutes` : `${m / 60} hours`}</MenuItem>)}</TextField></Row>
            <Row label="Password policy"><TextField type="number" label="Minimum length" value={s.security.passwordMinLength} onChange={(e) => up('security', { passwordMinLength: Math.max(8, Number(e.target.value)) })} /></Row>
            <Row label="Multi-factor authentication" hint="Requires an OTP provider"><Toggle checked={s.security.mfaReady} onChange={(v) => up('security', { mfaReady: v })} label="Enforce MFA for admins" /></Row>
            <Row label="Visitor data retention" hint="Personal data and photos are deleted after this period"><TextField select value={s.security.visitorRetentionDays} onChange={(e) => up('security', { visitorRetentionDays: Number(e.target.value) })}>{[30, 90, 180, 365].map((d) => <MenuItem key={d} value={d}>{d} days</MenuItem>)}</TextField></Row>
            <Row label="Audit log retention"><TextField select value={s.security.auditRetentionDays} onChange={(e) => up('security', { auditRetentionDays: Number(e.target.value) })}>{[180, 365, 730, 2555].map((d) => <MenuItem key={d} value={d}>{d >= 365 ? `${Math.round(d / 365)} year${d >= 730 ? 's' : ''}` : `${d} days`}</MenuItem>)}</TextField></Row>
          </>
        );
      case 'branding':
        return (
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', xl: 'minmax(0,1fr) 400px' }, gap: 6 }}>
            <Box>
              <Row label="Application name"><TextField value={s.branding.appName} onChange={(e) => up('branding', { appName: e.target.value })} /></Row>
              <Row label="Primary colour"><Stack direction="row" gap={2} alignItems="center"><Box component="input" type="color" value={s.branding.primaryColor} onChange={(e: React.ChangeEvent<HTMLInputElement>) => up('branding', { primaryColor: e.target.value })} sx={{ width: 44, height: 36, border: 0, p: 0, bgcolor: 'transparent', cursor: 'pointer' }} /><TextField value={s.branding.primaryColor} onChange={(e) => up('branding', { primaryColor: e.target.value })} sx={{ maxWidth: 140 }} /></Stack></Row>
              <Row label="Pass footer" hint="Printed on every visitor pass"><TextField multiline minRows={2} value={s.branding.passFooter} onChange={(e) => up('branding', { passFooter: e.target.value.slice(0, 120) })} helperText={`${s.branding.passFooter.length}/120`} /></Row>
              <Row label="QR code" hint="Pass QR codes contain only an opaque token — never personal data."><Alert severity="success" sx={{ py: 0 }}>Secure tokens enabled</Alert></Row>
            </Box>
            {sample && (
              <Box>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 3 }}>Live pass preview</Typography>
                <VisitorTicket data={{ visit: sample.visit, visitor: sample.visitor, host: sample.host, department: sample.department, facility: sample.facility, organization: o }} footer={s.branding.passFooter} />
              </Box>
            )}
          </Box>
        );
    }
  })();

  return (
    <>
      <PageHeader title="Settings" description="Policies and configuration for your organization." />
      <LobbyPosterDialog open={poster} onClose={() => setPoster(false)} />
      {!canEdit && <Alert severity="info" sx={{ mb: 5 }}>You can view settings but not change them.</Alert>}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '200px minmax(0,1fr)' }, gap: 6, alignItems: 'start' }}>
        {desktop ? (
          <Stack component="nav" aria-label="Settings sections" gap={0.5} sx={{ position: 'sticky', top: 84 }}>
            {SECTIONS.map((x) => (
              <Box key={x.id} component="button" onClick={() => setSection(x.id)} aria-current={section === x.id} sx={{ all: 'unset', cursor: 'pointer', px: 3, py: 2, borderRadius: '8px', fontSize: 14, fontWeight: section === x.id ? 600 : 500, color: section === x.id ? 'text.primary' : 'text.secondary', bgcolor: section === x.id ? 'background.paper' : 'transparent', boxShadow: section === x.id ? (t) => `inset 0 0 0 1px ${t.palette.divider}` : 'none', '&:hover': { color: 'text.primary' }, '&:focus-visible': { outline: 2, outlineColor: 'primary.main' } }}>
                {x.label}
              </Box>
            ))}
          </Stack>
        ) : (
          <Tabs value={section} onChange={(_, v) => setSection(v)} variant="scrollable">
            {SECTIONS.map((x) => <Tab key={x.id} value={x.id} label={x.label} />)}
          </Tabs>
        )}
        <Panel title={SECTIONS.find((x) => x.id === section)!.label}>
          <Box component="fieldset" disabled={!canEdit} sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}>{body}</Box>
          {canEdit && (
            <>
              <Divider sx={{ mt: 2, mb: 4 }} />
              <Stack direction="row" gap={2} justifyContent="flex-end" alignItems="center">
                {dirty && <Typography variant="caption" color="text.secondary" sx={{ mr: 'auto' }}>Unsaved changes</Typography>}
                <Button disabled={!dirty} onClick={() => { setS(saved); setO(org); setF(facility); }}>Discard</Button>
                <Button variant="contained" startIcon={<Save size={15} />} disabled={!dirty || pending} onClick={save}>Save changes</Button>
              </Stack>
            </>
          )}
        </Panel>
      </Box>
    </>
  );
}
