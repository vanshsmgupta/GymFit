import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import axios from 'axios';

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

interface DashboardStats {
  total_members: number;
  active_members: number;
  inactive_members: number;
  expiring_soon: number;
  expired_members: number;
  members_with_dues: number;
  total_staff: number;
}

interface FinancialOverview {
  month: number;
  year: number;
  total_amount_received: number;
  total_due_amount: number;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function Dashboard() {
  const router = useRouter();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [financial, setFinancial] = useState<FinancialOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

  const fetchData = async () => {
    try {
      const [statsRes, financialRes] = await Promise.all([
        axios.get(`${BACKEND_URL}/api/dashboard`),
        axios.get(`${BACKEND_URL}/api/financial?month=${selectedMonth}&year=${selectedYear}`)
      ]);
      setStats(statsRes.data);
      setFinancial(financialRes.data);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [selectedMonth, selectedYear])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  const navigateToMembers = (filter: string) => {
    router.push({ pathname: '/members', params: { filter } });
  };

  if (loading) {
    return (
      <LinearGradient colors={[COLORS.background, COLORS.darkBase]} style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.accent} />
      </LinearGradient>
    );
  }

  return (
    <LinearGradient colors={[COLORS.background, COLORS.darkBase]} style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.accent} />}
        >
          <Text style={styles.title}>Dashboard</Text>
          <Text style={styles.subtitle}>Gym Admin Overview</Text>

          {/* Member Statistics */}
          <View style={styles.sectionHeader}>
            <Ionicons name="people" size={18} color={COLORS.accent} />
            <Text style={styles.sectionTitle}>Member Statistics</Text>
          </View>

          <View style={styles.statsGrid}>
            <StatCard
              title="Total"
              value={stats?.total_members || 0}
              icon="people"
              color={COLORS.primary}
              onPress={() => navigateToMembers('all')}
            />
            <StatCard
              title="Active"
              value={stats?.active_members || 0}
              icon="checkmark-circle"
              color={COLORS.success}
              onPress={() => navigateToMembers('active')}
            />
            <StatCard
              title="Inactive"
              value={stats?.inactive_members || 0}
              icon="pause-circle"
              color={COLORS.textSecondary}
              onPress={() => navigateToMembers('inactive')}
            />
            <StatCard
              title="Expiring"
              value={stats?.expiring_soon || 0}
              icon="time"
              color={COLORS.warning}
              onPress={() => navigateToMembers('expiring')}
            />
            <StatCard
              title="Expired"
              value={stats?.expired_members || 0}
              icon="alert-circle"
              color={COLORS.error}
              onPress={() => navigateToMembers('expired')}
            />
            <StatCard
              title="With Dues"
              value={stats?.members_with_dues || 0}
              icon="wallet"
              color="#E91E63"
              onPress={() => navigateToMembers('dues')}
            />
          </View>

          {/* Financial Overview */}
          <View style={styles.sectionHeader}>
            <Ionicons name="cash" size={18} color={COLORS.accent} />
            <Text style={styles.sectionTitle}>Financial Overview</Text>
          </View>

