import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { PageHeader } from '../../components/layout/PageHeader';
import { apiRequest } from '../../services/apiClient';
import { formatCurrency } from '../../utils/formatters';

export function AdminPaymentsPage() {
  const [payments, setPayments] = useState([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [error, setError] = useState('');

  const loadPayments = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (methodFilter !== 'ALL') params.set('method', methodFilter);
      const data = await apiRequest(`/api/admin/payments?${params.toString()}`);
      setPayments(data.payments || []);
    } catch (err) {
      setError(err.message || 'Failed to load payments');
    }
  }, [statusFilter, methodFilter]);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  const handleVerify = async (paymentId) => {
    setError('');
    try {
      await apiRequest(`/api/admin/payments/${paymentId}/verify`, {
        method: 'POST',
        body: { note: 'Verified at VIT-AP Main Gate collection' },
      });
      await loadPayments();
    } catch (err) {
      setError(err.message || 'Verification failed');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payment Management"
        subtitle="Verify UPI or Cash payments collected at VIT-AP Main Gate. Only authorized staff can mark PENDING as PAID."
      />

      {error && (
        <div className="rounded-xl bg-[#FDE8E9] border border-[#D71920]/30 p-3 text-xs font-semibold text-[#D71920]">
          {error}
        </div>
      )}

      <Card padding="p-4" className="flex flex-wrap gap-4 items-center justify-between">
        <div className="flex flex-wrap gap-1.5">
          {['ALL', 'PENDING', 'PAID', 'CANCELLED'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={[
                'rounded-full px-3.5 py-1.5 text-xs font-bold cursor-pointer',
                statusFilter === st ? 'bg-[#D71920] text-white' : 'bg-[#F7F0E5]',
              ].join(' ')}
            >
              {st}
            </button>
          ))}
        </div>
        <div className="flex gap-1.5">
          {['ALL', 'UPI', 'Cash'].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMethodFilter(m)}
              className={[
                'rounded-full px-3.5 py-1.5 text-xs font-bold cursor-pointer',
                methodFilter === m ? 'bg-[#171717] text-white' : 'bg-[#F7F0E5]',
              ].join(' ')}
            >
              {m}
            </button>
          ))}
        </div>
      </Card>

      <div className="space-y-3">
        {payments.length === 0 ? (
          <Card padding="p-6" className="text-sm text-[#5C554E]">
            No payment records match the selected filters.
          </Card>
        ) : (
          payments.map((p) => (
            <Card key={p.id} padding="p-4 sm:p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-[#171717]">
                      {p.orders?.order_code || p.order_id}
                    </span>
                    <Badge tone={p.status === 'PAID' ? 'veg' : 'gold'}>
                      {p.status}
                    </Badge>
                    <Badge tone="ivory">{p.method}</Badge>
                  </div>
                  <p className="text-xs text-[#5C554E]">
                    {p.orders?.customer_name} ({p.orders?.customer_mobile}) • Created:{' '}
                    {p.istCreatedAt}
                  </p>
                  {p.istCollectedAt && (
                    <p className="text-xs text-emerald-700 font-semibold">
                      Verified at {p.istCollectedAt}
                      {p.admin_users?.email ? ` by ${p.admin_users.email}` : ''}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-4">
                  <span className="font-display text-xl font-black text-[#171717]">
                    {formatCurrency(p.amount)}
                  </span>
                  {p.status === 'PENDING' && (
                    <Button size="sm" onClick={() => handleVerify(p.id)}>
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      Verify & Mark PAID
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
