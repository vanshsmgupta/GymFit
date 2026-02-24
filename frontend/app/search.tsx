import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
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
  pending_amount: number;
  advance_amount: number;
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
    setFilters({ isActive: null, hasPaymentDue: null, expiringSoon: null, steamBathEnabled: null });
  };

  const hasActiveFilters = Object.values(filters).some(v => v !== null);

  const getStatusGradient = (status: string): [string, string] => {
    switch (status) {
      case 'active': return ['#11998e', '#38ef7d'];
      case 'expiring': return ['#f093fb', '#f5576c'];
      case 'expired': return ['#fc4a1a', '#f7b733'];
      default: return ['#667eea', '#764ba2'];
    }
  };

  const handleCall = (phone: string) => Linking.openURL(`tel:${phone}`);
  const handleEmail = (email: string) => Linking.openURL(`mailto:${email}`);

  const renderMember = ({ item }: { item: Member }) => (
    <View style={styles.resultCard}>
      <LinearGradient colors={['rgba(255,255,255,0.1)', 'rgba(255,255,255,0.05)']} style={styles.cardGradient}>
        <View style={styles.resultHeader}>
          <View style={styles.resultInfo}>
            <View style={styles.nameRow}>
              <Text style={styles.resultName}>{item.name}</Text>
              {item.steam_bath_enabled && (
                <View style={styles.steamBadge}>
                  <Ionicons name="water" size={12} color="#00D9FF" />
                </View>
              )}
              {!item.is_active && (
                <View style={styles.inactiveBadge}>
                  <Text style={styles.inactiveBadgeText}>INACTIVE</Text>
                </View>
              )}
            </View>
            <Text style={styles.resultId}>{item.member_id}</Text>
          </View>
          <LinearGradient colors={getStatusGradient(item.status)} style={styles.statusBadge}>
            <Text style={styles.statusText}>{item.status.toUpperCase()}</Text>
          </LinearGradient>
        </View>

        <View style={styles.resultDetails}>
          <View style={styles.detailItem}>
            <Ionicons name="call-outline" size={16} color="rgba(255,255,255,0.6)" />
            <Text style={styles.detailText}>{item.phone}</Text>
          </View>
          <View style={styles.detailItem}>
            <Ionicons name="mail-outline" size={16} color="rgba(255,255,255,0.6)" />
            <Text style={styles.detailText}>{item.email}</Text>
          </View>
          <View style={styles.detailItem}>
            <Ionicons name="calendar-outline" size={16} color="rgba(255,255,255,0.6)" />
            <Text style={styles.detailText}>Expires: {format(new Date(item.plan_end_date), 'dd MMM yyyy')}</Text>
          </View>
          {item.pending_amount > 0 && (
            <View style={styles.detailItem}>
              <Ionicons name="wallet-outline" size={16} color="#ff6b6b" />
              <Text style={[styles.detailText, { color: '#ff6b6b' }]}>Due: ₹{item.pending_amount}</Text>
            </View>
          )}
          {item.advance_amount > 0 && (
            <View style={styles.detailItem}>
              <Ionicons name="wallet-outline" size={16} color="#00D9FF" />
              <Text style={[styles.detailText, { color: '#00D9FF' }]}>Advance: ₹{item.advance_amount}</Text>
            </View>
          )}
        </View>

        <View style={styles.resultActions}>
          <TouchableOpacity style={styles.resultActionBtn} onPress={() => handleCall(item.phone)}>
            <LinearGradient colors={['rgba(81,207,102,0.3)', 'rgba(81,207,102,0.1)']} style={styles.actionGradient}>
              <Ionicons name="call" size={18} color="#51cf66" />
              <Text style={[styles.resultActionText, { color: '#51cf66' }]}>Call</Text>
            </LinearGradient>
          </TouchableOpacity>
          <TouchableOpacity style={styles.resultActionBtn} onPress={() => handleEmail(item.email)}>
            <LinearGradient colors={['rgba(0,217,255,0.3)', 'rgba(0,217,255,0.1)']} style={styles.actionGradient}>
              <Ionicons name="mail" size={18} color="#00D9FF" />
              <Text style={[styles.resultActionText, { color: '#00D9FF' }]}>Email</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </LinearGradient>
    </View>
  );

  return (
    <LinearGradient colors={['#0F0F23', '#1A1A2E', '#16213E']} style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <View style={styles.searchContainer}>
          <View style={styles.searchInputContainer}>
            <Ionicons name="search" size={20} color="rgba(255,255,255,0.5)" />
            <TextInput
              style={styles.searchInput}
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search by name, phone, or ID"
              placeholderTextColor="rgba(255,255,255,0.4)"
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={20} color="rgba(255,255,255,0.5)" />
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity onPress={() => setShowFilters(!showFilters)}>
            <LinearGradient
              colors={hasActiveFilters ? ['#667eea', '#764ba2'] : ['rgba(255,255,255,0.1)', 'rgba(255,255,255,0.05)']}
              style={styles.filterToggle}
            >
              <Ionicons name="options" size={20} color="#FFFFFF" />
            </LinearGradient>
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
                <Text style={[styles.filterChipText, filters.isActive === true && styles.filterChipTextActive]}>Active</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.filterChip, filters.isActive === false && styles.filterChipActive]}
                onPress={() => setFilters({ ...filters, isActive: filters.isActive === false ? null : false })}
              >
                <Text style={[styles.filterChipText, filters.isActive === false && styles.filterChipTextActive]}>Inactive</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.filterRow}>
              <TouchableOpacity
                style={[styles.filterChip, filters.hasPaymentDue === true && styles.filterChipActive]}
                onPress={() => setFilters({ ...filters, hasPaymentDue: filters.hasPaymentDue === true ? null : true })}
              >
                <Text style={[styles.filterChipText, filters.hasPaymentDue === true && styles.filterChipTextActive]}>Payment Due</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.filterChip, filters.expiringSoon === true && styles.filterChipActive]}
                onPress={() => setFilters({ ...filters, expiringSoon: filters.expiringSoon === true ? null : true })}
              >
                <Text style={[styles.filterChipText, filters.expiringSoon === true && styles.filterChipTextActive]}>Expiring Soon</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.filterRow}>
              <TouchableOpacity
                style={[styles.filterChip, filters.steamBathEnabled === true && styles.filterChipActive]}
                onPress={() => setFilters({ ...filters, steamBathEnabled: filters.steamBathEnabled === true ? null : true })}
              >
                <Ionicons name="water" size={14} color={filters.steamBathEnabled === true ? '#FFFFFF' : '#00D9FF'} />
                <Text style={[styles.filterChipText, filters.steamBathEnabled === true && styles.filterChipTextActive]}>Steam Bath</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#00D9FF" />
          </View>
        ) : (
          <FlatList
            data={results}
            renderItem={renderMember}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.resultsList}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Ionicons name="search" size={64} color="rgba(255,255,255,0.2)" />
                <Text style={styles.emptyText}>
                  {searchQuery || hasActiveFilters ? 'No members found' : 'Search for members'}
                </Text>
                <Text style={styles.emptySubText}>
                  {searchQuery || hasActiveFilters ? 'Try different search terms or filters' : 'Enter name, phone, or membership ID'}
                </Text>
              </View>
            }
            ListHeaderComponent={
              results.length > 0 ? <Text style={styles.resultsCount}>{results.length} member(s) found</Text> : null
            }
          />
        )}
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  searchContainer: { flexDirection: 'row', padding: 16, gap: 12 },
  searchInputContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 12,
    paddingHorizontal: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  searchInput: { flex: 1, height: 48, fontSize: 16, color: '#FFFFFF' },
  filterToggle: { width: 48, height: 48, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  filtersContainer: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    marginHorizontal: 16,
    borderRadius: 16,
    padding: 16,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  filtersHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  filtersTitle: { fontSize: 16, fontWeight: '600', color: '#FFFFFF' },
  clearFilters: { fontSize: 14, color: '#00D9FF' },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  filterChipActive: { backgroundColor: '#667eea' },
  filterChipText: { fontSize: 14, color: 'rgba(255,255,255,0.7)' },
  filterChipTextActive: { color: '#FFFFFF' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  resultsList: { padding: 16, paddingTop: 8 },
  resultsCount: { fontSize: 14, color: 'rgba(255,255,255,0.6)', marginBottom: 12 },
  resultCard: { marginBottom: 12, borderRadius: 16, overflow: 'hidden' },
  cardGradient: { padding: 16, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  resultHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  resultInfo: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  resultName: { fontSize: 18, fontWeight: '600', color: '#FFFFFF' },
  steamBadge: { backgroundColor: 'rgba(0,217,255,0.2)', padding: 4, borderRadius: 4 },
  inactiveBadge: { backgroundColor: 'rgba(134,142,150,0.3)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 },
  inactiveBadgeText: { fontSize: 10, color: '#868e96', fontWeight: '600' },
  resultId: { fontSize: 12, color: '#ffd43b', marginTop: 2 },
  statusBadge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 },
  statusText: { fontSize: 11, fontWeight: '700', color: '#FFFFFF' },
  resultDetails: { borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)', paddingTop: 12, gap: 8 },
  detailItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  detailText: { fontSize: 14, color: 'rgba(255,255,255,0.8)' },
  resultActions: { flexDirection: 'row', gap: 12, marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)' },
  resultActionBtn: { flex: 1, borderRadius: 10, overflow: 'hidden' },
  actionGradient: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 10, gap: 6 },
  resultActionText: { fontSize: 14, fontWeight: '500' },
  emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingTop: 80 },
  emptyText: { fontSize: 18, color: '#FFFFFF', marginTop: 16 },
  emptySubText: { fontSize: 14, color: 'rgba(255,255,255,0.5)', marginTop: 8, textAlign: 'center' },
});
