import { zodResolver } from '@hookform/resolvers/zod';
import { Alert, Box, Button, Divider, Stack, Step, StepButton, Stepper, ToggleButton, ToggleButtonGroup, Typography, useMediaQuery, useTheme, LinearProgress } from '@mui/material';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, ListChecks, Save, ShieldCheck, Zap } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { genderLabel, idDocLabel, purposeLabel, visitorTypeLabel } from '@/app/config/labels';
import { useAppDispatch, useAppSelector } from '@/app/store';
import { selectOrgDepartments, selectOrgSettings, selectOrgUsers, selectOrgVisitors } from '@/app/store/selectors';
import { DetailList, PageHeader, Panel } from '@/components/common/Layout';
import { PhotoCapture } from '@/components/visitor/PhotoCapture';
import { useSessionUser, useToast, useOnline, useIsDemo } from '@/hooks';
import { registerVisit } from '@/services/actions';
import type { Visitor } from '@/types';
import { decideInitialStatus } from '@/features/visits/domain';
import { fmtDay } from '@/utils/format';
import { buildVisitorSchema, STEP_FIELDS, type VisitorFormValues } from './form/schema';
import { ConsentField, DetailsSection, PersonalSection, SectionTitle, VisitSection } from './form/Sections';

const STEPS = ['Personal information', 'Visitor details', 'Visit information', 'Photograph', 'Review & submit'];
const DRAFT_KEY = 'gateflow.registerDraft';

