import { Pencil, Plus, Target, Trash2 } from 'lucide-react';
import type { CurrencyCode, SavingsGoalRecord } from '../lib/types';
import {
  formatMoney,
  formatShortDate,
  getMonthsRemaining,
} from '../lib/validation';

interface SavingsGoalsViewProps {
  currency: CurrencyCode;
  goals: SavingsGoalRecord[];
  loading: boolean;
  onOpenNew: () => void;
  onEdit: (goal: SavingsGoalRecord) => void;
  onContribute: (goal: SavingsGoalRecord) => void;
  onDelete: (goal: SavingsGoalRecord) => void;
}

export function SavingsGoalsView({
  currency,
  goals,
  loading,
  onOpenNew,
  onEdit,
  onContribute,
  onDelete,
}: SavingsGoalsViewProps) {
  const totalSaved = goals.reduce((sum, g) => sum + g.currentAmount, 0);
  const totalTarget = goals.reduce((sum, g) => sum + g.targetAmount, 0);
  const overallPct =
    totalTarget > 0 ? Math.min(100, (totalSaved / totalTarget) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Totals strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 bg-white border border-[#E5E7EB] rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-[#E5E7EB]">
        <div className="p-5 md:p-6">
          <p className="text-xs font-medium text-[#64748B]">Total saved</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#0F766E] mt-2">
            {formatMoney(totalSaved, currency)}
          </p>
          <p className="text-xs text-[#64748B] mt-1">
            Across {goals.length} {goals.length === 1 ? 'goal' : 'goals'}
          </p>
        </div>
        <div className="p-5 md:p-6">
          <p className="text-xs font-medium text-[#64748B]">Combined target</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#0F172A] mt-2">
            {formatMoney(totalTarget, currency)}
          </p>
          <p className="text-xs text-[#64748B] mt-1 font-mono tabular-nums">
            {formatMoney(Math.max(0, totalTarget - totalSaved), currency)} remaining
          </p>
        </div>
        <div className="p-5 md:p-6 flex flex-col justify-between">
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-xs font-medium text-[#64748B]">Overall progress</p>
            <span className="font-mono tabular-nums text-sm font-semibold text-[#0F172A]">
              {overallPct.toFixed(0)}%
            </span>
          </div>
          <div className="w-full h-2 bg-[#F1F5F9] rounded-full overflow-hidden my-3">
            <div
              className="h-full bg-[#0F766E] rounded-full transition-all duration-300"
              style={{ width: `${overallPct}%` }}
            />
          </div>
          <p className="text-xs text-[#64748B]">
            {goals.filter((g) => g.currentAmount >= g.targetAmount).length} completed
          </p>
        </div>
      </section>

      <div className="flex items-center justify-between gap-4">
        <h2 className="font-display text-base font-semibold text-[#0F172A]">
          Active targets
        </h2>
        <button
          type="button"
          onClick={onOpenNew}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#0F172A] text-white rounded-lg hover:bg-[#1E293B] transition-colors whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          New goal
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 animate-pulse">
          {[0, 1].map((i) => (
            <div key={i} className="h-48 bg-white border border-[#E5E7EB] rounded-xl" />
          ))}
        </div>
      ) : goals.length === 0 ? (
        <section className="bg-white border border-[#E5E7EB] rounded-xl p-12 text-center">
          <Target className="w-7 h-7 text-[#94A3B8] mx-auto mb-3" />
          <p className="text-sm font-medium text-[#334155]">No savings goals yet</p>
          <p className="text-xs text-[#64748B] mt-1 mb-5">
            Create a goal with a target amount and date to calculate your monthly savings pace.
          </p>
          <button
            type="button"
            onClick={onOpenNew}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#0F172A] text-white rounded-lg hover:bg-[#1E293B] transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Create first goal
          </button>
        </section>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {goals.map((goal) => {
            const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
            const pct = Math.min(
              100,
              Math.max(0, (goal.currentAmount / goal.targetAmount) * 100)
            );
            const reached = goal.currentAmount >= goal.targetAmount;
            const monthsLeft = goal.targetDate
              ? getMonthsRemaining(goal.targetDate)
              : null;
            const suggestedMonthly =
              !reached && monthsLeft !== null && monthsLeft > 0
                ? remaining / monthsLeft
                : null;

            return (
              <article
                key={goal.id}
                className="bg-white border border-[#E5E7EB] rounded-xl p-6 flex flex-col justify-between gap-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-display text-base font-semibold text-[#0F172A] truncate">
                        {goal.name}
                      </h3>
                      <p className="text-xs text-[#64748B] mt-0.5">
                        {reached ? (
                          <span className="text-[#15803D] font-medium">Goal reached</span>
                        ) : goal.targetDate ? (
                          `Target ${formatShortDate(goal.targetDate)}`
                        ) : (
                          'No deadline set'
                        )}
                        {goal.note ? (
                          <>
                            <span aria-hidden="true" className="mx-1.5">·</span>
                            <span>{goal.note}</span>
                          </>
                        ) : null}
                      </p>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onEdit(goal)}
                        aria-label={`Edit ${goal.name}`}
                        className="w-8 h-8 inline-flex items-center justify-center rounded-md text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(goal)}
                        aria-label={`Delete ${goal.name}`}
                        className="w-8 h-8 inline-flex items-center justify-center rounded-md text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-5">
                    <div className="flex items-baseline justify-between gap-2 mb-2">
                      <span className="font-mono tabular-nums text-xl font-semibold text-[#0F172A]">
                        {formatMoney(goal.currentAmount, currency)}
                      </span>
                      <span className="font-mono tabular-nums text-xs text-[#64748B]">
                        of {formatMoney(goal.targetAmount, currency)} ({pct.toFixed(0)}%)
                      </span>
                    </div>
                    <div className="w-full h-2 bg-[#F1F5F9] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          reached ? 'bg-[#15803D]' : 'bg-[#0F766E]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-[#F1F5F9] flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-[#64748B]">
                    {reached ? (
                      <span>Ready whenever you need it</span>
                    ) : suggestedMonthly !== null ? (
                      <span>
                        Save{' '}
                        <strong className="font-mono tabular-nums text-[#0F172A] font-medium">
                          {formatMoney(suggestedMonthly, currency)}/mo
                        </strong>{' '}
                        to reach target
                      </span>
                    ) : (
                      <span className="font-mono tabular-nums">
                        {formatMoney(remaining, currency)} remaining
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onContribute(goal)}
                    className="px-3.5 py-1.5 text-xs font-medium text-[#0F172A] border border-[#CBD5E1] rounded-lg hover:bg-[#F8FAFC] transition-colors whitespace-nowrap"
                  >
                    Update balance
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
