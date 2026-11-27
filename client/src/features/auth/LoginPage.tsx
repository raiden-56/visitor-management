import { zodResolver } from '@hookform/resolvers/zod';
import { Alert, Box, Button, Checkbox, Divider, FormControlLabel, IconButton, InputAdornment, Link, Stack, TextField, Tooltip, Typography } from '@mui/material';
import { ArrowRight, Eye, EyeOff, FlaskConical } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { useAppDispatch } from '@/app/store';
import { homePath } from '@/app/config/navigation';
import { signIn } from '@/services/actions';
import { ApiError } from '@/services/api/http';
import { palette } from '@/theme/tokens';
import { AuthLayout } from './AuthLayout';

/** Guest/demo mode can be switched off for a production deployment with VITE_ENABLE_DEMO=false. */
export const DEMO_ENABLED = import.meta.env.VITE_ENABLE_DEMO !== 'false';

const schema = z.object({
  email: z.string().trim().min(1, 'Enter your work email').email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
  remember: z.boolean(),
});
type Form = z.infer<typeof schema>;

export default function LoginPage() {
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
        setError('The GateFlow server is not reachable. Start the API (see README) or explore the demo instead.');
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

      {DEMO_ENABLED && (<>
      <Divider sx={{ my: 6, fontSize: 12, color: 'text.secondary' }}>or</Divider>

      <Button
        component={RouterLink}
        to="/demo"
        fullWidth
        size="large"
        startIcon={<FlaskConical size={17} />}
        sx={{ bgcolor: palette.lime, color: palette.graphite, '&:hover': { bgcolor: '#B9E85A' } }}
      >
        Explore Demo
      </Button>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', textAlign: 'center', mt: 2 }}>
        No account needed — sample data, nothing is saved.
      </Typography>
      </>)}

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