function nextSlot() {
  const d = new Date(Date.now() + 30 * 60_000);
  d.setMinutes(d.getMinutes() < 30 ? 30 : 60, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return { date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, time: `${pad(d.getHours())}:${pad(d.getMinutes())}` };
}

function draftStore(demo: boolean): Storage | null {
  try {
    return demo ? sessionStorage : localStorage;
  } catch {
    return null;
  }
}

export default function RegisterVisitorPage() {
  const user = useSessionUser()!;
  const settings = useAppSelector(selectOrgSettings);
  const users = useAppSelector(selectOrgUsers);
  const departments = useAppSelector(selectOrgDepartments);
  const visitors = useAppSelector(selectOrgVisitors);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const toast = useToast();
  const online = useOnline();
  const demo = useIsDemo();
  const theme = useTheme();
  const mobile = useMediaQuery(theme.breakpoints.down('md'));
  const [mode, setMode] = useState<'guided' | 'quick'>('guided');
  const [step, setStep] = useState(0);
  const [existing, setExisting] = useState<Visitor | null>(null);
  const [photoBlob, setPhotoBlob] = useState<Blob | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [hasDraft, setHasDraft] = useState(false);

  const hosts = useMemo(() => users.filter((u) => u.status === 'ACTIVE' && u.role !== 'SUPER_ADMIN'), [users]);
  const schema = useMemo(() => buildVisitorSchema(settings, { requirePhoto: settings.visitor.photoRequired }), [settings]);
  const slot = nextSlot();
  const me = users.find((u) => u.id === user.id);

  const defaults: Partial<VisitorFormValues> = {
    firstName: '', lastName: '', phone: '', email: '', company: '', designation: '', address: '', city: '', state: '', country: 'India',
    groupSize: 1, idDocType: 'NONE', idDocNumber: '', vehicleNumber: '', emergencyContact: '', notes: '', photoUrl: '',
    visitorType: settings.visitor.defaultVisitorType, purpose: 'MEETING', date: slot.date, time: slot.time, durationHours: 1,
    hostUserId: user.baseRole === 'USER' ? user.id : '', departmentId: user.baseRole === 'USER' ? me?.departmentId ?? '' : '',
  };

  const f = useForm<VisitorFormValues>({ resolver: zodResolver(schema), defaultValues: defaults as VisitorFormValues, mode: 'onTouched' });
  const values = useWatch({ control: f.control });

  // Draft detection
  useEffect(() => {
    setHasDraft(!!draftStore(demo)?.getItem(DRAFT_KEY));
  }, [demo]);

  const saveDraft = () => {
    const { photoUrl: _p, consent: _c, ...rest } = f.getValues();
    draftStore(demo)?.setItem(DRAFT_KEY, JSON.stringify(rest));
    setHasDraft(true);
    toast('Draft saved — you can resume it later', 'info');
  };
  const restoreDraft = () => {
    const raw = draftStore(demo)?.getItem(DRAFT_KEY);
    if (!raw) return;
    f.reset({ ...defaults, ...JSON.parse(raw) } as VisitorFormValues);
    setHasDraft(false);
    toast('Draft restored', 'info');
  };
  const discardDraft = () => {
    draftStore(demo)?.removeItem(DRAFT_KEY);
    setHasDraft(false);
  };

  // Returning-visitor match on phone
  const digits = (values.phone ?? '').replace(/\D/g, '');
  const match = digits.length >= 10 && !existing ? visitors.find((v) => v.phone.replace(/\D/g, '').endsWith(digits.slice(-10))) : undefined;
  const useMatch = (v: Visitor) => {
    setExisting(v);
    f.reset({ ...f.getValues(), firstName: v.firstName, lastName: v.lastName, gender: v.gender, phone: v.phone, email: v.email ?? '', company: v.company ?? '', designation: v.designation ?? '', visitorType: v.visitorType, address: v.address ?? '', city: v.city ?? '', state: v.state ?? '', country: v.country ?? 'India', photoUrl: v.photoUrl ?? '', vehicleNumber: v.vehicleNumber ?? '' });
    toast('Returning visitor details filled in', 'info');
  };

  const decision = decideInitialStatus(settings, { visitorType: values.visitorType ?? 'GUEST', createdBy: user.id, hostUserId: values.hostUserId ?? '', isInvitation: false });
  const host = users.find((u) => u.id === values.hostUserId);

  const next = async () => {
    const ok = await f.trigger(STEP_FIELDS[step]);
    if (ok) setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  const submit = f.handleSubmit(
    async (d) => {
      if (!demo && !online) {
        toast('You are offline. Registration needs a connection so it is not duplicated.', 'error');
        return;
      }
      setSubmitting(true);
      try {
        const start = new Date(`${d.date}T${d.time}`);
        const end = new Date(start.getTime() + d.durationHours * 3_600_000);
        const res = await dispatch(
          registerVisit({
            existingVisitorId: existing?.id,
            photoBlob,
            visitor: {
              firstName: d.firstName, lastName: d.lastName, gender: d.gender, phone: d.phone, email: d.email || undefined, company: d.company || undefined,
              designation: d.designation || undefined, address: d.address || undefined, city: d.city || undefined, state: d.state || undefined, country: d.country || undefined,
              photoUrl: d.photoUrl || undefined, visitorType: d.visitorType, idDocType: d.idDocType, idDocLast4: d.idDocNumber ? d.idDocNumber.slice(-4) : undefined,
              vehicleNumber: d.vehicleNumber || undefined, emergencyContact: d.emergencyContact || undefined,
            },
            visit: { hostUserId: d.hostUserId, departmentId: d.departmentId, purpose: d.purpose, expectedStart: start.toISOString(), expectedEnd: end.toISOString(), groupSize: d.groupSize, notes: d.notes || undefined },
          }),
        );
        discardDraft();
        navigate(`/app/visits/${res.visit.id}/pass`, { state: { fresh: true, reason: res.reason } });
      } catch (e) {
        toast(e instanceof Error ? e.message : 'Registration failed', 'error');
        setSubmitting(false);
      }
    },
    (errs) => {
      const firstStep = STEP_FIELDS.findIndex((fields) => fields.some((k) => k in errs));
      if (mode === 'guided' && firstStep >= 0) setStep(firstStep);
      toast('Please fix the highlighted fields', 'error');
    },
  );

  const photo = (
    <PhotoCapture
      value={values.photoUrl || undefined}
      required={settings.visitor.photoRequired}
      error={f.formState.errors.photoUrl?.message}
      onChange={(url, blob) => {
        f.setValue('photoUrl', url ?? '', { shouldValidate: true, shouldDirty: true });
        setPhotoBlob(blob);
      }}
    />
  );

  const review = (
    <Stack gap={6}>
      <Stack direction="row" gap={4} alignItems="center">
        {values.photoUrl ? <Box component="img" src={values.photoUrl} alt="" sx={{ width: 72, height: 72, borderRadius: '12px', objectFit: 'cover' }} /> : <Box sx={{ width: 72, height: 72, borderRadius: '12px', bgcolor: 'surface.sunken', border: 1, borderColor: 'divider' }} />}
        <Box>
          <Typography variant="h5">{values.firstName} {values.lastName}</Typography>
          <Typography variant="body2" color="text.secondary">{[values.company, values.visitorType && visitorTypeLabel[values.visitorType]].filter(Boolean).join(' · ')}</Typography>
        </Box>
      </Stack>
      <DetailList
        items={[
          { label: 'Mobile', value: values.phone },
          { label: 'Email', value: values.email },
          { label: 'Gender', value: values.gender && genderLabel[values.gender] },
          { label: 'Visit', value: values.date && values.time ? `${fmtDay(`${values.date}T${values.time}`)} · ${values.time} · ${values.durationHours}h` : '' },
          { label: 'Host', value: host ? `${host.firstName} ${host.lastName}` : '' },
          { label: 'Department', value: departments.find((d) => d.id === values.departmentId)?.name },
          { label: 'Purpose', value: values.purpose && purposeLabel[values.purpose] },
          { label: 'Group size', value: String(values.groupSize ?? 1) },
          ...(values.idDocType && values.idDocType !== 'NONE' ? [{ label: 'ID document', value: `${idDocLabel[values.idDocType]} ····${(values.idDocNumber ?? '').slice(-4)}` }] : []),
        ]}
      />
      <Alert icon={<ShieldCheck size={18} />} severity={decision.status === 'PENDING_APPROVAL' ? 'warning' : 'success'}>
        {decision.status === 'PENDING_APPROVAL'
          ? `This visit needs approval from ${host ? host.firstName + ' ' + host.lastName : 'the host'}. A provisional invitation will be generated — it is not valid for entry until approved.`
          : `${decision.reason}. An entry pass will be issued immediately.`}
      </Alert>
      <ConsentField f={f} text={settings.visitor.consentText} />
    </Stack>
  );

  const sections = [
    <><SectionTitle title="Personal information" hint="Who is visiting?" /><PersonalSection f={f} match={match} onUseMatch={useMatch} /></>,
    <><SectionTitle title="Visitor details" hint="Optional details help reception and security." /><DetailsSection f={f} settings={settings} /></>,
    <><SectionTitle title="Visit information" hint="When, why and who they are meeting." /><VisitSection f={f} hosts={hosts} departments={departments} lockHost={user.baseRole === 'USER' && hosts.length <= 1} /></>,
    <><SectionTitle title="Photograph" hint="Used on the pass and for identity verification at the desk." />{photo}</>,
    <><SectionTitle title="Review & submit" hint="Confirm the details before generating the pass." />{review}</>,
  ];

  return (
    <Box component="form" noValidate onSubmit={submit}>
      <PageHeader
        title="Register visitor"
        crumbs={[{ label: 'Visitors', to: '/app/visitors' }, { label: 'Register' }]}
        actions={
          <ToggleButtonGroup exclusive size="small" value={mode} onChange={(_, m) => m && setMode(m)} aria-label="Registration mode">
            <ToggleButton value="guided" sx={{ textTransform: 'none', gap: 1.5, px: 3 }}><ListChecks size={15} /> Guided</ToggleButton>
            <ToggleButton value="quick" sx={{ textTransform: 'none', gap: 1.5, px: 3 }}><Zap size={15} /> Quick</ToggleButton>
          </ToggleButtonGroup>
        }
      />

      {hasDraft && (
        <Alert severity="info" sx={{ mb: 5 }} action={<Stack direction="row" gap={1}><Button size="small" onClick={restoreDraft}>Resume draft</Button><Button size="small" onClick={discardDraft}>Discard</Button></Stack>}>
          You have an unfinished registration draft.
        </Alert>
      )}

      {mode === 'quick' ? (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: 'minmax(0,1fr) 380px' }, gap: 5, alignItems: 'start' }}>
          <Panel>
            <SectionTitle title="Quick registration" hint="Essentials only — ideal for walk-ins at reception." />
            <PersonalSection f={f} match={match} onUseMatch={useMatch} />
            <Divider sx={{ my: 4 }} />
            <VisitSection f={f} hosts={hosts} departments={departments} lockHost={false} />
          </Panel>
          <Stack gap={5}>
            <Panel title="Photograph">{photo}</Panel>
            <ConsentField f={f} text={settings.visitor.consentText} />
            <Button type="submit" variant="contained" size="large" disabled={submitting} startIcon={<Check size={17} />}>
              {submitting ? 'Registering…' : 'Register & generate pass'}
            </Button>
          </Stack>
        </Box>
      ) : (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '240px minmax(0, 1fr)' }, gap: { xs: 5, lg: 8 }, alignItems: 'start' }}>
          {mobile ? (
            <Box>
              <Stack direction="row" justifyContent="space-between" sx={{ mb: 2 }}>
                <Typography variant="subtitle2">{STEPS[step]}</Typography>
                <Typography variant="caption" color="text.secondary">Step {step + 1} of {STEPS.length}</Typography>
              </Stack>
              <LinearProgress variant="determinate" value={((step + 1) / STEPS.length) * 100} sx={{ height: 4 }} />
            </Box>
          ) : (
            <Stepper activeStep={step} orientation="vertical" nonLinear sx={{ position: 'sticky', top: 88, '& .MuiStepConnector-line': { minHeight: 20 } }}>
              {STEPS.map((s, i) => (
                <Step key={s} completed={i < step}>
                  <StepButton onClick={async () => { if (i <= step || (await f.trigger(STEP_FIELDS.slice(0, i).flat()))) setStep(i); }} sx={{ '& .MuiStepLabel-label': { fontSize: 13.5, fontWeight: 550 } }}>
                    {s}
                  </StepButton>
                </Step>
              ))}
            </Stepper>
          )}
          <Panel sx={{ minHeight: 420 }}>
            <AnimatePresence mode="wait">
              <motion.div key={step} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.2 }}>
                {sections[step]}
              </motion.div>
            </AnimatePresence>
            <Divider sx={{ my: 6 }} />
            <Stack direction="row" gap={2} alignItems="center">
              <Button startIcon={<ArrowLeft size={16} />} disabled={step === 0} onClick={() => setStep((s) => s - 1)}>
                Back
              </Button>
              <Box sx={{ flex: 1 }} />
              <Button variant="text" startIcon={<Save size={15} />} onClick={saveDraft} sx={{ display: { xs: 'none', sm: 'inline-flex' } }}>
                Save draft
              </Button>
              {step < STEPS.length - 1 ? (
                <Button variant="contained" endIcon={<ArrowRight size={16} />} onClick={next}>
                  Continue
                </Button>
              ) : (
                <Button type="submit" variant="contained" disabled={submitting} startIcon={<Check size={16} />}>
                  {submitting ? 'Registering…' : 'Submit & generate pass'}
                </Button>
              )}
            </Stack>
          </Panel>
        </Box>
      )}
    </Box>
  );
}
