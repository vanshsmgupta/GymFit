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

interface DashboardStats {
  total_members: number;
  active_members: number;
  inactive_members: number;
  expiring_soon: number;
  expired_members: number;
  defaulters_with_dues: number;
  total_staff: number;
  total_outstanding: number;
  total_advance: number;
  total_inventory_value: number;
  monthly_revenue: number;
}

export default function Dashboard() {
  const router = useRouter();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchStats = async () => {
    try {
      const response = await axios.get(`${BACKEND_URL}/api/dashboard`);
      setStats(response.data);
    } catch (error) {
      console.error('Error fetching dashboard stats:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchStats();
    }, [])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchStats();
  };

  if (loading) {
    return (
      <LinearGradient colors={['#0F0F23', '#1A1A2E', '#16213E']} style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#00D9FF" />
      </LinearGradient>
    );
  }

  return (
    <LinearGradient colors={['#0F0F23', '#1A1A2E', '#16213E']} style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#00D9FF" />
          }
        >
          <Text style={styles.welcomeText}>Dashboard</Text>
          <Text style={styles.subtitle}>Gym Overview</Text>

          {/* Member Stats Section */}
          <View style={styles.sectionHeader}>
            <Ionicons name="people" size={20} color="#00D9FF" />
            <Text style={styles.sectionTitle}>Member Statistics</Text>
          </View>

          <View style={styles.statsGrid}>
            <GlassCard
              title="Total Members"
              value={stats?.total_members || 0}
              icon="people"
              gradient={['#667eea', '#764ba2']}
            />
            <GlassCard
              title="Active"
              value={stats?.active_members || 0}
              icon="checkmark-circle"
              gradient={['#11998e', '#38ef7d']}
            />
            <GlassCard
              title="Inactive"
              value={stats?.inactive_members || 0}
              icon="pause-circle"
              gradient={['#6c5ce7', '#a29bfe']}
            />
            <GlassCard
              title="Expiring Soon"
              value={stats?.expiring_soon || 0}
              icon="time"
              gradient={['#f093fb', '#f5576c']}
              onPress={() => router.push('/search')}
            />
            <GlassCard
              title="Expired"
              value={stats?.expired_members || 0}
              icon="alert-circle"
              gradient={['#fc4a1a', '#f7b733']}
            />
            <GlassCard
              title="With Dues"
              value={stats?.defaulters_with_dues || 0}
              icon="wallet"
              gradient={['#ee0979', '#ff6a00']}
              onPress={() => router.push('/defaulters')}
            />
          </View>

          {/* Financial Overview */}
          <View style={styles.sectionHeader}>
            <Ionicons name="cash" size={20} color="#00D9FF" />
            <Text style={styles.sectionTitle}>Financial Overview</Text>
          </View>

          <View style={styles.financeCard}>
            <View style={styles.financeRow}>
              <View style={styles.financeItem}>
                <Text style={styles.financeLabel}>Outstanding Dues</Text>
                <Text style={[styles.financeValue, { color: '#ff6b6b' }]}>
                  ₹{(stats?.total_outstanding || 0).toLocaleString()}
                </Text>
              </View>
              <View style={styles.financeDivider} />
              <View style={styles.financeItem}>
                <Text style={styles.financeLabel}>Advance Received</Text>
                <Text style={[styles.financeValue, { color: '#51cf66' }]}>
                  ₹{(stats?.total_advance || 0).toLocaleString()}
                </Text>
              </View>
            </View>
            <View style={styles.financeRow}>
              <View style={styles.financeItem}>
                <Text style={styles.financeLabel}>Monthly Revenue</Text>
                <Text style={[styles.financeValue, { color: '#00D9FF' }]}>
                  ₹{(stats?.monthly_revenue || 0).toLocaleString()}
                </Text>
              </View>
              <View style={styles.financeDivider} />
              <View style={styles.financeItem}>
                <Text style={styles.financeLabel}>Inventory Value</Text>
                <Text style={[styles.financeValue, { color: '#ffd43b' }]}>
                  ₹{(stats?.total_inventory_value || 0).toLocaleString()}
                </Text>
              </View>
            </View>
          </View>

          {/* Quick Actions */}
          <View style={styles.sectionHeader}>
            <Ionicons name="flash" size={20} color="#00D9FF" />
            <Text style={styles.sectionTitle}>Quick Actions</Text>
          </View>

          <View style={styles.actionsRow}>
            <TouchableOpacity style={styles.actionCard} onPress={() => router.push('/staff')}>
              <LinearGradient colors={['rgba(102, 126, 234, 0.3)', 'rgba(118, 75, 162, 0.3)']} style={styles.actionGradient}>
                <Ionicons name="people" size={28} color="#667eea" />
                <Text style={styles.actionText}>Staff</Text>
              </LinearGradient>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionCard} onPress={() => router.push('/defaulters')}>
              <LinearGradient colors={['rgba(238, 9, 121, 0.3)', 'rgba(255, 106, 0, 0.3)']} style={styles.actionGradient}>
                <Ionicons name="warning" size={28} color="#ee0979" />
                <Text style={styles.actionText}>Defaulters</Text>
              </LinearGradient>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionCard} onPress={() => router.push('/settings')}>
              <LinearGradient colors={['rgba(0, 217, 255, 0.3)', 'rgba(0, 150, 199, 0.3)']} style={styles.actionGradient}>
                <Ionicons name="settings" size={28} color="#00D9FF" />
                <Text style={styles.actionText}>Settings</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>

          {/* Staff Count */}
          <View style={styles.staffCard}>
            <View style={styles.staffInfo}>
              <Ionicons name="person" size={24} color="#00D9FF" />
              <Text style={styles.staffLabel}>Total Staff Members</Text>
            </View>
            <Text style={styles.staffValue}>{stats?.total_staff || 0}</Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}

