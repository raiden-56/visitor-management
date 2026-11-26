/** In-memory ring buffer of recent server errors, exposed on the health endpoint. Ship to a log service in production. */
const MAX = 50;
const errors: { at: string; message: string; route?: string }[] = [];

export function recordError(message: string, route?: string) {
  errors.unshift({ at: new Date().toISOString(), message: message.slice(0, 300), route });
  if (errors.length > MAX) errors.pop();
}

export const recentErrors = (sinceMs = 24 * 3_600_000) => errors.filter((e) => Date.now() - Date.parse(e.at) < sinceMs);
