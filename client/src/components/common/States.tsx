import { Box, Button, Skeleton, Stack, Typography } from '@mui/material';
import { AlertTriangle, type LucideIcon } from 'lucide-react';
import { Component, type ErrorInfo, type ReactNode } from 'react';

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  compact,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <Stack alignItems="center" textAlign="center" sx={{ py: compact ? 8 : 14, px: 6 }}>
      <Box
        sx={{
          width: 44,
          height: 44,
          borderRadius: '12px',
          display: 'grid',
          placeItems: 'center',
          bgcolor: 'surface.sunken',
          border: 1,
          borderColor: 'divider',
          color: 'text.secondary',
          mb: 4,
        }}
      >
        <Icon size={20} strokeWidth={1.75} />
      </Box>
      <Typography variant="h6">{title}</Typography>
      {description && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1, maxWidth: 360 }}>
          {description}
        </Typography>
      )}
      {action && <Box sx={{ mt: 5 }}>{action}</Box>}
    </Stack>
  );
}

export function ErrorState({ title = 'Something went wrong', description, onRetry }: { title?: string; description?: string; onRetry?: () => void }) {
  return (
    <EmptyState
      icon={AlertTriangle}
      title={title}
      description={description ?? 'We could not load this section. Your data is safe — try again in a moment.'}
      action={onRetry && <Button variant="outlined" onClick={onRetry}>Try again</Button>}
    />
  );
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <Box sx={{ p: 5 }} aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <Stack key={i} direction="row" alignItems="center" gap={4} sx={{ py: 2.5 }}>
          <Skeleton variant="circular" width={32} height={32} />
          <Skeleton variant="text" width="22%" />
          <Skeleton variant="text" width="18%" />
          <Skeleton variant="text" width="14%" sx={{ ml: 'auto' }} />
        </Stack>
      ))}
    </Box>
  );
}

export function DashboardSkeleton() {
  return (
    <Box aria-busy="true" aria-label="Loading dashboard">
      <Skeleton variant="text" width={240} height={40} />
      <Skeleton variant="rounded" height={112} sx={{ mt: 6, borderRadius: '14px' }} />
      <Box sx={{ display: 'grid', gridTemplateColumns: { md: '2fr 1fr' }, gap: 5, mt: 5 }}>
        <Skeleton variant="rounded" height={300} sx={{ borderRadius: '14px' }} />
        <Skeleton variant="rounded" height={300} sx={{ borderRadius: '14px' }} />
      </Box>
    </Box>
  );
}

export class ErrorBoundary extends Component<{ children: ReactNode; fallback?: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    // Hook for an error-reporting service (Sentry etc.)
    console.error('GateFlow UI error', error, info.componentStack);
  }
  render() {
    if (this.state.error) {
      return (
        this.props.fallback ?? (
          <ErrorState
            title="This screen ran into a problem"
            description={this.state.error.message}
            onRetry={() => this.setState({ error: null })}
          />
        )
      );
    }
    return this.props.children;
  }
}