function GlassCard({
  title,
  value,
  icon,
  gradient,
  onPress,
}: {
  title: string;
  value: number;
  icon: keyof typeof Ionicons.glyphMap;
  gradient: string[];
  onPress?: () => void;
}) {
  return (
    <TouchableOpacity style={styles.glassCard} onPress={onPress} disabled={!onPress}>
      <LinearGradient
        colors={['rgba(255,255,255,0.1)', 'rgba(255,255,255,0.05)']}
        style={styles.glassInner}
      >
        <LinearGradient colors={gradient} style={styles.iconBg}>
          <Ionicons name={icon} size={22} color="#FFFFFF" />
        </LinearGradient>
        <Text style={styles.cardValue}>{value}</Text>
        <Text style={styles.cardTitle}>{title}</Text>
      </LinearGradient>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scrollContent: { padding: 16, paddingBottom: 32 },
  welcomeText: { fontSize: 32, fontWeight: 'bold', color: '#FFFFFF', marginBottom: 4 },
  subtitle: { fontSize: 16, color: 'rgba(255,255,255,0.6)', marginBottom: 24 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12, marginTop: 8 },
  sectionTitle: { fontSize: 16, fontWeight: '600', color: 'rgba(255,255,255,0.9)' },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  glassCard: { width: '31%', marginBottom: 12, borderRadius: 16, overflow: 'hidden' },
  glassInner: {
    padding: 12,
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  iconBg: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
  cardValue: { fontSize: 24, fontWeight: 'bold', color: '#FFFFFF' },
  cardTitle: { fontSize: 10, color: 'rgba(255,255,255,0.7)', marginTop: 4, textAlign: 'center' },
  financeCard: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    marginBottom: 16,
  },
  financeRow: { flexDirection: 'row', marginBottom: 16 },
  financeItem: { flex: 1, alignItems: 'center' },
  financeDivider: { width: 1, backgroundColor: 'rgba(255,255,255,0.1)' },
  financeLabel: { fontSize: 12, color: 'rgba(255,255,255,0.6)', marginBottom: 4 },
  financeValue: { fontSize: 22, fontWeight: 'bold' },
  actionsRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 },
  actionCard: { width: '31%', borderRadius: 16, overflow: 'hidden' },
  actionGradient: {
    padding: 16,
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  actionText: { fontSize: 12, color: 'rgba(255,255,255,0.9)', marginTop: 8, fontWeight: '500' },
  staffCard: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  staffInfo: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  staffLabel: { fontSize: 16, color: 'rgba(255,255,255,0.9)' },
  staffValue: { fontSize: 28, fontWeight: 'bold', color: '#00D9FF' },
});
