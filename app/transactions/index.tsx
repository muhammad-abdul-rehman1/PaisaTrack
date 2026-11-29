import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenContainer } from '../../src/components/ScreenContainer';
import { EmptyState } from '../../src/components/EmptyState';
import { Skeleton } from '../../src/components/Skeleton';
import { TransactionListItem } from '../../src/features/transactions/components/TransactionListItem';
import {
  transactionService,
  TransactionFilters,
} from '../../src/features/transactions/transactionService';
import { Transaction } from '../../src/db/schema';
import { useAppTheme } from '../../src/theme/useAppTheme';
import { hapticFeedback } from '../../src/lib/haptics';

type EnrichedTransaction = Transaction & {
  accountName: string;
  toAccountName?: string;
  categoryName: string;
  categoryColor: string;
  categoryIcon: string;
};

type TypeFilter = 'all' | 'income' | 'expense' | 'transfer';

const PAGE_SIZE = 50;

const TYPE_FILTERS: { key: TypeFilter; label: string; icon: string }[] = [
  { key: 'all', label: 'All', icon: 'view-grid-outline' },
  { key: 'income', label: 'Income', icon: 'arrow-down-left' },
  { key: 'expense', label: 'Expense', icon: 'arrow-up-right' },
  { key: 'transfer', label: 'Transfer', icon: 'bank-transfer' },
];

