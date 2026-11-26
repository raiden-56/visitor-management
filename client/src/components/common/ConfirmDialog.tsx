import { Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField, Typography } from '@mui/material';
import { useEffect, useState } from 'react';

export interface ConfirmOptions {
  title: string;
  description?: React.ReactNode;
  confirmLabel?: string;
  tone?: 'danger' | 'primary';
  /** Ask for a reason; confirm stays disabled until it's filled when required. */
  reason?: { label: string; required?: boolean; placeholder?: string; options?: string[] };
  /** Require typing a phrase (for irreversible actions) */
  typeToConfirm?: string;
}

export function ConfirmDialog({
  open,
  options,
  onClose,
  onConfirm,
  pending,
}: {
  open: boolean;
  options: ConfirmOptions | null;
  onClose: () => void;
  onConfirm: (reason: string) => void;
  pending?: boolean;
}) {
  const [reason, setReason] = useState('');
  const [typed, setTyped] = useState('');
  useEffect(() => {
    if (open) {
      setReason('');
      setTyped('');
    }
  }, [open]);
  if (!options) return null;
  const blocked = (options.reason?.required && !reason.trim()) || (options.typeToConfirm && typed !== options.typeToConfirm);
  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth aria-labelledby="confirm-title">
      <DialogTitle id="confirm-title">{options.title}</DialogTitle>
      <DialogContent>
        {options.description && (
          <Typography variant="body2" color="text.secondary" component="div">
            {options.description}
          </Typography>
        )}
        {options.reason && (
          <>
            {options.reason.options && (
              <TextField select SelectProps={{ native: true }} label="Common reasons" sx={{ mt: 4 }} value="" onChange={(e) => e.target.value && setReason(e.target.value)}>
                <option value="">Choose…</option>
                {options.reason.options.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </TextField>
            )}
            <TextField
              autoFocus
              multiline
              minRows={2}
              sx={{ mt: 4 }}
              label={options.reason.label + (options.reason.required ? ' *' : '')}
              placeholder={options.reason.placeholder}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </>
        )}
        {options.typeToConfirm && (
          <TextField
            sx={{ mt: 4 }}
            label={`Type "${options.typeToConfirm}" to confirm`}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
          />
        )}
      </DialogContent>
      <DialogActions sx={{ px: 6, pb: 5 }}>
        <Button onClick={onClose} variant="text">
          Cancel
        </Button>
        <Button
          variant="contained"
          color={options.tone === 'danger' ? 'error' : 'primary'}
          disabled={!!blocked || pending}
          onClick={() => onConfirm(reason.trim())}
        >
          {options.confirmLabel ?? 'Confirm'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/** Small hook to drive a ConfirmDialog imperatively. */
export function useConfirm() {
  const [state, setState] = useState<{ options: ConfirmOptions; resolve: (r: string | null) => void } | null>(null);
  const confirm = (options: ConfirmOptions) => new Promise<string | null>((resolve) => setState({ options, resolve }));
  const dialog = (
    <ConfirmDialog
      open={!!state}
      options={state?.options ?? null}
      onClose={() => {
        state?.resolve(null);
        setState(null);
      }}
      onConfirm={(r) => {
        state?.resolve(r);
        setState(null);
      }}
    />
  );
  return { confirm, dialog };
}
