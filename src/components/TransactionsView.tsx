import { useMemo, useState } from 'react';
import { Download, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import type {
  CategoryName,
  CurrencyCode,
  TransactionRecord,
  TransactionType,
} from '../lib/types';
import {
  EXPENSE_CATEGORIES,
  exportTransactionsToCSV,
  formatMoney,
  formatMonthLabel,
  formatShortDate,
  INCOME_CATEGORIES,
} from '../lib/validation';

interface TransactionsViewProps {
  monthISO: string;
  currency: CurrencyCode;
  transactions: TransactionRecord[];
  loading: boolean;
  initialCategoryFilter: string;
  onClearInitialCategoryFilter: () => void;
  onOpenNew: () => void;
  onEdit: (tx: TransactionRecord) => void;
  onDelete: (tx: TransactionRecord) => void;
}

export function TransactionsView({
  monthISO,
  currency,
  transactions,
  loading,
  initialCategoryFilter,
  onClearInitialCategoryFilter,
  onOpenNew,
  onEdit,
  onDelete,
}: TransactionsViewProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>(
    initialCategoryFilter || 'all'
  );

  // Sync when navigated from chart click
  const effectiveCategory = initialCategoryFilter || categoryFilter;

  const allCategories = useMemo(() => {
    const set = new Set<CategoryName>([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES]);
    return Array.from(set);
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (effectiveCategory !== 'all' && tx.category !== effectiveCategory) return false;
      if (
        q &&
        !tx.description.toLowerCase().includes(q) &&
        !tx.category.toLowerCase().includes(q) &&
        !(tx.note || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [transactions, search, typeFilter, effectiveCategory]);

  const filteredTotals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of filtered) {
      if (tx.type === 'income') income += tx.amount;
      else expense += tx.amount;
    }
    return { income, expense, net: income - expense };
  }, [filtered]);

  const handleCategoryChange = (value: string) => {
    onClearInitialCategoryFilter();
    setCategoryFilter(value);
  };

  return (
    <div className="space-y-5">
      {/* Toolbar & Filters */}
      <section className="bg-white border border-[#E5E7EB] rounded-xl p-4 md:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Segmented type control */}
          <div
            role="tablist"
            aria-label="Filter by transaction type"
            className="inline-flex items-center p-0.5 bg-[#F1F5F9] rounded-lg"
          >
            {(['all', 'expense', 'income'] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={typeFilter === t}
                onClick={() => setTypeFilter(t)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap ${
                  typeFilter === t
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by category"
            value={effectiveCategory}
            onChange={(e) => handleCategoryChange(e.target.value)}
            className="px-3 py-1.5 text-xs font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F172A]/15"
          >
            <option value="all">All categories</option>
            {allCategories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <div className="relative flex-1 min-w-[190px] sm:w-56">
            <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              placeholder="Search description or note"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F172A]/15"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() => exportTransactionsToCSV(filtered, monthISO)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#334155] border border-[#CBD5E1] rounded-lg hover:bg-[#F8FAFC] disabled:opacity-40 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={onOpenNew}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-[#0F172A] text-white rounded-lg hover:bg-[#1E293B] transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Add entry
          </button>
        </div>
      </section>

      {/* Summary line */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 px-1 text-xs text-[#64748B]">
        <span>
          Showing{' '}
          <strong className="font-mono tabular-nums text-[#0F172A] font-medium">
            {filtered.length}
          </strong>{' '}
          {filtered.length === 1 ? 'entry' : 'entries'} in {formatMonthLabel(monthISO)}
        </span>
        <span aria-hidden="true" className="hidden sm:inline text-[#CBD5E1]">·</span>
        <span>
          Income{' '}
          <strong className="font-mono tabular-nums text-[#0F766E] font-medium">
            {formatMoney(filteredTotals.income, currency)}
          </strong>
        </span>
        <span>
          Expenses{' '}
          <strong className="font-mono tabular-nums text-[#0F172A] font-medium">
            {formatMoney(filteredTotals.expense, currency)}
          </strong>
        </span>
        <span>
          Net{' '}
          <strong
            className={`font-mono tabular-nums font-medium ${
              filteredTotals.net < 0 ? 'text-[#B91C1C]' : 'text-[#0F172A]'
            }`}
          >
            {formatMoney(filteredTotals.net, currency, {
              signed: filteredTotals.net !== 0,
            })}
          </strong>
        </span>
      </div>

      {/* Data Table */}
      <section className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3 animate-pulse">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="h-10 bg-[#F8FAFC] rounded" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-[#334155]">
              {transactions.length === 0
                ? `No entries logged for ${formatMonthLabel(monthISO)}`
                : 'No matching transactions'}
            </p>
            <p className="text-xs text-[#64748B] mt-1 mb-5">
              {transactions.length === 0
                ? 'Log your income or expenses to keep your monthly ledger up to date.'
                : 'Try adjusting your search query or filters.'}
            </p>
            {transactions.length === 0 ? (
              <button
                type="button"
                onClick={onOpenNew}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#0F172A] text-white rounded-lg hover:bg-[#1E293B] transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Log first entry
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setTypeFilter('all');
                  handleCategoryChange('all');
                }}
                className="text-xs font-medium text-[#0F172A] underline underline-offset-4"
              >
                Reset filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E5E7EB] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                  <th className="py-3 px-4 whitespace-nowrap">Date</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4 whitespace-nowrap">Category</th>
                  <th className="py-3 px-4 whitespace-nowrap">Type</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Amount</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap w-24">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {filtered.map((tx) => (
                  <tr
                    key={tx.id}
                    className="hover:bg-[#F8FAFC]/80 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-[#64748B] whitespace-nowrap">
                      {formatShortDate(tx.date)}
                    </td>
                    <td className="py-3 px-4 min-w-[200px]">
                      <p className="text-sm font-medium text-[#0F172A]">
                        {tx.description}
                      </p>
                      {tx.note && (
                        <p className="text-xs text-[#64748B] mt-0.5 truncate max-w-sm">
                          {tx.note}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#475569] whitespace-nowrap">
                      {tx.category}
                    </td>
                    <td className="py-3 px-4 text-xs whitespace-nowrap">
                      <span
                        className={
                          tx.type === 'income' ? 'text-[#0F766E]' : 'text-[#475569]'
                        }
                      >
                        {tx.type === 'income' ? 'Income' : 'Expense'}
                      </span>
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono tabular-nums text-sm font-medium whitespace-nowrap ${
                        tx.type === 'income' ? 'text-[#0F766E]' : 'text-[#0F172A]'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '−'}
                      {formatMoney(tx.amount, currency)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEdit(tx)}
                          aria-label={`Edit ${tx.description}`}
                          className="w-8 h-8 inline-flex items-center justify-center rounded-md text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(tx)}
                          aria-label={`Delete ${tx.description}`}
                          className="w-8 h-8 inline-flex items-center justify-center rounded-md text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
