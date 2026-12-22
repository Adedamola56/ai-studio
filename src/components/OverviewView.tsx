import { ArrowUpRight, Plus, Target } from 'lucide-react';
import type {
  CurrencyCode,
  ExpenseCategory,
  NavView,
  SavingsGoalRecord,
  SubscriptionRecord,
  TransactionRecord,
} from '../lib/types';
import {
  formatMoney,
  formatMonthLabel,
  formatShortDate,
  getMonthlyEquivalent,
} from '../lib/validation';
import { CalendarStrip } from './CalendarStrip';
import { SpendingCharts } from './SpendingCharts';

interface OverviewViewProps {
  monthISO: string;
  currency: CurrencyCode;
  monthlyIncomeTarget: number;
  transactions: TransactionRecord[];
  subscriptions: SubscriptionRecord[];
  savingsGoals: SavingsGoalRecord[];
  loading: boolean;
  canSeedSample: boolean;
  seeding: boolean;
  onSeedSample: () => Promise<void>;
  onNavigate: (view: NavView, categoryFilter?: ExpenseCategory) => void;
  onOpenNewTransaction: () => void;
  onOpenEditTransaction: (tx: TransactionRecord) => void;
  onOpenNewSubscription: () => void;
  onOpenContribute: (goal: SavingsGoalRecord) => void;
  onOpenNewGoal: () => void;
  onRecordPayment: (sub: SubscriptionRecord) => Promise<void>;
}

