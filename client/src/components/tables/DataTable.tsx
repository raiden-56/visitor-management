import {
  Box,
  Button,
  Checkbox,
  Divider,
  IconButton,
  InputAdornment,
  ListItemIcon,
  Menu,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TableSortLabel,
  TextField,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type ColumnFiltersState,
  type RowSelectionState,
  type SortingState,
  type VisibilityState,
} from '@tanstack/react-table';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Columns3, Download, FileSpreadsheet, FileText, ListFilter, Search, SearchX, Sheet, X, type LucideIcon } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { EmptyState, TableSkeleton } from '@/components/common/States';
import { exportCsv, exportExcel, exportPdf, type ExportRow } from '@/utils/export';

export interface BulkAction<T> {
  label: string;
  icon?: LucideIcon;
  tone?: 'danger';
  onClick: (rows: T[]) => void | Promise<void>;
}

export interface DataTableProps<T> {
  data: T[];
  columns: ColumnDef<T, any>[];
  getRowId: (row: T) => string;
  searchPlaceholder?: string;
  /** Text used for global search on each row */
  searchText?: (row: T) => string;
  toolbar?: React.ReactNode;
  onRowClick?: (row: T) => void;
  renderCard?: (row: T) => React.ReactNode;
  bulkActions?: BulkAction<T>[];
  exportRows?: (rows: T[]) => ExportRow[];
  exportName?: string;
  pageSize?: number;
  loading?: boolean;
  empty?: { icon: LucideIcon; title: string; description?: string; action?: React.ReactNode };
  initialSort?: SortingState;
  initialHidden?: VisibilityState;
  dense?: boolean;
}

