import { Box, Dialog, InputBase, Stack, Typography, useMediaQuery, useTheme, IconButton } from '@mui/material';
import { ArrowRight, Building2, CornerDownLeft, Search, UserRound, Users } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppSelector } from '@/app/store';
import { selectOrgUsers, selectOrgVisitors } from '@/app/store/selectors';
import { useNavItems } from './Sidebar';
import { VisitorAvatar } from '@/components/common/Avatars';
import { useDebounced } from '@/hooks';
import { visitorTypeLabel } from '@/app/config/labels';

interface Result {
  id: string;
  group: string;
  title: string;
  subtitle?: string;
  to: string;
  icon?: React.ReactNode;
}

export function GlobalSearch() {
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up('md'));
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const query = useDebounced(q, 80).trim().toLowerCase();
  const visitors = useAppSelector(selectOrgVisitors);
  const users = useAppSelector(selectOrgUsers);
  const orgs = useAppSelector((s) => (s.session.user?.baseRole === 'SUPER_ADMIN' ? s.workspace.organizations : []));
  const role = useAppSelector((s) => s.session.user?.baseRole);
  const nav = useNavItems();
  const navigate = useNavigate();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const results = useMemo<Result[]>(() => {
    const out: Result[] = [];
    const match = (s: string) => s.toLowerCase().includes(query);
    nav.filter((n) => !query || match(n.label)).slice(0, query ? 4 : 6).forEach((n) => out.push({ id: n.to, group: 'Go to', title: n.label, to: n.to, icon: <n.icon size={16} /> }));
    if (query.length >= 2) {
      if (role !== 'SUPER_ADMIN' || true) {
        visitors
          .filter((v) => match(`${v.firstName} ${v.lastName} ${v.phone} ${v.visitorCode} ${v.company ?? ''}`))
          .slice(0, 6)
          .forEach((v) => out.push({ id: v.id, group: 'Visitors', title: `${v.firstName} ${v.lastName}`, subtitle: [v.visitorCode, v.company, visitorTypeLabel[v.visitorType]].filter(Boolean).join(' · '), to: role === 'SUPER_ADMIN' ? '/platform/analytics' : `/app/visitors/${v.id}`, icon: <VisitorAvatar visitor={v} size={24} /> }));
      }
      users
        .filter((u) => match(`${u.firstName} ${u.lastName} ${u.email}`))
        .slice(0, 4)
        .forEach((u) => out.push({ id: u.id, group: 'People', title: `${u.firstName} ${u.lastName}`, subtitle: u.designation, to: role === 'SUPER_ADMIN' ? '/platform/users' : role === 'ADMIN' ? `/app/users/${u.id}` : '/app/overview', icon: <UserRound size={16} /> }));
      orgs.filter((o) => match(o.name)).forEach((o) => out.push({ id: o.id, group: 'Organizations', title: o.name, subtitle: o.city, to: `/platform/organizations/${o.id}`, icon: <Building2 size={16} /> }));
    }
    return out;
  }, [query, nav, visitors, users, orgs, role]);

  useEffect(() => setActive(0), [query]);

  const go = (r: Result) => {
    navigate(r.to);
    setOpen(false);
    setQ('');
  };

  let lastGroup = '';
  return (
    <>
      {desktop ? (
        <Box
          component="button"
          onClick={() => setOpen(true)}
          sx={{ all: 'unset', cursor: 'text', display: 'flex', alignItems: 'center', gap: 2, height: 34, px: 3, width: 300, borderRadius: '9px', border: 1, borderColor: 'divider', bgcolor: 'background.paper', color: 'text.secondary', fontSize: 13, '&:hover': { borderColor: 'surface.borderStrong' }, '&:focus-visible': { outline: 2, outlineColor: 'primary.main' } }}
        >
          <Search size={15} />
          <Box sx={{ flex: 1 }}>Search visitors, people…</Box>
          <Box component="kbd" sx={{ fontFamily: 'inherit', fontSize: 11, px: 1.5, py: 0.25, borderRadius: '5px', border: 1, borderColor: 'divider', bgcolor: 'surface.sunken' }}>
            Ctrl K
          </Box>
        </Box>
      ) : (
        <IconButton aria-label="Search" onClick={() => setOpen(true)}>
          <Search size={18} />
        </IconButton>
      )}
      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="sm" fullScreen={!desktop} PaperProps={{ sx: { alignSelf: 'flex-start', mt: { sm: '12vh' } } }}>
        <Stack direction="row" alignItems="center" gap={3} sx={{ px: 5, height: 56, borderBottom: 1, borderColor: 'divider' }}>
          <Search size={18} />
          <InputBase
            autoFocus
            fullWidth
            placeholder="Search visitors, people, pages…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            inputProps={{ 'aria-label': 'Global search' }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(results.length - 1, a + 1)); }
              if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
              if (e.key === 'Enter' && results[active]) go(results[active]);
            }}
          />
          {!desktop && <Typography component="button" onClick={() => setOpen(false)} sx={{ all: 'unset', color: 'primary.main', fontWeight: 600, fontSize: 14 }}>Cancel</Typography>}
        </Stack>
        <Box sx={{ maxHeight: { sm: 420 }, overflowY: 'auto', py: 2 }} role="listbox">
          {results.length === 0 && (
            <Stack alignItems="center" sx={{ py: 10, color: 'text.secondary' }}>
              <Users size={20} />
              <Typography variant="body2" sx={{ mt: 2 }}>No results for “{q}”</Typography>
            </Stack>
          )}
          {results.map((r, i) => {
            const header = r.group !== lastGroup;
            lastGroup = r.group;
            return (
              <Box key={r.group + r.id}>
                {header && (
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', px: 5, pt: i ? 3 : 1, pb: 1 }}>
                    {r.group}
                  </Typography>
                )}
                <Box
                  role="option"
                  aria-selected={i === active}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => go(r)}
                  sx={{ display: 'flex', alignItems: 'center', gap: 3, mx: 2, px: 3, py: 2, borderRadius: '8px', cursor: 'pointer', bgcolor: i === active ? 'surface.sunken' : 'transparent', color: 'text.primary' }}
                >
                  <Box sx={{ width: 24, display: 'grid', placeItems: 'center', color: 'text.secondary' }}>{r.icon ?? <ArrowRight size={16} />}</Box>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2" fontWeight={550} noWrap>{r.title}</Typography>
                    {r.subtitle && <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>{r.subtitle}</Typography>}
                  </Box>
                  {i === active && <CornerDownLeft size={14} style={{ opacity: 0.5 }} />}
                </Box>
              </Box>
            );
          })}
        </Box>
      </Dialog>
    </>
  );
}
