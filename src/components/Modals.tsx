import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type {
  BillingCycle,
  CategoryName,
  CurrencyCode,
  ExpenseCategory,
  SavingsGoalInput,
  SavingsGoalRecord,
  SubscriptionInput,
  SubscriptionRecord,
  SubscriptionStatus,
  TransactionInput,
  TransactionRecord,
  TransactionType,
} from '../lib/types';
import {
  BILLING_CYCLE_LABELS,
  BILLING_CYCLES,
  EXPENSE_CATEGORIES,
  formatMoney,
  getTodayISO,
  INCOME_CATEGORIES,
  LIMITS,
} from '../lib/validation';

function ModalFrame({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-md bg-white border border-[#E5E7EB] rounded-xl shadow-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-4 border-b border-[#F1F5F9]">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#0F172A]">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-[#64748B] mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 -mr-1.5 -mt-1 inline-flex items-center justify-center rounded-md text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

const inputCls =
  'w-full px-3 py-2 text-sm text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F172A]/15 focus:border-[#0F172A] transition-colors';
const labelCls = 'block text-xs font-medium text-[#334155] mb-1.5';

// ─── Transaction Modal ──────────────────────────────────────────────────
export function TransactionModal({
  initial,
  defaultDate,
  currency,
  onSave,
  onClose,
}: {
  initial?: TransactionRecord | null;
  defaultDate?: string;
  currency: CurrencyCode;
  onSave: (input: TransactionInput) => Promise<void>;
  onClose: () => void;
}) {
  const [type, setType] = useState<TransactionType>(initial?.type ?? 'expense');
  const [amount, setAmount] = useState(initial ? String(initial.amount) : '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [category, setCategory] = useState<CategoryName>(
    initial?.category ?? 'Groceries'
  );
  const [date, setDate] = useState(initial?.date ?? defaultDate ?? getTodayISO());
  const [note, setNote] = useState(initial?.note ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const categories = type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  const handleTypeSwitch = (next: TransactionType) => {
    setType(next);
    const list = next === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
    if (!list.includes(category as never)) {
      setCategory(next === 'expense' ? 'Groceries' : 'Salary');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0 || parsedAmount > LIMITS.TX_AMOUNT_MAX) {
      setError(`Enter a valid amount between 0.01 and ${LIMITS.TX_AMOUNT_MAX.toLocaleString()}.`);
      return;
    }
    if (!description.trim()) {
      setError('Enter a short description.');
      return;
    }
    if (!date) {
      setError('Select a date.');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        type,
        amount: parsedAmount,
        category,
        description: description.trim().slice(0, LIMITS.DESCRIPTION_MAX),
        date,
        note: note.trim().slice(0, LIMITS.NOTE_MAX),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save entry.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalFrame
      title={initial ? 'Edit entry' : 'Log entry'}
      subtitle="Record an income or expense item for your monthly budget."
      onClose={onClose}
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div className="grid grid-cols-2 p-1 bg-[#F1F5F9] rounded-lg">
          <button
            type="button"
            onClick={() => handleTypeSwitch('expense')}
            className={`py-2 text-xs font-medium rounded-md transition-colors ${
              type === 'expense'
                ? 'bg-white text-[#0F172A] shadow-xs'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            Expense
          </button>
          <button
            type="button"
            onClick={() => handleTypeSwitch('income')}
            className={`py-2 text-xs font-medium rounded-md transition-colors ${
              type === 'income'
                ? 'bg-white text-[#0F766E] shadow-xs'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            Income
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="tx-amount" className={labelCls}>
              Amount ({currency})
            </label>
            <input
              id="tx-amount"
              type="number"
              step="0.01"
              min="0.01"
              max={LIMITS.TX_AMOUNT_MAX}
              required
              autoFocus
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className={`${inputCls} font-mono tabular-nums`}
            />
          </div>
          <div>
            <label htmlFor="tx-date" className={labelCls}>
              Date
            </label>
            <input
              id="tx-date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={`${inputCls} font-mono tabular-nums`}
            />
          </div>
        </div>

        <div>
          <label htmlFor="tx-description" className={labelCls}>
            Description
          </label>
          <input
            id="tx-description"
            type="text"
            required
            maxLength={LIMITS.DESCRIPTION_MAX}
            placeholder={type === 'expense' ? 'e.g. Trader Joe’s groceries' : 'e.g. Monthly payroll'}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={inputCls}
          />
        </div>

        <div>
          <label htmlFor="tx-category" className={labelCls}>
            Category
          </label>
          <select
            id="tx-category"
            value={category}
            onChange={(e) => setCategory(e.target.value as CategoryName)}
            className={inputCls}
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="tx-note" className={labelCls}>
            Note (optional)
          </label>
          <input
            id="tx-note"
            type="text"
            maxLength={LIMITS.NOTE_MAX}
            placeholder="Payment method or short context"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className={inputCls}
          />
        </div>

        {error && (
          <p role="alert" className="text-xs text-[#B91C1C]">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9] rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-sm font-medium bg-[#0F172A] text-white rounded-lg hover:bg-[#1E293B] disabled:opacity-60 transition-colors"
          >
            {saving ? 'Saving...' : initial ? 'Save changes' : 'Log entry'}
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

// ─── Subscription Modal ─────────────────────────────────────────────────
export function SubscriptionModal({
  initial,
  currency,
  onSave,
  onClose,
}: {
  initial?: SubscriptionRecord | null;
  currency: CurrencyCode;
  onSave: (input: SubscriptionInput) => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [amount, setAmount] = useState(initial ? String(initial.amount) : '');
  const [billingCycle, setBillingCycle] = useState<BillingCycle>(
    initial?.billingCycle ?? 'monthly'
  );
  const [category, setCategory] = useState<ExpenseCategory>(
    initial?.category ?? 'Subscriptions'
  );
  const [nextRenewalDate, setNextRenewalDate] = useState(
    initial?.nextRenewalDate ?? getTodayISO()
  );
  const [status, setStatus] = useState<SubscriptionStatus>(initial?.status ?? 'active');
  const [note, setNote] = useState(initial?.note ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsedAmount = Number(amount);
    if (!name.trim()) {
      setError('Enter a subscription name.');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0 || parsedAmount > LIMITS.SUB_AMOUNT_MAX) {
      setError('Enter a valid positive billing amount.');
      return;
    }
    setSaving(true);
    try {
      await onSave({
        name: name.trim().slice(0, LIMITS.SUB_NAME_MAX),
        amount: parsedAmount,
        billingCycle,
        category,
        nextRenewalDate,
        status,
        note: note.trim().slice(0, LIMITS.SUB_NOTE_MAX),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save subscription.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalFrame
      title={initial ? 'Edit subscription' : 'Add subscription'}
      subtitle="Track recurring bills and see renewal dates on your calendar strip."
      onClose={onClose}
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div>
          <label htmlFor="sub-name" className={labelCls}>
            Service name
          </label>
          <input
            id="sub-name"
            type="text"
            required
            autoFocus
            maxLength={LIMITS.SUB_NAME_MAX}
            placeholder="e.g. Cloud Backup, Fiber Internet"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={inputCls}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="sub-amount" className={labelCls}>
              Amount ({currency})
            </label>
            <input
              id="sub-amount"
              type="number"
              step="0.01"
              min="0.01"
              max={LIMITS.SUB_AMOUNT_MAX}
              required
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className={`${inputCls} font-mono tabular-nums`}
            />
          </div>
          <div>
            <label htmlFor="sub-cycle" className={labelCls}>
              Billing cycle
            </label>
            <select
              id="sub-cycle"
              value={billingCycle}
              onChange={(e) => setBillingCycle(e.target.value as BillingCycle)}
              className={inputCls}
            >
              {BILLING_CYCLES.map((cycle) => (
                <option key={cycle} value={cycle}>
                  {BILLING_CYCLE_LABELS[cycle]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="sub-date" className={labelCls}>
              Next renewal date
            </label>
            <input
              id="sub-date"
              type="date"
              required
              value={nextRenewalDate}
              onChange={(e) => setNextRenewalDate(e.target.value)}
              className={`${inputCls} font-mono tabular-nums`}
            />
          </div>
          <div>
            <label htmlFor="sub-category" className={labelCls}>
              Category
            </label>
            <select
              id="sub-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
              className={inputCls}
            >
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="sub-status" className={labelCls}>
            Status
          </label>
          <select
            id="sub-status"
            value={status}
            onChange={(e) => setStatus(e.target.value as SubscriptionStatus)}
            className={inputCls}
          >
            <option value="active">Active</option>
            <option value="paused">Paused</option>
          </select>
        </div>

        <div>
          <label htmlFor="sub-note" className={labelCls}>
            Note (optional)
          </label>
          <input
            id="sub-note"
            type="text"
            maxLength={LIMITS.SUB_NOTE_MAX}
            placeholder="Plan tier or account reminder"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className={inputCls}
          />
        </div>

        {error && (
          <p role="alert" className="text-xs text-[#B91C1C]">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9] rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-sm font-medium bg-[#0F172A] text-white rounded-lg hover:bg-[#1E293B] disabled:opacity-60 transition-colors"
          >
            {saving ? 'Saving...' : initial ? 'Save changes' : 'Add subscription'}
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

// ─── Savings Goal Modal ─────────────────────────────────────────────────
export function SavingsGoalModal({
  initial,
  currency,
  onSave,
  onClose,
}: {
  initial?: SavingsGoalRecord | null;
  currency: CurrencyCode;
  onSave: (input: SavingsGoalInput) => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [targetAmount, setTargetAmount] = useState(
    initial ? String(initial.targetAmount) : ''
  );
  const [currentAmount, setCurrentAmount] = useState(
    initial ? String(initial.currentAmount) : '0'
  );
  const [targetDate, setTargetDate] = useState(initial?.targetDate ?? '');
  const [note, setNote] = useState(initial?.note ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const target = Number(targetAmount);
    const current = Number(currentAmount || 0);
    if (!name.trim()) {
      setError('Enter a goal name.');
      return;
    }
    if (!Number.isFinite(target) || target <= 0 || target > LIMITS.GOAL_AMOUNT_MAX) {
      setError('Enter a valid target amount.');
      return;
    }
    if (!Number.isFinite(current) || current < 0 || current > LIMITS.GOAL_AMOUNT_MAX) {
      setError('Current saved balance cannot be negative.');
      return;
    }
    setSaving(true);
    try {
      await onSave({
        name: name.trim().slice(0, LIMITS.GOAL_NAME_MAX),
        targetAmount: target,
        currentAmount: current,
        targetDate,
        note: note.trim().slice(0, LIMITS.GOAL_NOTE_MAX),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save goal.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalFrame
      title={initial ? 'Edit savings goal' : 'New savings goal'}
      subtitle="Set a target amount and optional target date to track monthly pacing."
      onClose={onClose}
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div>
          <label htmlFor="goal-name" className={labelCls}>
            Goal name
          </label>
          <input
            id="goal-name"
            type="text"
            required
            autoFocus
            maxLength={LIMITS.GOAL_NAME_MAX}
            placeholder="e.g. Emergency Reserve, Travel Fund"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={inputCls}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="goal-target" className={labelCls}>
              Target ({currency})
            </label>
            <input
              id="goal-target"
              type="number"
              step="0.01"
              min="1"
              max={LIMITS.GOAL_AMOUNT_MAX}
              required
              placeholder="5000"
              value={targetAmount}
              onChange={(e) => setTargetAmount(e.target.value)}
              className={`${inputCls} font-mono tabular-nums`}
            />
          </div>
          <div>
            <label htmlFor="goal-current" className={labelCls}>
              Saved so far ({currency})
            </label>
            <input
              id="goal-current"
              type="number"
              step="0.01"
              min="0"
              max={LIMITS.GOAL_AMOUNT_MAX}
              placeholder="0"
              value={currentAmount}
              onChange={(e) => setCurrentAmount(e.target.value)}
              className={`${inputCls} font-mono tabular-nums`}
            />
          </div>
        </div>

        <div>
          <label htmlFor="goal-date" className={labelCls}>
            Target date (optional)
          </label>
          <input
            id="goal-date"
            type="date"
            value={targetDate}
            onChange={(e) => setTargetDate(e.target.value)}
            className={`${inputCls} font-mono tabular-nums`}
          />
        </div>

        <div>
          <label htmlFor="goal-note" className={labelCls}>
            Note (optional)
          </label>
          <input
            id="goal-note"
            type="text"
            maxLength={LIMITS.GOAL_NOTE_MAX}
            placeholder="Where this fund is held"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className={inputCls}
          />
        </div>

        {error && (
          <p role="alert" className="text-xs text-[#B91C1C]">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9] rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-sm font-medium bg-[#0F172A] text-white rounded-lg hover:bg-[#1E293B] disabled:opacity-60 transition-colors"
          >
            {saving ? 'Saving...' : initial ? 'Save changes' : 'Create goal'}
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

// ─── Contribute / Withdraw Modal ────────────────────────────────────────
export function ContributeModal({
  goal,
  currency,
  onConfirm,
  onClose,
}: {
  goal: SavingsGoalRecord;
  currency: CurrencyCode;
  onConfirm: (nextBalance: number) => Promise<void>;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<'add' | 'withdraw'>('add');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const delta = Number(amount || 0);
  const previewNext =
    Number.isFinite(delta) && delta >= 0
      ? Math.max(0, mode === 'add' ? goal.currentAmount + delta : goal.currentAmount - delta)
      : goal.currentAmount;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!Number.isFinite(delta) || delta <= 0) {
      setError('Enter an amount greater than 0.');
      return;
    }
    if (previewNext > LIMITS.GOAL_AMOUNT_MAX) {
      setError('Resulting balance exceeds the maximum allowed amount.');
      return;
    }
    setSaving(true);
    try {
      await onConfirm(previewNext);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update balance.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalFrame
      title={`Update "${goal.name}"`}
      subtitle={`Current balance: ${formatMoney(goal.currentAmount, currency)} of ${formatMoney(goal.targetAmount, currency)}`}
      onClose={onClose}
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div className="grid grid-cols-2 p-1 bg-[#F1F5F9] rounded-lg">
          <button
            type="button"
            onClick={() => setMode('add')}
            className={`py-2 text-xs font-medium rounded-md transition-colors ${
              mode === 'add'
                ? 'bg-white text-[#0F766E] shadow-xs'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            Add funds
          </button>
          <button
            type="button"
            onClick={() => setMode('withdraw')}
            className={`py-2 text-xs font-medium rounded-md transition-colors ${
              mode === 'withdraw'
                ? 'bg-white text-[#0F172A] shadow-xs'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            Withdraw
          </button>
        </div>

        <div>
          <label htmlFor="contrib-amount" className={labelCls}>
            Amount ({currency})
          </label>
          <input
            id="contrib-amount"
            type="number"
            step="0.01"
            min="0.01"
            required
            autoFocus
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className={`${inputCls} font-mono tabular-nums`}
          />
          <p className="text-xs text-[#64748B] mt-2">
            New balance:{' '}
            <span className="font-mono tabular-nums font-medium text-[#0F172A]">
              {formatMoney(previewNext, currency)}
            </span>
          </p>
        </div>

        {error && (
          <p role="alert" className="text-xs text-[#B91C1C]">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9] rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-sm font-medium bg-[#0F172A] text-white rounded-lg hover:bg-[#1E293B] disabled:opacity-60 transition-colors"
          >
            {saving ? 'Updating...' : mode === 'add' ? 'Add funds' : 'Update balance'}
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

// ─── Budget Limit Modal ─────────────────────────────────────────────────
export function BudgetModal({
  category,
  initialLimit,
  currency,
  onSave,
  onClose,
}: {
  category: ExpenseCategory;
  initialLimit?: number;
  currency: CurrencyCode;
  onSave: (limitAmount: number) => Promise<void>;
  onClose: () => void;
}) {
  const [limitAmount, setLimitAmount] = useState(
    initialLimit ? String(initialLimit) : ''
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const val = Number(limitAmount);
    if (!Number.isFinite(val) || val < 1 || val > LIMITS.BUDGET_AMOUNT_MAX) {
      setError('Enter a monthly budget cap of at least 1.');
      return;
    }
    setSaving(true);
    try {
      await onSave(val);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save budget.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalFrame
      title={`${category} monthly limit`}
      subtitle="Set a spending cap to track your monthly pacing for this category."
      onClose={onClose}
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div>
          <label htmlFor="budget-limit" className={labelCls}>
            Monthly limit ({currency})
          </label>
          <input
            id="budget-limit"
            type="number"
            step="1"
            min="1"
            max={LIMITS.BUDGET_AMOUNT_MAX}
            required
            autoFocus
            placeholder="500"
            value={limitAmount}
            onChange={(e) => setLimitAmount(e.target.value)}
            className={`${inputCls} font-mono tabular-nums`}
          />
        </div>

        {error && (
          <p role="alert" className="text-xs text-[#B91C1C]">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9] rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-sm font-medium bg-[#0F172A] text-white rounded-lg hover:bg-[#1E293B] disabled:opacity-60 transition-colors"
          >
            {saving ? 'Saving...' : 'Save limit'}
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

// ─── Confirm Delete Modal ───────────────────────────────────────────────
export function ConfirmModal({
  title,
  description,
  confirmLabel = 'Delete',
  onConfirm,
  onClose,
}: {
  title: string;
  description: string;
  confirmLabel?: string;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}) {
  const [working, setWorking] = useState(false);

  const handleConfirm = async () => {
    setWorking(true);
    try {
      await onConfirm();
      onClose();
    } finally {
      setWorking(false);
    }
  };

  return (
    <ModalFrame title={title} onClose={onClose}>
      <p className="text-sm text-[#475569] leading-relaxed mb-6">{description}</p>
      <div className="flex items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 text-sm font-medium text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9] rounded-lg transition-colors"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={working}
          onClick={() => void handleConfirm()}
          className="px-4 py-2 text-sm font-medium bg-[#B91C1C] text-white rounded-lg hover:bg-[#991B1B] disabled:opacity-60 transition-colors"
        >
          {working ? 'Removing...' : confirmLabel}
        </button>
      </div>
    </ModalFrame>
  );
}
