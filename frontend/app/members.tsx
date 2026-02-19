import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Modal,
  TextInput,
  Alert,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import axios from 'axios';
import { format } from 'date-fns';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface Member {
  id: string;
  member_id: string;
  name: string;
  phone: string;
  email: string;
  joining_date: string;
  subscription_months: number;
  plan_start_date: string;
  plan_end_date: string;
  total_amount: number;
  amount_paid: number;
  pending_amount: number;
  is_active: boolean;
  steam_bath_enabled: boolean;
  status: 'active' | 'expiring' | 'expired';
}

interface Payment {
  id: string;
  amount: number;
  payment_mode: string;
  payment_date: string;
  notes?: string;
}

export default function Members() {
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [paymentModalVisible, setPaymentModalVisible] = useState(false);
  const [historyModalVisible, setHistoryModalVisible] = useState(false);
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [paymentHistory, setPaymentHistory] = useState<Payment[]>([]);
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    subscription_months: '1',
    total_amount: '',
    amount_paid: '',
    is_active: true,
    steam_bath_enabled: false,
  });
  const [paymentData, setPaymentData] = useState({
    amount: '',
    payment_mode: 'cash' as 'cash' | 'online',
    notes: '',
  });

  const fetchMembers = async () => {
    try {
      const response = await axios.get(`${BACKEND_URL}/api/members`);
      setMembers(response.data);
    } catch (error) {
      console.error('Error fetching members:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchMembers();
    }, [])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchMembers();
  };

  const openAddModal = () => {
    setEditingMember(null);
    setFormData({
      name: '',
      phone: '',
      email: '',
      subscription_months: '1',
      total_amount: '',
      amount_paid: '',
      is_active: true,
      steam_bath_enabled: false,
    });
    setModalVisible(true);
  };

  const openEditModal = (member: Member) => {
    setEditingMember(member);
    setFormData({
      name: member.name,
      phone: member.phone,
      email: member.email,
      subscription_months: member.subscription_months.toString(),
      total_amount: member.total_amount.toString(),
      amount_paid: member.amount_paid.toString(),
      is_active: member.is_active,
      steam_bath_enabled: member.steam_bath_enabled,
    });
    setModalVisible(true);
  };

  const openPaymentModal = (member: Member) => {
    setSelectedMember(member);
    setPaymentData({ amount: '', payment_mode: 'cash', notes: '' });
    setPaymentModalVisible(true);
  };

  const openPaymentHistory = async (member: Member) => {
    setSelectedMember(member);
    try {
      const response = await axios.get(`${BACKEND_URL}/api/payments/member/${member.id}`);
      setPaymentHistory(response.data);
      setHistoryModalVisible(true);
    } catch (error) {
      Alert.alert('Error', 'Failed to load payment history');
    }
  };

  const handleSave = async () => {
    if (!formData.name || !formData.phone || !formData.email) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    try {
      const today = new Date().toISOString();
      const payload = {
        name: formData.name,
        phone: formData.phone,
        email: formData.email,
        joining_date: editingMember ? editingMember.joining_date : today,
        subscription_months: parseInt(formData.subscription_months) || 1,
        plan_start_date: editingMember ? editingMember.plan_start_date : today,
        total_amount: parseFloat(formData.total_amount) || 0,
        amount_paid: parseFloat(formData.amount_paid) || 0,
        is_active: formData.is_active,
        steam_bath_enabled: formData.steam_bath_enabled,
      };

      if (editingMember) {
        await axios.put(`${BACKEND_URL}/api/members/${editingMember.id}`, payload);
      } else {
        await axios.post(`${BACKEND_URL}/api/members`, payload);
      }

      setModalVisible(false);
      fetchMembers();
    } catch (error) {
      console.error('Error saving member:', error);
      Alert.alert('Error', 'Failed to save member');
    }
  };

  const handlePayment = async () => {
    if (!selectedMember || !paymentData.amount) {
      Alert.alert('Error', 'Please enter payment amount');
      return;
    }

    try {
      await axios.post(`${BACKEND_URL}/api/payments`, {
        member_id: selectedMember.id,
        amount: parseFloat(paymentData.amount),
        payment_mode: paymentData.payment_mode,
        payment_date: new Date().toISOString(),
        notes: paymentData.notes || null,
      });

      setPaymentModalVisible(false);
      fetchMembers();
      Alert.alert('Success', 'Payment recorded successfully');
    } catch (error) {
      Alert.alert('Error', 'Failed to record payment');
    }
  };

  const handleDelete = (member: Member) => {
    Alert.alert(
      'Delete Member',
      `Are you sure you want to delete ${member.name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await axios.delete(`${BACKEND_URL}/api/members/${member.id}`);
              fetchMembers();
            } catch (error) {
              Alert.alert('Error', 'Failed to delete member');
            }
          },
        },
      ]
    );
  };

  const toggleActive = async (member: Member) => {
    try {
      await axios.patch(`${BACKEND_URL}/api/members/${member.id}/toggle-active`);
      fetchMembers();
    } catch (error) {
      Alert.alert('Error', 'Failed to update status');
    }
  };

  const toggleSteam = async (member: Member) => {
    try {
      await axios.patch(`${BACKEND_URL}/api/members/${member.id}/toggle-steam`);
      fetchMembers();
    } catch (error) {
      Alert.alert('Error', 'Failed to update steam bath status');
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return '#34C759';
      case 'expiring': return '#FF9500';
      case 'expired': return '#FF3B30';
      default: return '#8E8E93';
    }
  };

  const pendingAmount = parseFloat(formData.total_amount || '0') - parseFloat(formData.amount_paid || '0');

  const renderMember = ({ item }: { item: Member }) => (
    <View style={styles.memberCard}>
      <View style={styles.memberHeader}>
        <View style={styles.memberInfo}>
          <View style={styles.nameRow}>
            <Text style={styles.memberName}>{item.name}</Text>
            {item.steam_bath_enabled && (
              <View style={styles.steamBadge}>
                <Ionicons name="water" size={12} color="#007AFF" />
              </View>
            )}
          </View>
          <Text style={styles.memberId}>{item.member_id}</Text>
          <Text style={styles.memberPhone}>{item.phone}</Text>
        </View>
        <View style={styles.headerRight}>
          <View style={[styles.statusBadge, { backgroundColor: getStatusColor(item.status) + '20' }]}>
            <Text style={[styles.statusText, { color: getStatusColor(item.status) }]}>
              {item.status.toUpperCase()}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.memberDetails}>
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Plan:</Text>
          <Text style={styles.detailValue}>{item.subscription_months} month(s)</Text>
        </View>
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Expires:</Text>
          <Text style={styles.detailValue}>{format(new Date(item.plan_end_date), 'dd MMM yyyy')}</Text>
        </View>
        <View style={styles.paymentRow}>
          <View style={styles.paymentItem}>
            <Text style={styles.paymentLabel}>Total</Text>
            <Text style={styles.paymentValue}>${item.total_amount}</Text>
          </View>
          <View style={styles.paymentItem}>
            <Text style={styles.paymentLabel}>Paid</Text>
            <Text style={[styles.paymentValue, { color: '#34C759' }]}>${item.amount_paid}</Text>
          </View>
          <View style={styles.paymentItem}>
            <Text style={styles.paymentLabel}>Due</Text>
            <Text style={[styles.paymentValue, { color: item.pending_amount > 0 ? '#FF3B30' : '#34C759' }]}>
              ${item.pending_amount}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.togglesRow}>
        <View style={styles.toggleItem}>
          <Text style={styles.toggleLabel}>Active</Text>
          <Switch
            value={item.is_active}
            onValueChange={() => toggleActive(item)}
            trackColor={{ false: '#38383A', true: '#34C759' }}
            thumbColor="#FFFFFF"
          />
        </View>
        <View style={styles.toggleItem}>
          <Text style={styles.toggleLabel}>Steam</Text>
          <Switch
            value={item.steam_bath_enabled}
            onValueChange={() => toggleSteam(item)}
            trackColor={{ false: '#38383A', true: '#007AFF' }}
            thumbColor="#FFFFFF"
          />
        </View>
      </View>

      <View style={styles.actionRow}>
        <TouchableOpacity style={styles.actionBtn} onPress={() => openEditModal(item)}>
          <Ionicons name="pencil" size={18} color="#FF6B35" />
          <Text style={styles.actionBtnText}>Edit</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionBtn} onPress={() => openPaymentModal(item)}>
          <Ionicons name="cash" size={18} color="#34C759" />
          <Text style={styles.actionBtnText}>Pay</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionBtn} onPress={() => openPaymentHistory(item)}>
          <Ionicons name="time" size={18} color="#007AFF" />
          <Text style={styles.actionBtnText}>History</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.actionBtn, styles.deleteBtn]} onPress={() => handleDelete(item)}>
          <Ionicons name="trash" size={18} color="#FF3B30" />
          <Text style={[styles.actionBtnText, { color: '#FF3B30' }]}>Delete</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#FF6B35" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <FlatList
        data={members}
        renderItem={renderMember}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#FF6B35" />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="people-outline" size={64} color="#38383A" />
            <Text style={styles.emptyText}>No members yet</Text>
            <Text style={styles.emptySubText}>Tap the + button to add your first member</Text>
          </View>
        }
      />

      <TouchableOpacity style={styles.fab} onPress={openAddModal}>
        <Ionicons name="add" size={32} color="#FFFFFF" />
      </TouchableOpacity>

      {/* Add/Edit Member Modal */}
      <Modal visible={modalVisible} animationType="slide" presentationStyle="pageSheet">
        <KeyboardAvoidingView style={styles.modalContainer} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setModalVisible(false)}>
              <Text style={styles.modalCancel}>Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>{editingMember ? 'Edit Member' : 'Add Member'}</Text>
            <TouchableOpacity onPress={handleSave}>
              <Text style={styles.modalSave}>Save</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalContent} keyboardShouldPersistTaps="handled">
            <Text style={styles.inputLabel}>Name *</Text>
            <TextInput
              style={styles.input}
              value={formData.name}
              onChangeText={(text) => setFormData({ ...formData, name: text })}
              placeholder="Enter name"
              placeholderTextColor="#8E8E93"
            />

            <Text style={styles.inputLabel}>Phone *</Text>
            <TextInput
              style={styles.input}
              value={formData.phone}
              onChangeText={(text) => setFormData({ ...formData, phone: text })}
              placeholder="Enter phone number"
              placeholderTextColor="#8E8E93"
              keyboardType="phone-pad"
            />

            <Text style={styles.inputLabel}>Email *</Text>
            <TextInput
              style={styles.input}
              value={formData.email}
              onChangeText={(text) => setFormData({ ...formData, email: text })}
              placeholder="Enter email"
              placeholderTextColor="#8E8E93"
              keyboardType="email-address"
              autoCapitalize="none"
            />

            <Text style={styles.inputLabel}>Subscription Months</Text>
            <TextInput
              style={styles.input}
              value={formData.subscription_months}
              onChangeText={(text) => setFormData({ ...formData, subscription_months: text })}
              placeholder="Number of months"
              placeholderTextColor="#8E8E93"
              keyboardType="numeric"
            />

            <Text style={styles.inputLabel}>Total Amount</Text>
            <TextInput
              style={styles.input}
              value={formData.total_amount}
              onChangeText={(text) => setFormData({ ...formData, total_amount: text })}
              placeholder="Total amount"
              placeholderTextColor="#8E8E93"
              keyboardType="numeric"
            />

            <Text style={styles.inputLabel}>Amount Paid</Text>
            <TextInput
              style={styles.input}
              value={formData.amount_paid}
              onChangeText={(text) => setFormData({ ...formData, amount_paid: text })}
              placeholder="Amount paid"
              placeholderTextColor="#8E8E93"
              keyboardType="numeric"
            />

            <View style={styles.pendingDisplay}>
              <Text style={styles.pendingLabel}>Pending Amount:</Text>
              <Text style={[styles.pendingValue, { color: pendingAmount > 0 ? '#FF3B30' : '#34C759' }]}>
                ${pendingAmount.toFixed(2)}
              </Text>
            </View>

            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Active Member</Text>
              <Switch
                value={formData.is_active}
                onValueChange={(value) => setFormData({ ...formData, is_active: value })}
                trackColor={{ false: '#38383A', true: '#34C759' }}
                thumbColor="#FFFFFF"
              />
            </View>

            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Steam Bath Access</Text>
              <Switch
                value={formData.steam_bath_enabled}
                onValueChange={(value) => setFormData({ ...formData, steam_bath_enabled: value })}
                trackColor={{ false: '#38383A', true: '#007AFF' }}
                thumbColor="#FFFFFF"
              />
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>

      {/* Payment Modal */}
      <Modal visible={paymentModalVisible} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setPaymentModalVisible(false)}>
              <Text style={styles.modalCancel}>Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Record Payment</Text>
            <TouchableOpacity onPress={handlePayment}>
              <Text style={styles.modalSave}>Save</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalContent}>
            {selectedMember && (
              <View style={styles.paymentInfo}>
                <Text style={styles.paymentInfoName}>{selectedMember.name}</Text>
                <Text style={styles.paymentInfoDue}>Pending: ${selectedMember.pending_amount}</Text>
              </View>
            )}

            <Text style={styles.inputLabel}>Amount</Text>
            <TextInput
              style={styles.input}
              value={paymentData.amount}
              onChangeText={(text) => setPaymentData({ ...paymentData, amount: text })}
              placeholder="Enter amount"
              placeholderTextColor="#8E8E93"
              keyboardType="numeric"
            />

            <Text style={styles.inputLabel}>Payment Mode</Text>
            <View style={styles.modeButtons}>
              <TouchableOpacity
                style={[styles.modeBtn, paymentData.payment_mode === 'cash' && styles.modeBtnActive]}
                onPress={() => setPaymentData({ ...paymentData, payment_mode: 'cash' })}
              >
                <Ionicons name="cash" size={20} color={paymentData.payment_mode === 'cash' ? '#FFF' : '#8E8E93'} />
                <Text style={[styles.modeBtnText, paymentData.payment_mode === 'cash' && styles.modeBtnTextActive]}>Cash</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modeBtn, paymentData.payment_mode === 'online' && styles.modeBtnActive]}
                onPress={() => setPaymentData({ ...paymentData, payment_mode: 'online' })}
              >
                <Ionicons name="card" size={20} color={paymentData.payment_mode === 'online' ? '#FFF' : '#8E8E93'} />
                <Text style={[styles.modeBtnText, paymentData.payment_mode === 'online' && styles.modeBtnTextActive]}>Online</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.inputLabel}>Notes (Optional)</Text>
            <TextInput
              style={[styles.input, { height: 80 }]}
              value={paymentData.notes}
              onChangeText={(text) => setPaymentData({ ...paymentData, notes: text })}
              placeholder="Add notes"
              placeholderTextColor="#8E8E93"
              multiline
            />
          </ScrollView>
        </View>
      </Modal>

      {/* Payment History Modal */}
      <Modal visible={historyModalVisible} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setHistoryModalVisible(false)}>
              <Text style={styles.modalCancel}>Close</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Payment History</Text>
            <View style={{ width: 50 }} />
          </View>

          <ScrollView style={styles.modalContent}>
            {selectedMember && (
              <View style={styles.historyHeader}>
                <Text style={styles.historyName}>{selectedMember.name}</Text>
                <Text style={styles.historyTotal}>Total Paid: ${selectedMember.amount_paid}</Text>
              </View>
            )}

            {paymentHistory.length === 0 ? (
              <View style={styles.noHistory}>
                <Ionicons name="receipt-outline" size={48} color="#38383A" />
                <Text style={styles.noHistoryText}>No payment history</Text>
              </View>
            ) : (
              paymentHistory.map((payment) => (
                <View key={payment.id} style={styles.historyItem}>
                  <View style={styles.historyLeft}>
                    <Ionicons
                      name={payment.payment_mode === 'cash' ? 'cash' : 'card'}
                      size={24}
                      color={payment.payment_mode === 'cash' ? '#34C759' : '#007AFF'}
                    />
                    <View style={styles.historyDetails}>
                      <Text style={styles.historyAmount}>${payment.amount}</Text>
                      <Text style={styles.historyDate}>
                        {format(new Date(payment.payment_date), 'dd MMM yyyy, hh:mm a')}
                      </Text>
                      {payment.notes && <Text style={styles.historyNotes}>{payment.notes}</Text>}
                    </View>
                  </View>
                  <View style={[styles.historyBadge, { backgroundColor: payment.payment_mode === 'cash' ? '#34C75920' : '#007AFF20' }]}>
                    <Text style={[styles.historyBadgeText, { color: payment.payment_mode === 'cash' ? '#34C759' : '#007AFF' }]}>
                      {payment.payment_mode.toUpperCase()}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </ScrollView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000000' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000000' },
  listContent: { padding: 16, paddingBottom: 100 },
  memberCard: { backgroundColor: '#1C1C1E', borderRadius: 16, padding: 16, marginBottom: 12 },
  memberHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  memberInfo: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  memberName: { fontSize: 18, fontWeight: '600', color: '#FFFFFF' },
  steamBadge: { backgroundColor: '#007AFF20', padding: 4, borderRadius: 4 },
  memberId: { fontSize: 12, color: '#FF6B35', marginTop: 2 },
  memberPhone: { fontSize: 14, color: '#8E8E93', marginTop: 2 },
  headerRight: { alignItems: 'flex-end' },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  statusText: { fontSize: 11, fontWeight: '600' },
  memberDetails: { borderTopWidth: 1, borderTopColor: '#38383A', paddingTop: 12 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  detailLabel: { fontSize: 14, color: '#8E8E93' },
  detailValue: { fontSize: 14, color: '#FFFFFF', fontWeight: '500' },
  paymentRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#38383A' },
  paymentItem: { alignItems: 'center', flex: 1 },
  paymentLabel: { fontSize: 12, color: '#8E8E93' },
  paymentValue: { fontSize: 16, fontWeight: '600', color: '#FFFFFF', marginTop: 4 },
  togglesRow: { flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 12, borderTopWidth: 1, borderTopColor: '#38383A', marginTop: 12 },
  toggleItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  toggleLabel: { fontSize: 14, color: '#FFFFFF' },
  actionRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12, gap: 8 },
  actionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#2C2C2E', paddingVertical: 10, borderRadius: 8, gap: 4 },
  deleteBtn: { backgroundColor: '#FF3B3015' },
  actionBtnText: { fontSize: 12, color: '#FFFFFF', fontWeight: '500' },
  emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingTop: 100 },
  emptyText: { fontSize: 18, color: '#FFFFFF', marginTop: 16 },
  emptySubText: { fontSize: 14, color: '#8E8E93', marginTop: 8 },
  fab: { position: 'absolute', bottom: 24, right: 24, width: 60, height: 60, borderRadius: 30, backgroundColor: '#FF6B35', justifyContent: 'center', alignItems: 'center', elevation: 8 },
  modalContainer: { flex: 1, backgroundColor: '#000000' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#38383A' },
  modalCancel: { fontSize: 17, color: '#FF6B35' },
  modalTitle: { fontSize: 17, fontWeight: '600', color: '#FFFFFF' },
  modalSave: { fontSize: 17, color: '#FF6B35', fontWeight: '600' },
  modalContent: { padding: 16 },
  inputLabel: { fontSize: 14, color: '#8E8E93', marginBottom: 8, marginTop: 16 },
  input: { backgroundColor: '#1C1C1E', borderRadius: 12, padding: 16, fontSize: 16, color: '#FFFFFF' },
  pendingDisplay: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#1C1C1E', borderRadius: 12, padding: 16, marginTop: 16 },
  pendingLabel: { fontSize: 16, color: '#FFFFFF' },
  pendingValue: { fontSize: 20, fontWeight: 'bold' },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#1C1C1E', borderRadius: 12, padding: 16, marginTop: 16 },
  switchLabel: { fontSize: 16, color: '#FFFFFF' },
  paymentInfo: { backgroundColor: '#1C1C1E', borderRadius: 12, padding: 16, marginBottom: 16 },
  paymentInfoName: { fontSize: 18, fontWeight: '600', color: '#FFFFFF' },
  paymentInfoDue: { fontSize: 14, color: '#FF3B30', marginTop: 4 },
  modeButtons: { flexDirection: 'row', gap: 12 },
  modeBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#1C1C1E', padding: 16, borderRadius: 12, gap: 8 },
  modeBtnActive: { backgroundColor: '#FF6B35' },
  modeBtnText: { fontSize: 16, color: '#8E8E93' },
  modeBtnTextActive: { color: '#FFFFFF' },
  historyHeader: { backgroundColor: '#1C1C1E', borderRadius: 12, padding: 16, marginBottom: 16 },
  historyName: { fontSize: 18, fontWeight: '600', color: '#FFFFFF' },
  historyTotal: { fontSize: 14, color: '#34C759', marginTop: 4 },
  noHistory: { alignItems: 'center', paddingTop: 60 },
  noHistoryText: { fontSize: 16, color: '#8E8E93', marginTop: 12 },
  historyItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#1C1C1E', borderRadius: 12, padding: 16, marginBottom: 8 },
  historyLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  historyDetails: { flex: 1 },
  historyAmount: { fontSize: 18, fontWeight: '600', color: '#FFFFFF' },
  historyDate: { fontSize: 12, color: '#8E8E93', marginTop: 2 },
  historyNotes: { fontSize: 12, color: '#EBEBF5', marginTop: 4 },
  historyBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  historyBadgeText: { fontSize: 10, fontWeight: '600' },
});
