'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Container, Row, Col, Card, Button } from 'react-bootstrap';
import Swal from 'sweetalert2';

import { transactionService, type Transaction, type TransactionFilters, type BulkUpdateTransactionsRequest } from '@/services/transactionService';
import { FaFilter } from 'react-icons/fa';
import { useFilterData } from '@/hooks/useFilterData';
import { useFormattedCurrency } from '@/hooks/useFormattedCurrency';
import { useSavedFilters } from '@/hooks/useSavedFilters';
import { RecordsHeader, RecordsList, RecordsSkeleton, type GroupedTransactions } from '@/components/Records';


import PeriodNavigation, {
  PeriodNavigationProvider,
  usePeriodNavigation,
} from '@/components/period/PeriodNavigation';
import PeriodRangeSelector from '@/components/period/PeriodRangeSelector';
import { buildTransactionListFilters, buildTransactionBulkFilters } from '@/lib/transactions/transactionQueryFilters';
import { applyTransactionEdit, collectDeletedTransactionIds } from '@/lib/transactions/transactionOptimisticUpdate';
import { groupTransactions } from '@/lib/transactions/groupTransactions';

import { TransactionFilterSidebar } from './_components/TransactionFilterSidebar';
import { BulkEditModal, type BulkEditValues } from './_components/BulkEditModal';
import { useTransactionActions } from '@/hooks/useTransactionActions';
import { useStickyPeriodNavigation } from '@/hooks/useStickyPeriodNavigation';
import { logError } from '@/lib/logger';
import './Transactions.css';