export function OverviewView({
  monthISO,
  currency,
  monthlyIncomeTarget,
  transactions,
  subscriptions,
  savingsGoals,
  loading,
  canSeedSample,
  seeding,
  onSeedSample,
  onNavigate,
  onOpenNewTransaction,
  onOpenEditTransaction,
  onOpenNewSubscription,
  onOpenContribute,
  onOpenNewGoal,
  onRecordPayment,
}: OverviewViewProps) {
  const income = transactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);
  const expenses = transactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);
  const net = income - expenses;
  const savingsRate = income > 0 ? ((income - expenses) / income) * 100 : null;

  const activeSubs = subscriptions.filter((s) => s.status === 'active');
  const monthlyRecurring = activeSubs.reduce(
    (sum, s) => sum + getMonthlyEquivalent(s.amount, s.billingCycle),
    0
  );

  const isEmpty =
    !loading &&
    transactions.length === 0 &&
    subscriptions.length === 0 &&
    savingsGoals.length === 0;

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-28 bg-white border border-[#E5E7EB] rounded-xl p-5"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 h-96 bg-white border border-[#E5E7EB] rounded-xl" />
          <div className="lg:col-span-7 h-96 bg-white border border-[#E5E7EB] rounded-xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Gentle onboarding bar when account is empty */}
      {isEmpty && (
        <section className="bg-white border border-[#E5E7EB] rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-[#0F172A]">
              Your ledger for {formatMonthLabel(monthISO)} is ready
            </h2>
            <p className="text-sm text-[#64748B] mt-1">
              Log your first income or expense entry, or load a starter sample month to preview charts, renewals, and goals.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {canSeedSample && (
              <button
                type="button"
                disabled={seeding}
                onClick={() => void onSeedSample()}
                className="px-4 py-2 text-sm font-medium text-[#0F172A] border border-[#CBD5E1] rounded-lg hover:bg-[#F8FAFC] disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                {seeding ? 'Loading sample...' : 'Load sample month'}
              </button>
            )}
            <button
              type="button"
              onClick={onOpenNewTransaction}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-[#0F172A] text-white rounded-lg hover:bg-[#1E293B] transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Log first entry
            </button>
          </div>
        </section>
      )}

      {/* Full-width 4-column KPI strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-white border border-[#E5E7EB] rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-[#E5E7EB]">
        <div className="p-5 md:p-6">
          <p className="text-xs font-medium text-[#64748B]">Monthly income</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#0F172A] mt-2">
            {formatMoney(income, currency)}
          </p>
          <p className="text-xs text-[#64748B] mt-1.5 font-mono tabular-nums">
            {monthlyIncomeTarget > 0
              ? `Target ${formatMoney(monthlyIncomeTarget, currency)}`
              : `${transactions.filter((t) => t.type === 'income').length} entries`}
          </p>
        </div>

        <div className="p-5 md:p-6">
          <p className="text-xs font-medium text-[#64748B]">Monthly expenses</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#0F172A] mt-2">
            {formatMoney(expenses, currency)}
          </p>
          <p className="text-xs text-[#64748B] mt-1.5 font-mono tabular-nums">
            {transactions.filter((t) => t.type === 'expense').length}{' '}
            {transactions.filter((t) => t.type === 'expense').length === 1 ? 'entry' : 'entries'}
          </p>
        </div>

        <div className="p-5 md:p-6">
          <p className="text-xs font-medium text-[#64748B]">Net cashflow</p>
          <p
            className={`font-mono tabular-nums text-2xl font-semibold mt-2 ${
              net > 0 ? 'text-[#0F766E]' : net < 0 ? 'text-[#B91C1C]' : 'text-[#0F172A]'
            }`}
          >
            {formatMoney(net, currency, { signed: net !== 0 })}
          </p>
          <p className="text-xs text-[#64748B] mt-1.5">
            {savingsRate === null
              ? 'No income logged'
              : savingsRate >= 0
                ? `${savingsRate.toFixed(0)}% saved this month`
                : 'Expenses exceed income'}
          </p>
        </div>

        <div className="p-5 md:p-6">
          <p className="text-xs font-medium text-[#64748B]">Recurring bills</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#0F172A] mt-2">
            {formatMoney(monthlyRecurring, currency)}
          </p>
          <p className="text-xs text-[#64748B] mt-1.5">
            {activeSubs.length} active per month
          </p>
        </div>
      </section>

      {/* Breakdown Charts */}
      <SpendingCharts
        transactions={transactions}
        monthISO={monthISO}
        currency={currency}
        onSelectCategory={(cat) => onNavigate('transactions', cat)}
      />

      {/* Upcoming Renewals Calendar Strip */}
      <CalendarStrip
        subscriptions={subscriptions}
        currency={currency}
        onRecordPayment={onRecordPayment}
        onAddSubscription={onOpenNewSubscription}
        compact
      />

      {/* Bottom 2-column split: Savings Goals Snapshot + Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Savings Goals */}
        <section className="lg:col-span-5 bg-white border border-[#E5E7EB] rounded-xl p-5 md:p-6 flex flex-col">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-[#0F172A]">
                Savings goals
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Progress toward your targets
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('savings')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#475569] hover:text-[#0F172A] whitespace-nowrap"
            >
              View all
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {savingsGoals.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8">
              <Target className="w-6 h-6 text-[#94A3B8] mb-2" />
              <p className="text-sm font-medium text-[#334155]">No savings goals yet</p>
              <p className="text-xs text-[#64748B] mt-1 mb-4">
                Set a target for an emergency fund, trip, or big purchase.
              </p>
              <button
                type="button"
                onClick={onOpenNewGoal}
                className="text-xs font-medium text-[#0F172A] underline underline-offset-4 hover:text-[#334155]"
              >
                Create first goal
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#F1F5F9]">
              {savingsGoals.slice(0, 4).map((goal) => {
                const pct = Math.min(100, Math.max(0, (goal.currentAmount / goal.targetAmount) * 100));
                const reached = goal.currentAmount >= goal.targetAmount;
                return (
                  <div key={goal.id} className="py-3.5 first:pt-1 last:pb-0">
                    <div className="flex items-baseline justify-between gap-3 mb-2">
                      <span className="text-sm font-medium text-[#0F172A] truncate">
                        {goal.name}
                      </span>
                      <span className="font-mono tabular-nums text-xs text-[#475569] shrink-0">
                        {pct.toFixed(0)}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-[#F1F5F9] rounded-full overflow-hidden mb-2">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          reached ? 'bg-[#15803D]' : 'bg-[#0F766E]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono tabular-nums text-[#64748B]">
                        {formatMoney(goal.currentAmount, currency)}{' '}
                        <span className="text-[#94A3B8]">/</span>{' '}
                        {formatMoney(goal.targetAmount, currency)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenContribute(goal)}
                        className="font-medium text-[#0F172A] hover:underline underline-offset-4 whitespace-nowrap"
                      >
                        Add funds
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Recent Transactions */}
        <section className="lg:col-span-7 bg-white border border-[#E5E7EB] rounded-xl p-5 md:p-6 flex flex-col">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-[#0F172A]">
                Recent entries
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                {formatMonthLabel(monthISO)} ledger activity
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#475569] hover:text-[#0F172A] whitespace-nowrap"
            >
              Open ledger
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {transactions.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8">
              <p className="text-sm font-medium text-[#334155]">
                No entries in {formatMonthLabel(monthISO)}
              </p>
              <p className="text-xs text-[#64748B] mt-1 mb-4">
                Start logging income or expenses to build your monthly picture.
              </p>
              <button
                type="button"
                onClick={onOpenNewTransaction}
                className="text-xs font-medium text-[#0F172A] underline underline-offset-4 hover:text-[#334155]"
              >
                Log entry
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#F1F5F9]">
              {transactions.slice(0, 6).map((tx) => (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => onOpenEditTransaction(tx)}
                  className="w-full py-3 first:pt-1 last:pb-0 flex items-center justify-between gap-4 text-left hover:bg-[#F8FAFC] -mx-2 px-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#0F172A] truncate">
                      {tx.description}
                    </p>
                    <p className="text-xs text-[#64748B] mt-0.5 truncate">
                      {tx.category}
                      <span aria-hidden="true" className="mx-1.5">·</span>
                      {formatShortDate(tx.date)}
                      {tx.note ? (
                        <>
                          <span aria-hidden="true" className="mx-1.5">·</span>
                          <span>{tx.note}</span>
                        </>
                      ) : null}
                    </p>
                  </div>
                  <span
                    className={`font-mono tabular-nums text-sm font-medium shrink-0 ${
                      tx.type === 'income' ? 'text-[#0F766E]' : 'text-[#0F172A]'
                    }`}
                  >
                    {tx.type === 'income' ? '+' : '−'}
                    {formatMoney(tx.amount, currency)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
