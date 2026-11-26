import { Box, FormControlLabel, Stack, Switch, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { Monitor, Moon, Sun } from 'lucide-react';
import { useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/store';
import { uiActions } from '@/app/store/uiSlice';
import { PageHeader, Panel } from '@/components/common/Layout';
import { useToast } from '@/hooks';

const PREF_KEY = 'gateflow.notificationPrefs';
const DEFAULTS = { approval: true, arrival: true, departure: false, digest: true, email: true, sms: false };

export default function PreferencesPage() {
  const mode = useAppSelector((s) => s.ui.colorMode);
  const dispatch = useAppDispatch();
  const toast = useToast();
  const [prefs, setPrefs] = useState<typeof DEFAULTS>(() => {
    try {
      return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(PREF_KEY) ?? '{}') };
    } catch {
      return DEFAULTS;
    }
  });
  const set = (k: keyof typeof DEFAULTS) => (_: unknown, v: boolean) => {
    const next = { ...prefs, [k]: v };
    setPrefs(next);
    try {
      localStorage.setItem(PREF_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
    toast('Preference saved', 'info');
  };
  const rows: [keyof typeof DEFAULTS, string, string][] = [
    ['approval', 'Approval requests', 'When someone requests to visit you'],
    ['arrival', 'Visitor arrivals', 'When your visitor checks in at reception'],
    ['departure', 'Visitor departures', 'When your visitor checks out'],
    ['digest', 'Daily digest', 'A morning summary of today’s visitors'],
    ['email', 'Also send by email', 'In addition to in-app notifications'],
    ['sms', 'Also send by SMS', 'For arrivals only'],
  ];
  return (
    <>
      <PageHeader title="Settings" description="Personal preferences for your account." />
      <Stack gap={5} sx={{ maxWidth: 760 }}>
        <Panel title="Appearance">
          <ToggleButtonGroup exclusive value={mode} onChange={(_, v) => v && dispatch(uiActions.setColorMode(v))} sx={{ '& .MuiToggleButton-root': { textTransform: 'none', gap: 2, px: 4 } }}>
            <ToggleButton value="light"><Sun size={15} /> Light</ToggleButton>
            <ToggleButton value="dark"><Moon size={15} /> Dark</ToggleButton>
            <ToggleButton value="system"><Monitor size={15} /> System</ToggleButton>
          </ToggleButtonGroup>
        </Panel>
        <Panel title="Notification preferences">
          {rows.map(([k, label, hint]) => (
            <Box key={k} sx={{ py: 2.5, borderBottom: 1, borderColor: 'divider', '&:last-of-type': { borderBottom: 0 } }}>
              <FormControlLabel sx={{ m: 0, width: '100%', justifyContent: 'space-between' }} labelPlacement="start" control={<Switch checked={prefs[k]} onChange={set(k)} />} label={<Box><Typography variant="body2" fontWeight={600}>{label}</Typography><Typography variant="caption" color="text.secondary">{hint}</Typography></Box>} />
            </Box>
          ))}
        </Panel>
      </Stack>
    </>
  );
}
