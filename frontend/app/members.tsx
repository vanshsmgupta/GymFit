import React, { useState, useCallback, useEffect } from 'react';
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
  Linking,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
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
  country_code: string;
  joining_date: string;
  subscription_months: number;
  plan_start_date: string;
  plan_end_date: string;
  total_amount: number;
  amount_paid: number;
  outstanding_balance: number;
  advance_amount: number;
  is_active: boolean;
  steam_bath_enabled: boolean;
  profile_photo: string | null;
  status: string;
  whatsapp_link_due: string | null;
  whatsapp_link_expiry: string | null;
}

interface Payment {
  id: string;
  amount: number;
  payment_method: string;
  payment_date: string;
}

export default function Members() {
  const params = useLocalSearchParams<{ filter?: string }>();
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [paymentModalVisible, setPaymentModalVisible] = useState(false);
  const [historyModalVisible, setHistoryModalVisible] = useState(false);
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [paymentHistory, setPaymentHistory] = useState<Payment[]>([]);
  const [activeFilter, setActiveFilter] = useState<string>('all');
  
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    country_code: '91',
    joining_date: format(new Date(), 'yyyy-MM-dd'),
    subscription_months: '1',
    total_amount: '',
    amount_paid: '',
    is_active: true,
    steam_bath_enabled: false,
    profile_photo: null as string | null,
  });

  const [paymentData, setPaymentData] = useState({
    amount: '',
    payment_method: 'cash',
    notes: '',
  });

  useEffect(() => {
    if (params.filter) {
      setActiveFilter(params.filter);
    }
  }, [params.filter]);

  const fetchMembers = async () => {
    try {
      let url = `${BACKEND_URL}/api/members`;
      const queryParams = [];
      
      if (activeFilter === 'active') queryParams.push('status=active');
      else if (activeFilter === 'inactive') queryParams.push('status=inactive');
      else if (activeFilter === 'expiring') queryParams.push('status=expiring');
      else if (activeFilter === 'expired') queryParams.push('status=expired');
      else if (activeFilter === 'dues') queryParams.push('has_dues=true');
      
      if (queryParams.length > 0) url += '?' + queryParams.join('&');
      
      const response = await axios.get(url);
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
    }, [activeFilter])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchMembers();
  };

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Please grant camera roll permissions');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
      base64: true,
    });

    if (!result.canceled && result.assets[0].base64) {
      setFormData({ ...formData, profile_photo: `data:image/jpeg;base64,${result.assets[0].base64}` });
    }
  };

  const takePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Please grant camera permissions');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
      base64: true,
    });

    if (!result.canceled && result.assets[0].base64) {
      setFormData({ ...formData, profile_photo: `data:image/jpeg;base64,${result.assets[0].base64}` });
    }
  };

  const openAddModal = () => {
    setEditingMember(null);
    setFormData({
      name: '',
      phone: '',
      country_code: '91',
      joining_date: format(new Date(), 'yyyy-MM-dd'),
      subscription_months: '1',
      total_amount: '',
      amount_paid: '',
      is_active: true,
      steam_bath_enabled: false,
      profile_photo: null,
    });
    setModalVisible(true);
  };

  const openEditModal = (member: Member) => {
    setEditingMember(member);
    setFormData({
      name: member.name,
      phone: member.phone,
      country_code: member.country_code || '91',
      joining_date: member.joining_date.split('T')[0],
      subscription_months: member.subscription_months.toString(),
      total_amount: member.total_amount.toString(),
      amount_paid: member.amount_paid.toString(),
      is_active: member.is_active,
      steam_bath_enabled: member.steam_bath_enabled,
      profile_photo: member.profile_photo,
    });
    setModalVisible(true);
  };

  const openPaymentModal = (member: Member) => {
    setSelectedMember(member);
    setPaymentData({ amount: '', payment_method: 'cash', notes: '' });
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

  const handleCall = (phone: string) => {
    Linking.openURL(`tel:${phone}`);
  };

  const handleWhatsApp = (link: string | null) => {
    if (link) {
      Linking.openURL(link);
    } else {
      Alert.alert('Info', 'WhatsApp link not available');
    }
  };

  const handleSave = async () => {
    if (!formData.name || !formData.phone) {
      Alert.alert('Error', 'Please fill in required fields');
      return;
    }

    try {
      const joiningDate = new Date(formData.joining_date).toISOString();
      const payload = {
        name: formData.name,
        phone: formData.phone,
        country_code: formData.country_code,
        joining_date: joiningDate,
        subscription_months: parseInt(formData.subscription_months) || 1,
        plan_start_date: editingMember ? editingMember.plan_start_date : joiningDate,
        total_amount: parseFloat(formData.total_amount) || 0,
        amount_paid: parseFloat(formData.amount_paid) || 0,
        is_active: formData.is_active,
        steam_bath_enabled: formData.steam_bath_enabled,
        profile_photo: formData.profile_photo,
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
        payment_method: paymentData.payment_method,
        payment_date: new Date().toISOString(),
        notes: paymentData.notes || null,
      });

      setPaymentModalVisible(false);
      fetchMembers();
      Alert.alert('Success', 'Payment recorded');
    } catch (error) {
      Alert.alert('Error', 'Failed to record payment');
    }
  };

  const handleDelete = (member: Member) => {
    Alert.alert('Delete Member', `Delete ${member.name}?`, [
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
    ]);
  };

  const toggleActive = async (member: Member) => {
    try {
      await axios.patch(`${BACKEND_URL}/api/members/${member.id}/toggle-active`);
      fetchMembers();
    } catch (error) {
      Alert.alert('Error', 'Failed to update status');
    }
  };

  const getStatusStyle = (status: string) => {
    switch (status) {
      case 'active': return { bg: COLORS.success + '20', text: COLORS.success };
      case 'expiring': return { bg: COLORS.warning + '20', text: COLORS.warning };
      case 'expired': return { bg: COLORS.error + '20', text: COLORS.error };
      case 'inactive': return { bg: COLORS.textSecondary + '20', text: COLORS.textSecondary };
      default: return { bg: COLORS.primary + '20', text: COLORS.primary };
    }
  };

  const totalAmount = parseFloat(formData.total_amount || '0');
  const amountPaid = parseFloat(formData.amount_paid || '0');
  const balance = totalAmount - amountPaid;

  const renderMember = ({ item }: { item: Member }) => {
    const statusStyle = getStatusStyle(item.status);

    return (
      <View style={styles.memberCard}>
        <View style={styles.memberHeader}>
          <View style={styles.memberLeft}>
            {item.profile_photo ? (
              <Image source={{ uri: item.profile_photo }} style={styles.avatar} />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Ionicons name="person" size={24} color={COLORS.textSecondary} />
              </View>
            )}
            <View style={styles.memberInfo}>
              <Text style={styles.memberName}>{item.name}</Text>
              <Text style={styles.memberId}>{item.member_id}</Text>
              <Text style={styles.memberPhone}>{item.phone}</Text>
            </View>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: statusStyle.bg }]}>
            <Text style={[styles.statusText, { color: statusStyle.text }]}>
              {item.status.toUpperCase()}
            </Text>
          </View>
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

        <View style={styles.paymentSection}>
          <View style={styles.paymentItem}>
            <Text style={styles.paymentLabel}>Total</Text>
            <Text style={styles.paymentValue}>₹{item.total_amount}</Text>
          </View>
          <View style={styles.paymentItem}>
            <Text style={styles.paymentLabel}>Paid</Text>
            <Text style={[styles.paymentValue, { color: COLORS.success }]}>₹{item.amount_paid}</Text>
          </View>
          {item.outstanding_balance > 0 ? (
            <View style={styles.paymentItem}>
              <Text style={styles.paymentLabel}>Due</Text>
              <Text style={[styles.paymentValue, { color: COLORS.error }]}>₹{item.outstanding_balance}</Text>
            </View>
          ) : item.advance_amount > 0 ? (
            <View style={styles.paymentItem}>
              <Text style={styles.paymentLabel}>Advance</Text>
              <Text style={[styles.paymentValue, { color: COLORS.accent }]}>₹{item.advance_amount}</Text>
            </View>
          ) : (
            <View style={styles.paymentItem}>
              <Text style={styles.paymentLabel}>Due</Text>
              <Text style={[styles.paymentValue, { color: COLORS.success }]}>₹0</Text>
            </View>
          )}
        </View>

        <View style={styles.toggleRow}>
          <View style={styles.toggleItem}>
            <Text style={styles.toggleLabel}>Active</Text>
            <Switch
              value={item.is_active}
              onValueChange={() => toggleActive(item)}
              trackColor={{ false: COLORS.darkBase, true: COLORS.success }}
              thumbColor={COLORS.text}
            />
          </View>
          <View style={styles.toggleItem}>
            <Text style={styles.toggleLabel}>Steam</Text>
            <Switch
              value={item.steam_bath_enabled}
              disabled
              trackColor={{ false: COLORS.darkBase, true: COLORS.accent }}
              thumbColor={COLORS.text}
            />
          </View>
        </View>

        <View style={styles.actionRow}>
          <TouchableOpacity style={styles.actionBtn} onPress={() => handleCall(item.phone)}>
            <Ionicons name="call" size={16} color={COLORS.success} />
            <Text style={[styles.actionBtnText, { color: COLORS.success }]}>Call</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionBtn, !item.whatsapp_link_due && styles.actionBtnDisabled]}
            onPress={() => handleWhatsApp(item.whatsapp_link_due)}
            disabled={!item.whatsapp_link_due}
          >
            <Ionicons name="logo-whatsapp" size={16} color={item.whatsapp_link_due ? '#25D366' : COLORS.textSecondary} />
            <Text style={[styles.actionBtnText, { color: item.whatsapp_link_due ? '#25D366' : COLORS.textSecondary }]}>Due</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionBtn, !item.whatsapp_link_expiry && styles.actionBtnDisabled]}
            onPress={() => handleWhatsApp(item.whatsapp_link_expiry)}
            disabled={!item.whatsapp_link_expiry}
          >
            <Ionicons name="logo-whatsapp" size={16} color={item.whatsapp_link_expiry ? '#25D366' : COLORS.textSecondary} />
            <Text style={[styles.actionBtnText, { color: item.whatsapp_link_expiry ? '#25D366' : COLORS.textSecondary }]}>Expiry</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.actionRow}>
          <TouchableOpacity style={styles.actionBtn} onPress={() => openEditModal(item)}>
            <Ionicons name="pencil" size={16} color={COLORS.warning} />
            <Text style={[styles.actionBtnText, { color: COLORS.warning }]}>Edit</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionBtn} onPress={() => openPaymentModal(item)}>
            <Ionicons name="cash" size={16} color={COLORS.accent} />
            <Text style={[styles.actionBtnText, { color: COLORS.accent }]}>Pay</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionBtn} onPress={() => openPaymentHistory(item)}>
            <Ionicons name="time" size={16} color={COLORS.primary} />
            <Text style={[styles.actionBtnText, { color: COLORS.primary }]}>History</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.actionBtn, { backgroundColor: COLORS.error + '15' }]} onPress={() => handleDelete(item)}>
            <Ionicons name="trash" size={16} color={COLORS.error} />
            <Text style={[styles.actionBtnText, { color: COLORS.error }]}>Delete</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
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
        {/* Filter Chips */}
        <View style={styles.filterContainer}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {['all', 'active', 'inactive', 'expiring', 'expired', 'dues'].map((filter) => (
              <TouchableOpacity
                key={filter}
                style={[styles.filterChip, activeFilter === filter && styles.filterChipActive]}
                onPress={() => setActiveFilter(filter)}
              >
                <Text style={[styles.filterChipText, activeFilter === filter && styles.filterChipTextActive]}>
                  {filter.charAt(0).toUpperCase() + filter.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        <FlatList
          data={members}
          renderItem={renderMember}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.accent} />}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="people-outline" size={64} color={COLORS.textSecondary} />
              <Text style={styles.emptyText}>No members found</Text>
            </View>
          }
        />

        <TouchableOpacity style={styles.fab} onPress={openAddModal}>
          <Ionicons name="add" size={28} color={COLORS.text} />
        </TouchableOpacity>

        {/* Add/Edit Member Modal */}
        <Modal visible={modalVisible} animationType="slide" presentationStyle="pageSheet">
          <LinearGradient colors={[COLORS.background, COLORS.darkBase]} style={styles.modalContainer}>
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
                {/* Profile Photo */}
                <View style={styles.photoSection}>
                  <TouchableOpacity style={styles.photoContainer} onPress={pickImage}>
                    {formData.profile_photo ? (
                      <Image source={{ uri: formData.profile_photo }} style={styles.photoPreview} />
                    ) : (
                      <View style={styles.photoPlaceholder}>
                        <Ionicons name="camera" size={32} color={COLORS.textSecondary} />
                      </View>
                    )}
                  </TouchableOpacity>
                  <View style={styles.photoButtons}>
                    <TouchableOpacity style={styles.photoBtn} onPress={pickImage}>
                      <Ionicons name="images" size={18} color={COLORS.accent} />
                      <Text style={styles.photoBtnText}>Gallery</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.photoBtn} onPress={takePhoto}>
                      <Ionicons name="camera" size={18} color={COLORS.accent} />
                      <Text style={styles.photoBtnText}>Camera</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <Text style={styles.inputLabel}>Name *</Text>
                <TextInput
                  style={styles.input}
                  value={formData.name}
                  onChangeText={(text) => setFormData({ ...formData, name: text })}
                  placeholder="Enter name"
                  placeholderTextColor={COLORS.textSecondary}
                />

                <Text style={styles.inputLabel}>Phone *</Text>
                <View style={styles.phoneRow}>
                  <TextInput
                    style={[styles.input, { width: 70 }]}
                    value={formData.country_code}
                    onChangeText={(text) => setFormData({ ...formData, country_code: text })}
                    placeholder="91"
                    placeholderTextColor={COLORS.textSecondary}
                    keyboardType="numeric"
                  />
                  <TextInput
                    style={[styles.input, { flex: 1 }]}
                    value={formData.phone}
                    onChangeText={(text) => setFormData({ ...formData, phone: text })}
                    placeholder="Phone number"
                    placeholderTextColor={COLORS.textSecondary}
                    keyboardType="phone-pad"
                  />
                </View>

                <Text style={styles.inputLabel}>Joining Date</Text>
                <TextInput
                  style={styles.input}
                  value={formData.joining_date}
                  onChangeText={(text) => setFormData({ ...formData, joining_date: text })}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={COLORS.textSecondary}
                />

                <Text style={styles.inputLabel}>Subscription Months</Text>
                <TextInput
                  style={styles.input}
                  value={formData.subscription_months}
                  onChangeText={(text) => setFormData({ ...formData, subscription_months: text })}
                  placeholder="Number of months"
                  placeholderTextColor={COLORS.textSecondary}
                  keyboardType="numeric"
                />

                <Text style={styles.inputLabel}>Total Amount</Text>
                <TextInput
                  style={styles.input}
                  value={formData.total_amount}
                  onChangeText={(text) => setFormData({ ...formData, total_amount: text })}
                  placeholder="Plan amount"
                  placeholderTextColor={COLORS.textSecondary}
                  keyboardType="numeric"
                />

                <Text style={styles.inputLabel}>Amount Paid</Text>
                <TextInput
                  style={styles.input}
                  value={formData.amount_paid}
                  onChangeText={(text) => setFormData({ ...formData, amount_paid: text })}
                  placeholder="Amount received"
                  placeholderTextColor={COLORS.textSecondary}
                  keyboardType="numeric"
                />

                <View style={styles.balanceDisplay}>
                  {balance > 0 ? (
                    <>
                      <Text style={styles.balanceLabel}>Outstanding Due:</Text>
                      <Text style={[styles.balanceValue, { color: COLORS.error }]}>₹{balance.toFixed(0)}</Text>
                    </>
                  ) : balance < 0 ? (
                    <>
                      <Text style={styles.balanceLabel}>Advance Payment:</Text>
                      <Text style={[styles.balanceValue, { color: COLORS.accent }]}>₹{Math.abs(balance).toFixed(0)}</Text>
                    </>
                  ) : (
                    <>
                      <Text style={styles.balanceLabel}>Balance:</Text>
                      <Text style={[styles.balanceValue, { color: COLORS.success }]}>₹0</Text>
                    </>
                  )}
                </View>

                <View style={styles.switchRow}>
                  <Text style={styles.switchLabel}>Active Member</Text>
                  <Switch
                    value={formData.is_active}
                    onValueChange={(value) => setFormData({ ...formData, is_active: value })}
                    trackColor={{ false: COLORS.darkBase, true: COLORS.success }}
                    thumbColor={COLORS.text}
                  />
                </View>

                <View style={styles.switchRow}>
                  <Text style={styles.switchLabel}>Steam Bath Access</Text>
                  <Switch
                    value={formData.steam_bath_enabled}
                    onValueChange={(value) => setFormData({ ...formData, steam_bath_enabled: value })}
                    trackColor={{ false: COLORS.darkBase, true: COLORS.accent }}
                    thumbColor={COLORS.text}
                  />
                </View>
              </ScrollView>
            </KeyboardAvoidingView>
          </LinearGradient>
        </Modal>

        {/* Payment Modal */}
        <Modal visible={paymentModalVisible} animationType="slide" presentationStyle="pageSheet">
          <LinearGradient colors={[COLORS.background, COLORS.darkBase]} style={styles.modalContainer}>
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
                  <Text style={[styles.paymentInfoDue, { color: selectedMember.outstanding_balance > 0 ? COLORS.error : COLORS.success }]}>
                    {selectedMember.outstanding_balance > 0 ? `Due: ₹${selectedMember.outstanding_balance}` : 'No dues'}
                  </Text>
                </View>
              )}

              <Text style={styles.inputLabel}>Amount</Text>
              <TextInput
                style={styles.input}
                value={paymentData.amount}
                onChangeText={(text) => setPaymentData({ ...paymentData, amount: text })}
                placeholder="Enter amount"
                placeholderTextColor={COLORS.textSecondary}
                keyboardType="numeric"
              />

              <Text style={styles.inputLabel}>Payment Method</Text>
              <View style={styles.methodRow}>
                {['cash', 'online', 'upi', 'card'].map((method) => (
                  <TouchableOpacity
                    key={method}
                    style={[styles.methodBtn, paymentData.payment_method === method && styles.methodBtnActive]}
                    onPress={() => setPaymentData({ ...paymentData, payment_method: method })}
                  >
                    <Text style={[styles.methodBtnText, paymentData.payment_method === method && styles.methodBtnTextActive]}>
                      {method.toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.inputLabel}>Notes (Optional)</Text>
              <TextInput
                style={[styles.input, { height: 80 }]}
                value={paymentData.notes}
                onChangeText={(text) => setPaymentData({ ...paymentData, notes: text })}
                placeholder="Add notes"
                placeholderTextColor={COLORS.textSecondary}
                multiline
              />
            </ScrollView>
          </LinearGradient>
        </Modal>

        {/* Payment History Modal */}
        <Modal visible={historyModalVisible} animationType="slide" presentationStyle="pageSheet">
          <LinearGradient colors={[COLORS.background, COLORS.darkBase]} style={styles.modalContainer}>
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
                  <Ionicons name="receipt-outline" size={48} color={COLORS.textSecondary} />
                  <Text style={styles.noHistoryText}>No payment history</Text>
                </View>
              ) : (
                paymentHistory.map((payment) => (
                  <View key={payment.id} style={styles.historyItem}>
                    <View style={styles.historyLeft}>
                      <Ionicons name="cash" size={24} color={COLORS.success} />
                      <View style={styles.historyDetails}>
                        <Text style={styles.historyAmount}>₹{payment.amount}</Text>
                        <Text style={styles.historyDate}>
                          {format(new Date(payment.payment_date), 'dd MMM yyyy, hh:mm a')}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.historyBadge}>
                      <Text style={styles.historyBadgeText}>{payment.payment_method.toUpperCase()}</Text>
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
  filterContainer: { paddingHorizontal: 16, paddingVertical: 12 },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: COLORS.card,
    marginRight: 8,
    borderWidth: 1,
    borderColor: COLORS.primary + '30',
  },
  filterChipActive: { backgroundColor: COLORS.accent, borderColor: COLORS.accent },
  filterChipText: { fontSize: 14, color: COLORS.textSecondary },
  filterChipTextActive: { color: COLORS.darkBase, fontWeight: '600' },
  listContent: { padding: 16, paddingBottom: 100 },
  memberCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.primary + '20',
  },
  memberHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  memberLeft: { flexDirection: 'row', flex: 1 },
  avatar: { width: 50, height: 50, borderRadius: 25 },
  avatarPlaceholder: { width: 50, height: 50, borderRadius: 25, backgroundColor: COLORS.darkBase, justifyContent: 'center', alignItems: 'center' },
  memberInfo: { marginLeft: 12, flex: 1 },
  memberName: { fontSize: 16, fontWeight: '600', color: COLORS.text },
  memberId: { fontSize: 11, color: COLORS.accent, marginTop: 2 },
  memberPhone: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, alignSelf: 'flex-start' },
  statusText: { fontSize: 10, fontWeight: '700' },
  memberDetails: { borderTopWidth: 1, borderTopColor: COLORS.primary + '20', paddingTop: 12 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  detailLabel: { fontSize: 13, color: COLORS.textSecondary },
  detailValue: { fontSize: 13, color: COLORS.text, fontWeight: '500' },
  paymentSection: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: COLORS.primary + '20' },
  paymentItem: { alignItems: 'center', flex: 1 },
  paymentLabel: { fontSize: 11, color: COLORS.textSecondary },
  paymentValue: { fontSize: 16, fontWeight: '600', color: COLORS.text, marginTop: 4 },
  toggleRow: { flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 12, borderTopWidth: 1, borderTopColor: COLORS.primary + '20', marginTop: 12 },
  toggleItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  toggleLabel: { fontSize: 13, color: COLORS.textSecondary },
  actionRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10, gap: 8 },
  actionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.darkBase, paddingVertical: 10, borderRadius: 10, gap: 4 },
  actionBtnDisabled: { opacity: 0.5 },
  actionBtnText: { fontSize: 11, fontWeight: '500' },
  emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingTop: 100 },
  emptyText: { fontSize: 16, color: COLORS.textSecondary, marginTop: 16 },
  fab: { position: 'absolute', bottom: 24, right: 24, width: 56, height: 56, borderRadius: 28, backgroundColor: COLORS.accent, justifyContent: 'center', alignItems: 'center', elevation: 4 },
  modalContainer: { flex: 1 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: COLORS.primary + '20' },
  modalCancel: { fontSize: 16, color: COLORS.accent },
  modalTitle: { fontSize: 17, fontWeight: '600', color: COLORS.text },
  modalSave: { fontSize: 16, color: COLORS.accent, fontWeight: '600' },
  modalContent: { padding: 16 },
  photoSection: { alignItems: 'center', marginBottom: 20 },
  photoContainer: { marginBottom: 12 },
  photoPreview: { width: 100, height: 100, borderRadius: 50 },
  photoPlaceholder: { width: 100, height: 100, borderRadius: 50, backgroundColor: COLORS.card, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: COLORS.primary + '30', borderStyle: 'dashed' },
  photoButtons: { flexDirection: 'row', gap: 12 },
  photoBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: COLORS.card, borderRadius: 20 },
  photoBtnText: { fontSize: 14, color: COLORS.accent },
  inputLabel: { fontSize: 13, color: COLORS.textSecondary, marginBottom: 8, marginTop: 16 },
  input: { backgroundColor: COLORS.card, borderRadius: 12, padding: 14, fontSize: 15, color: COLORS.text, borderWidth: 1, borderColor: COLORS.primary + '20' },
  phoneRow: { flexDirection: 'row', gap: 10 },
  balanceDisplay: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: COLORS.card, borderRadius: 12, padding: 16, marginTop: 16 },
  balanceLabel: { fontSize: 15, color: COLORS.textSecondary },
  balanceValue: { fontSize: 20, fontWeight: 'bold' },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: COLORS.card, borderRadius: 12, padding: 14, marginTop: 16 },
  switchLabel: { fontSize: 15, color: COLORS.text },
  paymentInfo: { backgroundColor: COLORS.card, borderRadius: 12, padding: 16, marginBottom: 16 },
  paymentInfoName: { fontSize: 18, fontWeight: '600', color: COLORS.text },
  paymentInfoDue: { fontSize: 14, marginTop: 4 },
  methodRow: { flexDirection: 'row', gap: 8 },
  methodBtn: { flex: 1, paddingVertical: 12, borderRadius: 10, backgroundColor: COLORS.card, alignItems: 'center' },
  methodBtnActive: { backgroundColor: COLORS.accent },
  methodBtnText: { fontSize: 12, color: COLORS.textSecondary, fontWeight: '500' },
  methodBtnTextActive: { color: COLORS.darkBase },
  historyHeader: { backgroundColor: COLORS.card, borderRadius: 12, padding: 16, marginBottom: 16 },
  historyName: { fontSize: 18, fontWeight: '600', color: COLORS.text },
  historyTotal: { fontSize: 14, color: COLORS.success, marginTop: 4 },
  noHistory: { alignItems: 'center', paddingTop: 60 },
  noHistoryText: { fontSize: 16, color: COLORS.textSecondary, marginTop: 12 },
  historyItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: COLORS.card, borderRadius: 12, padding: 16, marginBottom: 8 },
  historyLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  historyDetails: { flex: 1 },
  historyAmount: { fontSize: 17, fontWeight: '600', color: COLORS.text },
  historyDate: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  historyBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6, backgroundColor: COLORS.primary + '20' },
  historyBadgeText: { fontSize: 10, fontWeight: '600', color: COLORS.primary },
});
