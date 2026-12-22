import { useMemo, useState } from 'react';
import { CalendarCheck, Check, ChevronLeft, ChevronRight } from 'lucide-react';
import type { CurrencyCode, SubscriptionRecord } from '../lib/types';
import {
  addDaysISO,
  BILLING_CYCLE_LABELS,
  formatMoney,
  formatShortDate,
  getRenewalCountdown,
  getTodayISO,
  parseISODate,
} from '../lib/validation';

interface CalendarStripProps {
  subscriptions: SubscriptionRecord[];
  currency: CurrencyCode;
  onRecordPayment: (sub: SubscriptionRecord) => Promise<void>;
  onAddSubscription?: () => void;
  title?: string;
  compact?: boolean;
}

export function CalendarStrip({
  subscriptions,
  currency,
  onRecordPayment,
  onAddSubscription,
  title = 'Upcoming renewals',
  compact = false,
}: CalendarStripProps) {
  const todayISO = getTodayISO();
  const [windowStartOffset, setWindowStartOffset] = useState(0);
  const [selectedDate, setSelectedDate] = useState<string>(todayISO);
  const [recordingId, setRecordingId] = useState<string | null>(null);

  const dayCount = compact ? 14 : 21;

  const activeSubs = useMemo(
    () => subscriptions.filter((s) => s.status === 'active'),
    [subscriptions]
  );

  const byDate = useMemo(() => {
    const map = new Map<string, SubscriptionRecord[]>();
    for (const sub of activeSubs) {
      const existing = map.get(sub.nextRenewalDate) ?? [];
      existing.push(sub);
      map.set(sub.nextRenewalDate, existing);
    }
    return map;
  }, [activeSubs]);

  const overdueSubs = useMemo(
    () => activeSubs.filter((s) => s.nextRenewalDate < todayISO),
    [activeSubs, todayISO]
  );

  const days = useMemo(() => {
    const startISO = addDaysISO(todayISO, windowStartOffset);
    return Array.from({ length: dayCount }, (_, i) => {
      const iso = addDaysISO(startISO, i);
      const dt = parseISODate(iso);
      const subs = byDate.get(iso) ?? [];
      const total = subs.reduce((acc, s) => acc + s.amount, 0);
      return {
        iso,
        weekday: dt.toLocaleDateString('en-US', { weekday: 'short' }),
        dayNum: dt.getDate(),
        monthShort: dt.toLocaleDateString('en-US', { month: 'short' }),
        isToday: iso === todayISO,
        subs,
        total,
      };
    });
  }, [todayISO, windowStartOffset, dayCount, byDate]);

  const windowMonthLabel = useMemo(() => {
    if (!days.length) return '';
    const first = days[0];
    const last = days[days.length - 1];
    return first.monthShort === last.monthShort
      ? first.monthShort
      : `${first.monthShort} – ${last.monthShort}`;
  }, [days]);

  const selectedSubs = byDate.get(selectedDate) ?? [];
  const nextUpcomingInWindow = useMemo(() => {
    const inRange = activeSubs
      .filter((s) => s.nextRenewalDate >= days[0]?.iso && s.nextRenewalDate <= days[days.length - 1]?.iso)
      .sort((a, b) => a.nextRenewalDate.localeCompare(b.nextRenewalDate));
    return inRange;
  }, [activeSubs, days]);

  const windowTotal = nextUpcomingInWindow.reduce((sum, s) => sum + s.amount, 0);

  const handlePay = async (sub: SubscriptionRecord) => {
    setRecordingId(sub.id);
    try {
      await onRecordPayment(sub);
    } finally {
      setRecordingId(null);
    }
  };

  return (
    <section className="bg-white border border-[#E5E7EB] rounded-xl p-5 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <div>
          <h2 className="font-display text-base font-semibold text-[#0F172A]">
            {title}
          </h2>
          <p className="text-xs text-[#64748B] mt-0.5">
            {windowMonthLabel}
            <span aria-hidden="true" className="mx-1.5">·</span>
            <span className="font-mono tabular-nums text-[#334155]">
              {nextUpcomingInWindow.length} {nextUpcomingInWindow.length === 1 ? 'bill' : 'bills'}
            </span>
            <span aria-hidden="true" className="mx-1.5">·</span>
            <span className="font-mono tabular-nums text-[#334155]">
              {formatMoney(windowTotal, currency)} due in window
            </span>
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {windowStartOffset !== 0 && (
            <button
              type="button"
              onClick={() => {
                setWindowStartOffset(0);
                setSelectedDate(todayISO);
              }}
              className="px-2.5 py-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9] rounded-md transition-colors whitespace-nowrap"
            >
              Today
            </button>
          )}
          <button
            type="button"
            onClick={() => setWindowStartOffset((prev) => prev - 7)}
            aria-label="Previous week"
            className="w-8 h-8 inline-flex items-center justify-center rounded-md border border-[#E5E7EB] text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC] transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setWindowStartOffset((prev) => prev + 7)}
            aria-label="Next week"
            className="w-8 h-8 inline-flex items-center justify-center rounded-md border border-[#E5E7EB] text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC] transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Horizontal Calendar Strip */}
      <div className="calendar-scroll overflow-x-auto pb-2 -mx-1 px-1">
        <div
          className="grid gap-1.5"
          style={{
            gridTemplateColumns: `repeat(${dayCount}, minmax(56px, 1fr))`,
          }}
        >
          {days.map((day) => {
            const isSelected = selectedDate === day.iso;
            const hasRenewal = day.subs.length > 0;
            return (
              <button
                key={day.iso}
                type="button"
                onClick={() => setSelectedDate(day.iso)}
                className={`flex flex-col items-center justify-between py-2.5 px-1.5 rounded-lg border text-center transition-colors min-h-[78px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A] ${
                  isSelected
                    ? 'bg-[#0F172A] border-[#0F172A] text-white'
                    : hasRenewal
                      ? 'bg-[#F8FAFC] border-[#CBD5E1] text-[#0F172A] hover:border-[#64748B]'
                      : 'bg-white border-[#F1F5F9] text-[#475569] hover:bg-[#F8FAFC] hover:border-[#E2E8F0]'
                }`}
              >
                <span
                  className={`text-[11px] font-medium ${
                    isSelected
                      ? 'text-slate-300'
                      : day.isToday
                        ? 'text-[#0F766E]'
                        : 'text-[#64748B]'
                  }`}
                >
                  {day.isToday ? 'Today' : day.weekday}
                </span>
                <span className="font-mono tabular-nums text-sm font-semibold mt-0.5">
                  {day.dayNum}
                </span>
                <div className="h-4 mt-1 flex items-center justify-center">
                  {hasRenewal ? (
                    <span
                      className={`font-mono tabular-nums text-[10px] font-medium leading-none ${
                        isSelected ? 'text-[#5EEAD4]' : 'text-[#B45309]'
                      }`}
                    >
                      {formatMoney(day.total, currency, { compact: true }).replace(/\.00$/, '')}
                    </span>
                  ) : (
                    <span className="text-[10px] text-transparent" aria-hidden="true">
                      0
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Day / Upcoming List */}
      <div className="mt-4 pt-4 border-t border-[#F1F5F9]">
        {overdueSubs.length > 0 && (
          <div className="mb-3 pb-3 border-b border-[#F1F5F9]">
            <p className="text-xs font-medium text-[#B91C1C] mb-2">
              Past due renewals ({overdueSubs.length})
            </p>
            <div className="divide-y divide-[#F1F5F9]">
              {overdueSubs.map((sub) => (
                <div
                  key={sub.id}
                  className="py-2 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#0F172A] truncate">
                      {sub.name}
                    </p>
                    <p className="text-xs text-[#64748B]">
                      {sub.category}
                      <span aria-hidden="true" className="mx-1.5">·</span>
                      {BILLING_CYCLE_LABELS[sub.billingCycle]}
                      <span aria-hidden="true" className="mx-1.5">·</span>
                      <span className="text-[#B91C1C]">
                        Due {formatShortDate(sub.nextRenewalDate)}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono tabular-nums text-sm font-medium text-[#0F172A]">
                      {formatMoney(sub.amount, currency)}
                    </span>
                    <button
                      type="button"
                      disabled={recordingId === sub.id}
                      onClick={() => void handlePay(sub)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] border border-[#CBD5E1] rounded-md hover:bg-[#F1F5F9] disabled:opacity-50 transition-colors whitespace-nowrap"
                    >
                      <Check className="w-3.5 h-3.5" />
                      {recordingId === sub.id ? 'Saving...' : 'Mark paid'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {selectedSubs.length > 0 ? (
          <div>
            <p className="text-xs font-medium text-[#475569] mb-2">
              Renewing on {formatShortDate(selectedDate)}
            </p>
            <div className="divide-y divide-[#F1F5F9]">
              {selectedSubs.map((sub) => (
                <div
                  key={sub.id}
                  className="py-2.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#0F172A] truncate">
                      {sub.name}
                    </p>
                    <p className="text-xs text-[#64748B]">
                      {sub.category}
                      <span aria-hidden="true" className="mx-1.5">·</span>
                      {BILLING_CYCLE_LABELS[sub.billingCycle]}
                      {sub.note ? (
                        <>
                          <span aria-hidden="true" className="mx-1.5">·</span>
                          <span>{sub.note}</span>
                        </>
                      ) : null}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono tabular-nums text-sm font-medium text-[#0F172A]">
                      {formatMoney(sub.amount, currency)}
                    </span>
                    <button
                      type="button"
                      disabled={recordingId === sub.id}
                      onClick={() => void handlePay(sub)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] border border-[#CBD5E1] rounded-md hover:bg-[#F1F5F9] disabled:opacity-50 transition-colors whitespace-nowrap"
                    >
                      <Check className="w-3.5 h-3.5" />
                      {recordingId === sub.id ? 'Saving...' : 'Mark paid'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : nextUpcomingInWindow.length > 0 ? (
          <div>
            <p className="text-xs text-[#64748B] mb-2">
              No renewals on {formatShortDate(selectedDate)}. Next due in this window:
            </p>
            <div className="divide-y divide-[#F1F5F9]">
              {nextUpcomingInWindow.slice(0, 3).map((sub) => {
                const cd = getRenewalCountdown(sub.nextRenewalDate);
                return (
                  <div
                    key={sub.id}
                    className="py-2 flex flex-wrap items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedDate(sub.nextRenewalDate)}
                      className="text-left min-w-0 hover:opacity-80 transition-opacity"
                    >
                      <p className="text-sm font-medium text-[#0F172A] truncate">
                        {sub.name}
                      </p>
                      <p className="text-xs text-[#64748B]">
                        {formatShortDate(sub.nextRenewalDate)}
                        <span aria-hidden="true" className="mx-1.5">·</span>
                        <span
                          className={
                            cd.urgency === 'soon' ? 'text-[#B45309] font-medium' : ''
                          }
                        >
                          {cd.label}
                        </span>
                        <span aria-hidden="true" className="mx-1.5">·</span>
                        {BILLING_CYCLE_LABELS[sub.billingCycle]}
                      </p>
                    </button>
                    <span className="font-mono tabular-nums text-sm font-medium text-[#0F172A]">
                      {formatMoney(sub.amount, currency)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 py-1">
            <div className="flex items-center gap-2.5 text-sm text-[#64748B]">
              <CalendarCheck className="w-4 h-4 text-[#94A3B8] shrink-0" />
              <span>No renewals scheduled in this window.</span>
            </div>
            {onAddSubscription && (
              <button
                type="button"
                onClick={onAddSubscription}
                className="text-xs font-medium text-[#0F172A] underline underline-offset-4 hover:text-[#334155] whitespace-nowrap"
              >
                Add subscription
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
