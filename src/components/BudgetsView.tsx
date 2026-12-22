import { useMemo, useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import type {
  CategoryBudgetRecord,
  CurrencyCode,
  ExpenseCategory,
  TransactionRecord,
  UserProfile,
} from '../lib/types';
import {
  CATEGORY_COLORS,
  CURRENCIES,
  EXPENSE_CATEGORIES,
  formatMoney,
  formatMonthLabel,
} from '../lib/validation';

interface BudgetsViewProps {
  monthISO: string;
  profile: UserProfile;
  transactions: TransactionRecord[];
  budgets: CategoryBudgetRecord[];
  loading: boolean;
  onEditBudget: (category: ExpenseCategory, existing?: CategoryBudgetRecord) => void;
  onDeleteBudget: (budget: CategoryBudgetRecord) => void;
  onSavePreferences: (prefs: {
    displayName: string;
    currency: CurrencyCode;
    monthlyIncomeTarget: number;
  }) => Promise<void>;
}

export function BudgetsView({
  monthISO,
  profile,
  transactions,
  budgets,
  loading,
  onEditBudget,
  onDeleteBudget,
  onSavePreferences,
}: BudgetsViewProps) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [currency, setCurrency] = useState<CurrencyCode>(profile.currency);
  const [incomeTarget, setIncomeTarget] = useState(
    String(profile.monthlyIncomeTarget ?? 0)
  );
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [prefsSaved, setPrefsSaved] = useState(false);

  const spentByCategory = useMemo(() => {
    const map = new Map<ExpenseCategory, number>();
    for (const tx of transactions) {
      if (tx.type !== 'expense') continue;
      const cat = tx.category as ExpenseCategory;
      map.set(cat, (map.get(cat) ?? 0) + tx.amount);
    }
    return map;
  }, [transactions]);

  const budgetByCategory = useMemo(() => {
    const map = new Map<ExpenseCategory, CategoryBudgetRecord>();
    for (const b of budgets) {
      map.set(b.category, b);
    }
    return map;
  }, [budgets]);

  const totalBudgeted = budgets.reduce((sum, b) => sum + b.limitAmount, 0);
  const totalSpentInBudgeted = budgets.reduce(
    (sum, b) => sum + (spentByCategory.get(b.category) ?? 0),
    0
  );

  const handleSavePrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPrefs(true);
    setPrefsSaved(false);
    try {
      await onSavePreferences({
        displayName: displayName.trim() || 'Account',
        currency,
        monthlyIncomeTarget: Math.max(0, Number(incomeTarget) || 0),
      });
      setPrefsSaved(true);
      window.setTimeout(() => setPrefsSaved(false), 2500);
    } finally {
      setSavingPrefs(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Category Limits Section */}
      <section className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        <div className="px-6 py-5 border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-[#0F172A]">
              Monthly category budgets
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Compare actual {formatMonthLabel(monthISO)} spending against your category caps.
            </p>
          </div>
          {totalBudgeted > 0 && (
            <div className="text-right font-mono tabular-nums">
              <p className="text-sm font-semibold text-[#0F172A]">
                {formatMoney(totalSpentInBudgeted, profile.currency)}{' '}
                <span className="text-xs font-normal text-[#64748B]">
                  / {formatMoney(totalBudgeted, profile.currency)} budgeted
                </span>
              </p>
            </div>
          )}
        </div>

        {loading ? (
          <div className="p-6 space-y-4 animate-pulse">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-12 bg-[#F8FAFC] rounded" />
            ))}
          </div>
        ) : (
          <div className="divide-y divide-[#F1F5F9]">
            {EXPENSE_CATEGORIES.map((category) => {
              const budget = budgetByCategory.get(category);
              const spent = spentByCategory.get(category) ?? 0;
              const pct = budget
                ? Math.min(100, (spent / budget.limitAmount) * 100)
                : 0;
              const over = budget ? spent > budget.limitAmount : false;
              const near = budget ? !over && spent >= budget.limitAmount * 0.8 : false;

              return (
                <div
                  key={category}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6"
                >
                  <div className="w-36 shrink-0 flex items-center gap-2.5">
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: CATEGORY_COLORS[category] }}
                      aria-hidden="true"
                    />
                    <span className="text-sm font-medium text-[#0F172A] truncate">
                      {category}
                    </span>
                  </div>

                  <div className="flex-1 min-w-0">
                    {budget ? (
                      <>
                        <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                          <span className="font-mono tabular-nums text-[#334155]">
                            {formatMoney(spent, profile.currency)}{' '}
                            <span className="text-[#94A3B8]">of</span>{' '}
                            {formatMoney(budget.limitAmount, profile.currency)}
                          </span>
                          <span
                            className={`font-medium ${
                              over
                                ? 'text-[#B91C1C]'
                                : near
                                  ? 'text-[#B45309]'
                                  : 'text-[#0F766E]'
                            }`}
                          >
                            {over
                              ? `Over by ${formatMoney(spent - budget.limitAmount, profile.currency)}`
                              : near
                                ? 'Near limit'
                                : 'On track'}
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-[#F1F5F9] rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              over
                                ? 'bg-[#B91C1C]'
                                : near
                                  ? 'bg-[#B45309]'
                                  : 'bg-[#0F766E]'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </>
                    ) : (
                      <p className="text-xs text-[#64748B]">
                        <span className="font-mono tabular-nums text-[#334155]">
                          {formatMoney(spent, profile.currency)}
                        </span>{' '}
                        spent
                        <span aria-hidden="true" className="mx-1.5">·</span>
                        No monthly limit set
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0 justify-end">
                    <button
                      type="button"
                      onClick={() => onEditBudget(category, budget)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#334155] border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] transition-colors whitespace-nowrap"
                    >
                      <Pencil className="w-3 h-3" />
                      {budget ? 'Edit limit' : 'Set limit'}
                    </button>
                    {budget && (
                      <button
                        type="button"
                        onClick={() => onDeleteBudget(budget)}
                        aria-label={`Remove ${category} budget`}
                        className="w-8 h-8 inline-flex items-center justify-center rounded-md text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Account Preferences */}
      <section className="bg-white border border-[#E5E7EB] rounded-xl p-6">
        <div className="mb-5">
          <h2 className="font-display text-base font-semibold text-[#0F172A]">
            Ledger preferences
          </h2>
          <p className="text-xs text-[#64748B] mt-0.5">
            Update your display name, preferred currency, and expected monthly income baseline.
          </p>
        </div>

        <form
          onSubmit={(e) => void handleSavePrefs(e)}
          className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end"
        >
          <div>
            <label
              htmlFor="pref-name"
              className="block text-xs font-medium text-[#334155] mb-1.5"
            >
              Display name
            </label>
            <input
              id="pref-name"
              type="text"
              maxLength={80}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3 py-2 text-sm text-[#0F172A] border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F172A]/15"
            />
          </div>

          <div>
            <label
              htmlFor="pref-currency"
              className="block text-xs font-medium text-[#334155] mb-1.5"
            >
              Currency
            </label>
            <select
              id="pref-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="w-full px-3 py-2 text-sm text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F172A]/15"
            >
              {CURRENCIES.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="pref-income"
              className="block text-xs font-medium text-[#334155] mb-1.5"
            >
              Monthly income target ({currency})
            </label>
            <input
              id="pref-income"
              type="number"
              min="0"
              step="50"
              value={incomeTarget}
              onChange={(e) => setIncomeTarget(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums text-[#0F172A] border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F172A]/15"
            />
          </div>

          <div className="md:col-span-3 flex items-center justify-end gap-3 pt-2">
            {prefsSaved && (
              <span className="text-xs font-medium text-[#0F766E]">
                Preferences saved
              </span>
            )}
            <button
              type="submit"
              disabled={savingPrefs}
              className="px-4 py-2 text-sm font-medium bg-[#0F172A] text-white rounded-lg hover:bg-[#1E293B] disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              {savingPrefs ? 'Saving...' : 'Save preferences'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
