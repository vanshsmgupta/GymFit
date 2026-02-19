import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  ScrollView,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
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
  subscription_months: number;
  pending_amount: number;
  status: string;
}

export default function Defaulters() {
  const router = useRouter();
  const [defaulters, setDefaulters] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [renewModalVisible, setRenewModalVisible] = useState(false);
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [renewData, setRenewData] = useState({
    subscription_months: '1',
    total_amount: '',
    amount_paid: '',
  });

  const fetchDefaulters = async () => {
    try {
      const response = await axios.get(`${BACKEND_URL}/api/defaulters`);
      setDefaulters(response.data);
    } catch (error) {
      console.error('Error fetching defaulters:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchDefaulters();
    }, [])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchDefaulters();
  };

  const handleCall = (phone: string) => {
    Linking.openURL(`tel:${phone}`);
  };

  const handleEmail = (email: string, name: string) => {
    const subject = encodeURIComponent('Gym Membership Renewal');
    const body = encodeURIComponent(
      `Hi ${name},\n\nThis is a reminder that your gym membership has expired. Please visit us to renew your membership.\n\nThank you!`
    );
    Linking.openURL(`mailto:${email}?subject=${subject}&body=${body}`);
  };

  const openRenewModal = (member: Member) => {
    setSelectedMember(member);
    setRenewData({ subscription_months: '1', total_amount: '', amount_paid: '' });
    setRenewModalVisible(true);
  };

  const handleRenew = async () => {
    if (!selectedMember) return;

    try {
      await axios.post(`${BACKEND_URL}/api/members/${selectedMember.id}/renew`, {
        subscription_months: parseInt(renewData.subscription_months) || 1,
        total_amount: parseFloat(renewData.total_amount) || 0,
        amount_paid: parseFloat(renewData.amount_paid) || 0,
      });

      setRenewModalVisible(false);
      Alert.alert('Success', `${selectedMember.name}'s membership has been renewed!`);
      fetchDefaulters();
    } catch (error) {
      Alert.alert('Error', 'Failed to renew membership');
    }
  };

  const getDaysExpired = (endDate: string) => {
    const end = new Date(endDate);
    const today = new Date();
    return Math.floor((today.getTime() - end.getTime()) / (1000 * 60 * 60 * 24));
  };

  const pendingAmount = parseFloat(renewData.total_amount || '0') - parseFloat(renewData.amount_paid || '0');

  const renderDefaulter = ({ item }: { item: Member }) => {
    const daysExpired = getDaysExpired(item.plan_end_date);

    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.memberInfo}>
            <Text style={styles.memberName}>{item.name}</Text>
            <Text style={styles.memberId}>{item.member_id}</Text>
            <Text style={styles.expiredText}>
              Expired {daysExpired} day{daysExpired !== 1 ? 's' : ''} ago
            </Text>
          </View>
          <View style={styles.expiredBadge}>
            <Ionicons name="alert-circle" size={16} color="#FF3B30" />
            <Text style={styles.expiredBadgeText}>EXPIRED</Text>
          </View>
        </View>

        <View style={styles.cardDetails}>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Previous Plan:</Text>
            <Text style={styles.detailValue}>{item.subscription_months} month(s)</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Expired on:</Text>
            <Text style={styles.detailValue}>{format(new Date(item.plan_end_date), 'dd MMM yyyy')}</Text>
          </View>
          {item.pending_amount > 0 && (
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Previous Due:</Text>
              <Text style={[styles.detailValue, { color: '#FF3B30' }]}>${item.pending_amount}</Text>
            </View>
          )}
        </View>

        <View style={styles.contactSection}>
          <TouchableOpacity style={styles.contactItem} onPress={() => handleCall(item.phone)}>
            <Ionicons name="call" size={18} color="#34C759" />
            <Text style={styles.contactText}>{item.phone}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.contactItem} onPress={() => handleEmail(item.email, item.name)}>
            <Ionicons name="mail" size={18} color="#007AFF" />
            <Text style={styles.contactText}>{item.email}</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.actionButtons}>
          <TouchableOpacity style={[styles.actionButton, styles.callButton]} onPress={() => handleCall(item.phone)}>
            <Ionicons name="call" size={20} color="#FFFFFF" />
            <Text style={styles.actionButtonText}>Call</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.actionButton, styles.emailButton]} onPress={() => handleEmail(item.email, item.name)}>
            <Ionicons name="mail" size={20} color="#FFFFFF" />
            <Text style={styles.actionButtonText}>Email</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.actionButton, styles.renewButton]} onPress={() => openRenewModal(item)}>
            <Ionicons name="refresh" size={20} color="#FFFFFF" />
            <Text style={styles.actionButtonText}>Renew</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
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
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Defaulters</Text>
        <View style={{ width: 40 }} />
      </View>

      <FlatList
        data={defaulters}
        renderItem={renderDefaulter}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#FF6B35" />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="checkmark-circle" size={64} color="#34C759" />
            <Text style={styles.emptyText}>No defaulters!</Text>
            <Text style={styles.emptySubText}>All members are up to date</Text>
          </View>
        }
      />

      <Modal visible={renewModalVisible} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setRenewModalVisible(false)}>
              <Text style={styles.modalCancel}>Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Renew Membership</Text>
            <TouchableOpacity onPress={handleRenew}>
              <Text style={styles.modalSave}>Renew</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalContent}>
            {selectedMember && (
              <View style={styles.memberPreview}>
                <Text style={styles.memberPreviewName}>{selectedMember.name}</Text>
                <Text style={styles.memberPreviewInfo}>{selectedMember.member_id}</Text>
              </View>
            )}

            <Text style={styles.inputLabel}>Subscription Months</Text>
            <TextInput
              style={styles.input}
              value={renewData.subscription_months}
              onChangeText={(text) => setRenewData({ ...renewData, subscription_months: text })}
              placeholder="Number of months"
              placeholderTextColor="#8E8E93"
              keyboardType="numeric"
            />

            <Text style={styles.inputLabel}>Total Amount</Text>
            <TextInput
              style={styles.input}
              value={renewData.total_amount}
              onChangeText={(text) => setRenewData({ ...renewData, total_amount: text })}
              placeholder="Total amount"
              placeholderTextColor="#8E8E93"
              keyboardType="numeric"
            />

            <Text style={styles.inputLabel}>Amount Paid</Text>
            <TextInput
              style={styles.input}
              value={renewData.amount_paid}
              onChangeText={(text) => setRenewData({ ...renewData, amount_paid: text })}
              placeholder="Amount paid now"
              placeholderTextColor="#8E8E93"
              keyboardType="numeric"
            />

            <View style={styles.pendingDisplay}>
              <Text style={styles.pendingLabel}>Pending Amount:</Text>
              <Text style={[styles.pendingValue, { color: pendingAmount > 0 ? '#FF3B30' : '#34C759' }]}>
                ${pendingAmount.toFixed(2)}
              </Text>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000000' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000000' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderBottomWidth: 1, borderBottomColor: '#38383A' },
  backButton: { padding: 8 },
  headerTitle: { fontSize: 18, fontWeight: '600', color: '#FFFFFF' },
  listContent: { padding: 16 },
  card: { backgroundColor: '#1C1C1E', borderRadius: 16, padding: 16, marginBottom: 16, borderLeftWidth: 4, borderLeftColor: '#FF3B30' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  memberInfo: { flex: 1 },
  memberName: { fontSize: 20, fontWeight: '600', color: '#FFFFFF' },
  memberId: { fontSize: 12, color: '#FF6B35', marginTop: 2 },
  expiredText: { fontSize: 13, color: '#FF3B30', marginTop: 4 },
  expiredBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FF3B3020', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, gap: 4 },
  expiredBadgeText: { fontSize: 11, fontWeight: '600', color: '#FF3B30' },
  cardDetails: { borderTopWidth: 1, borderTopColor: '#38383A', paddingTop: 12, marginBottom: 12 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  detailLabel: { fontSize: 14, color: '#8E8E93' },
  detailValue: { fontSize: 14, color: '#FFFFFF', fontWeight: '500' },
  contactSection: { gap: 8, marginBottom: 16 },
  contactItem: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  contactText: { fontSize: 15, color: '#EBEBF5' },
  actionButtons: { flexDirection: 'row', gap: 10 },
  actionButton: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: 10, gap: 6 },
  callButton: { backgroundColor: '#34C759' },
  emailButton: { backgroundColor: '#007AFF' },
  renewButton: { backgroundColor: '#FF6B35' },
  actionButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
  emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingTop: 100 },
  emptyText: { fontSize: 20, color: '#FFFFFF', marginTop: 16, fontWeight: '600' },
  emptySubText: { fontSize: 14, color: '#8E8E93', marginTop: 8 },
  modalContainer: { flex: 1, backgroundColor: '#000000' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#38383A' },
  modalCancel: { fontSize: 17, color: '#FF6B35' },
  modalTitle: { fontSize: 17, fontWeight: '600', color: '#FFFFFF' },
  modalSave: { fontSize: 17, color: '#FF6B35', fontWeight: '600' },
  modalContent: { padding: 16 },
  memberPreview: { backgroundColor: '#1C1C1E', borderRadius: 12, padding: 16, marginBottom: 24 },
  memberPreviewName: { fontSize: 20, fontWeight: '600', color: '#FFFFFF' },
  memberPreviewInfo: { fontSize: 14, color: '#FF6B35', marginTop: 4 },
  inputLabel: { fontSize: 14, color: '#8E8E93', marginBottom: 8, marginTop: 16 },
  input: { backgroundColor: '#1C1C1E', borderRadius: 12, padding: 16, fontSize: 16, color: '#FFFFFF' },
  pendingDisplay: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#1C1C1E', borderRadius: 12, padding: 16, marginTop: 24 },
  pendingLabel: { fontSize: 16, color: '#FFFFFF' },
  pendingValue: { fontSize: 20, fontWeight: 'bold' },
});
