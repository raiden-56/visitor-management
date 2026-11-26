import { Box } from '@mui/material';
import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useToast, useIsDemo } from '@/hooks';
import { VisitorTicket } from './VisitorTicket';
import { passUrl, type PassData } from './usePassData';

/** Renders a print-only copy of the ticket so window.print() outputs just the pass. */
export function PrintableTicket({ data }: { data: PassData }) {
  const [host] = useState(() => {
    const el = document.createElement('div');
    el.className = 'gf-print-only';
    return el;
  });
  useEffect(() => {
    document.body.appendChild(host);
    return () => {
      host.remove();
    };
  }, [host]);
  return createPortal(
    <Box sx={{ width: 400 }}>
      <VisitorTicket data={data} />
    </Box>,
    host,
  );
}

export function usePassActions(data: PassData | null, node: React.RefObject<HTMLDivElement | null>) {
  const toast = useToast();
  const demo = useIsDemo();
  const [busy, setBusy] = useState<'download' | 'share' | null>(null);

  const fileBase = data ? `GateFlow-Pass-${data.visit.visitCode}-${data.visitor.firstName}` : 'GateFlow-Pass';

  const renderPng = useCallback(async () => {
    if (!node.current) throw new Error('Pass is not ready yet');
    const { toPng } = await import('html-to-image');
    return toPng(node.current, { pixelRatio: 3, cacheBust: true, backgroundColor: 'transparent', style: { transform: 'none' } });
  }, [node]);

  const download = useCallback(async () => {
    setBusy('download');
    try {
      const dataUrl = await renderPng();
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `${fileBase}.png`;
      a.click();
      toast('Pass downloaded');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not generate the pass image', 'error');
    } finally {
      setBusy(null);
    }
  }, [renderPng, fileBase, toast]);

  const print = useCallback(() => {
    window.print();
  }, []);

  const share = useCallback(async () => {
    if (!data) return;
    const url = passUrl(data.visit.passToken);
    const title = `Visitor pass — ${data.visitor.firstName} ${data.visitor.lastName}`;
    const text = `Your GateFlow visitor pass for ${data.organization?.name ?? 'your visit'}. Show the QR code at reception.`;
    setBusy('share');
    try {
      if (navigator.share) {
        // Prefer sharing the pass image itself when the platform supports files
        try {
          const blob = await (await fetch(await renderPng())).blob();
          const file = new File([blob], `${fileBase}.png`, { type: 'image/png' });
          if (navigator.canShare?.({ files: [file] })) {
            await navigator.share({ title, text, url, files: [file] });
            return;
          }
        } catch {
          /* fall through to URL share */
        }
        await navigator.share({ title, text, url });
      } else {
        await navigator.clipboard.writeText(url);
        toast(demo ? 'Pass link copied — demo links only open in this browser session' : 'Pass link copied to clipboard', 'info');
      }
    } catch (e) {
      if ((e as DOMException)?.name !== 'AbortError') {
        try {
          await navigator.clipboard.writeText(url);
          toast('Pass link copied to clipboard', 'info');
        } catch {
          toast('Sharing is not available on this device', 'error');
        }
      }
    } finally {
      setBusy(null);
    }
  }, [data, demo, fileBase, renderPng, toast]);

  return { download, print, share, busy };
}
