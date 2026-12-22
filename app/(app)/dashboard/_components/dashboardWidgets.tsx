/**
 * Widget configuration of the Dashboard page, extracted verbatim from
 * `app/(app)/dashboard/page.tsx`. A plain function called on every render where
 * the `widgets` object used to be built (not memoized); the page keeps the
 * drag and drop context, the widget control panel and the filter modal.
 */

import type { WidgetConfig } from '@/components/dashboard/WidgetCard';
import { WidgetSkeleton } from '@/components/Loading';
import type { BarChartData, TrendChartData, Transaction } from '@/components/widgets';
import { TransactionsList } from '@/components/widgets';
import type { useFilterData } from '@/hooks/useFilterData';
import type { useNetWorth } from '@/hooks/useNetWorth';
import type { useTransactionActions } from '@/hooks/useTransactionActions';
import type { ExpenseByCategory } from '@/services/analyticsService';
import type { BudgetStatus } from '@/services/budgetService';
import {
  BalanceTrendWidget,
  BudgetStatusWidget,
  ExpensesByCategoryWidget,
  IncomeVsExpensesWidget,
  NetWorthWidget,
} from '@/components/dashboard/widgets';

interface DashboardWidgetsParams {
  loading: boolean;
  netWorth: Pick<ReturnType<typeof useNetWorth>, 'data' | 'accountBalance' | 'totalCredit' | 'totalDebt' | 'isLoading'>;
  formatCurrencyValue: (value: number) => string;
  includeDraft: boolean;
  setDraftOption: ReturnType<typeof useFilterData>['setDraftOption'];
  balanceTrend: TrendChartData[];
  expenseCategories: ExpenseByCategory[];
  incomeExpenseData: BarChartData[];
  transactionsData: Transaction[];
  hasMoreTransactions: boolean;
  isLoadingMoreTx: boolean;
  loadMoreTransactions: () => Promise<void>;
  handleEditRecord: ReturnType<typeof useTransactionActions>['handleEditRecord'];
  budgets: BudgetStatus[];
}

export function buildDashboardWidgets({
  loading,
  netWorth,
  formatCurrencyValue,
  includeDraft,
  setDraftOption,
  balanceTrend,
  expenseCategories,
  incomeExpenseData,
  transactionsData,
  hasMoreTransactions,
  isLoadingMoreTx,
  loadMoreTransactions,
  handleEditRecord,
  budgets,
}: DashboardWidgetsParams): Record<string, WidgetConfig> {
  return {
    netWorth: {
      title: 'Net Worth',
      height: 'auto',
      component: (
        <NetWorthWidget
          data={netWorth.data}
          accountBalance={netWorth.accountBalance}
          totalCredit={netWorth.totalCredit}
          totalDebt={netWorth.totalDebt}
          isLoading={netWorth.isLoading}
          formatCurrencyValue={formatCurrencyValue}
          includeDraft={includeDraft}
          onToggleDraft={(next) => setDraftOption(next ? 'include' : 'exclude')}
        />
      ),
    },
    balanceTrend: {
      title: 'Balance Trend',
      component: loading ? (
        <WidgetSkeleton height={350} />
      ) : balanceTrend.length > 0 ? (
        <BalanceTrendWidget
          data={balanceTrend}
          formatCurrencyValue={formatCurrencyValue}
        />
      ) : (
        <div className="text-center py-5 text-muted">No balance data available</div>
      ),
    },
    expensesByCategory: {
      title: 'Expenses by Category',
      component: loading ? (
        <WidgetSkeleton height={350} />
      ) : (
        <ExpensesByCategoryWidget
          allExpenseCategories={expenseCategories}
          formatCurrencyValue={formatCurrencyValue}
        />
      ),
    },
    incomeVsExpenses: {
      title: 'Income vs Expenses',
      component: loading ? (
        <WidgetSkeleton height={350} />
      ) : incomeExpenseData.length > 0 ? (
        <IncomeVsExpensesWidget
          data={incomeExpenseData}
          formatCurrencyValue={formatCurrencyValue}
        />
      ) : (
        <div className="text-center py-5 text-muted">No income/expense data available</div>
      ),
    },
    recentTransactions: {
      title: 'Recent Transactions',
      component: loading ? (
        <WidgetSkeleton height={350} />
      ) : transactionsData.length > 0 ? (
        <TransactionsList
          transactions={transactionsData}
          maxHeight="350px"
          hasMore={hasMoreTransactions}
          isLoadingMore={isLoadingMoreTx}
          onLoadMore={loadMoreTransactions}
          onTransactionClick={(tx) => handleEditRecord(tx as unknown as import('@/components/Records').TransactionRecord)}
        />
      ) : (
        <div className="text-center py-5 text-muted">No recent transactions</div>
      ),
    },
    budgetStatus: {
      title: 'Budget Status',
      component: loading ? (
        <WidgetSkeleton height={350} />
      ) : (
        <BudgetStatusWidget
          budgets={budgets}
          formatCurrencyValue={formatCurrencyValue}
        />
      ),
    },
  };
}
