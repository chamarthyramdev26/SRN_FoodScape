import { AlertCircle, CheckCircle2, Clock } from 'lucide-react';
import { Badge } from './Badge';

/**
 * Customer-facing static preparation estimate & simplified order status.
 * Statuses: PENDING, COMPLETED, CANCELLED.
 */
export function OrderPrepProgress({ order }) {
  if (!order) return null;
  const status = order.order_status || 'PENDING';
  const prep = order.prepTiming;

  if (status === 'CANCELLED') {
    return (
      <div className="rounded-2xl border border-[#D71920]/30 bg-[#FDE8E9] p-4 text-sm text-[#D71920] font-semibold">
        Order Status: ORDER CANCELLED
      </div>
    );
  }

  const isCompleted = status === 'COMPLETED' || status === 'COLLECTED';
  const estimateLabel =
    prep?.estimatedRangeText ||
    (order.calculated_prep_minutes
      ? `${order.calculated_prep_minutes} minutes`
      : '10–15 minutes');

  return (
    <div className="rounded-2xl border border-[#171717]/10 bg-[#FCF9F4] p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#171717]">
          <Clock className="h-4 w-4 text-[#D71920]" aria-hidden="true" />
          <span>
            Estimated preparation time: <strong>{estimateLabel}</strong>
          </span>
        </div>
        <Badge tone={isCompleted ? 'veg' : 'gold'}>
          {isCompleted ? 'ORDER COMPLETED' : 'ORDER PENDING'}
        </Badge>
      </div>

      {order.delay_notice && (
        <div className="rounded-xl border border-[#E9B84C] bg-[#FDF6E3] p-3 text-xs text-[#171717] flex items-start gap-2">
          <AlertCircle className="h-4 w-4 text-[#C9962B] shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            <strong>Kitchen Update:</strong> {order.delay_notice}
          </span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 pt-1">
        <div className="flex items-center gap-2.5 rounded-xl bg-white p-3 border border-[#171717]/8">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#D71920] text-white">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          </div>
          <span className="text-xs font-extrabold text-[#171717]">ORDER PENDING</span>
        </div>

        <div className="flex items-center gap-2.5 rounded-xl bg-white p-3 border border-[#171717]/8">
          <div
            className={[
              'flex h-7 w-7 items-center justify-center rounded-full',
              isCompleted ? 'bg-emerald-700 text-white' : 'bg-[#EDE1CF] text-[#5C554E]',
            ].join(' ')}
          >
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          </div>
          <span
            className={[
              'text-xs font-extrabold',
              isCompleted ? 'text-emerald-800' : 'text-[#5C554E]',
            ].join(' ')}
          >
            ORDER COMPLETED
          </span>
        </div>
      </div>
    </div>
  );
}
