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
import { useFocusEffect } from 'expo-router';
import axios from 'axios';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface SalesReport {
  period: string;
  total_sales: number;
  total_cost: number;
  total_profit: number;
  total_transactions: number;
  top_products: { name: string; quantity: number; revenue: number }[];
}

export default function ReportsScreen() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'monthly' | 'yearly'>('monthly');
  const [monthlyReport, setMonthlyReport] = useState<SalesReport | null>(null);
  const [yearlyReport, setYearlyReport] = useState<SalesReport | null>(null);

  const fetchReports = async () => {
    try {
      const [monthlyRes, yearlyRes] = await Promise.all([
        axios.get(`${BACKEND_URL}/api/reports/monthly`),
        axios.get(`${BACKEND_URL}/api/reports/yearly`),
      ]);
      setMonthlyReport(monthlyRes.data);
      setYearlyReport(yearlyRes.data);
    } catch (error) {
      console.error('Error fetching reports:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchReports();
    }, [])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchReports();
  };

  const report = activeTab === 'monthly' ? monthlyReport : yearlyReport;
  const profitMargin = report && report.total_sales > 0
    ? ((report.total_profit / report.total_sales) * 100).toFixed(1)
    : '0';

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
        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'monthly' && styles.tabActive]}
            onPress={() => setActiveTab('monthly')}
          >
            <Text style={[styles.tabText, activeTab === 'monthly' && styles.tabTextActive]}>
              Monthly
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'yearly' && styles.tabActive]}
            onPress={() => setActiveTab('yearly')}
          >
            <Text style={[styles.tabText, activeTab === 'yearly' && styles.tabTextActive]}>
              Yearly
            </Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.periodText}>
          {activeTab === 'monthly' ? 'This Month' : 'This Year'} ({report?.period})
        </Text>

        <View style={styles.summaryCard}>
          <View style={styles.summaryRow}>
            <View style={styles.summaryItem}>
              <Ionicons name="trending-up" size={32} color="#34C759" />
              <Text style={styles.summaryLabel}>Total Sales</Text>
              <Text style={styles.summaryValue}>${(report?.total_sales || 0).toLocaleString()}</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryItem}>
              <Ionicons name="cash" size={32} color="#FF9500" />
              <Text style={styles.summaryLabel}>Total Cost</Text>
              <Text style={styles.summaryValue}>${(report?.total_cost || 0).toLocaleString()}</Text>
            </View>
          </View>
        </View>

        <View style={styles.profitCard}>
          <View style={styles.profitHeader}>
            <Ionicons
              name={(report?.total_profit || 0) >= 0 ? 'trending-up' : 'trending-down'}
              size={40}
              color={(report?.total_profit || 0) >= 0 ? '#34C759' : '#FF3B30'}
            />
            <Text style={styles.profitTitle}>Net Profit</Text>
          </View>
          <Text
            style={[
              styles.profitValue,
              { color: (report?.total_profit || 0) >= 0 ? '#34C759' : '#FF3B30' },
            ]}
          >
            ${(report?.total_profit || 0).toLocaleString()}
          </Text>
          <View style={styles.profitMetrics}>
            <View style={styles.metricItem}>
              <Text style={styles.metricLabel}>Profit Margin</Text>
              <Text style={styles.metricValue}>{profitMargin}%</Text>
            </View>
            <View style={styles.metricItem}>
              <Text style={styles.metricLabel}>Transactions</Text>
              <Text style={styles.metricValue}>{report?.total_transactions || 0}</Text>
            </View>
          </View>
        </View>

        <View style={styles.topProductsSection}>
          <Text style={styles.sectionTitle}>Top Products</Text>
          {report?.top_products && report.top_products.length > 0 ? (
            report.top_products.map((product, index) => (
              <View key={index} style={styles.productItem}>
                <View style={styles.productRank}>
                  <Text style={styles.productRankText}>#{index + 1}</Text>
                </View>
                <View style={styles.productInfo}>
                  <Text style={styles.productName}>{product.name}</Text>
                  <Text style={styles.productQuantity}>{product.quantity} units sold</Text>
                </View>
                <Text style={styles.productRevenue}>${product.revenue.toLocaleString()}</Text>
              </View>
            ))
          ) : (
            <View style={styles.noProducts}>
              <Ionicons name="cube-outline" size={48} color="#38383A" />
              <Text style={styles.noProductsText}>No sales data yet</Text>
            </View>
          )}
        </View>

        <View style={styles.infoCard}>
          <Ionicons name="information-circle" size={20} color="#007AFF" />
          <Text style={styles.infoText}>
            Reports are calculated based on recorded sales. Profit is calculated as Selling Price minus Cost Price for each item sold.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000000' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000000' },
  scrollContent: { padding: 16 },
  tabContainer: { flexDirection: 'row', backgroundColor: '#1C1C1E', borderRadius: 12, padding: 4 },
  tab: { flex: 1, paddingVertical: 12, alignItems: 'center', borderRadius: 10 },
  tabActive: { backgroundColor: '#FF6B35' },
  tabText: { fontSize: 16, color: '#8E8E93', fontWeight: '500' },
  tabTextActive: { color: '#FFFFFF' },
  periodText: { fontSize: 14, color: '#8E8E93', marginTop: 16, marginBottom: 8 },
  summaryCard: { backgroundColor: '#1C1C1E', borderRadius: 16, padding: 20, marginBottom: 16 },
  summaryRow: { flexDirection: 'row', alignItems: 'center' },
  summaryItem: { flex: 1, alignItems: 'center' },
  summaryDivider: { width: 1, height: 80, backgroundColor: '#38383A' },
  summaryLabel: { fontSize: 14, color: '#8E8E93', marginTop: 8 },
  summaryValue: { fontSize: 24, fontWeight: 'bold', color: '#FFFFFF', marginTop: 4 },
  profitCard: { backgroundColor: '#1C1C1E', borderRadius: 16, padding: 20, marginBottom: 16, alignItems: 'center' },
  profitHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  profitTitle: { fontSize: 20, fontWeight: '600', color: '#FFFFFF' },
  profitValue: { fontSize: 48, fontWeight: 'bold', marginTop: 8 },
  profitMetrics: { flexDirection: 'row', marginTop: 20, gap: 40 },
  metricItem: { alignItems: 'center' },
  metricLabel: { fontSize: 12, color: '#8E8E93' },
  metricValue: { fontSize: 18, fontWeight: '600', color: '#FFFFFF', marginTop: 4 },
  topProductsSection: { marginTop: 8 },
  sectionTitle: { fontSize: 18, fontWeight: '600', color: '#FFFFFF', marginBottom: 12 },
  productItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1C1C1E', borderRadius: 12, padding: 16, marginBottom: 8 },
  productRank: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#FF6B3520', justifyContent: 'center', alignItems: 'center' },
  productRankText: { fontSize: 12, fontWeight: '600', color: '#FF6B35' },
  productInfo: { flex: 1, marginLeft: 12 },
  productName: { fontSize: 16, fontWeight: '500', color: '#FFFFFF' },
  productQuantity: { fontSize: 12, color: '#8E8E93', marginTop: 2 },
  productRevenue: { fontSize: 16, fontWeight: '600', color: '#34C759' },
  noProducts: { alignItems: 'center', padding: 40 },
  noProductsText: { fontSize: 14, color: '#8E8E93', marginTop: 12 },
  infoCard: { flexDirection: 'row', backgroundColor: '#1C1C1E', borderRadius: 12, padding: 16, marginTop: 16, gap: 12 },
  infoText: { flex: 1, fontSize: 13, color: '#EBEBF5', lineHeight: 20 },
});
