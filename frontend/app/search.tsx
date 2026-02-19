import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Switch,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import axios from 'axios';
import { format } from 'date-fns';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface Member {
  id: string;
  member_id: string;
  name: string;
  phone: string;
  email: string;
  plan_end_date: string;
  total_amount: number;
  amount_paid: number;
  pending_amount: number;
  is_active: boolean;
  steam_bath_enabled: boolean;
  status: 'active' | 'expiring' | 'expired';
}

interface Filters {
  isActive: boolean | null;
  hasPaymentDue: boolean | null;
  expiringSoon: boolean | null;
  steamBathEnabled: boolean | null;
}

export default function SearchScreen() {
  const [searchQuery, setSearchQuery] = useState('');
  const [results, setResults] = useState<Member[]>([]);
  const [loading, setLoading] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState<Filters>({
    isActive: null,
    hasPaymentDue: null,
    expiringSoon: null,
    steamBathEnabled: null,
  });

  const searchMembers = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchQuery) params.append('query', searchQuery);
      if (filters.isActive !== null) params.append('is_active', String(filters.isActive));
      if (filters.hasPaymentDue !== null) params.append('has_payment_due', String(filters.hasPaymentDue));
      if (filters.expiringSoon !== null) params.append('expiring_soon', String(filters.expiringSoon));
      if (filters.steamBathEnabled !== null) params.append('steam_bath_enabled', String(filters.steamBathEnabled));

      const response = await axios.get(`${BACKEND_URL}/api/members/search?${params.toString()}`);
      setResults(response.data);
    } catch (error) {
      console.error('Search error:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timeout = setTimeout(() => {
      searchMembers();
    }, 300);
    return () => clearTimeout(timeout);
  }, [searchQuery, filters]);

  const clearFilters = () => {
    setFilters({
      isActive: null,
      hasPaymentDue: null,
      expiringSoon: null,
      steamBathEnabled: null,
    });
  };

  const hasActiveFilters = Object.values(filters).some(v => v !== null);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return '#34C759';
      case 'expiring': return '#FF9500';
      case 'expired': return '#FF3B30';
      default: return '#8E8E93';
    }
  };

  const handleCall = (phone: string) => {
    Linking.openURL(`tel:${phone}`);
  };

  const handleEmail = (email: string) => {
    Linking.openURL(`mailto:${email}`);
  };

  const renderMember = ({ item }: { item: Member }) => (
    <View style={styles.resultCard}>
      <View style={styles.resultHeader}>
        <View style={styles.resultInfo}>
          <View style={styles.nameRow}>
            <Text style={styles.resultName}>{item.name}</Text>
            {item.steam_bath_enabled && (
              <View style={styles.steamBadge}>
                <Ionicons name="water" size={12} color="#007AFF" />
              </View>
            )}
          </View>
          <Text style={styles.resultId}>{item.member_id}</Text>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: getStatusColor(item.status) + '20' }]}>
          <Text style={[styles.statusText, { color: getStatusColor(item.status) }]}>
            {item.status.toUpperCase()}
          </Text>
        </View>
      </View>

      <View style={styles.resultDetails}>
        <View style={styles.detailItem}>
          <Ionicons name="call-outline" size={16} color="#8E8E93" />
          <Text style={styles.detailText}>{item.phone}</Text>
        </View>
        <View style={styles.detailItem}>
          <Ionicons name="mail-outline" size={16} color="#8E8E93" />
          <Text style={styles.detailText}>{item.email}</Text>
        </View>
        <View style={styles.detailItem}>
          <Ionicons name="calendar-outline" size={16} color="#8E8E93" />
          <Text style={styles.detailText}>Expires: {format(new Date(item.plan_end_date), 'dd MMM yyyy')}</Text>
        </View>
        {item.pending_amount > 0 && (
          <View style={styles.detailItem}>
            <Ionicons name="wallet-outline" size={16} color="#FF3B30" />
            <Text style={[styles.detailText, { color: '#FF3B30' }]}>Due: ${item.pending_amount}</Text>
          </View>
        )}
      </View>

      <View style={styles.resultActions}>
        <TouchableOpacity style={styles.resultActionBtn} onPress={() => handleCall(item.phone)}>
          <Ionicons name="call" size={18} color="#34C759" />
          <Text style={[styles.resultActionText, { color: '#34C759' }]}>Call</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.resultActionBtn} onPress={() => handleEmail(item.email)}>
          <Ionicons name="mail" size={18} color="#007AFF" />
          <Text style={[styles.resultActionText, { color: '#007AFF' }]}>Email</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <View style={styles.searchContainer}>
        <View style={styles.searchInputContainer}>
          <Ionicons name="search" size={20} color="#8E8E93" />
          <TextInput
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search by name, phone, or ID"
            placeholderTextColor="#8E8E93"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={20} color="#8E8E93" />
            </TouchableOpacity>
          )}
        </View>

        <TouchableOpacity
          style={[styles.filterToggle, hasActiveFilters && styles.filterToggleActive]}
          onPress={() => setShowFilters(!showFilters)}
        >
          <Ionicons name="options" size={20} color={hasActiveFilters ? '#FFFFFF' : '#FF6B35'} />
        </TouchableOpacity>
      </View>

      {showFilters && (
        <View style={styles.filtersContainer}>
          <View style={styles.filtersHeader}>
            <Text style={styles.filtersTitle}>Filters</Text>
            {hasActiveFilters && (
              <TouchableOpacity onPress={clearFilters}>
                <Text style={styles.clearFilters}>Clear All</Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.filterRow}>
            <TouchableOpacity
              style={[styles.filterChip, filters.isActive === true && styles.filterChipActive]}
              onPress={() => setFilters({ ...filters, isActive: filters.isActive === true ? null : true })}
            >
              <Text style={[styles.filterChipText, filters.isActive === true && styles.filterChipTextActive]}>
                Active Members
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.filterChip, filters.isActive === false && styles.filterChipActive]}
              onPress={() => setFilters({ ...filters, isActive: filters.isActive === false ? null : false })}
            >
              <Text style={[styles.filterChipText, filters.isActive === false && styles.filterChipTextActive]}>
                Inactive
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.filterRow}>
            <TouchableOpacity
              style={[styles.filterChip, filters.hasPaymentDue === true && styles.filterChipActive]}
              onPress={() => setFilters({ ...filters, hasPaymentDue: filters.hasPaymentDue === true ? null : true })}
            >
              <Text style={[styles.filterChipText, filters.hasPaymentDue === true && styles.filterChipTextActive]}>
                Payment Due
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.filterChip, filters.expiringSoon === true && styles.filterChipActive]}
              onPress={() => setFilters({ ...filters, expiringSoon: filters.expiringSoon === true ? null : true })}
            >
              <Text style={[styles.filterChipText, filters.expiringSoon === true && styles.filterChipTextActive]}>
                Expiring Soon
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.filterRow}>
            <TouchableOpacity
              style={[styles.filterChip, filters.steamBathEnabled === true && styles.filterChipActive]}
              onPress={() => setFilters({ ...filters, steamBathEnabled: filters.steamBathEnabled === true ? null : true })}
            >
              <Ionicons name="water" size={14} color={filters.steamBathEnabled === true ? '#FFFFFF' : '#007AFF'} />
              <Text style={[styles.filterChipText, filters.steamBathEnabled === true && styles.filterChipTextActive]}>
                Steam Bath
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#FF6B35" />
        </View>
      ) : (
        <FlatList
          data={results}
          renderItem={renderMember}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.resultsList}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="search" size={64} color="#38383A" />
              <Text style={styles.emptyText}>
                {searchQuery || hasActiveFilters ? 'No members found' : 'Search for members'}
              </Text>
              <Text style={styles.emptySubText}>
                {searchQuery || hasActiveFilters
                  ? 'Try different search terms or filters'
                  : 'Enter name, phone number, or membership ID'}
              </Text>
            </View>
          }
          ListHeaderComponent={
            results.length > 0 ? (
              <Text style={styles.resultsCount}>{results.length} member(s) found</Text>
            ) : null
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000000' },
  searchContainer: { flexDirection: 'row', padding: 16, gap: 12 },
  searchInputContainer: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: '#1C1C1E', borderRadius: 12, paddingHorizontal: 16, gap: 10 },
  searchInput: { flex: 1, height: 48, fontSize: 16, color: '#FFFFFF' },
  filterToggle: { width: 48, height: 48, borderRadius: 12, backgroundColor: '#1C1C1E', justifyContent: 'center', alignItems: 'center' },
  filterToggleActive: { backgroundColor: '#FF6B35' },
  filtersContainer: { backgroundColor: '#1C1C1E', marginHorizontal: 16, borderRadius: 12, padding: 16, marginBottom: 8 },
  filtersHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  filtersTitle: { fontSize: 16, fontWeight: '600', color: '#FFFFFF' },
  clearFilters: { fontSize: 14, color: '#FF6B35' },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  filterChip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#2C2C2E', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20 },
  filterChipActive: { backgroundColor: '#FF6B35' },
  filterChipText: { fontSize: 14, color: '#8E8E93' },
  filterChipTextActive: { color: '#FFFFFF' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  resultsList: { padding: 16, paddingTop: 8 },
  resultsCount: { fontSize: 14, color: '#8E8E93', marginBottom: 12 },
  resultCard: { backgroundColor: '#1C1C1E', borderRadius: 16, padding: 16, marginBottom: 12 },
  resultHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  resultInfo: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  resultName: { fontSize: 18, fontWeight: '600', color: '#FFFFFF' },
  steamBadge: { backgroundColor: '#007AFF20', padding: 4, borderRadius: 4 },
  resultId: { fontSize: 12, color: '#FF6B35', marginTop: 2 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  statusText: { fontSize: 11, fontWeight: '600' },
  resultDetails: { borderTopWidth: 1, borderTopColor: '#38383A', paddingTop: 12, gap: 8 },
  detailItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  detailText: { fontSize: 14, color: '#EBEBF5' },
  resultActions: { flexDirection: 'row', gap: 12, marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#38383A' },
  resultActionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#2C2C2E', paddingVertical: 10, borderRadius: 8, gap: 6 },
  resultActionText: { fontSize: 14, fontWeight: '500' },
  emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingTop: 80 },
  emptyText: { fontSize: 18, color: '#FFFFFF', marginTop: 16 },
  emptySubText: { fontSize: 14, color: '#8E8E93', marginTop: 8, textAlign: 'center' },
});
