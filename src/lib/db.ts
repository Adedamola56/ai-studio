import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  CategoryBudgetRecord,
  CurrencyCode,
  ExpenseCategory,
  SavingsGoalInput,
  SavingsGoalRecord,
  SubscriptionInput,
  SubscriptionRecord,
  SubscriptionStatus,
  TransactionInput,
  TransactionRecord,
  UserProfile,
} from './types';
import {
  addDaysISO,
  advanceRenewalDate,
  DATE_REGEX,
  getCurrentMonthISO,
  getTodayISO,
  ID_REGEX,
  LIMITS,
  roundCurrency,
  slugifyCategory,
} from './validation';

function clampString(value: string, max: number): string {
  return value.trim().slice(0, max);
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const profilePayload = {
      ownerId: user.uid,
      displayName: clampString(user.displayName || 'Account', LIMITS.DISPLAY_NAME_MAX),
      email: clampString(user.email || '', LIMITS.EMAIL_MAX),
      currency: 'USD' as CurrencyCode,
      monthlyIncomeTarget: 5000,
      hasSeededDemo: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, profilePayload);
    return {
      ownerId: profilePayload.ownerId,
      displayName: profilePayload.displayName,
      email: profilePayload.email,
      currency: profilePayload.currency,
      monthlyIncomeTarget: profilePayload.monthlyIncomeTarget,
      hasSeededDemo: false,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserPreferences(
  uid: string,
  updates: {
    displayName: string;
    currency: CurrencyCode;
    monthlyIncomeTarget: number;
  }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: clampString(updates.displayName || 'Account', LIMITS.DISPLAY_NAME_MAX),
      currency: updates.currency,
      monthlyIncomeTarget: Math.min(
        Math.max(0, roundCurrency(updates.monthlyIncomeTarget)),
        LIMITS.TX_AMOUNT_MAX
      ),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ─── Transactions ───────────────────────────────────────────────────────
export async function fetchTransactionsByMonth(
  uid: string,
  monthISO: string
): Promise<TransactionRecord[]> {
  const path = `users/${uid}/transactions`;
  try {
    const q = query(
      collection(db, 'users', uid, 'transactions'),
      where('ownerId', '==', uid),
      where('month', '==', monthISO),
      limit(250)
    );
    const snap = await getDocs(q);
    const records: TransactionRecord[] = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<TransactionRecord, 'id'>),
    }));
    records.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    return records;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createTransaction(
  uid: string,
  input: TransactionInput
): Promise<string> {
  const path = `users/${uid}/transactions`;
  const docRef = doc(collection(db, 'users', uid, 'transactions'));
  const safeDate = DATE_REGEX.test(input.date) ? input.date : getTodayISO();
  const safeSubId =
    input.subscriptionId && ID_REGEX.test(input.subscriptionId)
      ? input.subscriptionId
      : '';
  try {
    await setDoc(docRef, {
      ownerId: uid,
      type: input.type,
      amount: Math.min(Math.max(0.01, roundCurrency(input.amount)), LIMITS.TX_AMOUNT_MAX),
      category: input.category,
      description: clampString(input.description, LIMITS.DESCRIPTION_MAX),
      date: safeDate,
      month: safeDate.slice(0, 7),
      note: clampString(input.note || '', LIMITS.NOTE_MAX),
      subscriptionId: safeSubId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${path}/${docRef.id}`);
  }
}

export async function updateTransaction(
  uid: string,
  txId: string,
  input: Omit<TransactionInput, 'subscriptionId'>
): Promise<void> {
  const path = `users/${uid}/transactions/${txId}`;
  const safeDate = DATE_REGEX.test(input.date) ? input.date : getTodayISO();
  try {
    await updateDoc(doc(db, 'users', uid, 'transactions', txId), {
      type: input.type,
      amount: Math.min(Math.max(0.01, roundCurrency(input.amount)), LIMITS.TX_AMOUNT_MAX),
      category: input.category,
      description: clampString(input.description, LIMITS.DESCRIPTION_MAX),
      date: safeDate,
      month: safeDate.slice(0, 7),
      note: clampString(input.note || '', LIMITS.NOTE_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTransaction(uid: string, txId: string): Promise<void> {
  const path = `users/${uid}/transactions/${txId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'transactions', txId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ─── Subscriptions ──────────────────────────────────────────────────────
export async function fetchSubscriptions(uid: string): Promise<SubscriptionRecord[]> {
  const path = `users/${uid}/subscriptions`;
  try {
    const q = query(
      collection(db, 'users', uid, 'subscriptions'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    const records: SubscriptionRecord[] = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<SubscriptionRecord, 'id'>),
    }));
    records.sort((a, b) => a.nextRenewalDate.localeCompare(b.nextRenewalDate));
    return records;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createSubscription(
  uid: string,
  input: SubscriptionInput
): Promise<string> {
  const path = `users/${uid}/subscriptions`;
  const docRef = doc(collection(db, 'users', uid, 'subscriptions'));
  const safeDate = DATE_REGEX.test(input.nextRenewalDate)
    ? input.nextRenewalDate
    : getTodayISO();
  try {
    await setDoc(docRef, {
      ownerId: uid,
      name: clampString(input.name, LIMITS.SUB_NAME_MAX),
      amount: Math.min(Math.max(0.01, roundCurrency(input.amount)), LIMITS.SUB_AMOUNT_MAX),
      billingCycle: input.billingCycle,
      category: input.category,
      nextRenewalDate: safeDate,
      status: input.status,
      note: clampString(input.note || '', LIMITS.SUB_NOTE_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${path}/${docRef.id}`);
  }
}

export async function updateSubscription(
  uid: string,
  subId: string,
  input: SubscriptionInput
): Promise<void> {
  const path = `users/${uid}/subscriptions/${subId}`;
  const safeDate = DATE_REGEX.test(input.nextRenewalDate)
    ? input.nextRenewalDate
    : getTodayISO();
  try {
    await updateDoc(doc(db, 'users', uid, 'subscriptions', subId), {
      name: clampString(input.name, LIMITS.SUB_NAME_MAX),
      amount: Math.min(Math.max(0.01, roundCurrency(input.amount)), LIMITS.SUB_AMOUNT_MAX),
      billingCycle: input.billingCycle,
      category: input.category,
      nextRenewalDate: safeDate,
      status: input.status,
      note: clampString(input.note || '', LIMITS.SUB_NOTE_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleSubscriptionStatus(
  uid: string,
  subId: string,
  nextStatus: SubscriptionStatus
): Promise<void> {
  const path = `users/${uid}/subscriptions/${subId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'subscriptions', subId), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordSubscriptionPayment(
  uid: string,
  sub: SubscriptionRecord
): Promise<string> {
  const path = `users/${uid}`;
  const txRef = doc(collection(db, 'users', uid, 'transactions'));
  const subRef = doc(db, 'users', uid, 'subscriptions', sub.id);
  const paymentDate = sub.nextRenewalDate;
  const advancedDate = advanceRenewalDate(sub.nextRenewalDate, sub.billingCycle);

  try {
    const batch = writeBatch(db);
    batch.set(txRef, {
      ownerId: uid,
      type: 'expense',
      amount: Math.min(Math.max(0.01, roundCurrency(sub.amount)), LIMITS.TX_AMOUNT_MAX),
      category: sub.category,
      description: clampString(sub.name, LIMITS.DESCRIPTION_MAX),
      date: paymentDate,
      month: paymentDate.slice(0, 7),
      note: clampString(`Recurring ${sub.billingCycle} renewal`, LIMITS.NOTE_MAX),
      subscriptionId: sub.id,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(subRef, {
      nextRenewalDate: advancedDate,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return advancedDate;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSubscription(uid: string, subId: string): Promise<void> {
  const path = `users/${uid}/subscriptions/${subId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'subscriptions', subId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ─── Savings Goals ──────────────────────────────────────────────────────
export async function fetchSavingsGoals(uid: string): Promise<SavingsGoalRecord[]> {
  const path = `users/${uid}/savingsGoals`;
  try {
    const q = query(
      collection(db, 'users', uid, 'savingsGoals'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    const records: SavingsGoalRecord[] = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<SavingsGoalRecord, 'id'>),
    }));
    records.sort((a, b) => a.name.localeCompare(b.name));
    return records;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createSavingsGoal(
  uid: string,
  input: SavingsGoalInput
): Promise<string> {
  const path = `users/${uid}/savingsGoals`;
  const docRef = doc(collection(db, 'users', uid, 'savingsGoals'));
  const safeTargetDate =
    input.targetDate && DATE_REGEX.test(input.targetDate) ? input.targetDate : '';
  try {
    await setDoc(docRef, {
      ownerId: uid,
      name: clampString(input.name, LIMITS.GOAL_NAME_MAX),
      targetAmount: Math.min(
        Math.max(0.01, roundCurrency(input.targetAmount)),
        LIMITS.GOAL_AMOUNT_MAX
      ),
      currentAmount: Math.min(
        Math.max(0, roundCurrency(input.currentAmount)),
        LIMITS.GOAL_AMOUNT_MAX
      ),
      targetDate: safeTargetDate,
      note: clampString(input.note || '', LIMITS.GOAL_NOTE_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${path}/${docRef.id}`);
  }
}

export async function updateSavingsGoal(
  uid: string,
  goalId: string,
  input: SavingsGoalInput
): Promise<void> {
  const path = `users/${uid}/savingsGoals/${goalId}`;
  const safeTargetDate =
    input.targetDate && DATE_REGEX.test(input.targetDate) ? input.targetDate : '';
  try {
    await updateDoc(doc(db, 'users', uid, 'savingsGoals', goalId), {
      name: clampString(input.name, LIMITS.GOAL_NAME_MAX),
      targetAmount: Math.min(
        Math.max(0.01, roundCurrency(input.targetAmount)),
        LIMITS.GOAL_AMOUNT_MAX
      ),
      currentAmount: Math.min(
        Math.max(0, roundCurrency(input.currentAmount)),
        LIMITS.GOAL_AMOUNT_MAX
      ),
      targetDate: safeTargetDate,
      note: clampString(input.note || '', LIMITS.GOAL_NOTE_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adjustSavingsGoalBalance(
  uid: string,
  goalId: string,
  nextBalance: number
): Promise<void> {
  const path = `users/${uid}/savingsGoals/${goalId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'savingsGoals', goalId), {
      currentAmount: Math.min(
        Math.max(0, roundCurrency(nextBalance)),
        LIMITS.GOAL_AMOUNT_MAX
      ),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSavingsGoal(uid: string, goalId: string): Promise<void> {
  const path = `users/${uid}/savingsGoals/${goalId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'savingsGoals', goalId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ─── Category Budgets ───────────────────────────────────────────────────
export async function fetchCategoryBudgets(uid: string): Promise<CategoryBudgetRecord[]> {
  const path = `users/${uid}/budgets`;
  try {
    const q = query(
      collection(db, 'users', uid, 'budgets'),
      where('ownerId', '==', uid),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<CategoryBudgetRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertCategoryBudget(
  uid: string,
  category: ExpenseCategory,
  limitAmount: number,
  exists: boolean
): Promise<void> {
  const budgetId = slugifyCategory(category);
  const path = `users/${uid}/budgets/${budgetId}`;
  const ref = doc(db, 'users', uid, 'budgets', budgetId);
  const safeLimit = Math.min(
    Math.max(1, roundCurrency(limitAmount)),
    LIMITS.BUDGET_AMOUNT_MAX
  );
  try {
    if (exists) {
      await updateDoc(ref, {
        limitAmount: safeLimit,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        category,
        limitAmount: safeLimit,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      exists ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}

export async function deleteCategoryBudget(uid: string, budgetId: string): Promise<void> {
  const path = `users/${uid}/budgets/${budgetId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'budgets', budgetId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ─── One-Time Explicit Sample Data Loader (<= 10 docs) ──────────────────
export async function loadSampleMonthData(uid: string): Promise<void> {
  const path = `users/${uid}`;
  const today = getTodayISO();
  const month = getCurrentMonthISO();
  const d01 = `${month}-01`;
  const d03 = `${month}-03`;
  const d08 = `${month}-08`;
  const d14 = `${month}-14`;

  try {
    const batch = writeBatch(db);

    // 4 transactions
    const sampleTx: Omit<TransactionRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>[] = [
      {
        type: 'income',
        amount: 5400,
        category: 'Salary',
        description: 'Monthly Payroll Deposit',
        date: d01,
        month,
        note: 'Direct deposit',
        subscriptionId: '',
      },
      {
        type: 'expense',
        amount: 1650,
        category: 'Housing',
        description: 'Apartment Rent',
        date: d03,
        month,
        note: 'December lease payment',
        subscriptionId: '',
      },
      {
        type: 'expense',
        amount: 214.6,
        category: 'Groceries',
        description: 'Weekly Market Run',
        date: d08,
        month,
        note: 'Produce & pantry staples',
        subscriptionId: '',
      },
      {
        type: 'expense',
        amount: 68.4,
        category: 'Dining',
        description: 'Bistro Dinner',
        date: d14,
        month,
        note: 'Weekend dinner with friends',
        subscriptionId: '',
      },
    ];

    for (const item of sampleTx) {
      const ref = doc(collection(db, 'users', uid, 'transactions'));
      batch.set(ref, {
        ownerId: uid,
        ...item,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // 4 recurring subscriptions around today so the calendar strip pops right away
    const sampleSubs: SubscriptionInput[] = [
      {
        name: 'Cloud Storage 2TB',
        amount: 9.99,
        billingCycle: 'monthly',
        category: 'Subscriptions',
        nextRenewalDate: addDaysISO(today, 1),
        status: 'active',
        note: 'Family photo backup',
      },
      {
        name: 'City Fiber Internet',
        amount: 65,
        billingCycle: 'monthly',
        category: 'Utilities',
        nextRenewalDate: addDaysISO(today, 3),
        status: 'active',
        note: '1 Gbps home plan',
      },
      {
        name: 'Streaming Bundle',
        amount: 22.99,
        billingCycle: 'monthly',
        category: 'Entertainment',
        nextRenewalDate: addDaysISO(today, 7),
        status: 'active',
        note: 'Ad-free tier',
      },
      {
        name: 'Design Software',
        amount: 144,
        billingCycle: 'yearly',
        category: 'Subscriptions',
        nextRenewalDate: addDaysISO(today, 12),
        status: 'active',
        note: 'Annual renewal',
      },
    ];

    for (const sub of sampleSubs) {
      const ref = doc(collection(db, 'users', uid, 'subscriptions'));
      batch.set(ref, {
        ownerId: uid,
        ...sub,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // 2 savings goals
    const sampleGoals: SavingsGoalInput[] = [
      {
        name: 'Emergency Reserve',
        targetAmount: 15000,
        currentAmount: 9250,
        targetDate: addDaysISO(today, 240),
        note: 'Six months of core expenses',
      },
      {
        name: 'Autumn Kyoto Trip',
        targetAmount: 4200,
        currentAmount: 1850,
        targetDate: addDaysISO(today, 300),
        note: 'Flights and rail pass',
      },
    ];

    for (const goal of sampleGoals) {
      const ref = doc(collection(db, 'users', uid, 'savingsGoals'));
      batch.set(ref, {
        ownerId: uid,
        ...goal,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.update(doc(db, 'users', uid), {
      hasSeededDemo: true,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