export function DataTable<T>({
  data,
  columns,
  getRowId,
  searchPlaceholder = 'Search…',
  searchText,
  toolbar,
  onRowClick,
  renderCard,
  bulkActions,
  exportRows,
  exportName = 'gateflow-export',
  pageSize = 12,
  loading,
  empty,
  initialSort = [],
  initialHidden = {},
}: DataTableProps<T>) {
  const theme = useTheme();
  const mobile = useMediaQuery(theme.breakpoints.down('md'));
  const [globalFilter, setGlobalFilter] = useState('');
  const [sorting, setSorting] = useState<SortingState>(initialSort);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>(initialHidden);
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [showColumnFilters, setShowColumnFilters] = useState(false);
  const [colMenu, setColMenu] = useState<HTMLElement | null>(null);
  const [exportMenu, setExportMenu] = useState<HTMLElement | null>(null);

  const selectable = !!bulkActions?.length;
  const allColumns = useMemo<ColumnDef<T, any>[]>(() => {
    if (!selectable) return columns;
    return [
      {
        id: '_select',
        enableSorting: false,
        enableHiding: false,
        header: ({ table }) => (
          <Checkbox
            checked={table.getIsAllPageRowsSelected()}
            indeterminate={table.getIsSomePageRowsSelected()}
            onChange={table.getToggleAllPageRowsSelectedHandler()}
            inputProps={{ 'aria-label': 'Select all rows on this page' }}
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            checked={row.getIsSelected()}
            onClick={(e) => e.stopPropagation()}
            onChange={row.getToggleSelectedHandler()}
            inputProps={{ 'aria-label': 'Select row' }}
          />
        ),
        size: 44,
      },
      ...columns,
    ];
  }, [columns, selectable]);

  const table = useReactTable({
    data,
    columns: allColumns,
    getRowId,
    state: { globalFilter, sorting, columnFilters, columnVisibility, rowSelection },
    onGlobalFilterChange: setGlobalFilter,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    globalFilterFn: (row, _id, value: string) => {
      if (!value) return true;
      const hay = (searchText ? searchText(row.original) : JSON.stringify(row.original)).toLowerCase();
      return value
        .toLowerCase()
        .split(/\s+/)
        .every((t) => hay.includes(t));
    },
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize } },
    enableRowSelection: selectable,
    autoResetPageIndex: true,
  });

  // Drop selections that disappear from the data set (e.g. after deletion)
  useEffect(() => {
    setRowSelection((sel) => {
      const ids = new Set(data.map(getRowId));
      const next = Object.fromEntries(Object.entries(sel).filter(([k]) => ids.has(k)));
      return Object.keys(next).length === Object.keys(sel).length ? sel : next;
    });
  }, [data, getRowId]);

  const filtered = table.getFilteredRowModel().rows;
  const selected = table.getSelectedRowModel().rows.map((r) => r.original);
  const { pageIndex, pageSize: ps } = table.getState().pagination;
  const total = filtered.length;
  const from = total ? pageIndex * ps + 1 : 0;
  const to = Math.min(total, (pageIndex + 1) * ps);
  const filterableCols = table.getAllLeafColumns().filter((c) => c.getCanFilter() && c.columnDef.meta && (c.columnDef.meta as { filter?: boolean }).filter);

  const doExport = async (kind: 'csv' | 'xls' | 'pdf') => {
    setExportMenu(null);
    if (!exportRows) return;
    const rows = exportRows((selected.length ? selected : filtered.map((r) => r.original)) as T[]);
    if (kind === 'csv') exportCsv(rows, exportName);
    if (kind === 'xls') exportExcel(rows, exportName);
    if (kind === 'pdf') await exportPdf(rows, exportName, exportName.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()));
  };

  return (
    <Box sx={{ bgcolor: 'background.paper', border: 1, borderColor: 'divider', borderRadius: '14px', overflow: 'hidden' }}>
      {/* Toolbar */}
      <Stack direction={{ xs: 'column', md: 'row' }} gap={3} alignItems={{ md: 'center' }} sx={{ p: 4, borderBottom: 1, borderColor: 'divider' }}>
        <TextField
          value={globalFilter}
          onChange={(e) => setGlobalFilter(e.target.value)}
          placeholder={searchPlaceholder}
          inputProps={{ 'aria-label': searchPlaceholder }}
          sx={{ maxWidth: { md: 320 } }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <Search size={16} />
              </InputAdornment>
            ),
            endAdornment: globalFilter ? (
              <IconButton size="small" aria-label="Clear search" onClick={() => setGlobalFilter('')}>
                <X size={14} />
              </IconButton>
            ) : undefined,
          }}
        />
        <Stack direction="row" gap={2} flexWrap="wrap" alignItems="center" sx={{ flex: 1 }}>
          {toolbar}
        </Stack>
        <Stack direction="row" gap={1} sx={{ ml: { md: 'auto' } }}>
          {filterableCols.length > 0 && !mobile && (
            <Tooltip title="Column filters">
              <IconButton aria-pressed={showColumnFilters} onClick={() => setShowColumnFilters((v) => !v)} sx={{ color: showColumnFilters ? 'primary.main' : undefined }}>
                <ListFilter size={17} />
              </IconButton>
            </Tooltip>
          )}
          {!mobile && (
            <Tooltip title="Columns">
              <IconButton onClick={(e) => setColMenu(e.currentTarget)} aria-label="Choose visible columns">
                <Columns3 size={17} />
              </IconButton>
            </Tooltip>
          )}
          {exportRows && (
            <Button variant="outlined" size="small" startIcon={<Download size={15} />} onClick={(e) => setExportMenu(e.currentTarget)}>
              Export
            </Button>
          )}
        </Stack>
      </Stack>

      {/* Bulk action bar */}
      <AnimatePresence>
        {selected.length > 0 && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.18 }} style={{ overflow: 'hidden' }}>
            <Stack direction="row" alignItems="center" gap={2} sx={{ px: 4, py: 2, bgcolor: 'secondary.main', color: 'secondary.contrastText', flexWrap: 'wrap' }}>
              <Typography variant="body2" fontWeight={600} sx={{ mr: 2 }}>
                {selected.length} selected
              </Typography>
              {bulkActions!.map((a) => (
                <Button
                  key={a.label}
                  size="small"
                  startIcon={a.icon ? <a.icon size={14} /> : undefined}
                  onClick={async () => {
                    await a.onClick(selected as T[]);
                  }}
                  sx={{ color: a.tone === 'danger' ? '#F0A19B' : 'inherit', '&:hover': { bgcolor: 'rgba(255,255,255,.08)' } }}
                >
                  {a.label}
                </Button>
              ))}
              <Button size="small" sx={{ ml: 'auto', color: 'inherit', opacity: 0.7 }} onClick={() => setRowSelection({})}>
                Clear
              </Button>
            </Stack>
          </motion.div>
        )}
      </AnimatePresence>

      {loading ? (
        <TableSkeleton />
      ) : total === 0 ? (
        globalFilter || columnFilters.length ? (
          <EmptyState icon={SearchX} title="No matches" description="Try a different search term or clear the filters." action={<Button variant="outlined" onClick={() => { setGlobalFilter(''); setColumnFilters([]); }}>Clear search</Button>} compact />
        ) : empty ? (
          <EmptyState {...empty} compact />
        ) : null
      ) : mobile && renderCard ? (
        <Stack divider={<Divider />}>
          {table.getRowModel().rows.map((r) => (
            <Box key={r.id} onClick={() => onRowClick?.(r.original)} sx={{ p: 4, cursor: onRowClick ? 'pointer' : undefined, '&:active': { bgcolor: 'surface.sunken' } }}>
              {renderCard(r.original)}
            </Box>
          ))}
        </Stack>
      ) : (
        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small" sx={{ minWidth: 640 }}>
            <TableHead>
              {table.getHeaderGroups().map((hg) => (
                <TableRow key={hg.id}>
                  {hg.headers.map((h) => (
                    <TableCell key={h.id} sx={{ width: h.column.columnDef.size !== 150 ? h.column.columnDef.size : undefined, pl: h.index === 0 ? 4 : undefined }} sortDirection={h.column.getIsSorted() || false}>
                      {h.isPlaceholder ? null : h.column.getCanSort() ? (
                        <TableSortLabel active={!!h.column.getIsSorted()} direction={h.column.getIsSorted() || 'asc'} onClick={h.column.getToggleSortingHandler()}>
                          {flexRender(h.column.columnDef.header, h.getContext())}
                        </TableSortLabel>
                      ) : (
                        flexRender(h.column.columnDef.header, h.getContext())
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
              {showColumnFilters && (
                <TableRow>
                  {table.getVisibleLeafColumns().map((c) => (
                    <TableCell key={c.id} sx={{ py: 1.5 }}>
                      {filterableCols.includes(c) && (
                        <TextField
                          size="small"
                          placeholder="Filter"
                          value={(c.getFilterValue() as string) ?? ''}
                          onChange={(e) => c.setFilterValue(e.target.value || undefined)}
                          inputProps={{ 'aria-label': `Filter ${c.id}`, style: { fontSize: 12, paddingBlock: 5 } }}
                        />
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              )}
            </TableHead>
            <TableBody>
              {table.getRowModel().rows.map((r) => (
                <TableRow
                  key={r.id}
                  hover
                  selected={r.getIsSelected()}
                  onClick={() => onRowClick?.(r.original)}
                  tabIndex={onRowClick ? 0 : undefined}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && onRowClick) onRowClick(r.original);
                  }}
                  sx={{
                    cursor: onRowClick ? 'pointer' : undefined,
                    '&:last-child td': { borderBottom: 0 },
                    '&.Mui-selected': { bgcolor: 'rgba(36,107,69,.06)' },
                    '&:focus-visible': { outline: 2, outlineColor: 'primary.main', outlineOffset: -2 },
                  }}
                >
                  {r.getVisibleCells().map((c, i) => (
                    <TableCell key={c.id} sx={{ pl: i === 0 ? 4 : undefined }}>
                      {flexRender(c.column.columnDef.cell, c.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      )}

      {/* Pagination */}
      {total > 0 && (
        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ px: 4, py: 2.5, borderTop: 1, borderColor: 'divider' }}>
          <Typography variant="caption" color="text.secondary" className="tabular">
            {from}–{to} of {total}
          </Typography>
          <Stack direction="row" alignItems="center" gap={1}>
            <TextField
              select
              size="small"
              value={ps}
              onChange={(e) => table.setPageSize(Number(e.target.value))}
              SelectProps={{ native: true }}
              inputProps={{ 'aria-label': 'Rows per page', style: { fontSize: 12, paddingBlock: 5 } }}
              sx={{ width: 76, display: { xs: 'none', sm: 'block' } }}
            >
              {[12, 25, 50, 100].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </TextField>
            <IconButton size="small" aria-label="Previous page" disabled={!table.getCanPreviousPage()} onClick={() => table.previousPage()}>
              <ChevronLeft size={16} />
            </IconButton>
            <Typography variant="caption" className="tabular" sx={{ minWidth: 48, textAlign: 'center' }}>
              {pageIndex + 1} / {table.getPageCount()}
            </Typography>
            <IconButton size="small" aria-label="Next page" disabled={!table.getCanNextPage()} onClick={() => table.nextPage()}>
              <ChevronRight size={16} />
            </IconButton>
          </Stack>
        </Stack>
      )}

      <Menu anchorEl={colMenu} open={!!colMenu} onClose={() => setColMenu(null)}>
        <Typography variant="caption" color="text.secondary" sx={{ px: 3, py: 1, display: 'block' }}>
          Visible columns
        </Typography>
        {table
          .getAllLeafColumns()
          .filter((c) => c.getCanHide())
          .map((c) => (
            <MenuItem key={c.id} onClick={() => c.toggleVisibility()} dense>
              <Checkbox checked={c.getIsVisible()} sx={{ p: 0, mr: 2 }} />
              {typeof c.columnDef.header === 'string' ? c.columnDef.header : c.id}
            </MenuItem>
          ))}
      </Menu>
      <Menu anchorEl={exportMenu} open={!!exportMenu} onClose={() => setExportMenu(null)}>
        <Typography variant="caption" color="text.secondary" sx={{ px: 3, py: 1, display: 'block' }}>
          {selected.length ? `Export ${selected.length} selected` : `Export ${total} rows`}
        </Typography>
        <MenuItem onClick={() => doExport('csv')}>
          <ListItemIcon><FileText size={16} /></ListItemIcon>CSV
        </MenuItem>
        <MenuItem onClick={() => doExport('xls')}>
          <ListItemIcon><FileSpreadsheet size={16} /></ListItemIcon>Excel
        </MenuItem>
        <MenuItem onClick={() => doExport('pdf')}>
          <ListItemIcon><Sheet size={16} /></ListItemIcon>PDF
        </MenuItem>
      </Menu>
    </Box>
  );
}

/** Compact select used in table toolbars */
export function FilterSelect<V extends string>({
  label,
  value,
  onChange,
  options,
  width = 160,
}: {
  label: string;
  value: V | 'ALL';
  onChange: (v: V | 'ALL') => void;
  options: { value: V; label: string }[];
  width?: number;
}) {
  return (
    <TextField
      select
      size="small"
      value={value}
      onChange={(e) => onChange(e.target.value as V | 'ALL')}
      SelectProps={{ native: true }}
      inputProps={{ 'aria-label': label }}
      sx={{ width: { xs: 'calc(50% - 4px)', sm: width }, '& select': { color: value === 'ALL' ? 'text.secondary' : 'text.primary' } }}
    >
      <option value="ALL">{label}: All</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </TextField>
  );
}
