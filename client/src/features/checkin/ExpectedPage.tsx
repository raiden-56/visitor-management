import { Button, IconButton, Tab, Tabs, Tooltip } from '@mui/material';
import { CalendarClock, DoorOpen, LogIn, LogOut } from 'lucide-react';
import { useCallback, useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { useAppSelector } from '@/app/store';
import { selectScopedVisits } from '@/app/store/selectors';
import { PageHeader } from '@/components/common/Layout';
import { VisitTable } from '@/features/visits/VisitTable';
import type { Visit } from '@/types';
import { isToday } from '@/utils/format';

type T = 'today' | 'upcoming' | 'inside';

export default function ExpectedPage({ initialTab = 'today' }: { initialTab?: T }) {
  const [tab, setTab] = useState<T>(initialTab);
  const navigate = useNavigate();
  const visits = useAppSelector(selectScopedVisits);
  const counts = {
    today: visits.filter((v) => isToday(v.expectedStart) && ['APPROVED', 'INVITED', 'PENDING_APPROVAL'].includes(v.status)).length,
    upcoming: visits.filter((v) => Date.parse(v.expectedStart) > Date.now() && !isToday(v.expectedStart) && ['APPROVED', 'INVITED', 'PENDING_APPROVAL'].includes(v.status)).length,
    inside: visits.filter((v) => v.status === 'CHECKED_IN').length,
  };
  const filter = useCallback(
    (v: Visit) => {
      if (tab === 'inside') return v.status === 'CHECKED_IN';
      const active = ['APPROVED', 'INVITED', 'PENDING_APPROVAL'].includes(v.status) && Date.parse(v.expectedEnd) > Date.now();
      return active && (tab === 'today' ? isToday(v.expectedStart) : !isToday(v.expectedStart));
    },
    [tab],
  );
  return (
    <>
      <PageHeader
        title={tab === 'inside' ? 'Currently Inside' : 'Expected Visitors'}
        description="Who is arriving and who is on the premises right now."
        actions={<Button component={RouterLink} to="/app/desk" variant="contained" startIcon={<DoorOpen size={16} />}>Open reception desk</Button>}
      />
      <Tabs value={tab} onChange={(_, v) => { setTab(v); navigate(v === 'inside' ? '/app/inside' : '/app/expected', { replace: true }); }} sx={{ mb: 5 }}>
        <Tab value="today" label={`Expected today (${counts.today})`} />
        <Tab value="upcoming" label={`Upcoming (${counts.upcoming})`} />
        <Tab value="inside" label={`Currently inside (${counts.inside})`} />
      </Tabs>
      <VisitTable
        key={tab}
        filter={filter}
        preset={tab === 'inside' ? 'inside' : 'default'}
        sortDesc={tab === 'inside'}
        exportName={tab === 'inside' ? 'currently-inside' : 'expected-visitors'}
        empty={tab === 'inside' ? { icon: DoorOpen, title: 'Nobody is checked in', description: 'Visitors appear here as soon as reception checks them in.' } : { icon: CalendarClock, title: tab === 'today' ? 'No more visitors expected today' : 'No upcoming visitors', description: 'Scheduled and invited visitors appear here.' }}
        rowAction={(r, va) =>
          va.can.checkIn(r.visit) ? (
            <Tooltip title="Check in"><IconButton size="small" onClick={() => va.actions.checkIn(r.visit)} sx={{ color: 'primary.main' }}><LogIn size={17} /></IconButton></Tooltip>
          ) : va.can.checkOut(r.visit) ? (
            <Tooltip title="Check out"><IconButton size="small" onClick={() => va.actions.checkOut(r.visit)}><LogOut size={17} /></IconButton></Tooltip>
          ) : null
        }
      />
    </>
  );
}
