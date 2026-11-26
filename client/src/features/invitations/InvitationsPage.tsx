import { Button, IconButton, Tab, Tabs, Tooltip } from '@mui/material';
import { Copy, Mail, Plus } from 'lucide-react';
import { useCallback, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { PageHeader } from '@/components/common/Layout';
import { useSessionUser, useToast } from '@/hooks';
import { VisitTable } from '@/features/visits/VisitTable';
import { passUrl } from '@/features/visitor-pass/usePassData';
import type { Visit } from '@/types';

export default function InvitationsPage() {
  const user = useSessionUser()!;
  const toast = useToast();
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');
  const filter = useCallback(
    (v: Visit) => {
      const isInvite = !!v.invitationChannel || v.status === 'INVITED';
      const mine = user.baseRole !== 'USER' || v.createdBy === user.id || v.hostUserId === user.id;
      const upcoming = Date.parse(v.expectedEnd) > Date.now() && ['INVITED', 'APPROVED', 'PENDING_APPROVAL', 'CHECKED_IN'].includes(v.status);
      return isInvite && mine && (tab === 'upcoming' ? upcoming : !upcoming);
    },
    [tab, user],
  );
  return (
    <>
      <PageHeader title="Invitations" description="Visitors you have invited in advance." actions={<Button component={RouterLink} to="/app/invitations/new" variant="contained" startIcon={<Plus size={16} />}>Invite visitor</Button>} />
      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 5 }}>
        <Tab value="upcoming" label="Upcoming" />
        <Tab value="past" label="Past & cancelled" />
      </Tabs>
      <VisitTable
        key={tab}
        filter={filter}
        preset="invites"
        sortDesc={tab === 'past'}
        exportName="invitations"
        empty={{ icon: Mail, title: tab === 'upcoming' ? 'No upcoming invitations' : 'No past invitations', description: 'Invite a visitor and they’ll receive a QR pass before they arrive.', action: <Button component={RouterLink} to="/app/invitations/new" variant="contained">Invite visitor</Button> }}
        rowAction={(r, va) => (
          <>
            <Tooltip title="Copy pass link">
              <IconButton size="small" onClick={() => navigator.clipboard?.writeText(passUrl(r.visit.passToken)).then(() => toast('Pass link copied', 'info'))}><Copy size={15} /></IconButton>
            </Tooltip>
            {va.can.cancel(r.visit) && (
              <Button size="small" color="error" onClick={() => va.actions.cancel(r.visit)}>Cancel</Button>
            )}
          </>
        )}
      />
    </>
  );
}
