import { useMemo, useState } from 'react';
import { Check, Pause, Pencil, Play, Plus, Trash2 } from 'lucide-react';
import type { CurrencyCode, SubscriptionRecord } from '../lib/types';
import {
  BILLING_CYCLE_LABELS,
  formatMoney,
  formatShortDate,
  getMonthlyEquivalent,
  getRenewalCountdown,
} from '../lib/validation';
import { CalendarStrip } from './CalendarStrip';

interface SubscriptionsViewProps {
  currency: CurrencyCode;
  subscriptions: SubscriptionRecord[];
  loading: boolean;
  onOpenNew: () => void;
  onEdit: (sub: SubscriptionRecord) => void;
  onDelete: (sub: SubscriptionRecord) => void;
  onToggleStatus: (sub: SubscriptionRecord) => Promise<void>;
  onRecordPayment: (sub: SubscriptionRecord) => Promise<void>;
}

export function SubscriptionsView({
  currency,
  subscriptions,
  loading,
  onOpenNew,
  onEdit,
  onDelete,
  onToggleStatus,
  onRecordPayment,
}: SubscriptionsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'paused'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const activeSubs = useMemo(
    () => subscriptions.filter((s) => s.status === 'active'),
    [subscriptions]
  );

  const monthlyRunRate = useMemo(
    () =>
      activeSubs.reduce(
        (sum, s) => sum + getMonthlyEquivalent(s.amount, s.billingCycle),
        0
      ),
    [activeSubs]
  );

  const annualRunRate = monthlyRunRate * 12;

  const filtered = useMemo(() => {
    if (statusFilter === 'all') return subscriptions;
    return subscriptions.filter((s) => s.status === statusFilter);
  }, [subscriptions, statusFilter]);

  const handleToggle = async (sub: SubscriptionRecord) => {
    setBusyId(sub.id);
    try {
      await onToggleStatus(sub);
    } finally {
      setBusyId(null);
    }
  };

  const handleRecord = async (sub: SubscriptionRecord) => {
    setBusyId(sub.id);
    try {
      await onRecordPayment(sub);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Run-rate KPI strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 bg-white border border-[#E5E7EB] rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-[#E5E7EB]">
        <div className="p-5 md:p-6">
          <p className="text-xs font-medium text-[#64748B]">Monthly run rate</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#0F172A] mt-2">
            {formatMoney(monthlyRunRate, currency)}
          </p>
          <p className="text-xs text-[#64748B] mt-1">Normalized across billing cycles</p>
        </div>
        <div className="p-5 md:p-6">
          <p className="text-xs font-medium text-[#64748B]">Estimated annual cost</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#0F172A] mt-2">
            {formatMoney(annualRunRate, currency)}
          </p>
          <p className="text-xs text-[#64748B] mt-1">Active subscriptions only</p>
        </div>
        <div className="p-5 md:p-6">
          <p className="text-xs font-medium text-[#64748B]">Active services</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#0F172A] mt-2">
            {activeSubs.length}
          </p>
          <p className="text-xs text-[#64748B] mt-1">
            {subscriptions.length - activeSubs.length} paused
          </p>
        </div>
      </section>

      {/* 21-day Calendar Strip */}
      <CalendarStrip
        subscriptions={subscriptions}
        currency={currency}
        onRecordPayment={onRecordPayment}
        onAddSubscription={onOpenNew}
        title="Renewal calendar strip"
      />

      {/* Toolbar & Subscriptions Table */}
      <section className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center p-0.5 bg-[#F1F5F9] rounded-lg">
            {(['all', 'active', 'paused'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap ${
                  statusFilter === status
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onOpenNew}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-[#0F172A] text-white rounded-lg hover:bg-[#1E293B] transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Add subscription
          </button>
        </div>

        {loading ? (
          <div className="p-6 space-y-3 animate-pulse">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-11 bg-[#F8FAFC] rounded" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-[#334155]">
              {subscriptions.length === 0
                ? 'No recurring subscriptions yet'
                : `No ${statusFilter} subscriptions`}
            </p>
            <p className="text-xs text-[#64748B] mt-1 mb-5">
              Add streaming plans, software, utilities, or memberships to track upcoming renewal dates.
            </p>
            {subscriptions.length === 0 && (
              <button
                type="button"
                onClick={onOpenNew}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#0F172A] text-white rounded-lg hover:bg-[#1E293B] transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add first subscription
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E5E7EB] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                  <th className="py-3 px-4">Service</th>
                  <th className="py-3 px-4 whitespace-nowrap">Cycle</th>
                  <th className="py-3 px-4 whitespace-nowrap">Next renewal</th>
                  <th className="py-3 px-4 whitespace-nowrap">Status</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Charge</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Monthly eq.</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {filtered.map((sub) => {
                  const cd = getRenewalCountdown(sub.nextRenewalDate);
                  const monthlyEq = getMonthlyEquivalent(sub.amount, sub.billingCycle);
                  const isPaused = sub.status === 'paused';
                  return (
                    <tr
                      key={sub.id}
                      className={`hover:bg-[#F8FAFC]/80 transition-colors ${
                        isPaused ? 'opacity-70' : ''
                      }`}
                    >
                      <td className="py-3 px-4 min-w-[200px]">
                        <p className="text-sm font-medium text-[#0F172A]">
                          {sub.name}
                        </p>
                        <p className="text-xs text-[#64748B] mt-0.5">
                          {sub.category}
                          {sub.note ? (
                            <>
                              <span aria-hidden="true" className="mx-1.5">·</span>
                              <span>{sub.note}</span>
                            </>
                          ) : null}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#475569] whitespace-nowrap">
                        {BILLING_CYCLE_LABELS[sub.billingCycle]}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p className="font-mono tabular-nums text-xs text-[#0F172A]">
                          {formatShortDate(sub.nextRenewalDate)}
                        </p>
                        {!isPaused && (
                          <p
                            className={`text-[11px] mt-0.5 ${
                              cd.urgency === 'overdue'
                                ? 'text-[#B91C1C] font-medium'
                                : cd.urgency === 'soon'
                                  ? 'text-[#B45309] font-medium'
                                  : 'text-[#64748B]'
                            }`}
                          >
                            {cd.label}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs whitespace-nowrap">
                        <span
                          className={
                            isPaused ? 'text-[#64748B]' : 'text-[#0F766E] font-medium'
                          }
                        >
                          {isPaused ? 'Paused' : 'Active'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-sm font-medium text-[#0F172A] whitespace-nowrap">
                        {formatMoney(sub.amount, currency)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-[#64748B] whitespace-nowrap">
                        {formatMoney(monthlyEq, currency)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {!isPaused && (
                            <button
                              type="button"
                              disabled={busyId === sub.id}
                              onClick={() => void handleRecord(sub)}
                              title="Log payment & advance renewal date"
                              aria-label={`Mark ${sub.name} paid`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0F172A] border border-[#CBD5E1] rounded-md hover:bg-[#F1F5F9] disabled:opacity-50 transition-colors mr-1"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Paid
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busyId === sub.id}
                            onClick={() => void handleToggle(sub)}
                            title={isPaused ? 'Resume subscription' : 'Pause subscription'}
                            aria-label={`${isPaused ? 'Resume' : 'Pause'} ${sub.name}`}
                            className="w-8 h-8 inline-flex items-center justify-center rounded-md text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors"
                          >
                            {isPaused ? (
                              <Play className="w-3.5 h-3.5" />
                            ) : (
                              <Pause className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => onEdit(sub)}
                            aria-label={`Edit ${sub.name}`}
                            className="w-8 h-8 inline-flex items-center justify-center rounded-md text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(sub)}
                            aria-label={`Delete ${sub.name}`}
                            className="w-8 h-8 inline-flex items-center justify-center rounded-md text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
