import { zodResolver } from '@hookform/resolvers/zod';
import { Alert, Box, Button, Stack, TextField, Typography } from '@mui/material';
import { ArrowLeft, MailCheck } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { api } from '@/services/api/endpoints';
import { AuthLayout } from './AuthLayout';

export function ForgotPasswordPage() {
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm<{ email: string }>({
    resolver: zodResolver(z.object({ email: z.string().trim().email('Enter a valid email address') })),
  });
  return (
    <AuthLayout>
      <Button component={RouterLink} to="/login" startIcon={<ArrowLeft size={16} />} size="small" sx={{ mb: 6, ml: -2, color: 'text.secondary' }}>
        Back to sign in
      </Button>
      {sent ? (
        <Box>
          <Box sx={{ width: 44, height: 44, borderRadius: '12px', bgcolor: 'rgba(36,107,69,.1)', color: 'primary.main', display: 'grid', placeItems: 'center', mb: 5 }}>
            <MailCheck size={22} />
          </Box>
          <Typography variant="h4" component="h1">
            Check your inbox
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 2 }}>
            If an account exists for <b>{sent}</b>, we've sent a link to reset your password. The link expires in 30 minutes.
          </Typography>
        </Box>
      ) : (
        <>
          <Typography variant="h3" component="h1">
            Reset your password
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 2 }}>
            Enter your work email and we'll send you a reset link.
          </Typography>
          {error && <Alert severity="error" sx={{ mt: 5 }}>{error}</Alert>}
          <Box
            component="form"
            noValidate
            sx={{ mt: 8 }}
            onSubmit={handleSubmit(async ({ email }) => {
              setError(null);
              try {
                await api.auth.forgotPassword(email);
                setSent(email);
              } catch (e) {
                setError(e instanceof Error ? e.message : 'Could not send the reset link');
              }
            })}
          >
            <Stack gap={4}>
              <TextField label="Work email" type="email" autoFocus size="medium" {...register('email')} error={!!formState.errors.email} helperText={formState.errors.email?.message} />
              <Button type="submit" variant="contained" size="large" disabled={formState.isSubmitting}>
                Send reset link
              </Button>
            </Stack>
          </Box>
        </>
      )}
    </AuthLayout>
  );
}

const resetSchema = z
  .object({
    password: z
      .string()
      .min(10, 'Use at least 10 characters')
      .regex(/[A-Z]/, 'Include an uppercase letter')
      .regex(/[0-9]/, 'Include a number'),
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, { message: 'Passwords do not match', path: ['confirm'] });

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token');
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm<z.infer<typeof resetSchema>>({ resolver: zodResolver(resetSchema) });
  return (
    <AuthLayout>
      <Typography variant="h3" component="h1">
        Choose a new password
      </Typography>
      <Typography color="text.secondary" sx={{ mt: 2 }}>
        At least 10 characters, with an uppercase letter and a number.
      </Typography>
      {!token && <Alert severity="warning" sx={{ mt: 5 }}>This reset link is missing its token. Request a new link from the sign-in page.</Alert>}
      {error && <Alert severity="error" sx={{ mt: 5 }}>{error}</Alert>}
      <Box
        component="form"
        noValidate
        sx={{ mt: 8 }}
        onSubmit={handleSubmit(async ({ password }) => {
          setError(null);
          try {
            await api.auth.resetPassword(token!, password);
            navigate('/login', { replace: true });
          } catch (e) {
            setError(e instanceof Error ? e.message : 'Could not reset the password');
          }
        })}
      >
        <Stack gap={4}>
          <TextField label="New password" type="password" autoComplete="new-password" size="medium" {...register('password')} error={!!formState.errors.password} helperText={formState.errors.password?.message} />
          <TextField label="Confirm password" type="password" autoComplete="new-password" size="medium" {...register('confirm')} error={!!formState.errors.confirm} helperText={formState.errors.confirm?.message} />
          <Button type="submit" variant="contained" size="large" disabled={!token || formState.isSubmitting}>
            Update password
          </Button>
        </Stack>
      </Box>
    </AuthLayout>
  );
}
