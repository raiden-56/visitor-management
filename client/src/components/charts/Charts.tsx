import { Box, Stack, Typography, useTheme } from '@mui/material';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipProps,
} from 'recharts';
import { chart, font } from '@/theme/tokens';

function useAxis() {
  const t = useTheme();
  return {
    tick: { fill: t.palette.text.secondary, fontSize: 11, fontFamily: font.sans },
    grid: t.palette.divider,
    paper: t.palette.background.paper,
    text: t.palette.text.primary,
  };
}

function ChartTooltip({ active, payload, label, unit }: TooltipProps<number, string> & { unit?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <Box sx={{ bgcolor: 'background.paper', border: 1, borderColor: 'divider', borderRadius: '10px', px: 3, py: 2, boxShadow: '0 8px 24px rgba(0,0,0,.08)', minWidth: 120 }}>
      {label !== undefined && (
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
          {label}
        </Typography>
      )}
      {payload.map((p) => (
        <Stack key={String(p.dataKey)} direction="row" alignItems="center" gap={2}>
          <Box sx={{ width: 8, height: 8, borderRadius: '2px', bgcolor: p.color ?? (p.payload as { fill?: string })?.fill }} />
          <Typography variant="caption" sx={{ flex: 1 }}>
            {p.name}
          </Typography>
          <Typography variant="caption" className="tabular" fontWeight={650}>
            {p.value}
            {unit}
          </Typography>
        </Stack>
      ))}
    </Box>
  );
}

export function TrendChart({
  data,
  series,
  height = 240,
  xKey = 'label',
}: {
  data: Record<string, string | number>[];
  series: { key: string; name: string; color?: string }[];
  height?: number;
  xKey?: string;
}) {
  const a = useAxis();
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
        <defs>
          {series.map((s, i) => (
            <linearGradient key={s.key} id={`fill-${s.key}`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={s.color ?? chart[i]} stopOpacity={0.18} />
              <stop offset="100%" stopColor={s.color ?? chart[i]} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid vertical={false} stroke={a.grid} strokeDasharray="0" />
        <XAxis dataKey={xKey} tick={a.tick} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={18} />
        <YAxis tick={a.tick} tickLine={false} axisLine={false} allowDecimals={false} width={44} />
        <Tooltip content={<ChartTooltip />} cursor={{ stroke: a.grid, strokeWidth: 1 }} />
        {series.map((s, i) => (
          <Area key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={s.color ?? chart[i]} strokeWidth={2} fill={`url(#fill-${s.key})`} animationDuration={600} dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: a.paper }} />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function BarsChart({
  data,
  dataKey = 'value',
  height = 240,
  layout = 'horizontal',
  color = chart[0],
  highlightMax,
  unit,
}: {
  data: { label: string; value: number }[];
  dataKey?: string;
  height?: number;
  layout?: 'horizontal' | 'vertical';
  color?: string;
  highlightMax?: boolean;
  unit?: string;
}) {
  const a = useAxis();
  const max = Math.max(...data.map((d) => d.value));
  const vertical = layout === 'vertical';
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout={vertical ? 'vertical' : 'horizontal'} margin={{ top: 4, right: 12, left: vertical ? 4 : -18, bottom: 0 }} barCategoryGap={vertical ? 6 : '22%'}>
        <CartesianGrid horizontal={!vertical} vertical={vertical} stroke={a.grid} />
        {/* Recharts does not look inside fragments, so axes are configured directly */}
        <XAxis
          type={vertical ? 'number' : 'category'}
          dataKey={vertical ? undefined : 'label'}
          tick={a.tick}
          tickLine={false}
          axisLine={false}
          allowDecimals={false}
          interval={vertical ? 'preserveEnd' : 0}
          minTickGap={4}
        />
        <YAxis
          type={vertical ? 'category' : 'number'}
          dataKey={vertical ? 'label' : undefined}
          tick={a.tick}
          tickLine={false}
          axisLine={false}
          allowDecimals={false}
          width={vertical ? 112 : 44}
        />
        <Tooltip content={<ChartTooltip unit={unit} />} cursor={{ fill: a.grid, opacity: 0.4 }} />
        <Bar dataKey={dataKey} name="Visitors" radius={vertical ? [0, 4, 4, 0] : [4, 4, 0, 0]} animationDuration={600} maxBarSize={vertical ? 18 : 28}>
          {data.map((d, i) => (
            <Cell key={i} fill={color} fillOpacity={highlightMax ? (d.value === max ? 1 : 0.42) : 1} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function DonutChart({ data, height = 200, centerLabel }: { data: { label: string; value: number }[]; height?: number; centerLabel?: string }) {
  const a = useAxis();
  const total = data.reduce((s, d) => s + d.value, 0);
  return (
    <Stack direction="row" flexWrap="wrap" alignItems="center" justifyContent="center" gap={5}>
      <Box sx={{ position: 'relative', width: height, height, flexShrink: 0 }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="label" innerRadius="66%" outerRadius="96%" paddingAngle={1.5} stroke={a.paper} strokeWidth={2} animationDuration={600}>
              {data.map((_, i) => (
                <Cell key={i} fill={chart[i % chart.length]} />
              ))}
            </Pie>
            <Tooltip content={<ChartTooltip />} />
          </PieChart>
        </ResponsiveContainer>
        <Stack sx={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
          <Typography className="tabular" sx={{ fontSize: 22, fontWeight: 650 }}>
            {total}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {centerLabel ?? 'Total'}
          </Typography>
        </Stack>
      </Box>
      <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0, flex: '1 1 170px', minWidth: 0 }}>
        {data.map((d, i) => (
          <Stack component="li" key={d.label} direction="row" alignItems="center" gap={2} sx={{ py: 1 }}>
            <Box sx={{ width: 8, height: 8, borderRadius: '2px', bgcolor: chart[i % chart.length], flexShrink: 0 }} />
            <Typography variant="body2" sx={{ flex: 1 }} noWrap>
              {d.label}
            </Typography>
            <Typography variant="body2" className="tabular" fontWeight={600}>
              {d.value}
            </Typography>
            <Typography variant="caption" className="tabular" color="text.secondary" sx={{ width: 36, textAlign: 'right' }}>
              {total ? Math.round((d.value / total) * 100) : 0}%
            </Typography>
          </Stack>
        ))}
      </Box>
    </Stack>
  );
}
