import { Alert, Box, Button, Checkbox, FormControlLabel, FormHelperText, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { History } from 'lucide-react';
import { Controller, useWatch, type UseFormReturn } from 'react-hook-form';
import { genderLabel, idDocLabel, purposeLabel, visitorTypeLabel } from '@/app/config/labels';
import { VisitorAvatar } from '@/components/common/Avatars';
import type { Department, OrgSettings, User, Visitor } from '@/types';
import type { VisitorFormValues } from './schema';

type F = UseFormReturn<VisitorFormValues>;

const grid = { display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 4 };

export function SectionTitle({ title, hint }: { title: string; hint?: string }) {
  return (
    <Box sx={{ mb: 5 }}>
      <Typography variant="h5">{title}</Typography>
      {hint && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          {hint}
        </Typography>
      )}
    </Box>
  );
}

function Text({ f, name, label, required, ...rest }: { f: F; name: keyof VisitorFormValues; label: string; required?: boolean } & Record<string, unknown>) {
  const err = f.formState.errors[name];
  return <TextField label={label + (required ? ' *' : '')} {...f.register(name)} error={!!err} helperText={(err?.message as string) ?? ' '} {...rest} />;
}

function Select({ f, name, label, options, required }: { f: F; name: keyof VisitorFormValues; label: string; options: { value: string | number; label: string }[]; required?: boolean }) {
  return (
    <Controller
      control={f.control}
      name={name}
      render={({ field, fieldState }) => (
        <TextField select label={label + (required ? ' *' : '')} {...field} value={field.value ?? ''} error={!!fieldState.error} helperText={fieldState.error?.message ?? ' '}>
          {options.map((o) => (
            <MenuItem key={o.value} value={o.value}>
              {o.label}
            </MenuItem>
          ))}
        </TextField>
      )}
    />
  );
}

const toOpts = (r: Record<string, string>) => Object.entries(r).map(([value, label]) => ({ value, label }));

export function PersonalSection({ f, match, onUseMatch }: { f: F; match?: Visitor; onUseMatch?: (v: Visitor) => void }) {
  return (
    <Box>
      <Box sx={grid}>
        <Text f={f} name="firstName" label="First name" required autoComplete="off" autoFocus />
        <Text f={f} name="lastName" label="Last name" required autoComplete="off" />
        <Text f={f} name="phone" label="Mobile number" required type="tel" inputMode="tel" placeholder="+91 98220 41873" />
        <Select f={f} name="gender" label="Gender" required options={toOpts(genderLabel)} />
        <Box sx={{ gridColumn: { sm: 'span 2' } }}>
          <Text f={f} name="email" label="Email address" type="email" />
        </Box>
      </Box>
      {match && onUseMatch && (
        <Alert
          icon={<History size={18} />}
          severity="info"
          sx={{ mt: 1 }}
          action={
            <Button size="small" onClick={() => onUseMatch(match)}>
              Use record
            </Button>
          }
        >
          <Stack direction="row" alignItems="center" gap={2}>
            <VisitorAvatar visitor={match} size={24} />
            Returning visitor: <b>{match.firstName} {match.lastName}</b> {match.company ? `· ${match.company}` : ''}
          </Stack>
        </Alert>
      )}
    </Box>
  );
}

export function DetailsSection({ f, settings }: { f: F; settings: OrgSettings }) {
  const docType = useWatch({ control: f.control, name: 'idDocType' });
  const idPolicy = settings.visitor.idDocumentCollection;
  return (
    <Box sx={grid}>
      <Select f={f} name="visitorType" label="Visitor type" required options={toOpts(visitorTypeLabel)} />
      <Text f={f} name="groupSize" label="Number of visitors" type="number" inputProps={{ min: 1, max: 25 }} />
      <Text f={f} name="company" label="Company" />
      <Text f={f} name="designation" label="Designation" />
      <Box sx={{ gridColumn: { sm: 'span 2' } }}>
        <Text f={f} name="address" label="Address" />
      </Box>
      <Text f={f} name="city" label="City" />
      <Text f={f} name="state" label="State" />
      <Text f={f} name="country" label="Country" />
      <Text f={f} name="vehicleNumber" label="Vehicle number" placeholder="MH 12 AB 1234" />
      <Text f={f} name="emergencyContact" label="Emergency contact" type="tel" />
      {idPolicy !== 'OFF' && (
        <>
          <Select f={f} name="idDocType" label="Identity document" required={idPolicy === 'REQUIRED'} options={toOpts(idDocLabel)} />
          {docType !== 'NONE' && <Text f={f} name="idDocNumber" label="Document number" required={idPolicy === 'REQUIRED'} helperText="Only the last 4 characters are stored." autoComplete="off" />}
        </>
      )}
    </Box>
  );
}

export function VisitSection({ f, hosts, departments, lockHost }: { f: F; hosts: User[]; departments: Department[]; lockHost?: boolean }) {
  return (
    <Box sx={grid}>
      <Text f={f} name="date" label="Visit date" required type="date" InputLabelProps={{ shrink: true }} />
      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 3 }}>
        <Text f={f} name="time" label="Arrival" required type="time" InputLabelProps={{ shrink: true }} />
        <Select
          f={f}
          name="durationHours"
          label="Duration"
          options={[0.5, 1, 1.5, 2, 3, 4, 6, 8].map((h) => ({ value: h, label: h < 1 ? '30 min' : `${h} h` }))}
        />
      </Box>
      <Select f={f} name="purpose" label="Visit purpose" required options={toOpts(purposeLabel)} />
      <Controller
        control={f.control}
        name="hostUserId"
        render={({ field, fieldState }) => (
          <TextField
            select
            label="Host employee *"
            {...field}
            disabled={lockHost}
            onChange={(e) => {
              field.onChange(e);
              const h = hosts.find((x) => x.id === e.target.value);
              if (h?.departmentId) f.setValue('departmentId', h.departmentId, { shouldValidate: true });
            }}
            error={!!fieldState.error}
            helperText={fieldState.error?.message ?? ' '}
          >
            {hosts.map((h) => (
              <MenuItem key={h.id} value={h.id}>
                {h.firstName} {h.lastName}
                <Typography component="span" variant="caption" color="text.secondary" sx={{ ml: 2 }}>
                  {h.designation}
                </Typography>
              </MenuItem>
            ))}
          </TextField>
        )}
      />
      <Select f={f} name="departmentId" label="Department" required options={departments.map((d) => ({ value: d.id, label: d.name }))} />
      <Box />
      <Box sx={{ gridColumn: { sm: 'span 2' } }}>
        <Text f={f} name="notes" label="Additional notes" multiline minRows={2} placeholder="Meeting room, parking, accessibility needs…" />
      </Box>
    </Box>
  );
}

export function ConsentField({ f, text }: { f: F; text: string }) {
  return (
    <Controller
      control={f.control}
      name="consent"
      render={({ field, fieldState }) => (
        <Box sx={{ p: 4, borderRadius: '12px', border: 1, borderColor: fieldState.error ? 'error.main' : 'divider', bgcolor: 'surface.sunken' }}>
          <Typography variant="subtitle2">Privacy notice</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            {text}
          </Typography>
          <FormControlLabel sx={{ mt: 2 }} control={<Checkbox checked={!!field.value} onChange={(e) => field.onChange(e.target.checked ? true : undefined)} />} label={<Typography variant="body2">The visitor has read and accepts this notice *</Typography>} />
          {fieldState.error && <FormHelperText error>{fieldState.error.message}</FormHelperText>}
        </Box>
      )}
    />
  );
}
