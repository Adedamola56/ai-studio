export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'CAD' | 'AUD';

export type TransactionType = 'income' | 'expense';

export type ExpenseCategory =
  | 'Housing'
  | 'Groceries'
  | 'Dining'
  | 'Transport'
  | 'Utilities'
  | 'Entertainment'
  | 'Health'
  | 'Shopping'
  | 'Subscriptions'
  | 'Other';

export type IncomeCategory =
  | 'Salary'
  | 'Freelance'
  | 'Investments'
  | 'Refund'
  | 'Other';

export type CategoryName = ExpenseCategory | IncomeCategory;

export type BillingCycle = 'weekly' | 'monthly' | 'quarterly' | 'yearly';

export type SubscriptionStatus = 'active' | 'paused';

export type NavView =
  | 'overview'
  | 'transactions'
  | 'subscriptions'
  | 'savings'
  | 'budgets';

export interface UserProfile {
  ownerId: string;
  displayName: string;
  email: string;
  currency: CurrencyCode;
  monthlyIncomeTarget: number;
  hasSeededDemo: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TransactionRecord {
  id: string;
  ownerId: string;
  type: TransactionType;
  amount: number;
  category: CategoryName;
  description: string;
  date: string; // YYYY-MM-DD
  month: string; // YYYY-MM
  note: string;
  subscriptionId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SubscriptionRecord {
  id: string;
  ownerId: string;
  name: string;
  amount: number;
  billingCycle: BillingCycle;
  category: ExpenseCategory;
  nextRenewalDate: string; // YYYY-MM-DD
  status: SubscriptionStatus;
  note: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SavingsGoalRecord {
  id: string;
  ownerId: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string; // YYYY-MM-DD or ''
  note: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CategoryBudgetRecord {
  id: string;
  ownerId: string;
  category: ExpenseCategory;
  limitAmount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TransactionInput {
  type: TransactionType;
  amount: number;
  category: CategoryName;
  description: string;
  date: string;
  note: string;
  subscriptionId?: string;
}

export interface SubscriptionInput {
  name: string;
  amount: number;
  billingCycle: BillingCycle;
  category: ExpenseCategory;
  nextRenewalDate: string;
  status: SubscriptionStatus;
  note: string;
}

export interface SavingsGoalInput {
  name: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string;
  note: string;
}
