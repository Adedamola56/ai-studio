import type {
  BillingCycle,
  CategoryName,
  CurrencyCode,
  ExpenseCategory,
  IncomeCategory,
  TransactionRecord,
} from './types';

// Constants synchronized verbatim with firebase-blueprint.json & firestore.rules
export const LIMITS = {
  DISPLAY_NAME_MAX: 80,
  EMAIL_MAX: 120,
  DESCRIPTION_MIN: 1,
  DESCRIPTION_MAX: 100,
  NOTE_MAX: 240,
  SUB_NAME_MAX: 80,
  SUB_NOTE_MAX: 200,
  GOAL_NAME_MAX: 80,
  GOAL_NOTE_MAX: 200,
  TX_AMOUNT_MAX: 10_000_000,
  SUB_AMOUNT_MAX: 1_000_000,
  GOAL_AMOUNT_MAX: 100_000_000,
  BUDGET_AMOUNT_MAX: 10_000_000,
} as const;

export const ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
export const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
export const MONTH_REGEX = /^\d{4}-\d{2}$/;

export const CURRENCIES: CurrencyCode[] = ['USD', 'EUR', 'GBP', 'CAD', 'AUD'];

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Housing',
  'Groceries',
  'Dining',
  'Transport',
  'Utilities',
  'Entertainment',
  'Health',
  'Shopping',
  'Subscriptions',
  'Other',
];

export const INCOME_CATEGORIES: IncomeCategory[] = [
  'Salary',
  'Freelance',
  'Investments',
  'Refund',
  'Other',
];

export const BILLING_CYCLES: BillingCycle[] = [
  'weekly',
  'monthly',
  'quarterly',
  'yearly',
];

export const BILLING_CYCLE_LABELS: Record<BillingCycle, string> = {
  weekly: 'Weekly',
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  yearly: 'Yearly',
};

// Restrained, high-contrast harmonious chart palette
export const CATEGORY_COLORS: Record<CategoryName, string> = {
  Housing: '#1E293B',
  Groceries: '#0F766E',
  Dining: '#B45309',
  Transport: '#3B6EA5',
  Utilities: '#4D7C5D',
  Entertainment: '#6D4C7D',
  Health: '#0E7490',
  Shopping: '#A85543',
  Subscriptions: '#334155',
  Salary: '#15803D',
  Freelance: '#0F766E',
  Investments: '#1D4ED8',
  Refund: '#475569',
  Other: '#64748B',
};

export function slugifyCategory(category: ExpenseCategory): string {
  return category.toLowerCase().replace(/[^a-z0-9]+/g, '-');
}

export function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

export function formatMoney(
  amount: number,
  currency: CurrencyCode = 'USD',
  opts?: { compact?: boolean; signed?: boolean }
): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(safe);
  const formatted = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    notation: opts?.compact && abs >= 10000 ? 'compact' : 'standard',
    minimumFractionDigits: opts?.compact && abs >= 1000 ? 0 : 2,
    maximumFractionDigits: opts?.compact && abs >= 1000 ? 1 : 2,
  }).format(abs);

  if (opts?.signed) {
    if (safe > 0) return `+${formatted}`;
    if (safe < 0) return `−${formatted}`;
    return formatted;
  }
  return safe < 0 ? `−${formatted}` : formatted;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthISO(): string {
  return getTodayISO().slice(0, 7);
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(iso: string, days: number): string {
  const dt = parseISODate(iso);
  dt.setDate(dt.getDate() + days);
  return toISODate(dt);
}

export function shiftMonth(monthISO: string, delta: number): string {
  const [y, m] = monthISO.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

export function formatMonthLabel(monthISO: string): string {
  const [y, m] = monthISO.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, 1);
  return dt.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function formatShortDate(iso: string): string {
  if (!DATE_REGEX.test(iso)) return '—';
  const dt = parseISODate(iso);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatFullDate(iso: string): string {
  if (!DATE_REGEX.test(iso)) return '—';
  const dt = parseISODate(iso);
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function daysBetweenISO(fromISO: string, toISO: string): number {
  const a = parseISODate(fromISO);
  const b = parseISODate(toISO);
  a.setHours(0, 0, 0, 0);
  b.setHours(0, 0, 0, 0);
  return Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}

export function getRenewalCountdown(nextRenewalDate: string): {
  label: string;
  days: number;
  urgency: 'overdue' | 'soon' | 'upcoming' | 'later';
} {
  const today = getTodayISO();
  const days = daysBetweenISO(today, nextRenewalDate);
  if (days < 0) {
    return {
      label: `${Math.abs(days)}d overdue`,
      days,
      urgency: 'overdue',
    };
  }
  if (days === 0) {
    return { label: 'Due today', days, urgency: 'soon' };
  }
  if (days === 1) {
    return { label: 'Tomorrow', days, urgency: 'soon' };
  }
  if (days <= 3) {
    return { label: `In ${days} days`, days, urgency: 'soon' };
  }
  if (days <= 14) {
    return { label: `In ${days} days`, days, urgency: 'upcoming' };
  }
  return { label: formatShortDate(nextRenewalDate), days, urgency: 'later' };
}

export function advanceRenewalDate(currentISO: string, cycle: BillingCycle): string {
  const dt = parseISODate(currentISO);
  if (cycle === 'weekly') {
    dt.setDate(dt.getDate() + 7);
  } else if (cycle === 'monthly') {
    dt.setMonth(dt.getMonth() + 1);
  } else if (cycle === 'quarterly') {
    dt.setMonth(dt.getMonth() + 3);
  } else {
    dt.setFullYear(dt.getFullYear() + 1);
  }
  return toISODate(dt);
}

export function getMonthlyEquivalent(amount: number, cycle: BillingCycle): number {
  switch (cycle) {
    case 'weekly':
      return roundCurrency((amount * 52) / 12);
    case 'monthly':
      return roundCurrency(amount);
    case 'quarterly':
      return roundCurrency(amount / 3);
    case 'yearly':
      return roundCurrency(amount / 12);
  }
}

export function getDaysInMonth(monthISO: string): number {
  const [y, m] = monthISO.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

export function getMonthsRemaining(targetDateISO: string): number | null {
  if (!DATE_REGEX.test(targetDateISO)) return null;
  const today = parseISODate(getTodayISO());
  const target = parseISODate(targetDateISO);
  const diffMonths =
    (target.getFullYear() - today.getFullYear()) * 12 +
    (target.getMonth() - today.getMonth());
  return Math.max(0, diffMonths);
}

export function exportTransactionsToCSV(
  transactions: TransactionRecord[],
  monthISO: string
): void {
  const header = ['Date', 'Type', 'Description', 'Category', 'Amount', 'Note'];
  const escape = (val: string) => `"${val.replace(/"/g, '""')}"`;
  const rows = transactions.map((tx) =>
    [
      tx.date,
      tx.type,
      escape(tx.description),
      escape(tx.category),
      tx.type === 'expense' ? `-${tx.amount.toFixed(2)}` : tx.amount.toFixed(2),
      escape(tx.note || ''),
    ].join(',')
  );
  const csv = [header.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `clearline-${monthISO}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
