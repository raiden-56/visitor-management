import { Box, Stack, Typography } from '@mui/material';
import type { ColumnDef } from '@tanstack/react-table';
import { ChevronRight, type LucideIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import { purposeLabel, visitStatusMeta, visitorTypeLabel } from '@/app/config/labels';
import { VisitorAvatar } from '@/components/common/Avatars';
import { VisitStatusBadge } from '@/components/common/StatusBadge';
import { DataTable } from '@/components/tables/DataTable';
import { VisitDrawer } from '@/components/visitor/VisitDrawer';
import { useNow } from '@/hooks';
import type { Visit } from '@/types';
import { fmtDate, fmtDay, fmtTime, fullName } from '@/utils/format';
import { formatDuration, visitDurationMinutes } from './domain';
import { useVisitActions } from './useVisitActions';
import { rowSearchText, useVisitRows, type VisitRow } from './useVisitRows';

type Preset = 'default' | 'inside' | 'history' | 'invites';

export function VisitTable({
  filter,
  preset = 'default',
  empty,
  exportName = 'visits',
  toolbar,
  sortDesc = true,
  rowAction,
}: {
  filter: (v: Visit) => boolean;
  preset?: Preset;
  empty: { icon: LucideIcon; title: string; description?: string; action?: React.ReactNode };
  exportName?: string;
  toolbar?: React.ReactNode;
  sortDesc?: boolean;
  rowAction?: (r: VisitRow, va: ReturnType<typeof useVisitActions>) => React.ReactNode;
}) {
  const rows = useVisitRows(filter);
  const va = useVisitActions();
  const now = useNow(30_000);
  const [selId, setSelId] = useState<string | null>(null);
  const selected = rows.find((r) => r.visit.id === selId) ?? null;

  const columns = useMemo<ColumnDef<VisitRow, any>[]>(() => {
    const cols: ColumnDef<VisitRow, any>[] = [
      {
        id: 'visitor',
        header: 'Visitor',
        accessorFn: (r) => r.name,
        cell: ({ row: { original: r } }) => (
          <Stack direction="row" alignItems="center" gap={3} sx={{ minWidth: 190 }}>
            <VisitorAvatar visitor={r.visitor} size={34} />
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="body2" fontWeight={600} noWrap>{r.name}</Typography>
              <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>{r.visitor.company ?? visitorTypeLabel[r.visitor.visitorType]}</Typography>
            </Box>
          </Stack>
        ),
      },
      { id: 'status', header: 'Status', accessorFn: (r) => visitStatusMeta[r.visit.status].label, cell: ({ row }) => <VisitStatusBadge status={row.original.visit.status} /> },
    ];
    if (preset === 'inside') {
      cols.push(
        { id: 'in', header: 'Checked in', accessorFn: (r) => r.visit.actualCheckIn ?? '', cell: ({ row }) => <span className="tabular">{fmtTime(row.original.visit.actualCheckIn)}</span> },
        { id: 'dur', header: 'On site', accessorFn: (r) => visitDurationMinutes(r.visit, now) ?? 0, cell: ({ row }) => { const m = visitDurationMinutes(row.original.visit, now) ?? 0; const over = Date.parse(row.original.visit.expectedEnd) < now; return <Typography variant="body2" className="tabular" sx={{ color: over ? 'warning.dark' : undefined, fontWeight: over ? 600 : 400 }}>{formatDuration(m)}{over ? ' · overstay' : ''}</Typography>; } },
      );
    } else {
      cols.push({
        id: 'when',
        header: preset === 'history' ? 'Date' : 'Scheduled',
        accessorFn: (r) => r.visit.expectedStart,
        cell: ({ row: { original: r } }) => (
          <Box>
            <Typography variant="body2" className="tabular">{fmtDay(r.visit.expectedStart)}</Typography>
            <Typography variant="caption" color="text.secondary" className="tabular">{fmtTime(r.visit.expectedStart)} – {fmtTime(r.visit.expectedEnd)}</Typography>
          </Box>
        ),
      });
    }
    if (preset === 'history') cols.push({ id: 'dur', header: 'Duration', accessorFn: (r) => visitDurationMinutes(r.visit) ?? -1, cell: ({ row }) => formatDuration(visitDurationMinutes(row.original.visit)) });
    if (preset === 'invites') cols.push({ id: 'channel', header: 'Sent via', accessorFn: (r) => r.visit.invitationChannel ?? 'Registered', cell: ({ getValue }) => <Typography variant="body2" sx={{ textTransform: 'capitalize' }}>{String(getValue()).toLowerCase()}</Typography> });
    cols.push(
      { id: 'host', header: 'Host', accessorFn: (r) => fullName(r.host) },
      { id: 'purpose', header: 'Purpose', accessorFn: (r) => purposeLabel[r.visit.purpose] },
    );
    if (rowAction) cols.push({ id: 'action', header: '', enableSorting: false, enableHiding: false, cell: ({ row }) => <Box onClick={(e) => e.stopPropagation()} sx={{ textAlign: 'right' }}>{rowAction(row.original, va)}</Box> });
    else cols.push({ id: 'go', header: '', enableSorting: false, enableHiding: false, size: 32, cell: () => <ChevronRight size={16} style={{ opacity: 0.35 }} /> });
    return cols;
    // va is stable enough for rendering actions; re-create when the clock ticks for live durations
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset, now, rowAction]);

  const sortId = preset === 'inside' ? 'in' : 'when';

  return (
    <>
      <DataTable
        data={rows}
        columns={columns}
        getRowId={(r) => r.visit.id}
        searchText={rowSearchText}
        searchPlaceholder="Search name, phone, company…"
        onRowClick={(r) => setSelId(r.visit.id)}
        initialSort={[{ id: sortId, desc: sortDesc }]}
        exportName={exportName}
        exportRows={(rs) => rs.map((r) => ({ 'Pass no.': r.visit.visitCode, Visitor: r.name, Company: r.visitor.company ?? '', Status: visitStatusMeta[r.visit.status].label, Date: fmtDate(r.visit.expectedStart), 'Check-in': fmtTime(r.visit.actualCheckIn), 'Check-out': fmtTime(r.visit.actualCheckOut), Duration: formatDuration(visitDurationMinutes(r.visit)), Host: fullName(r.host), Purpose: purposeLabel[r.visit.purpose] }))}
        empty={empty}
        toolbar={toolbar}
        renderCard={(r) => (
          <Stack direction="row" gap={3} alignItems="center">
            <VisitorAvatar visitor={r.visitor} size={42} />
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Stack direction="row" justifyContent="space-between" gap={2}>
                <Typography variant="body2" fontWeight={600} noWrap>{r.name}</Typography>
                <VisitStatusBadge status={r.visit.status} size="xs" />
              </Stack>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }} noWrap>
                {preset === 'inside' ? `In since ${fmtTime(r.visit.actualCheckIn)} · ${formatDuration(visitDurationMinutes(r.visit, now))}` : `${fmtDay(r.visit.expectedStart)} · ${fmtTime(r.visit.expectedStart)} · ${fullName(r.host)}`}
              </Typography>
            </Box>
            {rowAction && <Box onClick={(e) => e.stopPropagation()}>{rowAction(r, va)}</Box>}
          </Stack>
        )}
      />
      <VisitDrawer row={selected} onClose={() => setSelId(null)} va={va} />
      {va.dialogs}
    </>
  );
}
