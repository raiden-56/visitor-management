import { Alert, Autocomplete, Box, Button, Dialog, DialogContent, MenuItem, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { motion } from 'framer-motion';
import { Check, Copy, Link2, Mail, MessageCircle, MessageSquareText, Send, Ticket } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { purposeLabel, visitorTypeLabel } from '@/app/config/labels';
import { useAppDispatch, useAppSelector } from '@/app/store';
import { selectOrgDepartments, selectOrgSettings, selectOrgUsers, selectOrgVisitors } from '@/app/store/selectors';
import { VisitorAvatar } from '@/components/common/Avatars';
import { PageHeader, Panel } from '@/components/common/Layout';
import { useAsyncAction, useSessionUser, useToast } from '@/hooks';
import { registerVisit } from '@/services/actions';
import type { Visit, Visitor, VisitPurpose, VisitorType } from '@/types';
import { decideInitialStatus } from '@/features/visits/domain';
import { passUrl } from '@/features/visitor-pass/usePassData';
import { palette, font } from '@/theme/tokens';
import dayjs from 'dayjs';

type Channel = NonNullable<Visit['invitationChannel']>;

const CHANNELS: { id: Channel; label: string; icon: typeof Mail }[] = [
  { id: 'EMAIL', label: 'Email', icon: Mail },
  { id: 'SMS', label: 'SMS', icon: MessageSquareText },
  { id: 'WHATSAPP', label: 'WhatsApp', icon: MessageCircle },
  { id: 'LINK', label: 'Copy link', icon: Link2 },
];

export function buildInvitationText(p: { org: string; host: string; address: string; when: string; url: string; pending: boolean; visitor: string }) {
  return [
    `Hello ${p.visitor},`,
    ``,
    `${p.host} has invited you to visit ${p.org}.`,
    `When: ${p.when}`,
    `Where: ${p.address}`,
    ``,
    p.pending ? `Your visit is awaiting approval. Your pass will activate once approved:` : `Your visitor pass (show the QR code at reception):`,
    p.url,
    ``,
    `Please carry a photo ID and arrive 10 minutes early. Reception will notify your host on arrival.`,
  ].join('\n');
}

function openChannel(channel: Channel, text: string, visitor: { phone: string; email?: string }, subject: string) {
  const phone = visitor.phone.replace(/[^\d+]/g, '');
  if (channel === 'EMAIL') window.location.href = `mailto:${visitor.email ?? ''}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
  if (channel === 'SMS') window.location.href = `sms:${phone}?&body=${encodeURIComponent(text)}`;
  if (channel === 'WHATSAPP') window.open(`https://wa.me/${phone.replace('+', '')}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
}

export default function InviteVisitorPage() {
  const user = useSessionUser()!;
  const location = useLocation();
  const preset = (location.state as { visitorId?: string } | null)?.visitorId;
  const visitors = useAppSelector(selectOrgVisitors);
  const users = useAppSelector(selectOrgUsers);
  const departments = useAppSelector(selectOrgDepartments);
  const settings = useAppSelector(selectOrgSettings);
  const org = useAppSelector((s) => s.workspace.organizations.find((o) => o.id === user.organizationId));
  const facility = useAppSelector((s) => s.workspace.facilities.find((f) => f.id === user.facilityId));
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const toast = useToast();
  const { run, pending } = useAsyncAction();
  const me = users.find((u) => u.id === user.id);
  const tomorrow = dayjs().add(1, 'day').hour(11).minute(0);

  const [existing, setExisting] = useState<Visitor | null>(visitors.find((v) => v.id === preset) ?? null);
  const [first, setFirst] = useState('');
  const [last, setLast] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [type, setType] = useState<VisitorType>('GUEST');
  const [date, setDate] = useState(tomorrow.format('YYYY-MM-DD'));
  const [time, setTime] = useState(tomorrow.format('HH:mm'));
  const [hours, setHours] = useState(1);
  const [purpose, setPurpose] = useState<VisitPurpose>('MEETING');
  const [hostId, setHostId] = useState(user.baseRole === 'USER' ? user.id : me?.id ?? '');
  const [notes, setNotes] = useState('');
  const [channel, setChannel] = useState<Channel>('EMAIL');
  const [touched, setTouched] = useState(false);
  const [sent, setSent] = useState<{ visit: Visit; visitor: Visitor; text: string } | null>(null);

  const host = users.find((u) => u.id === hostId);
  const hosts = users.filter((u) => u.status === 'ACTIVE' && u.role !== 'SUPER_ADMIN');
  const v = existing ?? { firstName: first, lastName: last, phone, email, visitorType: type };
  const start = new Date(`${date}T${time}`);
  const errors = {
    first: !existing && !first.trim() ? 'Required' : '',
    last: !existing && !last.trim() ? 'Required' : '',
    phone: !existing && !/^\+?\d[\d\s-]{7,15}\d$/.test(phone.trim()) ? 'Enter a valid mobile number' : '',
    email: channel === 'EMAIL' && !(existing?.email || /^\S+@\S+\.\S+$/.test(email)) ? 'Email is needed to send by email' : '',
    when: Number.isNaN(start.getTime()) || start.getTime() < Date.now() - 15 * 60_000 ? 'Choose a future date and time' : '',
    host: !hostId ? 'Select a host' : '',
  };
  const valid = !Object.values(errors).some(Boolean);
  const decision = decideInitialStatus(settings, { visitorType: existing?.visitorType ?? type, createdBy: user.id, hostUserId: hostId, isInvitation: true });

  const previewText = useMemo(
    () =>
      buildInvitationText({
        org: org?.name ?? 'our office',
        host: host ? `${host.firstName} ${host.lastName}` : 'Your host',
        address: facility?.address ?? '',
        when: Number.isNaN(start.getTime()) ? '—' : `${dayjs(start).format('dddd, DD MMM YYYY')} at ${dayjs(start).format('h:mm A')}`,
        url: `${window.location.origin}/pass/•••`,
        pending: decision.status === 'PENDING_APPROVAL',
        visitor: v.firstName || 'there',
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [org, host, facility, date, time, decision.status, v.firstName],
  );

  const send = async () => {
    setTouched(true);
    if (!valid) return;
    const res = await run(() =>
      dispatch(
        registerVisit({
          existingVisitorId: existing?.id,
          isInvitation: true,
          channel,
          visitor: existing
            ? { ...existing }
            : { firstName: first.trim(), lastName: last.trim(), gender: 'UNDISCLOSED', phone: phone.trim(), email: email.trim() || undefined, company: company.trim() || undefined, visitorType: type, country: 'India' },
          visit: { hostUserId: hostId, departmentId: host?.departmentId ?? departments[0]?.id ?? '', purpose, expectedStart: start.toISOString(), expectedEnd: new Date(start.getTime() + hours * 3_600_000).toISOString(), groupSize: 1, notes: notes || undefined },
        }),
      ),
    );
    if (!res) return;
    const text = buildInvitationText({
      org: org?.name ?? 'our office',
      host: host ? `${host.firstName} ${host.lastName}` : 'Your host',
      address: facility?.address ?? '',
      when: `${dayjs(start).format('dddd, DD MMM YYYY')} at ${dayjs(start).format('h:mm A')}`,
      url: passUrl(res.visit.passToken),
      pending: res.visit.status === 'PENDING_APPROVAL',
      visitor: res.visitor.firstName,
    });
    if (channel === 'LINK') {
      await navigator.clipboard?.writeText(text).catch(() => undefined);
      toast('Invitation copied to clipboard', 'success');
    } else openChannel(channel, text, res.visitor, `Your visit to ${org?.name ?? 'our office'}`);
    setSent({ visit: res.visit, visitor: res.visitor, text });
  };

  const err = (k: keyof typeof errors) => (touched ? errors[k] : '');

  return (
    <>
      <PageHeader title="Invite visitor" description="Send a pre-registered invitation with a QR pass. Visitors skip the paperwork at reception." crumbs={[{ label: 'Invitations', to: '/app/invitations' }, { label: 'New' }]} />
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: 'minmax(0,1fr) 400px' }, gap: 5, alignItems: 'start' }}>
        <Stack gap={5}>
          <Panel title="Visitor">
            <Autocomplete
              options={visitors.filter((x) => !x.archived)}
              value={existing}
              onChange={(_, val) => setExisting(val)}
              getOptionLabel={(o) => `${o.firstName} ${o.lastName}`}
              renderOption={(props, o) => (
                <Box component="li" {...props} key={o.id} sx={{ display: 'flex', gap: 2 }}>
                  <VisitorAvatar visitor={o} size={26} />
                  <Box><Typography variant="body2">{o.firstName} {o.lastName}</Typography><Typography variant="caption" color="text.secondary">{o.company ?? visitorTypeLabel[o.visitorType]} · {o.phone}</Typography></Box>
                </Box>
              )}
              renderInput={(p) => <TextField {...p} label="Find a returning visitor" placeholder="Search by name or phone" />}
              filterOptions={(opts, s) => opts.filter((o) => `${o.firstName} ${o.lastName} ${o.phone} ${o.company ?? ''}`.toLowerCase().includes(s.inputValue.toLowerCase())).slice(0, 8)}
            />
            {!existing && (
              <>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', my: 4 }}>or invite someone new</Typography>
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 4 }}>
                  <TextField label="First name *" value={first} onChange={(e) => setFirst(e.target.value)} error={!!err('first')} helperText={err('first') || ' '} />
                  <TextField label="Last name *" value={last} onChange={(e) => setLast(e.target.value)} error={!!err('last')} helperText={err('last') || ' '} />
                  <TextField label="Mobile *" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} error={!!err('phone')} helperText={err('phone') || ' '} placeholder="+91 98220 41873" />
                  <TextField label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={!!err('email')} helperText={err('email') || ' '} />
                  <TextField label="Company" value={company} onChange={(e) => setCompany(e.target.value)} />
                  <TextField select label="Visitor type" value={type} onChange={(e) => setType(e.target.value as VisitorType)}>
                    {Object.entries(visitorTypeLabel).map(([k, l]) => <MenuItem key={k} value={k}>{l}</MenuItem>)}
                  </TextField>
                </Box>
              </>
            )}
            {existing && err('email') && <Alert severity="warning" sx={{ mt: 4 }}>{err('email')}</Alert>}
          </Panel>

          <Panel title="Visit">
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr 1fr' }, gap: 4 }}>
              <TextField type="date" label="Date *" value={date} onChange={(e) => setDate(e.target.value)} InputLabelProps={{ shrink: true }} error={!!err('when')} helperText={err('when') || ' '} />
              <TextField type="time" label="Time *" value={time} onChange={(e) => setTime(e.target.value)} InputLabelProps={{ shrink: true }} />
              <TextField select label="Duration" value={hours} onChange={(e) => setHours(Number(e.target.value))}>
                {[0.5, 1, 1.5, 2, 3, 4, 6, 8].filter((h) => h <= settings.visitor.maxVisitHours).map((h) => <MenuItem key={h} value={h}>{h < 1 ? '30 min' : `${h} h`}</MenuItem>)}
              </TextField>
              <TextField select label="Purpose" value={purpose} onChange={(e) => setPurpose(e.target.value as VisitPurpose)}>
                {Object.entries(purposeLabel).map(([k, l]) => <MenuItem key={k} value={k}>{l}</MenuItem>)}
              </TextField>
              <TextField select label="Host *" value={hostId} onChange={(e) => setHostId(e.target.value)} sx={{ gridColumn: { sm: 'span 2' } }} error={!!err('host')} helperText={err('host') || ' '}>
                {hosts.map((h) => <MenuItem key={h.id} value={h.id}>{h.firstName} {h.lastName}</MenuItem>)}
              </TextField>
              <TextField label="Note for the visitor" value={notes} onChange={(e) => setNotes(e.target.value)} multiline minRows={2} sx={{ gridColumn: { sm: 'span 3' } }} />
            </Box>
          </Panel>
        </Stack>

        <Stack gap={5} sx={{ position: { lg: 'sticky' }, top: { lg: 84 } }}>
          <Panel title="Send via">
            <ToggleButtonGroup exclusive value={channel} onChange={(_, c) => c && setChannel(c)} sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', '& .MuiToggleButton-root': { flexDirection: 'column', gap: 1, py: 2, textTransform: 'none', fontSize: 12, border: '1px solid', borderColor: 'divider', borderRadius: '10px !important', m: 0.5 } }}>
              {CHANNELS.map((c) => (
                <ToggleButton key={c.id} value={c.id}><c.icon size={17} />{c.label}</ToggleButton>
              ))}
            </ToggleButtonGroup>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 3 }}>
              {channel === 'LINK' ? 'The invitation text and pass link are copied for you to paste anywhere.' : `Opens your ${channel === 'EMAIL' ? 'email app' : channel === 'SMS' ? 'messaging app' : 'WhatsApp'} with the invitation ready to send. Organization-wide providers can be connected in Settings → Notifications.`}
            </Typography>
          </Panel>
          <Box sx={{ borderRadius: '14px', overflow: 'hidden', border: 1, borderColor: 'divider' }}>
            <Box sx={{ bgcolor: palette.deepGreen, color: '#F7F7F3', px: 5, py: 3 }}>
              <Typography sx={{ fontFamily: font.mono, fontSize: 11, letterSpacing: '.1em', textTransform: 'uppercase', color: palette.lime }}>Invitation preview</Typography>
              <Typography sx={{ fontWeight: 650, mt: 0.5, color: '#fff' }}>{org?.name}</Typography>
            </Box>
            <Box sx={{ bgcolor: palette.cream, color: palette.graphite, p: 5, display: 'flex', gap: 4 }}>
              <Typography component="pre" sx={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: 12.5, lineHeight: 1.55, m: 0, flex: 1 }}>{previewText}</Typography>
              <Box sx={{ flexShrink: 0, opacity: decision.status === 'PENDING_APPROVAL' ? 0.3 : 1, filter: decision.status === 'PENDING_APPROVAL' ? 'blur(2px)' : undefined }}>
                <QRCodeSVG value={`${window.location.origin}/pass/preview`} size={72} bgColor={palette.cream} fgColor={palette.graphite} />
              </Box>
            </Box>
          </Box>
          {decision.status === 'PENDING_APPROVAL' && <Alert severity="warning">This invitation needs host approval. The visitor receives a provisional pass that activates once approved.</Alert>}
          <Button size="large" variant="contained" startIcon={<Send size={16} />} onClick={send} disabled={pending}>
            {pending ? 'Sending…' : channel === 'LINK' ? 'Create & copy invitation' : 'Create & send invitation'}
          </Button>
        </Stack>
      </Box>

      <Dialog open={!!sent} onClose={() => navigate('/app/invitations')} maxWidth="xs" fullWidth>
        {sent && (
          <DialogContent sx={{ textAlign: 'center', py: 8 }}>
            <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 20 }}>
              <Box sx={{ width: 56, height: 56, borderRadius: '50%', bgcolor: palette.deepGreen, color: palette.lime, display: 'grid', placeItems: 'center', mx: 'auto' }}><Check size={26} strokeWidth={3} /></Box>
            </motion.div>
            <Typography variant="h5" sx={{ mt: 4 }}>Invitation created</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>{sent.visitor.firstName} {sent.visitor.lastName} · {dayjs(sent.visit.expectedStart).format('ddd DD MMM, h:mm A')}</Typography>
            <Stack gap={2} sx={{ mt: 6 }}>
              <Button variant="outlined" startIcon={<Copy size={15} />} onClick={() => navigator.clipboard?.writeText(passUrl(sent.visit.passToken)).then(() => toast('Pass link copied', 'info'))}>Copy pass link</Button>
              <Button variant="contained" startIcon={<Ticket size={15} />} onClick={() => navigate(`/app/visits/${sent.visit.id}/pass`, { state: { fresh: true } })}>View pass</Button>
              <Button onClick={() => navigate('/app/invitations')}>Done</Button>
            </Stack>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
