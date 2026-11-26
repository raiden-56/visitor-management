import { Box, Button, Stack, Tab, Tabs } from '@mui/material';
import { BellOff, CheckCheck } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@/app/store';
import { selectMyNotifications } from '@/app/store/selectors';
import { PageHeader, Panel } from '@/components/common/Layout';
import { EmptyState } from '@/components/common/States';
import { NotificationRow } from '@/components/layout/NotificationPanel';
import { markNotificationsRead } from '@/services/actions';
import type { AppNotification } from '@/types';
import { isToday } from '@/utils/format';

export default function NotificationsPage() {
  const list = useAppSelector(selectMyNotifications);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [tab, setTab] = useState<'all' | 'unread'>('all');
  const shown = tab === 'unread' ? list.filter((n) => !n.read) : list;
  const unread = list.filter((n) => !n.read);
  const open = (n: AppNotification) => {
    if (!n.read) dispatch(markNotificationsRead([n.id]));
    if (n.link) navigate(n.link);
  };
  const today = shown.filter((n) => isToday(n.createdAt));
  const earlier = shown.filter((n) => !isToday(n.createdAt));
  return (
    <>
      <PageHeader title="Notifications" actions={unread.length > 0 && <Button variant="outlined" startIcon={<CheckCheck size={16} />} onClick={() => dispatch(markNotificationsRead(unread.map((n) => n.id)))}>Mark all as read</Button>} />
      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 5 }}>
        <Tab value="all" label={`All (${list.length})`} />
        <Tab value="unread" label={`Unread (${unread.length})`} />
      </Tabs>
      <Stack gap={5} sx={{ maxWidth: 820 }}>
        {shown.length === 0 && <Panel><EmptyState icon={BellOff} title="No notifications." description={tab === 'unread' ? 'You have read everything.' : 'Updates about your visitors will appear here.'} /></Panel>}
        {[['Today', today], ['Earlier', earlier]].map(([label, items]) =>
          (items as AppNotification[]).length ? (
            <Panel key={label as string} title={label as string} padded={false}>
              <Box>{(items as AppNotification[]).map((n) => <Box key={n.id} sx={{ borderTop: 1, borderColor: 'divider' }}><NotificationRow n={n} onOpen={open} /></Box>)}</Box>
            </Panel>
          ) : null,
        )}
      </Stack>
    </>
  );
}
