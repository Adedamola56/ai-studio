import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CurrencyCode, ExpenseCategory, TransactionRecord } from '../lib/types';
import {
  CATEGORY_COLORS,
  formatMoney,
  getDaysInMonth,
} from '../lib/validation';

interface SpendingChartsProps {
  transactions: TransactionRecord[];
  monthISO: string;
  currency: CurrencyCode;
  onSelectCategory?: (category: ExpenseCategory) => void;
}

export function SpendingCharts({
  transactions,
  monthISO,
  currency,
  onSelectCategory,
}: SpendingChartsProps) {
  const [barMode, setBarMode] = useState<'daily' | 'cashflow'>('daily');

  const categoryBreakdown = useMemo(() => {
    const totals = new Map<ExpenseCategory, number>();
    let grandTotal = 0;
    for (const tx of transactions) {
      if (tx.type !== 'expense') continue;
      const cat = tx.category as ExpenseCategory;
      totals.set(cat, (totals.get(cat) ?? 0) + tx.amount);
      grandTotal += tx.amount;
    }
    const items = Array.from(totals.entries())
      .map(([name, value]) => ({
        name,
        value: Math.round(value * 100) / 100,
        share: grandTotal > 0 ? (value / grandTotal) * 100 : 0,
        color: CATEGORY_COLORS[name] ?? '#64748B',
      }))
      .sort((a, b) => b.value - a.value);
    return { items, grandTotal };
  }, [transactions]);

  const dailySeries = useMemo(() => {
    const daysCount = getDaysInMonth(monthISO);
    const expenseByDay = new Map<number, number>();
    const incomeByDay = new Map<number, number>();

    for (const tx of transactions) {
      const dayNum = Number(tx.date.slice(8, 10));
      if (!dayNum) continue;
      if (tx.type === 'expense') {
        expenseByDay.set(dayNum, (expenseByDay.get(dayNum) ?? 0) + tx.amount);
      } else {
        incomeByDay.set(dayNum, (incomeByDay.get(dayNum) ?? 0) + tx.amount);
      }
    }

    return Array.from({ length: daysCount }, (_, i) => {
      const day = i + 1;
      return {
        label: String(day),
        expense: Math.round((expenseByDay.get(day) ?? 0) * 100) / 100,
        income: Math.round((incomeByDay.get(day) ?? 0) * 100) / 100,
      };
    });
  }, [transactions, monthISO]);

  const cashflowTotals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of transactions) {
      if (tx.type === 'income') income += tx.amount;
      else expense += tx.amount;
    }
    const saved = Math.max(0, income - expense);
    return [
      { label: 'Income', amount: Math.round(income * 100) / 100, fill: '#0F766E' },
      { label: 'Expenses', amount: Math.round(expense * 100) / 100, fill: '#1E293B' },
      { label: 'Net Retained', amount: Math.round(saved * 100) / 100, fill: '#4D7C5D' },
    ];
  }, [transactions]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
      {/* Left: Donut Chart Breakdown */}
      <section className="lg:col-span-5 bg-white border border-[#E5E7EB] rounded-xl p-5 md:p-6 flex flex-col">
        <div className="mb-4">
          <h2 className="font-display text-base font-semibold text-[#0F172A]">
            Spending by category
          </h2>
          <p className="text-xs text-[#64748B] mt-0.5">
            Share of total monthly expenses
          </p>
        </div>

        {categoryBreakdown.items.length === 0 ? (
          <div className="flex-1 min-h-[240px] flex flex-col items-center justify-center text-center px-4">
            <div className="w-28 h-28 rounded-full border-[14px] border-[#F1F5F9] mb-4" />
            <p className="text-sm font-medium text-[#334155]">No expenses logged yet</p>
            <p className="text-xs text-[#64748B] mt-1">
              Add an expense entry to see your category breakdown.
            </p>
          </div>
        ) : (
          <div className="flex-1 flex flex-col gap-5">
            <div className="h-[200px] w-full relative">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryBreakdown.items}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={62}
                    outerRadius={88}
                    paddingAngle={1.5}
                    stroke="#FFFFFF"
                    strokeWidth={2}
                    onClick={(entry) => {
                      if (onSelectCategory && typeof entry?.name === 'string') {
                        onSelectCategory(entry.name as ExpenseCategory);
                      }
                    }}
                  >
                    {categoryBreakdown.items.map((item) => (
                      <Cell
                        key={item.name}
                        fill={item.color}
                        className={onSelectCategory ? 'cursor-pointer outline-none' : 'outline-none'}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: unknown) => [
                      formatMoney(Number(value), currency),
                      'Spent',
                    ]}
                    contentStyle={{
                      backgroundColor: '#0F172A',
                      border: 'none',
                      borderRadius: '8px',
                      color: '#FFFFFF',
                      fontSize: '12px',
                      fontFamily: '"IBM Plex Mono", monospace',
                      padding: '8px 12px',
                    }}
                    itemStyle={{ color: '#FFFFFF' }}
                    labelStyle={{ color: '#94A3B8', marginBottom: '2px' }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[11px] text-[#64748B]">Total spent</span>
                <span className="font-mono tabular-nums text-base font-semibold text-[#0F172A] mt-0.5">
                  {formatMoney(categoryBreakdown.grandTotal, currency, { compact: true })}
                </span>
              </div>
            </div>

            <div className="divide-y divide-[#F1F5F9]">
              {categoryBreakdown.items.slice(0, 6).map((item) => (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => onSelectCategory?.(item.name)}
                  className="w-full py-2 flex items-center justify-between gap-3 text-left hover:bg-[#F8FAFC] -mx-1 px-1 rounded transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: item.color }}
                      aria-hidden="true"
                    />
                    <span className="text-sm text-[#0F172A] truncate">{item.name}</span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums text-xs">
                    <span className="text-[#64748B] w-10 text-right">
                      {item.share.toFixed(0)}%
                    </span>
                    <span className="text-[#0F172A] font-medium w-20 text-right">
                      {formatMoney(item.value, currency)}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Right: Bar Chart (Daily spending or Cashflow comparison) */}
      <section className="lg:col-span-7 bg-white border border-[#E5E7EB] rounded-xl p-5 md:p-6 flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="font-display text-base font-semibold text-[#0F172A]">
              {barMode === 'daily' ? 'Daily spending rhythm' : 'Monthly cashflow'}
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              {barMode === 'daily'
                ? 'Expenses logged per calendar day'
                : 'Total income compared against total spending'}
            </p>
          </div>
          <div
            role="tablist"
            aria-label="Chart view"
            className="inline-flex items-center p-0.5 bg-[#F1F5F9] rounded-lg"
          >
            <button
              type="button"
              role="tab"
              aria-selected={barMode === 'daily'}
              onClick={() => setBarMode('daily')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                barMode === 'daily'
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              Daily
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={barMode === 'cashflow'}
              onClick={() => setBarMode('cashflow')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                barMode === 'cashflow'
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              Cashflow
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-[280px] w-full">
          {transactions.length === 0 ? (
            <div className="h-full min-h-[280px] flex flex-col items-center justify-center text-center px-4">
              <p className="text-sm font-medium text-[#334155]">No activity this month</p>
              <p className="text-xs text-[#64748B] mt-1">
                Log income or expenses to populate this chart.
              </p>
            </div>
          ) : barMode === 'daily' ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={dailySeries}
                margin={{ top: 8, right: 6, left: -8, bottom: 0 }}
              >
                <CartesianGrid
                  vertical={false}
                  stroke="#F1F5F9"
                  strokeDasharray="3 3"
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#64748B', fontSize: 11, fontFamily: '"IBM Plex Mono", monospace' }}
                  axisLine={{ stroke: '#E5E7EB' }}
                  tickLine={false}
                  interval={2}
                />
                <YAxis
                  tick={{ fill: '#64748B', fontSize: 11, fontFamily: '"IBM Plex Mono", monospace' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(val: number) =>
                    val >= 1000 ? `${(val / 1000).toFixed(val % 1000 === 0 ? 0 : 1)}k` : String(val)
                  }
                />
                <Tooltip
                  cursor={{ fill: '#F8FAFC' }}
                  formatter={(value: unknown, name: unknown) => [
                    formatMoney(Number(value), currency),
                    name === 'expense' ? 'Expenses' : 'Income',
                  ]}
                  labelFormatter={(label: unknown) => `Day ${String(label)}`}
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    border: 'none',
                    borderRadius: '8px',
                    color: '#FFFFFF',
                    fontSize: '12px',
                    fontFamily: '"IBM Plex Mono", monospace',
                    padding: '8px 12px',
                  }}
                  itemStyle={{ color: '#FFFFFF' }}
                  labelStyle={{ color: '#94A3B8', marginBottom: '2px' }}
                />
                <Bar
                  dataKey="expense"
                  fill="#1E293B"
                  radius={[3, 3, 0, 0]}
                  maxBarSize={18}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={cashflowTotals}
                margin={{ top: 12, right: 16, left: 0, bottom: 0 }}
              >
                <CartesianGrid
                  vertical={false}
                  stroke="#F1F5F9"
                  strokeDasharray="3 3"
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#334155', fontSize: 12, fontFamily: '"DM Sans", sans-serif' }}
                  axisLine={{ stroke: '#E5E7EB' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#64748B', fontSize: 11, fontFamily: '"IBM Plex Mono", monospace' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(val: number) =>
                    val >= 1000 ? `${(val / 1000).toFixed(val % 1000 === 0 ? 0 : 1)}k` : String(val)
                  }
                />
                <Tooltip
                  cursor={{ fill: '#F8FAFC' }}
                  formatter={(value: unknown) => [
                    formatMoney(Number(value), currency),
                    'Amount',
                  ]}
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    border: 'none',
                    borderRadius: '8px',
                    color: '#FFFFFF',
                    fontSize: '12px',
                    fontFamily: '"IBM Plex Mono", monospace',
                    padding: '8px 12px',
                  }}
                  itemStyle={{ color: '#FFFFFF' }}
                  labelStyle={{ color: '#94A3B8', marginBottom: '2px' }}
                />
                <Bar dataKey="amount" radius={[6, 6, 0, 0]} maxBarSize={76}>
                  {cashflowTotals.map((entry) => (
                    <Cell key={entry.label} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>
    </div>
  );
}