function TransactionsContent() {
  const {
    state: { dateRange, periodLabel, activePeriod, customRangeDraft },
  } = usePeriodNavigation();

  // Filter state from hook
  const filterData = useFilterData();
  const { formatCurrency } = useFormattedCurrency();
  const {
    searchTerm,
    debouncedSearchTerm,
    selectedCategories,
    selectedAccounts,
    selectedLabelIds,
    setSelectedLabelIds,
    excludedLabelIds,
    setExcludedLabelIds,
    sortOption,
    transferOption,
    debtOption,
    draftOption,
    recordTypeOption,
    minAmount,
    maxAmount,
    parentCategoryColors,
    categoryTree,
    categories, // Full category objects
    apiAccounts, // Full account objects
    labels, // Full label objects
  } = filterData;

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [totalRecords, setTotalRecords] = useState(0);
  const [selectedTransactionIds, setSelectedTransactionIds] = useState<Set<string>>(new Set());
  const [isGlobalSelectAll, setIsGlobalSelectAll] = useState(false);
  const netTotal = useMemo(() => transactions.reduce((sum, transaction) => sum + transaction.amount, 0), [transactions]);
  const selectedNetTotal = useMemo(() => {
    if (selectedTransactionIds.size > 0 && !isGlobalSelectAll) {
      return transactions
        .filter(transaction => selectedTransactionIds.has(transaction.id))
        .reduce((sum, transaction) => sum + transaction.amount, 0);
    }

    return netTotal;
  }, [transactions, selectedTransactionIds, isGlobalSelectAll, netTotal]);
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [showBulkEdit, setShowBulkEdit] = useState(false);
  // Saved filters
  const savedFiltersData = useSavedFilters({
    categories,
    accounts: apiAccounts,
    current: { selectedCategories, selectedAccounts, selectedLabelIds, excludedLabelIds, sortOption, transferOption, debtOption, draftOption, recordTypeOption },
    dispatchers: { 
      setSelectedCategories: filterData.setSelectedCategories, 
      setSelectedAccounts: filterData.setSelectedAccounts, 
      setSelectedLabelIds, 
      setExcludedLabelIds,
      setSortOption: filterData.setSortOption, 
      setTransferOption: filterData.setTransferOption, 
      setDebtOption: filterData.setDebtOption,
      setDraftOption: filterData.setDraftOption,
      setRecordTypeOption: filterData.setRecordTypeOption
    },
  });

  // Ref for infinite scroll observer
  const observerTarget = useRef<HTMLDivElement>(null);
  // Generation counter: each new fetchTransactions(1) call increments this.
  // Responses belonging to a superseded generation are silently discarded.
  const fetchGenerationRef = useRef(0);

  const { handleEditRecord, handleDeleteRecord, handleCloneAsDraft, handleConfirmDraft } = useTransactionActions({
    transactions
  });

  const handlePeriodNavigationRef = useStickyPeriodNavigation();

  // Callback ref for sticky RecordsHeader to attach ResizeObserver safely
  const observerRef = useRef<ResizeObserver | null>(null);
  const handleRecordsHeaderRef = useCallback((node: HTMLDivElement | null) => {
    if (observerRef.current) {
      observerRef.current.disconnect();
      observerRef.current = null;
    }

    if (node !== null) {
      let lastHeight = 0;
      const update = () => {
        const measured = node.getBoundingClientRect().height;
        const newHeight = Math.round(measured);

        // Only update CSS variable if height changes by >= 1px to prevent 
        // subpixel ResizeObserver infinite loops on mobile (which disables sticky positioning)
        if (Math.abs(newHeight - lastHeight) >= 1) {
          lastHeight = newHeight;
          document.documentElement.style.setProperty(
            '--records-header-height',
            `${newHeight}px`
          );
        }
      };
      update(); // set immediately
      observerRef.current = new ResizeObserver(update);
      observerRef.current.observe(node);
    }
  }, []);
  // Fetch transactions
  const fetchTransactions = useCallback(async (pageNum: number = 1) => {
    // Fix 3: reset hasMore immediately on a fresh query so the IntersectionObserver
    // cannot race and trigger a page+1 append before the new page-1 response arrives.
    if (pageNum === 1) {
      setHasMore(false);
      setPage(1);
    }

    // Fix 2: stamp this invocation; bail out if a newer fetch has started by the
    // time the response comes back (guards against out-of-order API responses).
    const generation = ++fetchGenerationRef.current;

    try {
      if (pageNum === 1) setLoading(true);
      else setIsLoadingMore(true);

      const filters = buildTransactionListFilters({
        dateRangeStart: dateRange.start,
        dateRangeEnd: dateRange.end,
        debouncedSearchTerm,
        selectedCategories,
        selectedAccounts,
        selectedLabelIds,
        excludedLabelIds,
        minAmount,
        maxAmount,
        sortOption,
        transferOption,
        debtOption,
        draftOption,
        recordTypeOption,
        categories,
        apiAccounts,
        pageNum,
      });

      const result = await transactionService.fetchTransactions(filters);

      // Discard stale responses from superseded fetches
      if (generation !== fetchGenerationRef.current) return;

      if (pageNum === 1) {
        setTransactions(result.transactions);
        setTotalRecords(result.meta.total || 0);
      } else {
        setTransactions(prev => [...prev, ...result.transactions]);
      }

      const totalPages = result.meta.totalPages || result.meta.total_pages || 1;
      setHasMore(result.meta.page < totalPages);
      setPage(pageNum);
    } catch (error) {
      if (generation !== fetchGenerationRef.current) return;
      logError('Failed to fetch transactions:', error);
    } finally {
      if (generation === fetchGenerationRef.current) {
        if (pageNum === 1) setLoading(false);
        else setIsLoadingMore(false);
      }
    }
  }, [
    dateRange.start,
    dateRange.end,
    debouncedSearchTerm,
    selectedCategories,
    selectedAccounts,
    selectedLabelIds,
    excludedLabelIds,
    minAmount,
    maxAmount,
    sortOption,
    transferOption,
    debtOption,
    draftOption,
    recordTypeOption,
    categories,
    apiAccounts
  ]);

  useEffect(() => {
    fetchTransactions(1);
  }, [fetchTransactions]);

  // Listen for transaction updates
  useEffect(() => {
    const handleUpdate = (e: Event) => {
      const customEvent = e as CustomEvent;
      const detail = customEvent.detail;
      
      if (!detail) return;

      if (detail.action === 'edit' && detail.data && detail.data.id) {
        // Optimistic local update for edits to preserve scroll position and page.
        // The incoming payload carries a positive amount (form uses Math.abs)
        // and a generic type (income/expense/transfer), so re-apply the correct
        // sign and keep the original directional type for transfers/debts.
        const data = detail.data;
        setTransactions(prev => applyTransactionEdit(prev, data, { apiAccounts, categories, labels }));
      } else if (detail.action === 'add' && detail.data) {
        // Optimistic add (prepend to top)
        setTransactions(prev => [detail.data, ...prev]);
        setTotalRecords(prev => prev + 1);
      } else if (detail.action === 'delete' && detail.data && detail.data.id) {
        const idsToDelete = collectDeletedTransactionIds(detail.data);

        // Optimistic delete
        setTransactions(prev => prev.filter(t => !idsToDelete.has(t.id)));
        setTotalRecords(prev => Math.max(0, prev - idsToDelete.size));
      } else {
        // Fallback to full fetch for others
        fetchTransactions(1);
      }
    };
    
    window.addEventListener('transaction-updated', handleUpdate);
    return () => window.removeEventListener('transaction-updated', handleUpdate);
  }, [fetchTransactions, apiAccounts, categories, labels]);

  // Infinite scroll implementation
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const firstEntry = entries[0];
        if (firstEntry?.isIntersecting && hasMore && !loading && !isLoadingMore) {
          fetchTransactions(page + 1);
        }
      },
      { threshold: 0.1, rootMargin: '400px' }
    );

    const currentTarget = observerTarget.current;
    if (currentTarget) {
      observer.observe(currentTarget);
    }

    return () => {
      if (currentTarget) {
        observer.unobserve(currentTarget);
      }
    };
  }, [observerTarget, hasMore, loading, isLoadingMore, page, fetchTransactions]);

  // Group transactions by date
  const isSortByAmount = sortOption === 'amountAsc' || sortOption === 'amountDesc' || sortOption === 'absAmountAsc' || sortOption === 'absAmountDesc';

  const groupedTransactions = useMemo<GroupedTransactions>(() => {
    return groupTransactions({ transactions, parentCategoryColors, categoryTree, isSortByAmount });
  }, [transactions, parentCategoryColors, categoryTree, isSortByAmount]);

  // Selection handlers
  const handleSelectRecord = useCallback((recordId: string) => {
    if (selectedTransactionIds.has(recordId)) {
      setIsGlobalSelectAll(false);
    }
    setSelectedTransactionIds((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(recordId)) {
        newSet.delete(recordId);
      } else {
        newSet.add(recordId);
      }
      return newSet;
    });
  }, [selectedTransactionIds]);

  const handleSelectAll = useCallback(() => {
    if (selectedTransactionIds.size === transactions.length) {
      setSelectedTransactionIds(new Set());
      setIsGlobalSelectAll(false);
    } else {
      setSelectedTransactionIds(new Set(transactions.map(t => t.id)));
    }
  }, [transactions, selectedTransactionIds.size]);


  // Bulk action handlers

  /** Current filter set, shared by every "all matching" bulk operation. */
  const buildCurrentFilters = useCallback((): TransactionFilters => {
    return buildTransactionBulkFilters({
      dateRange,
      searchTerm,
      selectedCategories,
      selectedAccounts,
      selectedLabelIds,
      excludedLabelIds,
      minAmount,
      maxAmount,
      transferOption,
      debtOption,
      draftOption,
      categories,
      apiAccounts,
    });
  }, [
    dateRange,
    searchTerm,
    selectedCategories,
    categories,
    selectedAccounts,
    apiAccounts,
    selectedLabelIds,
    excludedLabelIds,
    minAmount,
    maxAmount,
    transferOption,
    debtOption,
    draftOption
  ]);

  const handleBulkEdit = useCallback(() => {
    setShowBulkEdit(true);
  }, []);

  const handleBulkExport = useCallback(() => {
    Swal.fire({
      icon: 'info',
      title: 'Bulk Export',
      text: isGlobalSelectAll
        ? `Exporting ALL ${totalRecords} matching transactions is not yet implemented.`
        : `Exporting ${selectedTransactionIds.size} transaction(s) is not yet implemented.`,
      confirmButtonColor: '#0d6efd',
    });
  }, [selectedTransactionIds.size, isGlobalSelectAll, totalRecords]);

  const handleBulkDelete = useCallback(async () => {
    // Deleting one leg of a transfer also removes its pair, so the count the user
    // sees confirmed can be lower than the number of rows actually deleted.
    const selectionTouchesTransfer = isGlobalSelectAll
      ? transactions.some(t => !!t.transfer_id)
      : transactions.some(t => selectedTransactionIds.has(t.id) && !!t.transfer_id);

    const transferNote = selectionTouchesTransfer
      ? ' Deleting a transfer also removes its paired transaction.'
      : '';

    const result = await Swal.fire({
      icon: 'warning',
      title: isGlobalSelectAll ? 'Delete ALL Matching Records' : 'Bulk Delete',
      text: isGlobalSelectAll
        ? `Are you sure you want to delete ALL ${totalRecords} transactions matching your current filters?${transferNote}`
        : `Are you sure you want to delete ${selectedTransactionIds.size} transaction(s)?${transferNote}`,
      showCancelButton: true,
      confirmButtonText: 'Yes, delete',
      cancelButtonText: 'Cancel',
      confirmButtonColor: '#dc3545',
      cancelButtonColor: '#6c757d',
      reverseButtons: true
    });

    if (result.isConfirmed) {
      try {
        let payload: import('@/services/transactionService').BulkDeleteTransactionsRequest = {};

        if (isGlobalSelectAll) {
          payload = {
            allMatching: true,
            filters: buildCurrentFilters()
          };
        } else {
          payload = {
            allMatching: false,
            ids: Array.from(selectedTransactionIds)
          };
        }

        const res = await transactionService.bulkDeleteTransactions(payload);

        await Swal.fire({
          icon: 'success',
          title: 'Deleted',
          text: `Successfully deleted ${res.deletedCount} transaction(s)`,
          timer: 2000,
          showConfirmButton: false
        });

        // Reset state and fetch
        setSelectedTransactionIds(new Set());
        setIsGlobalSelectAll(false);
        fetchTransactions(1);
      } catch (error) {
        logError('Failed to bulk delete:', error);
        await Swal.fire({
          icon: 'error',
          title: 'Delete Failed',
          text: 'Failed to delete transactions',
          confirmButtonText: 'OK',
          confirmButtonColor: '#dc3545'
        });
      }
    }
  }, [
    selectedTransactionIds,
    isGlobalSelectAll,
    totalRecords,
    transactions,
    buildCurrentFilters,
    fetchTransactions
  ]);

  const handleBulkEditSubmit = useCallback(async (values: BulkEditValues) => {
    const payload: BulkUpdateTransactionsRequest = isGlobalSelectAll
      ? { allMatching: true, filters: buildCurrentFilters(), data: values }
      : { allMatching: false, ids: Array.from(selectedTransactionIds), data: values };

    try {
      const res = await transactionService.bulkUpdateTransactions(payload);
      setShowBulkEdit(false);

      const reasons: string[] = [];
      if (res.skipped.transferOrDebt > 0) {
        reasons.push(`${res.skipped.transferOrDebt} transfer/debt`);
      }
      if (res.skipped.categoryTypeMismatch > 0) {
        reasons.push(`${res.skipped.categoryTypeMismatch} with a mismatched category type`);
      }

      await Swal.fire({
        icon: reasons.length > 0 ? 'warning' : 'success',
        title: 'Updated',
        text: reasons.length > 0
          ? `Updated ${res.updatedCount} transaction(s). Skipped ${reasons.join(' and ')}.`
          : `Successfully updated ${res.updatedCount} transaction(s)`,
        ...(reasons.length === 0 && { timer: 2000, showConfirmButton: false })
      });

      setSelectedTransactionIds(new Set());
      setIsGlobalSelectAll(false);
      fetchTransactions(1);
    } catch (error) {
      logError('Failed to bulk edit:', error);
      await Swal.fire({
        icon: 'error',
        title: 'Update Failed',
        text: 'Failed to update transactions',
        confirmButtonText: 'OK',
        confirmButtonColor: '#dc3545'
      });
      // Rethrow so the modal stays open with the user's input intact
      throw error;
    }
  }, [isGlobalSelectAll, selectedTransactionIds, buildCurrentFilters, fetchTransactions]);


  const formatNetTotal = useCallback((net: number) => {
    const formatted = formatCurrency(Math.abs(net));
    return `${net > 0 ? '+' : net < 0 ? '-' : ''}${formatted}`;
  }, [formatCurrency]);

  const allSelected = selectedTransactionIds.size > 0 && selectedTransactionIds.size === transactions.length;

  return (
    <Container fluid>
      <Row>
        <TransactionFilterSidebar
          filterData={filterData}
          savedFiltersData={savedFiltersData}
          showMobile={showMobileFilters}
          onHideMobile={() => setShowMobileFilters(false)}
        />

        {/* Main Content */}
        <Col lg={9} className="transactions-content p-0">
          {/* Mobile Page Title + Filter Toggle */}
          <div className="d-flex justify-content-between align-items-center mb-2 d-lg-none">
            <h2 className="page-mobile-title">Transactions</h2>
            <Button
              variant="outline-secondary"
              className="d-flex align-items-center justify-content-center p-2 position-relative"
              onClick={() => setShowMobileFilters(true)}
              style={{ width: '36px', height: '36px' }}
              aria-label="Toggle Filters"
            >
              <FaFilter size={14} />
            </Button>
          </div>

          {/* Period Navigation */}
          <div ref={handlePeriodNavigationRef} className="transactions-period d-flex justify-content-center align-items-center mb-3">
            <PeriodNavigation>
              <PeriodRangeSelector
                label={periodLabel}
                activePeriod={activePeriod}
                customRange={customRangeDraft}
              />
            </PeriodNavigation>
          </div>

          {/* Transactions Card */}
          <Card className="shadow-sm border-0">
            <Card.Body className="p-0">
              {loading ? (
                <div className="py-2">
                  <RecordsSkeleton />
                </div>
              ) : (
                <>
                  <div
                    ref={handleRecordsHeaderRef}
                    className="transactions-records-header border-bottom bg-white"
                  >
                    <RecordsHeader
                      selectedCount={selectedTransactionIds.size}
                      totalCount={totalRecords}
                      allSelected={allSelected}
                      onSelectAll={handleSelectAll}
                      onBulkEdit={handleBulkEdit}
                      onBulkExport={handleBulkExport}
                      onBulkDelete={handleBulkDelete}
                      summaryText={formatNetTotal(selectedNetTotal)}
                      showBulkActions
                      isGlobalSelectAll={isGlobalSelectAll}
                      onSelectGlobal={setIsGlobalSelectAll}
                    />
                  </div>

                  <div>
                    <RecordsList
                      groupedTransactions={groupedTransactions}
                      selectedRecords={selectedTransactionIds}
                      onSelectRecord={handleSelectRecord}
                      onEditRecord={handleEditRecord}
                      onDeleteRecord={handleDeleteRecord}
                      onCloneAsDraft={handleCloneAsDraft}
                      onConfirmDraft={handleConfirmDraft}
                      showCheckboxes
                      showDropdownMenu
                      isGroupedByDate={!isSortByAmount}
                    />

                    {/* Infinite Scroll Observer Target */}
                    {hasMore && (
                      <div ref={observerTarget} className="py-4 text-center">
                        {isLoadingMore ? (
                          <div className="spinner-border spinner-border-sm text-primary" role="status">
                            <span className="visually-hidden">Loading more...</span>
                          </div>
                        ) : (
                          <span className="text-muted small">Scroll to load more</span>
                        )}
                      </div>
                    )}

                    {!hasMore && transactions.length > 0 && (
                      <div className="py-4 text-center text-muted small">
                        End of records
                      </div>
                    )}
                  </div>
                </>
              )}
            </Card.Body>
          </Card>
        </Col>
      </Row>

      <BulkEditModal
        show={showBulkEdit}
        onHide={() => setShowBulkEdit(false)}
        targetCount={isGlobalSelectAll ? totalRecords : selectedTransactionIds.size}
        isGlobalSelectAll={isGlobalSelectAll}
        onSubmit={handleBulkEditSubmit}
      />
    </Container>
  );
}

const TransactionsPage: React.FC = () => {
  return (
    <PeriodNavigationProvider initialDate={new Date()}>
      <TransactionsContent />
    </PeriodNavigationProvider>
  );
};

export default TransactionsPage;
