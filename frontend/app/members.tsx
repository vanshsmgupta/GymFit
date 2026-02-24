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
import { LinearGradient } from 'expo-linear-gradient';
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
  advance_amount: number;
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
    joining_date: new Date().toISOString().split('T')[0],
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
      joining_date: new Date().toISOString().split('T')[0],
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
      joining_date: member.joining_date.split('T')[0],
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
      const joiningDate = new Date(formData.joining_date).toISOString();
      const payload = {
        name: formData.name,
        phone: formData.phone,
        email: formData.email,
        joining_date: joiningDate,
        subscription_months: parseInt(formData.subscription_months) || 1,
        plan_start_date: editingMember ? editingMember.plan_start_date : joiningDate,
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
      case 'active': return '#51cf66';
      case 'expiring': return '#ffd43b';
      case 'expired': return '#ff6b6b';
      default: return '#868e96';
    }
  };

  const getStatusGradient = (status: string): [string, string] => {
    switch (status) {
      case 'active': return ['#11998e', '#38ef7d'];
      case 'expiring': return ['#f093fb', '#f5576c'];
      case 'expired': return ['#fc4a1a', '#f7b733'];
      default: return ['#667eea', '#764ba2'];
    }
  };

  const totalAmount = parseFloat(formData.total_amount || '0');
  const amountPaid = parseFloat(formData.amount_paid || '0');
  const diff = totalAmount - amountPaid;
  const pendingAmount = diff > 0 ? diff : 0;
  const advanceAmount = diff < 0 ? Math.abs(diff) : 0;

  const renderMember = ({ item }: { item: Member }) => (
    <View style={styles.memberCard}>
      <LinearGradient
        colors={['rgba(255,255,255,0.1)', 'rgba(255,255,255,0.05)']}
        style={styles.cardGradient}
      >
        <View style={styles.memberHeader}>
          <View style={styles.memberInfo}>
            <View style={styles.nameRow}>
              <Text style={styles.memberName}>{item.name}</Text>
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
            <Text style={styles.memberId}>{item.member_id}</Text>
            <Text style={styles.memberPhone}>{item.phone}</Text>
          </View>
          <LinearGradient colors={getStatusGradient(item.status)} style={styles.statusBadge}>
            <Text style={styles.statusText}>{item.status.toUpperCase()}</Text>
          </LinearGradient>
        </View>

        <View style={styles.memberDetails}>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Joined:</Text>
            <Text style={styles.detailValue}>{format(new Date(item.joining_date), 'dd MMM yyyy')}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Plan:</Text>
            <Text style={styles.detailValue}>{item.subscription_months} month(s)</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Expires:</Text>
            <Text style={styles.detailValue}>{format(new Date(item.plan_end_date), 'dd MMM yyyy')}</Text>
          </View>
        </View>

        <View style={styles.paymentRow}>
          <View style={styles.paymentItem}>
            <Text style={styles.paymentLabel}>Total</Text>
            <Text style={styles.paymentValue}>₹{item.total_amount}</Text>
          </View>
          <View style={styles.paymentItem}>
            <Text style={styles.paymentLabel}>Paid</Text>
            <Text style={[styles.paymentValue, { color: '#51cf66' }]}>₹{item.amount_paid}</Text>
          </View>
          {item.pending_amount > 0 ? (
            <View style={styles.paymentItem}>
              <Text style={styles.paymentLabel}>Due</Text>
              <Text style={[styles.paymentValue, { color: '#ff6b6b' }]}>₹{item.pending_amount}</Text>
            </View>
          ) : item.advance_amount > 0 ? (
            <View style={styles.paymentItem}>
              <Text style={styles.paymentLabel}>Advance</Text>
              <Text style={[styles.paymentValue, { color: '#00D9FF' }]}>₹{item.advance_amount}</Text>
            </View>
          ) : (
            <View style={styles.paymentItem}>
              <Text style={styles.paymentLabel}>Due</Text>
              <Text style={[styles.paymentValue, { color: '#51cf66' }]}>₹0</Text>
            </View>
          )}
        </View>

        <View style={styles.togglesRow}>
          <View style={styles.toggleItem}>
            <Text style={styles.toggleLabel}>Active</Text>
            <Switch
              value={item.is_active}
              onValueChange={() => toggleActive(item)}
              trackColor={{ false: 'rgba(255,255,255,0.2)', true: '#51cf66' }}
              thumbColor="#FFFFFF"
            />
          </View>
          <View style={styles.toggleItem}>
            <Text style={styles.toggleLabel}>Steam</Text>
            <Switch
              value={item.steam_bath_enabled}
              onValueChange={() => toggleSteam(item)}
              trackColor={{ false: 'rgba(255,255,255,0.2)', true: '#00D9FF' }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        <View style={styles.actionRow}>
          <TouchableOpacity style={styles.actionBtn} onPress={() => openEditModal(item)}>
            <Ionicons name="pencil" size={16} color="#ffd43b" />
            <Text style={[styles.actionBtnText, { color: '#ffd43b' }]}>Edit</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionBtn} onPress={() => openPaymentModal(item)}>
            <Ionicons name="cash" size={16} color="#51cf66" />
            <Text style={[styles.actionBtnText, { color: '#51cf66' }]}>Pay</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionBtn} onPress={() => openPaymentHistory(item)}>
            <Ionicons name="time" size={16} color="#00D9FF" />
            <Text style={[styles.actionBtnText, { color: '#00D9FF' }]}>History</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.actionBtn, styles.deleteBtn]} onPress={() => handleDelete(item)}>
            <Ionicons name="trash" size={16} color="#ff6b6b" />
            <Text style={[styles.actionBtnText, { color: '#ff6b6b' }]}>Delete</Text>
          </TouchableOpacity>
        </View>
      </LinearGradient>
    </View>
  );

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
        <FlatList
          data={members}
          renderItem={renderMember}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#00D9FF" />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="people-outline" size={64} color="rgba(255,255,255,0.3)" />
              <Text style={styles.emptyText}>No members yet</Text>
              <Text style={styles.emptySubText}>Tap + to add your first member</Text>
            </View>
          }
        />

        <TouchableOpacity style={styles.fab} onPress={openAddModal}>
          <LinearGradient colors={['#667eea', '#764ba2']} style={styles.fabGradient}>
            <Ionicons name="add" size={32} color="#FFFFFF" />
          </LinearGradient>
        </TouchableOpacity>

        {/* Add/Edit Member Modal */}
        <Modal visible={modalVisible} animationType="slide" presentationStyle="pageSheet">
          <LinearGradient colors={['#0F0F23', '#1A1A2E', '#16213E']} style={styles.modalContainer}>
            <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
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
                  placeholderTextColor="rgba(255,255,255,0.4)"
                />

                <Text style={styles.inputLabel}>Phone *</Text>
                <TextInput
                  style={styles.input}
                  value={formData.phone}
                  onChangeText={(text) => setFormData({ ...formData, phone: text })}
                  placeholder="Enter phone number"
                  placeholderTextColor="rgba(255,255,255,0.4)"
                  keyboardType="phone-pad"
                />

                <Text style={styles.inputLabel}>Email *</Text>
                <TextInput
                  style={styles.input}
                  value={formData.email}
                  onChangeText={(text) => setFormData({ ...formData, email: text })}
                  placeholder="Enter email"
                  placeholderTextColor="rgba(255,255,255,0.4)"
                  keyboardType="email-address"
                  autoCapitalize="none"
                />

                <Text style={styles.inputLabel}>Joining Date</Text>
                <TextInput
                  style={styles.input}
                  value={formData.joining_date}
                  onChangeText={(text) => setFormData({ ...formData, joining_date: text })}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor="rgba(255,255,255,0.4)"
                />

                <Text style={styles.inputLabel}>Subscription Months</Text>
                <TextInput
                  style={styles.input}
                  value={formData.subscription_months}
                  onChangeText={(text) => setFormData({ ...formData, subscription_months: text })}
                  placeholder="Number of months"
                  placeholderTextColor="rgba(255,255,255,0.4)"
                  keyboardType="numeric"
                />

                <Text style={styles.inputLabel}>Total Amount</Text>
                <TextInput
                  style={styles.input}
                  value={formData.total_amount}
                  onChangeText={(text) => setFormData({ ...formData, total_amount: text })}
                  placeholder="Total plan amount"
                  placeholderTextColor="rgba(255,255,255,0.4)"
                  keyboardType="numeric"
                />

                <Text style={styles.inputLabel}>Amount Paid</Text>
                <TextInput
                  style={styles.input}
                  value={formData.amount_paid}
                  onChangeText={(text) => setFormData({ ...formData, amount_paid: text })}
                  placeholder="Amount received"
                  placeholderTextColor="rgba(255,255,255,0.4)"
                  keyboardType="numeric"
                />

                <View style={styles.amountDisplay}>
                  {pendingAmount > 0 ? (
                    <>
                      <Text style={styles.amountLabel}>Pending Due:</Text>
                      <Text style={[styles.amountValue, { color: '#ff6b6b' }]}>₹{pendingAmount.toFixed(2)}</Text>
                    </>
                  ) : advanceAmount > 0 ? (
                    <>
                      <Text style={styles.amountLabel}>Advance Payment:</Text>
                      <Text style={[styles.amountValue, { color: '#00D9FF' }]}>₹{advanceAmount.toFixed(2)}</Text>
                    </>
                  ) : (
                    <>
                      <Text style={styles.amountLabel}>Balance:</Text>
                      <Text style={[styles.amountValue, { color: '#51cf66' }]}>₹0.00</Text>
                    </>
                  )}
                </View>

                <View style={styles.switchRow}>
                  <Text style={styles.switchLabel}>Active Member</Text>
                  <Switch
                    value={formData.is_active}
                    onValueChange={(value) => setFormData({ ...formData, is_active: value })}
                    trackColor={{ false: 'rgba(255,255,255,0.2)', true: '#51cf66' }}
                    thumbColor="#FFFFFF"
                  />
                </View>

                <View style={styles.switchRow}>
                  <Text style={styles.switchLabel}>Steam Bath Access</Text>
                  <Switch
                    value={formData.steam_bath_enabled}
                    onValueChange={(value) => setFormData({ ...formData, steam_bath_enabled: value })}
                    trackColor={{ false: 'rgba(255,255,255,0.2)', true: '#00D9FF' }}
                    thumbColor="#FFFFFF"
                  />
                </View>
              </ScrollView>
            </KeyboardAvoidingView>
          </LinearGradient>
        </Modal>

        {/* Payment Modal */}
        <Modal visible={paymentModalVisible} animationType="slide" presentationStyle="pageSheet">
          <LinearGradient colors={['#0F0F23', '#1A1A2E', '#16213E']} style={styles.modalContainer}>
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
                  {selectedMember.pending_amount > 0 ? (
                    <Text style={[styles.paymentInfoDue, { color: '#ff6b6b' }]}>Pending: ₹{selectedMember.pending_amount}</Text>
                  ) : (
                    <Text style={[styles.paymentInfoDue, { color: '#51cf66' }]}>No pending dues</Text>
                  )}
                </View>
              )}

              <Text style={styles.inputLabel}>Amount</Text>
              <TextInput
                style={styles.input}
                value={paymentData.amount}
                onChangeText={(text) => setPaymentData({ ...paymentData, amount: text })}
                placeholder="Enter amount"
                placeholderTextColor="rgba(255,255,255,0.4)"
                keyboardType="numeric"
              />

              <Text style={styles.inputLabel}>Payment Mode</Text>
              <View style={styles.modeButtons}>
                <TouchableOpacity
                  style={[styles.modeBtn, paymentData.payment_mode === 'cash' && styles.modeBtnActive]}
                  onPress={() => setPaymentData({ ...paymentData, payment_mode: 'cash' })}
                >
                  <Ionicons name="cash" size={20} color={paymentData.payment_mode === 'cash' ? '#FFF' : 'rgba(255,255,255,0.6)'} />
                  <Text style={[styles.modeBtnText, paymentData.payment_mode === 'cash' && styles.modeBtnTextActive]}>Cash</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modeBtn, paymentData.payment_mode === 'online' && styles.modeBtnActive]}
                  onPress={() => setPaymentData({ ...paymentData, payment_mode: 'online' })}
                >
                  <Ionicons name="card" size={20} color={paymentData.payment_mode === 'online' ? '#FFF' : 'rgba(255,255,255,0.6)'} />
                  <Text style={[styles.modeBtnText, paymentData.payment_mode === 'online' && styles.modeBtnTextActive]}>Online</Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.inputLabel}>Notes (Optional)</Text>
              <TextInput
                style={[styles.input, { height: 80 }]}
                value={paymentData.notes}
                onChangeText={(text) => setPaymentData({ ...paymentData, notes: text })}
                placeholder="Add notes"
                placeholderTextColor="rgba(255,255,255,0.4)"
                multiline
              />
            </ScrollView>
          </LinearGradient>
        </Modal>

        {/* Payment History Modal */}
        <Modal visible={historyModalVisible} animationType="slide" presentationStyle="pageSheet">
          <LinearGradient colors={['#0F0F23', '#1A1A2E', '#16213E']} style={styles.modalContainer}>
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
                  <Text style={styles.historyTotal}>Total Paid: ₹{selectedMember.amount_paid}</Text>
                </View>
              )}

              {paymentHistory.length === 0 ? (
                <View style={styles.noHistory}>
                  <Ionicons name="receipt-outline" size={48} color="rgba(255,255,255,0.3)" />
                  <Text style={styles.noHistoryText}>No payment history</Text>
                </View>
              ) : (
                paymentHistory.map((payment) => (
                  <View key={payment.id} style={styles.historyItem}>
                    <View style={styles.historyLeft}>
                      <Ionicons
                        name={payment.payment_mode === 'cash' ? 'cash' : 'card'}
                        size={24}
                        color={payment.payment_mode === 'cash' ? '#51cf66' : '#00D9FF'}
                      />
                      <View style={styles.historyDetails}>
                        <Text style={styles.historyAmount}>₹{payment.amount}</Text>
                        <Text style={styles.historyDate}>
                          {format(new Date(payment.payment_date), 'dd MMM yyyy, hh:mm a')}
                        </Text>
                        {payment.notes && <Text style={styles.historyNotes}>{payment.notes}</Text>}
                      </View>
                    </View>
                    <View style={[styles.historyBadge, { backgroundColor: payment.payment_mode === 'cash' ? 'rgba(81,207,102,0.2)' : 'rgba(0,217,255,0.2)' }]}>
                      <Text style={[styles.historyBadgeText, { color: payment.payment_mode === 'cash' ? '#51cf66' : '#00D9FF' }]}>
                        {payment.payment_mode.toUpperCase()}
                      </Text>
                    </View>
                  </View>
                ))
              )}
            </ScrollView>
          </LinearGradient>
        </Modal>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { padding: 16, paddingBottom: 100 },
  memberCard: { marginBottom: 16, borderRadius: 20, overflow: 'hidden' },
  cardGradient: { padding: 16, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  memberHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  memberInfo: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  memberName: { fontSize: 18, fontWeight: '600', color: '#FFFFFF' },
  steamBadge: { backgroundColor: 'rgba(0,217,255,0.2)', padding: 4, borderRadius: 4 },
  inactiveBadge: { backgroundColor: 'rgba(134,142,150,0.3)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 },
  inactiveBadgeText: { fontSize: 10, color: '#868e96', fontWeight: '600' },
  memberId: { fontSize: 12, color: '#ffd43b', marginTop: 2 },
  memberPhone: { fontSize: 14, color: 'rgba(255,255,255,0.6)', marginTop: 2 },
  statusBadge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 },
  statusText: { fontSize: 11, fontWeight: '700', color: '#FFFFFF' },
  memberDetails: { borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)', paddingTop: 12 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  detailLabel: { fontSize: 14, color: 'rgba(255,255,255,0.6)' },
  detailValue: { fontSize: 14, color: '#FFFFFF', fontWeight: '500' },
  paymentRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)' },
  paymentItem: { alignItems: 'center', flex: 1 },
  paymentLabel: { fontSize: 12, color: 'rgba(255,255,255,0.6)' },
  paymentValue: { fontSize: 18, fontWeight: '600', color: '#FFFFFF', marginTop: 4 },
  togglesRow: { flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 12, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)', marginTop: 12 },
  toggleItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  toggleLabel: { fontSize: 14, color: 'rgba(255,255,255,0.8)' },
  actionRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12, gap: 8 },
  actionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.1)', paddingVertical: 10, borderRadius: 10, gap: 4 },
  deleteBtn: { backgroundColor: 'rgba(255,107,107,0.15)' },
  actionBtnText: { fontSize: 12, fontWeight: '500' },
  emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingTop: 100 },
  emptyText: { fontSize: 18, color: '#FFFFFF', marginTop: 16 },
  emptySubText: { fontSize: 14, color: 'rgba(255,255,255,0.5)', marginTop: 8 },
  fab: { position: 'absolute', bottom: 24, right: 24, borderRadius: 30, overflow: 'hidden' },
  fabGradient: { width: 60, height: 60, justifyContent: 'center', alignItems: 'center' },
  modalContainer: { flex: 1 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.1)' },
  modalCancel: { fontSize: 17, color: '#00D9FF' },
  modalTitle: { fontSize: 17, fontWeight: '600', color: '#FFFFFF' },
  modalSave: { fontSize: 17, color: '#00D9FF', fontWeight: '600' },
  modalContent: { padding: 16 },
  inputLabel: { fontSize: 14, color: 'rgba(255,255,255,0.6)', marginBottom: 8, marginTop: 16 },
  input: { backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 12, padding: 16, fontSize: 16, color: '#FFFFFF', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  amountDisplay: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 12, padding: 16, marginTop: 16 },
  amountLabel: { fontSize: 16, color: 'rgba(255,255,255,0.8)' },
  amountValue: { fontSize: 22, fontWeight: 'bold' },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 12, padding: 16, marginTop: 16 },
  switchLabel: { fontSize: 16, color: 'rgba(255,255,255,0.8)' },
  paymentInfo: { backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 12, padding: 16, marginBottom: 16 },
  paymentInfoName: { fontSize: 18, fontWeight: '600', color: '#FFFFFF' },
  paymentInfoDue: { fontSize: 14, marginTop: 4 },
  modeButtons: { flexDirection: 'row', gap: 12 },
  modeBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.1)', padding: 16, borderRadius: 12, gap: 8 },
  modeBtnActive: { backgroundColor: '#667eea' },
  modeBtnText: { fontSize: 16, color: 'rgba(255,255,255,0.6)' },
  modeBtnTextActive: { color: '#FFFFFF' },
  historyHeader: { backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 12, padding: 16, marginBottom: 16 },
  historyName: { fontSize: 18, fontWeight: '600', color: '#FFFFFF' },
  historyTotal: { fontSize: 14, color: '#51cf66', marginTop: 4 },
  noHistory: { alignItems: 'center', paddingTop: 60 },
  noHistoryText: { fontSize: 16, color: 'rgba(255,255,255,0.5)', marginTop: 12 },
  historyItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 12, padding: 16, marginBottom: 8 },
  historyLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  historyDetails: { flex: 1 },
  historyAmount: { fontSize: 18, fontWeight: '600', color: '#FFFFFF' },
  historyDate: { fontSize: 12, color: 'rgba(255,255,255,0.5)', marginTop: 2 },
  historyNotes: { fontSize: 12, color: 'rgba(255,255,255,0.7)', marginTop: 4 },
  historyBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  historyBadgeText: { fontSize: 10, fontWeight: '600' },
});