          {/* Month/Year Selector */}
          <View style={styles.monthSelector}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {MONTHS.map((month, index) => (
                <TouchableOpacity
                  key={month}
                  style={[
                    styles.monthChip,
                    selectedMonth === index + 1 && styles.monthChipActive
                  ]}
                  onPress={() => setSelectedMonth(index + 1)}
                >
                  <Text style={[
                    styles.monthChipText,
                    selectedMonth === index + 1 && styles.monthChipTextActive
                  ]}>{month}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          <View style={styles.financialCard}>
            <View style={styles.financialRow}>
              <View style={styles.financialItem}>
                <Ionicons name="arrow-down-circle" size={28} color={COLORS.success} />
                <Text style={styles.financialLabel}>Amount Received</Text>
                <Text style={[styles.financialValue, { color: COLORS.success }]}>
                  ₹{(financial?.total_amount_received || 0).toLocaleString()}
                </Text>
              </View>
              <View style={styles.financialDivider} />
              <TouchableOpacity 
                style={styles.financialItem}
                onPress={() => navigateToMembers('dues')}
              >
                <Ionicons name="arrow-up-circle" size={28} color={COLORS.error} />
                <Text style={styles.financialLabel}>Total Due</Text>
                <Text style={[styles.financialValue, { color: COLORS.error }]}>
                  ₹{(financial?.total_due_amount || 0).toLocaleString()}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Quick Actions */}
          <View style={styles.sectionHeader}>
            <Ionicons name="flash" size={18} color={COLORS.accent} />
            <Text style={styles.sectionTitle}>Quick Actions</Text>
          </View>

          <View style={styles.actionsRow}>
            <TouchableOpacity style={styles.actionCard} onPress={() => router.push('/defaulters')}>
              <View style={[styles.actionIcon, { backgroundColor: COLORS.error + '20' }]}>
                <Ionicons name="warning" size={24} color={COLORS.error} />
              </View>
              <Text style={styles.actionText}>Defaulters</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionCard} onPress={() => router.push('/staff')}>
              <View style={[styles.actionIcon, { backgroundColor: COLORS.primary + '20' }]}>
                <Ionicons name="person" size={24} color={COLORS.primary} />
              </View>
              <Text style={styles.actionText}>Staff ({stats?.total_staff || 0})</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionCard} onPress={() => router.push('/settings')}>
              <View style={[styles.actionIcon, { backgroundColor: COLORS.accent + '20' }]}>
                <Ionicons name="settings" size={24} color={COLORS.accent} />
              </View>
              <Text style={styles.actionText}>Settings</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}

function StatCard({ title, value, icon, color, onPress }: {
  title: string;
  value: number;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity style={styles.statCard} onPress={onPress} activeOpacity={0.7}>
      <View style={[styles.statIcon, { backgroundColor: color + '20' }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statTitle}>{title}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scrollContent: { padding: 16, paddingBottom: 32 },
  title: { fontSize: 28, fontWeight: 'bold', color: COLORS.text },
  subtitle: { fontSize: 14, color: COLORS.textSecondary, marginBottom: 20 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16, marginBottom: 12 },
  sectionTitle: { fontSize: 16, fontWeight: '600', color: COLORS.text },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  statCard: {
    width: '31%',
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 12,
    alignItems: 'center',
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.primary + '20',
  },
  statIcon: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
  statValue: { fontSize: 22, fontWeight: 'bold', color: COLORS.text },
  statTitle: { fontSize: 11, color: COLORS.textSecondary, marginTop: 4 },
  monthSelector: { marginBottom: 12 },
  monthChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: COLORS.card,
    marginRight: 8,
    borderWidth: 1,
    borderColor: COLORS.primary + '30',
  },
  monthChipActive: { backgroundColor: COLORS.accent, borderColor: COLORS.accent },
  monthChipText: { fontSize: 14, color: COLORS.textSecondary },
  monthChipTextActive: { color: COLORS.darkBase, fontWeight: '600' },
  financialCard: {
    backgroundColor: COLORS.card,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.primary + '20',
  },
  financialRow: { flexDirection: 'row', alignItems: 'center' },
  financialItem: { flex: 1, alignItems: 'center' },
  financialDivider: { width: 1, height: 60, backgroundColor: COLORS.primary + '30' },
  financialLabel: { fontSize: 12, color: COLORS.textSecondary, marginTop: 8 },
  financialValue: { fontSize: 22, fontWeight: 'bold', marginTop: 4 },
  actionsRow: { flexDirection: 'row', justifyContent: 'space-between' },
  actionCard: {
    width: '31%',
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.primary + '20',
  },
  actionIcon: { width: 48, height: 48, borderRadius: 24, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
  actionText: { fontSize: 12, color: COLORS.text, fontWeight: '500' },
});
