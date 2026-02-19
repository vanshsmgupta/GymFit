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
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import axios from 'axios';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface DashboardStats {
  total_members: number;
  active_members: number;
  expiring_members: number;
  defaulters: number;
  total_staff: number;
  total_outstanding: number;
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
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#FF6B35" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#FF6B35" />
        }
      >
        <Text style={styles.welcomeText}>Gym Overview</Text>
        
        <View style={styles.statsGrid}>
          <StatCard
            title="Total Members"
            value={stats?.total_members || 0}
            icon="people"
            color="#007AFF"
          />
          <StatCard
            title="Active Members"
            value={stats?.active_members || 0}
            icon="checkmark-circle"
            color="#34C759"
          />
          <StatCard
            title="Expiring Soon"
            value={stats?.expiring_members || 0}
            icon="time"
            color="#FF9500"
          />
          <StatCard
            title="Defaulters"
            value={stats?.defaulters || 0}
            icon="alert-circle"
            color="#FF3B30"
            onPress={() => router.push('/defaulters')}
          />
          <StatCard
            title="Total Staff"
            value={stats?.total_staff || 0}
            icon="person"
            color="#5856D6"
            onPress={() => router.push('/staff')}
          />
          <StatCard
            title="Outstanding"
            value={`$${(stats?.total_outstanding || 0).toLocaleString()}`}
            icon="wallet"
            color="#FF3B30"
            isAmount
          />
        </View>

        <View style={styles.revenueSection}>
          <Text style={styles.sectionTitle}>This Month</Text>
          <View style={styles.revenueCard}>
            <View style={styles.revenueItem}>
              <Ionicons name="trending-up" size={24} color="#34C759" />
              <Text style={styles.revenueLabel}>Revenue</Text>
              <Text style={styles.revenueValue}>${(stats?.monthly_revenue || 0).toLocaleString()}</Text>
            </View>
            <View style={styles.revenueDivider} />
            <View style={styles.revenueItem}>
              <Ionicons name="cube" size={24} color="#5856D6" />
              <Text style={styles.revenueLabel}>Inventory Value</Text>
              <Text style={styles.revenueValue}>${(stats?.total_inventory_value || 0).toLocaleString()}</Text>
            </View>
          </View>
        </View>

        <View style={styles.quickActions}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <View style={styles.actionGrid}>
            <TouchableOpacity style={styles.actionButton} onPress={() => router.push('/staff')}>
              <Ionicons name="person-add" size={24} color="#FF6B35" />
              <Text style={styles.actionText}>Staff</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionButton} onPress={() => router.push('/defaulters')}>
              <Ionicons name="alert-circle" size={24} color="#FF6B35" />
              <Text style={styles.actionText}>Defaulters</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionButton} onPress={() => router.push('/settings')}>
              <Ionicons name="settings" size={24} color="#FF6B35" />
              <Text style={styles.actionText}>Settings</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function StatCard({
  title,
  value,
  icon,
  color,
  onPress,
  isAmount = false,
}: {
  title: string;
  value: number | string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  onPress?: () => void;
  isAmount?: boolean;
}) {
  return (
    <TouchableOpacity style={styles.statCard} onPress={onPress} disabled={!onPress}>
      <View style={[styles.iconContainer, { backgroundColor: color + '20' }]}>
        <Ionicons name={icon} size={24} color={color} />
      </View>
      <Text style={[styles.statValue, isAmount && { fontSize: 20 }]}>{value}</Text>
      <Text style={styles.statTitle}>{title}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000000',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  welcomeText: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 20,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  statCard: {
    backgroundColor: '#1C1C1E',
    borderRadius: 16,
    padding: 14,
    width: '48%',
    alignItems: 'center',
    marginBottom: 12,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  statValue: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  statTitle: {
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 4,
    textAlign: 'center',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 12,
  },
  revenueSection: {
    marginTop: 8,
  },
  revenueCard: {
    backgroundColor: '#1C1C1E',
    borderRadius: 16,
    padding: 20,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  revenueItem: {
    alignItems: 'center',
    flex: 1,
  },
  revenueDivider: {
    width: 1,
    height: 60,
    backgroundColor: '#38383A',
  },
  revenueLabel: {
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 8,
  },
  revenueValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginTop: 4,
  },
  quickActions: {
    marginTop: 20,
  },
  actionGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  actionButton: {
    backgroundColor: '#1C1C1E',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    flex: 1,
    marginHorizontal: 4,
  },
  actionText: {
    color: '#FFFFFF',
    fontSize: 12,
    marginTop: 8,
  },
});
