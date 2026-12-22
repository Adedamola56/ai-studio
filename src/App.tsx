import { useCallback, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  List,
  LogOut,
  Menu,
  Plus,
  SlidersHorizontal,
  Target,
  X,
} from 'lucide-react';
import { AuthView } from './components/AuthView';
import { BudgetsView } from './components/BudgetsView';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  BudgetModal,
  ConfirmModal,
  ContributeModal,
  SavingsGoalModal,
  SubscriptionModal,
  TransactionModal,
} from './components/Modals';
import { OverviewView } from './components/OverviewView';
import { SavingsGoalsView } from './components/SavingsGoalsView';
import { SubscriptionsView } from './components/SubscriptionsView';
import { TransactionsView } from './components/TransactionsView';
import {
  adjustSavingsGoalBalance,
  createSavingsGoal,
  createSubscription,
  createTransaction,
  deleteCategoryBudget,
  deleteSavingsGoal,
  deleteSubscription,
  deleteTransaction,
  ensureUserProfile,
  fetchCategoryBudgets,
  fetchSavingsGoals,
  fetchSubscriptions,
  fetchTransactionsByMonth,
  loadSampleMonthData,
  recordSubscriptionPayment,
  toggleSubscriptionStatus,
  updateSavingsGoal,
  updateSubscription,
  updateTransaction,
  updateUserPreferences,
  upsertCategoryBudget,
} from './lib/db';
import { auth, googleProvider } from './lib/firebase';
import type {
  CategoryBudgetRecord,
  CurrencyCode,
  ExpenseCategory,
  NavView,
  SavingsGoalInput,
  SavingsGoalRecord,
  SubscriptionInput,
  SubscriptionRecord,
  TransactionInput,
  TransactionRecord,
  UserProfile,
} from './lib/types';
import {
  formatMonthLabel,
  getCurrentMonthISO,
  getTodayISO,
  shiftMonth,
} from './lib/validation';

const NAV_ITEMS: { id: NavView; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'transactions', label: 'Transactions', icon: List },
  { id: 'subscriptions', label: 'Subscriptions', icon: CalendarDays },
  { id: 'savings', label: 'Savings Goals', icon: Target },
  { id: 'budgets', label: 'Budgets', icon: SlidersHorizontal },
];

const VIEW_TITLES: Record<NavView, string> = {
  overview: 'Overview',
  transactions: 'Transactions',
  subscriptions: 'Subscriptions',
  savings: 'Savings Goals',
  budgets: 'Budgets',
};

function ClearlineApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [activeView, setActiveView] = useState<NavView>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [monthISO, setMonthISO] = useState<string>(getCurrentMonthISO());
  const [categoryJumpFilter, setCategoryJumpFilter] = useState<string>('');

  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [subscriptions, setSubscriptions] = useState<SubscriptionRecord[]>([]);
  const [savingsGoals, setSavingsGoals] = useState<SavingsGoalRecord[]>([]);
  const [budgets, setBudgets] = useState<CategoryBudgetRecord[]>([]);

  const [loadingMonth, setLoadingMonth] = useState(false);
  const [loadingCollections, setLoadingCollections] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);
  const [asyncError, setAsyncError] = useState<Error | null>(null);

  // Modals state
  const [txModal, setTxModal] = useState<{
    open: boolean;
    editing: TransactionRecord | null;
  }>({ open: false, editing: null });
  const [subModal, setSubModal] = useState<{
    open: boolean;
    editing: SubscriptionRecord | null;
  }>({ open: false, editing: null });
  const [goalModal, setGoalModal] = useState<{
    open: boolean;
    editing: SavingsGoalRecord | null;
  }>({ open: false, editing: null });
  const [contributeGoal, setContributeGoal] = useState<SavingsGoalRecord | null>(null);
  const [budgetModal, setBudgetModal] = useState<{
    category: ExpenseCategory;
    existing?: CategoryBudgetRecord;
  } | null>(null);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    onConfirm: () => Promise<void>;
  } | null>(null);

  if (asyncError) {
    throw asyncError;
  }

  const showToast = useCallback((text: string, tone: 'ok' | 'err' = 'ok') => {
    setToast({ text, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3000);
  }, []);

  // Auth subscription
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setProfile(null);
        setTransactions([]);
        setSubscriptions([]);
        setSavingsGoals([]);
        setBudgets([]);
      }
    });
    return unsub;
  }, []);

  // Load user profile + static collections when signed in
  const loadStaticCollections = useCallback(async (uid: string) => {
    setLoadingCollections(true);
    try {
      const [subs, goals, catBudgets] = await Promise.all([
        fetchSubscriptions(uid),
        fetchSavingsGoals(uid),
        fetchCategoryBudgets(uid),
      ]);
      setSubscriptions(subs);
      setSavingsGoals(goals);
      setBudgets(catBudgets);
    } catch (err) {
      setAsyncError(err instanceof Error ? err : new Error(String(err)));
    } finally {
      setLoadingCollections(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    let cancelled = false;

    const boot = async () => {
      try {
        const userProfile = await ensureUserProfile(user);
        if (cancelled) return;
        setProfile(userProfile);
        await loadStaticCollections(user.uid);
      } catch (err) {
        if (!cancelled) {
          setAsyncError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    };

    void boot();
    return () => {
      cancelled = true;
    };
  }, [authReady, user, loadStaticCollections]);

  // Load monthly transactions whenever monthISO changes (after profile exists)
  const loadMonthTransactions = useCallback(async (uid: string, targetMonth: string) => {
    setLoadingMonth(true);
    try {
      const list = await fetchTransactionsByMonth(uid, targetMonth);
      setTransactions(list);
    } catch (err) {
      setAsyncError(err instanceof Error ? err : new Error(String(err)));
    } finally {
      setLoadingMonth(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady || !user || !profile) return;
    void loadMonthTransactions(user.uid, monthISO);
  }, [authReady, user, profile, monthISO, loadMonthTransactions]);

  const handleSignIn = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to sign in with Google.';
      if (!message.includes('popup-closed-by-user')) {
        setAuthError('Sign-in did not complete. Please allow pop-ups and try again.');
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  // Actions
  const handleSaveTransaction = async (input: TransactionInput) => {
    if (!user) return;
    if (txModal.editing) {
      await updateTransaction(user.uid, txModal.editing.id, input);
      showToast('Entry updated');
    } else {
      await createTransaction(user.uid, input);
      showToast(input.type === 'income' ? 'Income logged' : 'Expense logged');
    }
    const targetMonth = input.date.slice(0, 7);
    if (targetMonth !== monthISO) {
      setMonthISO(targetMonth);
    } else {
      await loadMonthTransactions(user.uid, monthISO);
    }
  };

  const handleSaveSubscription = async (input: SubscriptionInput) => {
    if (!user) return;
    if (subModal.editing) {
      await updateSubscription(user.uid, subModal.editing.id, input);
      showToast('Subscription updated');
    } else {
      await createSubscription(user.uid, input);
      showToast('Subscription added');
    }
    const subs = await fetchSubscriptions(user.uid);
    setSubscriptions(subs);
  };

  const handleToggleSubStatus = async (sub: SubscriptionRecord) => {
    if (!user) return;
    const next = sub.status === 'active' ? 'paused' : 'active';
    await toggleSubscriptionStatus(user.uid, sub.id, next);
    setSubscriptions((prev) =>
      prev.map((s) => (s.id === sub.id ? { ...s, status: next } : s))
    );
    showToast(next === 'paused' ? `${sub.name} paused` : `${sub.name} resumed`);
  };

  const handleRecordPayment = async (sub: SubscriptionRecord) => {
    if (!user) return;
    const advanced = await recordSubscriptionPayment(user.uid, sub);
    setSubscriptions((prev) =>
      prev
        .map((s) => (s.id === sub.id ? { ...s, nextRenewalDate: advanced } : s))
        .sort((a, b) => a.nextRenewalDate.localeCompare(b.nextRenewalDate))
    );
    if (sub.nextRenewalDate.slice(0, 7) === monthISO) {
      await loadMonthTransactions(user.uid, monthISO);
    }
    showToast(`Recorded ${sub.name} payment`);
  };

  const handleSaveGoal = async (input: SavingsGoalInput) => {
    if (!user) return;
    if (goalModal.editing) {
      await updateSavingsGoal(user.uid, goalModal.editing.id, input);
      showToast('Goal updated');
    } else {
      await createSavingsGoal(user.uid, input);
      showToast('Goal created');
    }
    const goals = await fetchSavingsGoals(user.uid);
    setSavingsGoals(goals);
  };

  const handleContribute = async (goal: SavingsGoalRecord, nextBalance: number) => {
    if (!user) return;
    await adjustSavingsGoalBalance(user.uid, goal.id, nextBalance);
    setSavingsGoals((prev) =>
      prev.map((g) => (g.id === goal.id ? { ...g, currentAmount: nextBalance } : g))
    );
    showToast(`Updated ${goal.name}`);
  };

  const handleSaveBudget = async (
    category: ExpenseCategory,
    limitAmount: number,
    existing?: CategoryBudgetRecord
  ) => {
    if (!user) return;
    await upsertCategoryBudget(user.uid, category, limitAmount, Boolean(existing));
    const list = await fetchCategoryBudgets(user.uid);
    setBudgets(list);
    showToast(`${category} limit saved`);
  };

  const handleSavePreferences = async (prefs: {
    displayName: string;
    currency: CurrencyCode;
    monthlyIncomeTarget: number;
  }) => {
    if (!user || !profile) return;
    await updateUserPreferences(user.uid, prefs);
    setProfile({ ...profile, ...prefs });
    showToast('Preferences saved');
  };

  const handleSeedSample = async () => {
    if (!user || !profile || profile.hasSeededDemo) return;
    setSeeding(true);
    try {
      await loadSampleMonthData(user.uid);
      setProfile({ ...profile, hasSeededDemo: true });
      const current = getCurrentMonthISO();
      setMonthISO(current);
      await Promise.all([
        loadMonthTransactions(user.uid, current),
        loadStaticCollections(user.uid),
      ]);
      showToast('Sample month loaded');
    } finally {
      setSeeding(false);
    }
  };

  const handleNavigate = (view: NavView, categoryFilter?: ExpenseCategory) => {
    setActiveView(view);
    setMobileMenuOpen(false);
    setCategoryJumpFilter(categoryFilter ?? '');
  };

  // Loading auth gate
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F6F7F9] flex items-center justify-center">
        <p className="text-sm text-[#64748B]">Loading Clearline...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthView
        onSignIn={handleSignIn}
        signingIn={signingIn}
        authError={authError}
      />
    );
  }

  const currency: CurrencyCode = profile?.currency ?? 'USD';
  const defaultNewTxDate =
    monthISO === getCurrentMonthISO() ? getTodayISO() : `${monthISO}-01`;

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-[#0F172A] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 bg-white border-r border-[#E5E7EB] sticky top-0 h-screen">
        <div className="h-16 px-6 flex items-center border-b border-[#F1F5F9]">
          <button
            type="button"
            onClick={() => handleNavigate('overview')}
            className="font-display text-lg font-semibold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0"
          >
            Clearline
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1" aria-label="Primary navigation">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeView === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleNavigate(id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#0F172A] text-white'
                    : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {label}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#F1F5F9]">
          <div className="flex items-center gap-3 mb-3 min-w-0">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={profile?.displayName || 'User avatar'}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover border border-[#E5E7EB] shrink-0"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-[#E2E8F0] text-[#334155] flex items-center justify-center text-xs font-semibold shrink-0">
                {(profile?.displayName || user.email || 'U').slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#0F172A] truncate">
                {profile?.displayName || user.displayName || 'Account'}
              </p>
              <p className="text-[11px] text-[#64748B] truncate">{user.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9] rounded-md transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0F172A]/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[80vw] bg-white h-full flex flex-col border-r border-[#E5E7EB]">
            <div className="h-16 px-5 flex items-center justify-between border-b border-[#F1F5F9]">
              <span className="font-display text-lg font-semibold text-[#0F172A]">
                Clearline
              </span>
              <button
                type="button"
                aria-label="Close navigation"
                onClick={() => setMobileMenuOpen(false)}
                className="w-9 h-9 inline-flex items-center justify-center rounded-md text-[#64748B] hover:bg-[#F1F5F9]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
                const active = activeView === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleNavigate(id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors ${
                      active
                        ? 'bg-[#0F172A] text-white'
                        : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {label}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-[#F1F5F9]">
              <p className="text-xs font-medium text-[#0F172A] truncate mb-0.5">
                {profile?.displayName || 'Account'}
              </p>
              <p className="text-[11px] text-[#64748B] truncate mb-3">{user.email}</p>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#475569] border border-[#E5E7EB] rounded-md"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-xs border-b border-[#E5E7EB] px-4 md:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden w-9 h-9 inline-flex items-center justify-center rounded-md text-[#475569] hover:bg-[#F1F5F9] shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-display text-lg md:text-xl font-semibold text-[#0F172A] truncate">
              {VIEW_TITLES[activeView]}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setTxModal({ open: true, editing: null })}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#0F172A] text-white rounded-lg hover:bg-[#1E293B] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Log entry
            </button>
          </div>
        </header>

        {/* Main Scrollable Viewport */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 md:px-8 py-6 md:py-8">
          {/* Workspace Month Switcher Toolbar */}
          {activeView !== 'savings' && (
            <div className="flex items-center justify-between gap-4 mb-6">
              <div className="inline-flex items-center gap-1 bg-white border border-[#E5E7EB] rounded-lg p-1">
                <button
                  type="button"
                  aria-label="Previous month"
                  onClick={() => setMonthISO((prev) => shiftMonth(prev, -1))}
                  className="w-8 h-8 inline-flex items-center justify-center rounded-md text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-3 text-sm font-medium text-[#0F172A] min-w-[140px] text-center whitespace-nowrap">
                  {formatMonthLabel(monthISO)}
                </span>
                <button
                  type="button"
                  aria-label="Next month"
                  onClick={() => setMonthISO((prev) => shiftMonth(prev, 1))}
                  className="w-8 h-8 inline-flex items-center justify-center rounded-md text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              {monthISO !== getCurrentMonthISO() && (
                <button
                  type="button"
                  onClick={() => setMonthISO(getCurrentMonthISO())}
                  className="text-xs font-medium text-[#475569] hover:text-[#0F172A] underline underline-offset-4 whitespace-nowrap"
                >
                  Jump to current month
                </button>
              )}
            </div>
          )}

          {activeView === 'overview' && (
            <OverviewView
              monthISO={monthISO}
              currency={currency}
              monthlyIncomeTarget={profile?.monthlyIncomeTarget ?? 0}
              transactions={transactions}
              subscriptions={subscriptions}
              savingsGoals={savingsGoals}
              loading={!profile || loadingMonth || loadingCollections}
              canSeedSample={Boolean(profile && !profile.hasSeededDemo)}
              seeding={seeding}
              onSeedSample={handleSeedSample}
              onNavigate={handleNavigate}
              onOpenNewTransaction={() => setTxModal({ open: true, editing: null })}
              onOpenEditTransaction={(tx) => setTxModal({ open: true, editing: tx })}
              onOpenNewSubscription={() => setSubModal({ open: true, editing: null })}
              onOpenContribute={(goal) => setContributeGoal(goal)}
              onOpenNewGoal={() => setGoalModal({ open: true, editing: null })}
              onRecordPayment={handleRecordPayment}
            />
          )}

          {activeView === 'transactions' && (
            <TransactionsView
              monthISO={monthISO}
              currency={currency}
              transactions={transactions}
              loading={!profile || loadingMonth}
              initialCategoryFilter={categoryJumpFilter}
              onClearInitialCategoryFilter={() => setCategoryJumpFilter('')}
              onOpenNew={() => setTxModal({ open: true, editing: null })}
              onEdit={(tx) => setTxModal({ open: true, editing: tx })}
              onDelete={(tx) =>
                setConfirmState({
                  title: 'Delete entry?',
                  description: `This will permanently remove "${tx.description}" from your ${formatMonthLabel(tx.month)} ledger.`,
                  onConfirm: async () => {
                    await deleteTransaction(user.uid, tx.id);
                    setTransactions((prev) => prev.filter((item) => item.id !== tx.id));
                    showToast('Entry removed');
                  },
                })
              }
            />
          )}

          {activeView === 'subscriptions' && (
            <SubscriptionsView
              currency={currency}
              subscriptions={subscriptions}
              loading={!profile || loadingCollections}
              onOpenNew={() => setSubModal({ open: true, editing: null })}
              onEdit={(sub) => setSubModal({ open: true, editing: sub })}
              onDelete={(sub) =>
                setConfirmState({
                  title: 'Remove subscription?',
                  description: `This will delete "${sub.name}" from your recurring renewal calendar. Past logged payments remain in your ledger.`,
                  onConfirm: async () => {
                    await deleteSubscription(user.uid, sub.id);
                    setSubscriptions((prev) => prev.filter((s) => s.id !== sub.id));
                    showToast('Subscription removed');
                  },
                })
              }
              onToggleStatus={handleToggleSubStatus}
              onRecordPayment={handleRecordPayment}
            />
          )}

          {activeView === 'savings' && (
            <SavingsGoalsView
              currency={currency}
              goals={savingsGoals}
              loading={!profile || loadingCollections}
              onOpenNew={() => setGoalModal({ open: true, editing: null })}
              onEdit={(goal) => setGoalModal({ open: true, editing: goal })}
              onContribute={(goal) => setContributeGoal(goal)}
              onDelete={(goal) =>
                setConfirmState({
                  title: 'Delete savings goal?',
                  description: `This will remove "${goal.name}" and its progress record from your tracker.`,
                  onConfirm: async () => {
                    await deleteSavingsGoal(user.uid, goal.id);
                    setSavingsGoals((prev) => prev.filter((g) => g.id !== goal.id));
                    showToast('Goal deleted');
                  },
                })
              }
            />
          )}

          {activeView === 'budgets' && profile && (
            <BudgetsView
              monthISO={monthISO}
              profile={profile}
              transactions={transactions}
              budgets={budgets}
              loading={loadingMonth || loadingCollections}
              onEditBudget={(category, existing) =>
                setBudgetModal({ category, existing })
              }
              onDeleteBudget={(budget) =>
                setConfirmState({
                  title: `Remove ${budget.category} limit?`,
                  description:
                    'Your transactions stay intact, but monthly pacing alerts for this category will be removed.',
                  onConfirm: async () => {
                    await deleteCategoryBudget(user.uid, budget.id);
                    setBudgets((prev) => prev.filter((b) => b.id !== budget.id));
                    showToast(`${budget.category} limit removed`);
                  },
                })
              }
              onSavePreferences={handleSavePreferences}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      {txModal.open && (
        <TransactionModal
          initial={txModal.editing}
          defaultDate={defaultNewTxDate}
          currency={currency}
          onSave={handleSaveTransaction}
          onClose={() => setTxModal({ open: false, editing: null })}
        />
      )}

      {subModal.open && (
        <SubscriptionModal
          initial={subModal.editing}
          currency={currency}
          onSave={handleSaveSubscription}
          onClose={() => setSubModal({ open: false, editing: null })}
        />
      )}

      {goalModal.open && (
        <SavingsGoalModal
          initial={goalModal.editing}
          currency={currency}
          onSave={handleSaveGoal}
          onClose={() => setGoalModal({ open: false, editing: null })}
        />
      )}

      {contributeGoal && (
        <ContributeModal
          goal={contributeGoal}
          currency={currency}
          onConfirm={(next) => handleContribute(contributeGoal, next)}
          onClose={() => setContributeGoal(null)}
        />
      )}

      {budgetModal && (
        <BudgetModal
          category={budgetModal.category}
          initialLimit={budgetModal.existing?.limitAmount}
          currency={currency}
          onSave={(val) =>
            handleSaveBudget(budgetModal.category, val, budgetModal.existing)
          }
          onClose={() => setBudgetModal(null)}
        />
      )}

      {confirmState && (
        <ConfirmModal
          title={confirmState.title}
          description={confirmState.description}
          onConfirm={confirmState.onConfirm}
          onClose={() => setConfirmState(null)}
        />
      )}

      {/* Subtle Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 text-xs font-medium rounded-lg shadow-md transition-opacity ${
            toast.tone === 'err'
              ? 'bg-[#B91C1C] text-white'
              : 'bg-[#0F172A] text-white'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ClearlineApp />
    </ErrorBoundary>
  );
}
