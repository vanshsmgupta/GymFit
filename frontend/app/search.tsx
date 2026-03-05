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
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import axios from 'axios';
import { format } from 'date-fns';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

const COLORS = {
  primary: '#6A89A7',
  secondary: '#BDDDFC',
  accent: '#88BDF2',
  darkBase: '#384959',
  background: '#1E2A38',
  card: '#2A3F54',
  text: '#FFFFFF',
  textSecondary: '#A8C5DA',
  success: '#4CAF50',
  warning: '#FF9800',
  error: '#F44336',
};

interface Member {
  id: string;
  member_id: string;
  name: string;
  phone: string;
  plan_end_date: string;
  outstanding_balance: number;
  advance_amount: number;
  is_active: boolean;
  steam_bath_enabled: boolean;
  status: string;
  profile_photo: string | null;
  whatsapp_link_due: string | null;
  whatsapp_link_expiry: string | null;
}

interface Filters {
  status: string | null;
  hasDues: boolean | null;
  steamBath: boolean | null;
}

export default function SearchScreen() {
  const [searchQuery, setSearchQuery] = useState('');
  const [results, setResults] = useState<Member[]>([]);
  const [loading, setLoading] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState<Filters>({
    status: null,
    hasDues: null,
    steamBath: null,
  });

  const searchMembers = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchQuery) params.append('query', searchQuery);
      if (filters.status) params.append('status', filters.status);
      if (filters.hasDues !== null) params.append('has_dues', String(filters.hasDues));
      if (filters.steamBath !== null) params.append('steam_bath', String(filters.steamBath));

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
    setFilters({ status: null, hasDues: null, steamBath: null });
  };

  const hasActiveFilters = Object.values(filters).some(v => v !== null);

  const getStatusStyle = (status: string) => {
    switch (status) {
      case 'active': return { bg: COLORS.success + '20', text: COLORS.success };
      case 'expiring': return { bg: COLORS.warning + '20', text: COLORS.warning };
      case 'expired': return { bg: COLORS.error + '20', text: COLORS.error };
      case 'inactive': return { bg: COLORS.textSecondary + '20', text: COLORS.textSecondary };
      default: return { bg: COLORS.primary + '20', text: COLORS.primary };
    }
  };

  const handleCall = (phone: string) => Linking.openURL(`tel:${phone}`);
  
  const handleWhatsApp = (link: string | null) => {
    if (link) {
      Linking.openURL(link);
    }
  };

  const renderMember = ({ item }: { item: Member }) => {
    const statusStyle = getStatusStyle(item.status);

    return (
      <View style={styles.resultCard}>
        <View style={styles.resultHeader}>
          <View style={styles.memberLeft}>
            {item.profile_photo ? (
              <Image source={{ uri: item.profile_photo }} style={styles.avatar} />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Ionicons name="person" size={20} color={COLORS.textSecondary} />
              </View>
            )}
            <View style={styles.resultInfo}>
              <View style={styles.nameRow}>
                <Text style={styles.resultName}>{item.name}</Text>
                {item.steam_bath_enabled && (
                  <View style={styles.steamBadge}>
                    <Ionicons name="water" size={12} color={COLORS.accent} />
                  </View>
                )}
              </View>
              <Text style={styles.resultId}>{item.member_id}</Text>
            </View>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: statusStyle.bg }]}>
            <Text style={[styles.statusText, { color: statusStyle.text }]}>
              {item.status.toUpperCase()}
            </Text>
          </View>
        </View>

        <View style={styles.resultDetails}>
          <View style={styles.detailItem}>
            <Ionicons name="call-outline" size={16} color={COLORS.textSecondary} />
            <Text style={styles.detailText}>{item.phone}</Text>
          </View>
          <View style={styles.detailItem}>
            <Ionicons name="calendar-outline" size={16} color={COLORS.textSecondary} />
            <Text style={styles.detailText}>Expires: {format(new Date(item.plan_end_date), 'dd MMM yyyy')}</Text>
          </View>
          {item.outstanding_balance > 0 && (
            <View style={styles.detailItem}>
              <Ionicons name="wallet-outline" size={16} color={COLORS.error} />
              <Text style={[styles.detailText, { color: COLORS.error }]}>Due: ₹{item.outstanding_balance}</Text>
            </View>
          )}
          {item.advance_amount > 0 && (
            <View style={styles.detailItem}>
              <Ionicons name="wallet-outline" size={16} color={COLORS.accent} />
              <Text style={[styles.detailText, { color: COLORS.accent }]}>Advance: ₹{item.advance_amount}</Text>
            </View>
          )}
        </View>

        <View style={styles.resultActions}>
          <TouchableOpacity style={styles.resultActionBtn} onPress={() => handleCall(item.phone)}>
            <Ionicons name="call" size={18} color={COLORS.success} />
            <Text style={[styles.resultActionText, { color: COLORS.success }]}>Call</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.resultActionBtn, !item.whatsapp_link_due && styles.actionBtnDisabled]} 
            onPress={() => handleWhatsApp(item.whatsapp_link_due)}
            disabled={!item.whatsapp_link_due}
          >
            <Ionicons name="logo-whatsapp" size={18} color={item.whatsapp_link_due ? '#25D366' : COLORS.textSecondary} />
            <Text style={[styles.resultActionText, { color: item.whatsapp_link_due ? '#25D366' : COLORS.textSecondary }]}>Due Reminder</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.resultActionBtn, !item.whatsapp_link_expiry && styles.actionBtnDisabled]} 
            onPress={() => handleWhatsApp(item.whatsapp_link_expiry)}
            disabled={!item.whatsapp_link_expiry}
          >
            <Ionicons name="logo-whatsapp" size={18} color={item.whatsapp_link_expiry ? '#25D366' : COLORS.textSecondary} />
            <Text style={[styles.resultActionText, { color: item.whatsapp_link_expiry ? '#25D366' : COLORS.textSecondary }]}>Expiry Reminder</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <LinearGradient colors={[COLORS.background, COLORS.darkBase]} style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <View style={styles.searchContainer}>
          <View style={styles.searchInputContainer}>
            <Ionicons name="search" size={20} color={COLORS.textSecondary} />
            <TextInput
              style={styles.searchInput}
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search by name, phone, or ID"
              placeholderTextColor={COLORS.textSecondary}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={20} color={COLORS.textSecondary} />
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity 
            style={[styles.filterToggle, hasActiveFilters && styles.filterToggleActive]}
            onPress={() => setShowFilters(!showFilters)}
          >
            <Ionicons name="options" size={20} color={hasActiveFilters ? COLORS.darkBase : COLORS.text} />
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

            <View style={styles.filterSection}>
              <Text style={styles.filterSectionTitle}>Status</Text>
              <View style={styles.filterRow}>
                {['active', 'inactive', 'expiring', 'expired'].map((status) => (
                  <TouchableOpacity
                    key={status}
                    style={[styles.filterChip, filters.status === status && styles.filterChipActive]}
                    onPress={() => setFilters({ ...filters, status: filters.status === status ? null : status })}
                  >
                    <Text style={[styles.filterChipText, filters.status === status && styles.filterChipTextActive]}>
                      {status.charAt(0).toUpperCase() + status.slice(1)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.filterSection}>
              <Text style={styles.filterSectionTitle}>Payment</Text>
              <View style={styles.filterRow}>
                <TouchableOpacity
                  style={[styles.filterChip, filters.hasDues === true && styles.filterChipActive]}
                  onPress={() => setFilters({ ...filters, hasDues: filters.hasDues === true ? null : true })}
                >
                  <Text style={[styles.filterChipText, filters.hasDues === true && styles.filterChipTextActive]}>Has Dues</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.filterChip, filters.hasDues === false && styles.filterChipActive]}
                  onPress={() => setFilters({ ...filters, hasDues: filters.hasDues === false ? null : false })}
                >
                  <Text style={[styles.filterChipText, filters.hasDues === false && styles.filterChipTextActive]}>No Dues</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.filterSection}>
              <Text style={styles.filterSectionTitle}>Amenities</Text>
              <View style={styles.filterRow}>
                <TouchableOpacity
                  style={[styles.filterChip, filters.steamBath === true && styles.filterChipActive]}
                  onPress={() => setFilters({ ...filters, steamBath: filters.steamBath === true ? null : true })}
                >
                  <Ionicons name="water" size={14} color={filters.steamBath === true ? COLORS.darkBase : COLORS.accent} />
                  <Text style={[styles.filterChipText, filters.steamBath === true && styles.filterChipTextActive]}>Steam Bath</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}

        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={COLORS.accent} />
          </View>
        ) : (
          <FlatList
            data={results}
            renderItem={renderMember}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.resultsList}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Ionicons name="search" size={64} color={COLORS.textSecondary} />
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
    backgroundColor: COLORS.card,
    borderRadius: 12,
    paddingHorizontal: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.primary + '20',
  },
  searchInput: { flex: 1, height: 48, fontSize: 16, color: COLORS.text },
  filterToggle: { 
    width: 48, 
    height: 48, 
    borderRadius: 12, 
    justifyContent: 'center', 
    alignItems: 'center',
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.primary + '20',
  },
  filterToggleActive: { backgroundColor: COLORS.accent },
  filtersContainer: {
    backgroundColor: COLORS.card,
    marginHorizontal: 16,
    borderRadius: 16,
    padding: 16,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: COLORS.primary + '20',
  },
  filtersHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  filtersTitle: { fontSize: 16, fontWeight: '600', color: COLORS.text },
  clearFilters: { fontSize: 14, color: COLORS.accent },
  filterSection: { marginBottom: 12 },
  filterSectionTitle: { fontSize: 13, color: COLORS.textSecondary, marginBottom: 8 },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.darkBase,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  filterChipActive: { backgroundColor: COLORS.accent },
  filterChipText: { fontSize: 14, color: COLORS.textSecondary },
  filterChipTextActive: { color: COLORS.darkBase, fontWeight: '600' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  resultsList: { padding: 16, paddingTop: 8 },
  resultsCount: { fontSize: 14, color: COLORS.textSecondary, marginBottom: 12 },
  resultCard: { 
    backgroundColor: COLORS.card, 
    marginBottom: 12, 
    borderRadius: 16, 
    padding: 16,
    borderWidth: 1, 
    borderColor: COLORS.primary + '20',
  },
  resultHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  memberLeft: { flexDirection: 'row', flex: 1, alignItems: 'center' },
  avatar: { width: 44, height: 44, borderRadius: 22 },
  avatarPlaceholder: { 
    width: 44, 
    height: 44, 
    borderRadius: 22, 
    backgroundColor: COLORS.darkBase, 
    justifyContent: 'center', 
    alignItems: 'center' 
  },
  resultInfo: { marginLeft: 12, flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  resultName: { fontSize: 16, fontWeight: '600', color: COLORS.text },
  steamBadge: { backgroundColor: COLORS.accent + '30', padding: 4, borderRadius: 4 },
  resultId: { fontSize: 11, color: COLORS.accent, marginTop: 2 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  statusText: { fontSize: 10, fontWeight: '700' },
  resultDetails: { borderTopWidth: 1, borderTopColor: COLORS.primary + '20', paddingTop: 12, gap: 8 },
  detailItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  detailText: { fontSize: 14, color: COLORS.textSecondary },
  resultActions: { 
    flexDirection: 'row', 
    gap: 8, 
    marginTop: 12, 
    paddingTop: 12, 
    borderTopWidth: 1, 
    borderTopColor: COLORS.primary + '20',
  },
  resultActionBtn: { 
    flex: 1, 
    flexDirection: 'row',
    alignItems: 'center', 
    justifyContent: 'center', 
    paddingVertical: 10, 
    gap: 4,
    backgroundColor: COLORS.darkBase,
    borderRadius: 10,
  },
  actionBtnDisabled: { opacity: 0.5 },
  resultActionText: { fontSize: 11, fontWeight: '500' },
  emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingTop: 80 },
  emptyText: { fontSize: 18, color: COLORS.text, marginTop: 16 },
  emptySubText: { fontSize: 14, color: COLORS.textSecondary, marginTop: 8, textAlign: 'center' },
});
