import { useCallback, useState } from 'react';
import { History } from 'lucide-react';
import { PageHeader } from '@/components/common/Layout';
import { FilterSelect } from '@/components/tables/DataTable';
import { VisitTable } from '@/features/visits/VisitTable';
import type { Visit, VisitStatus } from '@/types';
import { visitStatusMeta } from '@/app/config/labels';

const PAST: VisitStatus[] = ['CHECKED_OUT', 'NO_SHOW', 'REJECTED', 'CANCELLED', 'EXPIRED'];

export default function HistoryPage() {
  const [status, setStatus] = useState<VisitStatus | 'ALL'>('ALL');
  const filter = useCallback((v: Visit) => PAST.includes(v.status) && (status === 'ALL' || v.status === status), [status]);
  return (
    <>
      <PageHeader title="Visitor History" description="Completed, cancelled and declined visits." />
      <VisitTable
        filter={filter}
        preset="history"
        exportName="visitor-history"
        empty={{ icon: History, title: 'No past visits yet', description: 'Completed visits will appear here.' }}
        toolbar={<FilterSelect label="Outcome" value={status} onChange={setStatus} options={PAST.map((s) => ({ value: s, label: visitStatusMeta[s].label }))} width={180} />}
      />
    </>
  );
}