export default function AllTransactionsScreen() {
  const router = useRouter();
  const { accountId, search: searchParam } = useLocalSearchParams<{
    accountId?: string;
    search?: string;
  }>();
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [transactions, setTransactions] = useState<EnrichedTransaction[]>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [searchQuery, setSearchQuery] = useState(
    typeof searchParam === 'string' ? searchParam : '',
  );
  const [debouncedSearch, setDebouncedSearch] = useState(
    typeof searchParam === 'string' ? searchParam : '',
  );
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');

  const loadedCountRef = useRef(0);
  const hasFocusedOnceRef = useRef(false);

  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedSearch(searchQuery), 250);
    return () => clearTimeout(timeout);
  }, [searchQuery]);

  const buildFilters = useCallback(
    (limit?: number, offset?: number): TransactionFilters => ({
      accountId: accountId || undefined,
      search: debouncedSearch.trim() || undefined,
      type: typeFilter === 'all' ? undefined : typeFilter,
      limit,
      offset,
    }),
    [accountId, debouncedSearch, typeFilter],
  );

  const loadFirstPage = useCallback(() => {
    try {
      const filter = buildFilters();
      const count = transactionService.count(filter);
      const data = transactionService.getAll({ ...filter, limit: PAGE_SIZE, offset: 0 });

      loadedCountRef.current = data.length;
      setTransactions(data);
      setTotal(count);
      setHasMore(data.length < count);
    } catch (err) {
      console.error('Failed to load transactions:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [buildFilters]);

  const reloadLoaded = useCallback(() => {
    try {
      const limit = Math.max(PAGE_SIZE, loadedCountRef.current);
      const filter = buildFilters();
      const count = transactionService.count(filter);
      const data = transactionService.getAll({ ...filter, limit, offset: 0 });

      loadedCountRef.current = data.length;
      setTransactions(data);
      setTotal(count);
      setHasMore(data.length < count);
    } catch (err) {
      console.error('Failed to reload transactions:', err);
    }
  }, [buildFilters]);

  // Reset the list whenever the search term or type filter changes.
  useEffect(() => {
    setLoading(true);
    loadedCountRef.current = 0;
    loadFirstPage();
  }, [loadFirstPage]);

  // Refresh in place (keeping pagination) whenever the screen regains focus.
  useFocusEffect(
    useCallback(() => {
      if (!hasFocusedOnceRef.current) {
        hasFocusedOnceRef.current = true;
        return;
      }
      reloadLoaded();
    }, [reloadLoaded]),
  );

  const loadMore = useCallback(() => {
    if (loading || loadingMore || !hasMore) return;

    setLoadingMore(true);
    try {
      const data = transactionService.getAll({
        ...buildFilters(),
        limit: PAGE_SIZE,
        offset: loadedCountRef.current,
      });

      loadedCountRef.current += data.length;
      setTransactions(prev => [...prev, ...data]);
      setHasMore(loadedCountRef.current < total);
    } catch (err) {
      console.error('Failed to load more transactions:', err);
    } finally {
      setLoadingMore(false);
    }
  }, [buildFilters, hasMore, loading, loadingMore, total]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadedCountRef.current = 0;
    loadFirstPage();
  }, [loadFirstPage]);

  const openAddTransaction = useCallback(() => {
    if (accountId) {
      router.push({
        pathname: '/transaction/modal',
        params: { defaultAccountId: accountId },
      } as any);
    } else {
      router.push('/transaction/modal' as any);
    }
  }, [accountId, router]);

  const renderItem = useCallback(
    ({ item }: { item: EnrichedTransaction }) => (
      <TransactionListItem
        transaction={item}
        onPress={() => router.push(`/transaction/${item.id}` as any)}
      />
    ),
    [router],
  );

  return (
    <ScreenContainer>
      <Stack.Screen
        options={{ title: accountId ? 'Account Transactions' : 'All Transactions' }}
      />
      <View style={styles.toolbar}>
        <View
          style={[
            styles.searchBar,
            { backgroundColor: colors.inputBg, borderColor: colors.border },
          ]}
        >
          <MaterialCommunityIcons name="magnify" size={20} color={colors.textMuted} />
          <TextInput
            placeholder="Search by note, category or account..."
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            style={[styles.searchInput, { color: colors.text }]}
            autoCorrect={false}
            returnKeyType="search"
          />
          {searchQuery ? (
            <TouchableOpacity
              onPress={() => setSearchQuery('')}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
            >
              <MaterialCommunityIcons name="close-circle" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>

        <View style={styles.filterRow}>
          {TYPE_FILTERS.map(item => {
            const isSelected = typeFilter === item.key;
            return (
              <TouchableOpacity
                key={item.key}
                onPress={() => {
                  hapticFeedback.light();
                  setTypeFilter(item.key);
                }}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: isSelected ? colors.primary : colors.inputBg,
                    borderColor: isSelected ? colors.primary : colors.border,
                  },
                ]}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
              >
                <MaterialCommunityIcons
                  name={item.icon as keyof typeof MaterialCommunityIcons.glyphMap}
                  size={14}
                  color={isSelected ? '#FFFFFF' : colors.textMuted}
                />
                <Text
                  style={[
                    styles.filterChipText,
                    { color: isSelected ? '#FFFFFF' : colors.textMuted },
                  ]}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={[styles.resultCount, { color: colors.textMuted }]}>
          {total} {total === 1 ? 'transaction' : 'transactions'}
          {typeFilter !== 'all' ? ` • ${typeFilter}` : ''}
        </Text>
      </View>

      {loading ? (
        <View style={styles.skeletonList}>
          {[0, 1, 2, 3, 4, 5].map(i => (
            <Skeleton key={i} height={60} borderRadius={16} style={{ marginVertical: 4 }} />
          ))}
        </View>
      ) : (
        <FlatList
          style={styles.list}
          data={transactions}
          keyExtractor={item => item.id}
          renderItem={renderItem}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: insets.bottom + 96 },
            transactions.length === 0 && styles.emptyListContent,
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          onEndReached={loadMore}
          onEndReachedThreshold={0.4}
          initialNumToRender={12}
          maxToRenderPerBatch={12}
          windowSize={9}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon="receipt-text-outline"
              title={searchQuery ? 'No matching transactions' : 'No transactions recorded'}
              description={
                searchQuery || typeFilter !== 'all'
                  ? 'Try a different search keyword or filter'
                  : 'Tap the + button to record your first transaction.'
              }
              actionTitle={searchQuery || typeFilter !== 'all' ? undefined : '+ Record Transaction'}
              onAction={searchQuery || typeFilter !== 'all' ? undefined : openAddTransaction}
            />
          }
          ListFooterComponent={
            transactions.length > 0 ? (
              <View style={styles.footer}>
                {loadingMore ? (
                  <ActivityIndicator color={colors.primary} />
                ) : !hasMore ? (
                  <Text style={[styles.footerText, { color: colors.textMuted }]}>
                    Showing all {transactions.length} transactions
                  </Text>
                ) : null}
              </View>
            ) : undefined
          }
        />
      )}

      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => {
          hapticFeedback.light();
          openAddTransaction();
        }}
        accessibilityRole="button"
        accessibilityLabel="Add transaction"
        style={[
          styles.fab,
          {
            backgroundColor: colors.primary,
            bottom: insets.bottom + 24,
          },
        ]}
      >
        <MaterialCommunityIcons name="plus" size={26} color="#FFFFFF" />
      </TouchableOpacity>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  toolbar: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 44,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 14,
  },
  filterRow: {
    flexDirection: 'row',
    marginTop: 10,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    marginRight: 8,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 4,
  },
  resultCount: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 10,
    marginBottom: 4,
  },
  list: {
    flex: 1,
  },
  skeletonList: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  emptyListContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  footer: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  footerText: {
    fontSize: 12,
  },
  fab: {
    position: 'absolute',
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
  },
});
