import { zodResolver } from '@hookform/resolvers/zod';
import { Alert, Box, Button, Checkbox, Divider, FormControlLabel, IconButton, InputAdornment, Link, Stack, TextField, Tooltip, Typography } from '@mui/material';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { useAppDispatch } from '@/app/store';
import { homePath } from '@/app/config/navigation';
import { DEMO_ENABLED, GUEST_ONLY } from '@/app/config/runtime';
import { signIn, startGuest } from '@/services/actions';
import { ApiError } from '@/services/api/http';
import { palette } from '@/theme/tokens';
import { AuthLayout } from './AuthLayout';

const schema = z.object({
  email: z.string().trim().min(1, 'Enter your work email').email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
  remember: z.boolean(),
});
type Form = z.infer<typeof schema>;

/** One click into the demo with every screen open. The role picker stays one link away. */
function GuestEntry({ primary }: { primary?: boolean }) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  return (
    <>
      <Button
        fullWidth
        size="large"
        endIcon={<ArrowRight size={17} />}
        onClick={() => {
          dispatch(startGuest());
          navigate(homePath('ADMIN'), { replace: true });
        }}
        {...(primary ? { variant: 'contained' as const } : { sx: { bgcolor: palette.lime, color: palette.graphite, '&:hover': { bgcolor: '#B9E85A' } } })}
      >
        Continue as guest
      </Button>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', textAlign: 'center', mt: 2 }}>
        No account needed. Every screen is open, on sample data, and nothing is saved.
      </Typography>
      <Box sx={{ textAlign: 'center', mt: 3 }}>
        <Link component={RouterLink} to="/demo" variant="body2" underline="hover" fontWeight={550}>
          Explore demo by role
        </Link>
      </Box>
    </>
  );
}

/** Static hosting without an API: there is nothing to sign in to, so guests go straight in. */
function GuestOnlyLogin() {
  return (
    <AuthLayout>
      <Typography variant="h3" component="h1">
        Welcome to GateFlow
      </Typography>
      <Typography color="text.secondary" sx={{ mt: 2 }}>
        Explore the full visitor management workspace as a guest.
      </Typography>
      <Alert severity="info" sx={{ mt: 6, mb: 8 }}>
        This hosted preview runs in your browser with no server behind it, so account sign-in is switched off here.
      </Alert>
      <GuestEntry primary />
    </AuthLayout>
  );
}

function AccountLogin() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const expired = new URLSearchParams(location.search).get('expired');
  const { register, handleSubmit, formState } = useForm<Form>({ resolver: zodResolver(schema), defaultValues: { email: '', password: '', remember: true } });

  const onSubmit = async (f: Form) => {
    setError(null);
    try {
      const user = await dispatch(signIn(f.email, f.password, f.remember));
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from ?? homePath(user.baseRole), { replace: true });
    } catch (e) {
      if (e instanceof ApiError && (e.code === 'NETWORK' || e.status >= 500 || e.status === 404 || e.status === 405)) {
        setError(DEMO_ENABLED ? 'The GateFlow server is not reachable, so account sign-in is unavailable right now. You can continue as a guest below.' : 'The GateFlow server is not reachable. Please try again shortly.');
      } else if (e instanceof ApiError && e.status === 429) {
        setError('Too many sign-in attempts. Please wait a few minutes and try again.');
      } else {
        setError(e instanceof Error ? e.message : 'Sign-in failed');
      }
    }
  };

  return (
    <AuthLayout>
      <Typography variant="h3" component="h1">
        Welcome to GateFlow
      </Typography>
      <Typography color="text.secondary" sx={{ mt: 2 }}>
        Sign in to manage visitors at your facility.
      </Typography>

      {expired && (
        <Alert severity="info" sx={{ mt: 6 }}>
          Your session expired. Please sign in again.
        </Alert>
      )}
      {error && (
        <Alert severity="error" sx={{ mt: 6 }}>
          {error}
        </Alert>
      )}

      <Box component="form" noValidate onSubmit={handleSubmit(onSubmit)} sx={{ mt: 8 }}>
        <Stack gap={4}>
          <TextField label="Work email" type="email" autoComplete="username" autoFocus {...register('email')} error={!!formState.errors.email} helperText={formState.errors.email?.message} size="medium" />
          <TextField
            label="Password"
            type={show ? 'text' : 'password'}
            autoComplete="current-password"
            {...register('password')}
            error={!!formState.errors.password}
            helperText={formState.errors.password?.message}
            size="medium"
            InputProps={{
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow((s) => !s)} edge="end" size="small">
                    {show ? <EyeOff size={17} /> : <Eye size={17} />}
                  </IconButton>
                </InputAdornment>
              ),
            }}
          />
          <Stack direction="row" alignItems="center" justifyContent="space-between">
            <FormControlLabel control={<Checkbox defaultChecked {...register('remember')} />} label={<Typography variant="body2">Remember me</Typography>} />
            <Link component={RouterLink} to="/forgot-password" variant="body2" underline="hover" fontWeight={550}>
              Forgot password?
            </Link>
          </Stack>
          <Button type="submit" variant="contained" size="large" disabled={formState.isSubmitting} endIcon={<ArrowRight size={17} />}>
            {formState.isSubmitting ? 'Signing in…' : 'Sign in'}
          </Button>
        </Stack>
      </Box>

      {DEMO_ENABLED && (
        <>
          <Divider sx={{ my: 6, fontSize: 12, color: 'text.secondary' }}>or</Divider>
          <GuestEntry />
        </>
      )}

      <Stack direction="row" gap={2} sx={{ mt: 6 }}>
        {['Google', 'Microsoft'].map((p) => (
          <Tooltip key={p} title="Single sign-on becomes available once your organization connects an identity provider">
            <span style={{ flex: 1 }}>
              <Button fullWidth variant="outlined" disabled size="small">
                {p} SSO · soon
              </Button>
            </span>
          </Tooltip>
        ))}
      </Stack>
    </AuthLayout>
  );
}

export default function LoginPage() {
  return GUEST_ONLY ? <GuestOnlyLogin /> : <AccountLogin />;
}
