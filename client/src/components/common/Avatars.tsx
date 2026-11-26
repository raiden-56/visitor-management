import { Avatar as MuiAvatar, Box } from '@mui/material';
import { initials, toneFor } from '@/utils/format';
import type { User, Visitor } from '@/types';

interface Props {
  size?: number;
  square?: boolean;
  ring?: boolean;
}

export function PersonAvatar({ name, src, size = 32, square, ring }: Props & { name: string; src?: string }) {
  return (
    <MuiAvatar
      src={src}
      alt={name}
      variant={square ? 'rounded' : 'circular'}
      sx={{
        width: size,
        height: size,
        fontSize: size * 0.38,
        fontWeight: 650,
        bgcolor: toneFor(name),
        color: '#fff',
        borderRadius: square ? `${Math.round(size * 0.18)}px` : '50%',
        boxShadow: ring ? (t) => `0 0 0 2px ${t.palette.background.paper}` : undefined,
        letterSpacing: '0.01em',
      }}
    >
      {initials(name)}
    </MuiAvatar>
  );
}

export function VisitorAvatar({ visitor, ...p }: Props & { visitor?: Visitor }) {
  if (!visitor) return <PersonAvatar name="?" {...p} />;
  return <PersonAvatar name={`${visitor.firstName} ${visitor.lastName}`} src={visitor.photoUrl} {...p} />;
}

export function UserAvatar({ user, ...p }: Props & { user?: User }) {
  return <PersonAvatar name={user ? `${user.firstName} ${user.lastName}` : '?'} {...p} />;
}

export function AvatarStack({ names, max = 4, size = 26 }: { names: { name: string; src?: string }[]; max?: number; size?: number }) {
  return (
    <Box sx={{ display: 'flex', '& > *:not(:first-of-type)': { ml: -2 } }}>
      {names.slice(0, max).map((n, i) => (
        <PersonAvatar key={i} name={n.name} src={n.src} size={size} ring />
      ))}
      {names.length > max && (
        <Box sx={{ width: size, height: size, borderRadius: '50%', bgcolor: 'surface.sunken', color: 'text.secondary', fontSize: 11, fontWeight: 600, display: 'grid', placeItems: 'center', ml: -2, boxShadow: (t) => `0 0 0 2px ${t.palette.background.paper}` }}>
          +{names.length - max}
        </Box>
      )}
    </Box>
  );
}
