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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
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

interface InventoryItem {
  id: string;
  product_name: string;
  category: string;
  stock_quantity: number;
  cost_price: number;
  selling_price: number;
  cover_price: number;
}

interface CustomerSuggestion {
  id: string;
  name: string;
  phone: string;
}

export default function InventoryScreen() {
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [sellModalVisible, setSellModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);
  const [customerSuggestions, setCustomerSuggestions] = useState<CustomerSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  
  const [formData, setFormData] = useState({
    product_name: '',
    category: '',
    stock_quantity: '',
    cost_price: '',
    selling_price: '',
    cover_price: '',
  });
  const [saleData, setSaleData] = useState({
    quantity: '1',
    customer_name: '',
    customer_id: '',
  });

  const fetchInventory = async () => {
    try {
      const response = await axios.get(`${BACKEND_URL}/api/inventory`);
      setInventory(response.data);
    } catch (error) {
      console.error('Error fetching inventory:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const fetchCustomerSuggestions = async (query: string) => {
    try {
      const response = await axios.get(`${BACKEND_URL}/api/customers/suggestions?query=${query}`);
      setCustomerSuggestions(response.data);
      setShowSuggestions(response.data.length > 0);
    } catch (error) {
      console.error('Error fetching suggestions:', error);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchInventory();
    }, [])
  );

  useEffect(() => {
    if (saleData.customer_name.length >= 2) {
      const timeout = setTimeout(() => {
        fetchCustomerSuggestions(saleData.customer_name);
      }, 300);
      return () => clearTimeout(timeout);
    } else {
      setCustomerSuggestions([]);
      setShowSuggestions(false);
    }
  }, [saleData.customer_name]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchInventory();
  };

  const openAddModal = () => {
    setEditingItem(null);
    setFormData({
      product_name: '',
      category: '',
      stock_quantity: '',
      cost_price: '',
      selling_price: '',
      cover_price: '',
    });
    setModalVisible(true);
  };

  const openEditModal = (item: InventoryItem) => {
    setEditingItem(item);
    setFormData({
      product_name: item.product_name,
      category: item.category,
      stock_quantity: item.stock_quantity.toString(),
      cost_price: item.cost_price.toString(),
      selling_price: item.selling_price.toString(),
      cover_price: item.cover_price.toString(),
    });
    setModalVisible(true);
  };

  const openSellModal = (item: InventoryItem) => {
    setSelectedItem(item);
    setSaleData({ quantity: '1', customer_name: '', customer_id: '' });
    setCustomerSuggestions([]);
    setShowSuggestions(false);
    setSellModalVisible(true);
  };

  const selectCustomer = (customer: CustomerSuggestion) => {
    setSaleData({ 
      ...saleData, 
      customer_name: customer.name, 
      customer_id: customer.id 
    });
    setShowSuggestions(false);
  };

  const handleSave = async () => {
    if (!formData.product_name || !formData.category) {
      Alert.alert('Error', 'Please fill in required fields');
      return;
    }

    try {
      const payload = {
        product_name: formData.product_name,
        category: formData.category,
        stock_quantity: parseInt(formData.stock_quantity) || 0,
        cost_price: parseFloat(formData.cost_price) || 0,
        selling_price: parseFloat(formData.selling_price) || 0,
        cover_price: parseFloat(formData.cover_price) || 0,
      };

      if (editingItem) {
        await axios.put(`${BACKEND_URL}/api/inventory/${editingItem.id}`, payload);
      } else {
        await axios.post(`${BACKEND_URL}/api/inventory`, payload);
      }

      setModalVisible(false);
      fetchInventory();
    } catch (error) {
      Alert.alert('Error', 'Failed to save item');
    }
  };

  const handleSell = async () => {
    if (!selectedItem) return;

    const qty = parseInt(saleData.quantity) || 0;
    if (qty <= 0) {
      Alert.alert('Error', 'Please enter valid quantity');
      return;
    }

    if (qty > selectedItem.stock_quantity) {
      Alert.alert('Error', 'Insufficient stock');
      return;
    }

    try {
      await axios.post(`${BACKEND_URL}/api/sales`, {
        inventory_id: selectedItem.id,
        quantity: qty,
        customer_name: saleData.customer_name || null,
        customer_id: saleData.customer_id || null,
      });

      setSellModalVisible(false);
      fetchInventory();
      Alert.alert('Success', 'Sale recorded successfully');
    } catch (error) {
      Alert.alert('Error', 'Failed to record sale');
    }
  };

  const handleDelete = (item: InventoryItem) => {
    Alert.alert(
      'Delete Item',
      `Are you sure you want to delete ${item.product_name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await axios.delete(`${BACKEND_URL}/api/inventory/${item.id}`);
              fetchInventory();
            } catch (error) {
              Alert.alert('Error', 'Failed to delete item');
            }
          },
        },
      ]
    );
  };

  const getCategoryIcon = (category: string): keyof typeof Ionicons.glyphMap => {
    const cat = category.toLowerCase();
    if (cat.includes('protein') || cat.includes('supplement')) return 'nutrition';
    if (cat.includes('shaker') || cat.includes('bottle')) return 'water';
    if (cat.includes('supporter') || cat.includes('gear')) return 'fitness';
    return 'cube';
  };

  const getStockColor = (qty: number) => {
    if (qty === 0) return COLORS.error;
    if (qty < 5) return COLORS.warning;
    return COLORS.success;
  };

  const profit = parseFloat(formData.selling_price || '0') - parseFloat(formData.cost_price || '0');
  const profitMargin = parseFloat(formData.cost_price || '0') > 0
    ? ((profit / parseFloat(formData.cost_price || '1')) * 100).toFixed(1)
    : '0';

  const renderItem = ({ item }: { item: InventoryItem }) => {
    const itemProfit = item.selling_price - item.cost_price;

    return (
      <View style={styles.itemCard}>
        <View style={styles.itemHeader}>
          <View style={[styles.itemIconContainer, { backgroundColor: COLORS.accent + '20' }]}>
            <Ionicons name={getCategoryIcon(item.category)} size={24} color={COLORS.accent} />
          </View>
          <View style={styles.itemInfo}>
            <Text style={styles.itemName}>{item.product_name}</Text>
            <Text style={styles.itemCategory}>{item.category}</Text>
          </View>
          <View style={[styles.stockBadge, { backgroundColor: getStockColor(item.stock_quantity) + '20' }]}>
            <Text style={[styles.stockText, { color: getStockColor(item.stock_quantity) }]}>
              {item.stock_quantity} in stock
            </Text>
          </View>
        </View>

        <View style={styles.priceRow}>
          <View style={styles.priceItem}>
            <Text style={styles.priceLabel}>Cost</Text>
            <Text style={styles.priceValue}>₹{item.cost_price}</Text>
          </View>
          <View style={styles.priceItem}>
            <Text style={styles.priceLabel}>Selling</Text>
            <Text style={[styles.priceValue, { color: COLORS.success }]}>₹{item.selling_price}</Text>
          </View>
          <View style={styles.priceItem}>
            <Text style={styles.priceLabel}>MRP</Text>
            <Text style={styles.priceValue}>₹{item.cover_price}</Text>
          </View>
          <View style={styles.priceItem}>
            <Text style={styles.priceLabel}>Profit</Text>
            <Text style={[styles.priceValue, { color: itemProfit >= 0 ? COLORS.success : COLORS.error }]}>
              ₹{itemProfit.toFixed(0)}
            </Text>
          </View>
        </View>

        <View style={styles.itemActions}>
          <TouchableOpacity style={styles.itemActionBtn} onPress={() => openEditModal(item)}>
            <Ionicons name="pencil" size={18} color={COLORS.warning} />
            <Text style={[styles.itemActionText, { color: COLORS.warning }]}>Edit</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.itemActionBtn, item.stock_quantity === 0 && styles.actionBtnDisabled]}
            onPress={() => openSellModal(item)}
            disabled={item.stock_quantity === 0}
          >
            <Ionicons name="cart" size={18} color={item.stock_quantity > 0 ? COLORS.success : COLORS.textSecondary} />
            <Text style={[styles.itemActionText, { color: item.stock_quantity > 0 ? COLORS.success : COLORS.textSecondary }]}>Sell</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.itemActionBtn, { backgroundColor: COLORS.error + '15' }]} onPress={() => handleDelete(item)}>
            <Ionicons name="trash" size={18} color={COLORS.error} />
            <Text style={[styles.itemActionText, { color: COLORS.error }]}>Delete</Text>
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
        <FlatList
          data={inventory}
          renderItem={renderItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.accent} />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="cube-outline" size={64} color={COLORS.textSecondary} />
              <Text style={styles.emptyText}>No inventory items</Text>
              <Text style={styles.emptySubText}>Add products to track stock and sales</Text>
            </View>
          }
        />

        <TouchableOpacity style={styles.fab} onPress={openAddModal}>
          <Ionicons name="add" size={28} color={COLORS.text} />
        </TouchableOpacity>

        {/* Add/Edit Modal */}
        <Modal visible={modalVisible} animationType="slide" presentationStyle="pageSheet">
          <LinearGradient colors={[COLORS.background, COLORS.darkBase]} style={styles.modalContainer}>
            <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
              <View style={styles.modalHeader}>
                <TouchableOpacity onPress={() => setModalVisible(false)}>
                  <Text style={styles.modalCancel}>Cancel</Text>
                </TouchableOpacity>
                <Text style={styles.modalTitle}>{editingItem ? 'Edit Item' : 'Add Item'}</Text>
                <TouchableOpacity onPress={handleSave}>
                  <Text style={styles.modalSave}>Save</Text>
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.modalContent} keyboardShouldPersistTaps="handled">
                <Text style={styles.inputLabel}>Product Name *</Text>
                <TextInput
                  style={styles.input}
                  value={formData.product_name}
                  onChangeText={(text) => setFormData({ ...formData, product_name: text })}
                  placeholder="e.g., Whey Protein 1kg"
                  placeholderTextColor={COLORS.textSecondary}
                />

                <Text style={styles.inputLabel}>Category *</Text>
                <TextInput
                  style={styles.input}
                  value={formData.category}
                  onChangeText={(text) => setFormData({ ...formData, category: text })}
                  placeholder="e.g., Protein, Shaker, Supporter"
                  placeholderTextColor={COLORS.textSecondary}
                />

                <Text style={styles.inputLabel}>Stock Quantity</Text>
                <TextInput
                  style={styles.input}
                  value={formData.stock_quantity}
                  onChangeText={(text) => setFormData({ ...formData, stock_quantity: text })}
                  placeholder="0"
                  placeholderTextColor={COLORS.textSecondary}
                  keyboardType="numeric"
                />

                <Text style={styles.inputLabel}>Cost Price (Buying)</Text>
                <TextInput
                  style={styles.input}
                  value={formData.cost_price}
                  onChangeText={(text) => setFormData({ ...formData, cost_price: text })}
                  placeholder="0"
                  placeholderTextColor={COLORS.textSecondary}
                  keyboardType="numeric"
                />

                <Text style={styles.inputLabel}>Selling Price</Text>
                <TextInput
                  style={styles.input}
                  value={formData.selling_price}
                  onChangeText={(text) => setFormData({ ...formData, selling_price: text })}
                  placeholder="0"
                  placeholderTextColor={COLORS.textSecondary}
                  keyboardType="numeric"
                />

                <Text style={styles.inputLabel}>Cover Price (MRP)</Text>
                <TextInput
                  style={styles.input}
                  value={formData.cover_price}
                  onChangeText={(text) => setFormData({ ...formData, cover_price: text })}
                  placeholder="0"
                  placeholderTextColor={COLORS.textSecondary}
                  keyboardType="numeric"
                />

                <View style={styles.profitPreview}>
                  <View style={styles.profitItem}>
                    <Text style={styles.profitLabel}>Profit per unit</Text>
                    <Text style={[styles.profitValue, { color: profit >= 0 ? COLORS.success : COLORS.error }]}>
                      ₹{profit.toFixed(0)}
                    </Text>
                  </View>
                  <View style={styles.profitItem}>
                    <Text style={styles.profitLabel}>Margin</Text>
                    <Text style={[styles.profitValue, { color: profit >= 0 ? COLORS.success : COLORS.error }]}>
                      {profitMargin}%
                    </Text>
                  </View>
                </View>
              </ScrollView>
            </KeyboardAvoidingView>
          </LinearGradient>
        </Modal>

        {/* Sell Modal */}
        <Modal visible={sellModalVisible} animationType="slide" presentationStyle="pageSheet">
          <LinearGradient colors={[COLORS.background, COLORS.darkBase]} style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setSellModalVisible(false)}>
                <Text style={styles.modalCancel}>Cancel</Text>
              </TouchableOpacity>
              <Text style={styles.modalTitle}>Record Sale</Text>
              <TouchableOpacity onPress={handleSell}>
                <Text style={styles.modalSave}>Sell</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalContent} keyboardShouldPersistTaps="handled">
              {selectedItem && (
                <View style={styles.sellItemInfo}>
                  <Text style={styles.sellItemName}>{selectedItem.product_name}</Text>
                  <Text style={styles.sellItemStock}>Available: {selectedItem.stock_quantity}</Text>
                  <Text style={styles.sellItemPrice}>Price: ₹{selectedItem.selling_price} each</Text>
                </View>
              )}

              <Text style={styles.inputLabel}>Quantity</Text>
              <TextInput
                style={styles.input}
                value={saleData.quantity}
                onChangeText={(text) => setSaleData({ ...saleData, quantity: text })}
                placeholder="1"
                placeholderTextColor={COLORS.textSecondary}
                keyboardType="numeric"
              />

              <Text style={styles.inputLabel}>Customer Name (Optional)</Text>
              <View style={styles.autocompleteContainer}>
                <TextInput
                  style={styles.input}
                  value={saleData.customer_name}
                  onChangeText={(text) => setSaleData({ ...saleData, customer_name: text, customer_id: '' })}
                  placeholder="Start typing to search members..."
                  placeholderTextColor={COLORS.textSecondary}
                />
                {showSuggestions && customerSuggestions.length > 0 && (
                  <View style={styles.suggestionsContainer}>
                    {customerSuggestions.map((customer) => (
                      <TouchableOpacity
                        key={customer.id}
                        style={styles.suggestionItem}
                        onPress={() => selectCustomer(customer)}
                      >
                        <Ionicons name="person" size={16} color={COLORS.accent} />
                        <View style={styles.suggestionInfo}>
                          <Text style={styles.suggestionName}>{customer.name}</Text>
                          <Text style={styles.suggestionPhone}>{customer.phone}</Text>
                        </View>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>

              {selectedItem && (
                <View style={styles.saleSummary}>
                  <Text style={styles.saleSummaryLabel}>Total Amount</Text>
                  <Text style={styles.saleSummaryValue}>
                    ₹{(selectedItem.selling_price * (parseInt(saleData.quantity) || 0)).toFixed(0)}
                  </Text>
                </View>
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
  itemCard: { 
    backgroundColor: COLORS.card, 
    borderRadius: 16, 
    padding: 16, 
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.primary + '20',
  },
  itemHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  itemIconContainer: { 
    width: 48, 
    height: 48, 
    borderRadius: 24, 
    justifyContent: 'center', 
    alignItems: 'center' 
  },
  itemInfo: { flex: 1, marginLeft: 12 },
  itemName: { fontSize: 16, fontWeight: '600', color: COLORS.text },
  itemCategory: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
  stockBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  stockText: { fontSize: 11, fontWeight: '600' },
  priceRow: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    paddingVertical: 12, 
    borderTopWidth: 1, 
    borderTopColor: COLORS.primary + '20',
  },
  priceItem: { alignItems: 'center', flex: 1 },
  priceLabel: { fontSize: 11, color: COLORS.textSecondary },
  priceValue: { fontSize: 14, fontWeight: '600', color: COLORS.text, marginTop: 4 },
  itemActions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  itemActionBtn: { 
    flex: 1, 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'center', 
    backgroundColor: COLORS.darkBase, 
    paddingVertical: 10, 
    borderRadius: 10, 
    gap: 4 
  },
  actionBtnDisabled: { opacity: 0.5 },
  itemActionText: { fontSize: 12, fontWeight: '500' },
  emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingTop: 100 },
  emptyText: { fontSize: 18, color: COLORS.text, marginTop: 16 },
  emptySubText: { fontSize: 14, color: COLORS.textSecondary, marginTop: 8 },
  fab: { 
    position: 'absolute', 
    bottom: 24, 
    right: 24, 
    width: 56, 
    height: 56, 
    borderRadius: 28, 
    backgroundColor: COLORS.accent, 
    justifyContent: 'center', 
    alignItems: 'center', 
    elevation: 4 
  },
  modalContainer: { flex: 1 },
  modalHeader: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    padding: 16, 
    borderBottomWidth: 1, 
    borderBottomColor: COLORS.primary + '20',
  },
  modalCancel: { fontSize: 16, color: COLORS.accent },
  modalTitle: { fontSize: 17, fontWeight: '600', color: COLORS.text },
  modalSave: { fontSize: 16, color: COLORS.accent, fontWeight: '600' },
  modalContent: { padding: 16 },
  inputLabel: { fontSize: 13, color: COLORS.textSecondary, marginBottom: 8, marginTop: 16 },
  input: { 
    backgroundColor: COLORS.card, 
    borderRadius: 12, 
    padding: 14, 
    fontSize: 15, 
    color: COLORS.text,
    borderWidth: 1,
    borderColor: COLORS.primary + '20',
  },
  profitPreview: { 
    flexDirection: 'row', 
    backgroundColor: COLORS.card, 
    borderRadius: 12, 
    padding: 16, 
    marginTop: 24, 
    justifyContent: 'space-around',
    borderWidth: 1,
    borderColor: COLORS.primary + '20',
  },
  profitItem: { alignItems: 'center' },
  profitLabel: { fontSize: 12, color: COLORS.textSecondary },
  profitValue: { fontSize: 20, fontWeight: 'bold', marginTop: 4 },
  sellItemInfo: { 
    backgroundColor: COLORS.card, 
    borderRadius: 12, 
    padding: 16, 
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.primary + '20',
  },
  sellItemName: { fontSize: 18, fontWeight: '600', color: COLORS.text },
  sellItemStock: { fontSize: 14, color: COLORS.textSecondary, marginTop: 4 },
  sellItemPrice: { fontSize: 14, color: COLORS.success, marginTop: 4 },
  autocompleteContainer: { position: 'relative' },
  suggestionsContainer: {
    backgroundColor: COLORS.darkBase,
    borderRadius: 12,
    marginTop: 8,
    borderWidth: 1,
    borderColor: COLORS.primary + '30',
    overflow: 'hidden',
  },
  suggestionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.primary + '20',
    gap: 10,
  },
  suggestionInfo: { flex: 1 },
  suggestionName: { fontSize: 14, fontWeight: '500', color: COLORS.text },
  suggestionPhone: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  saleSummary: { 
    backgroundColor: COLORS.card, 
    borderRadius: 12, 
    padding: 16, 
    marginTop: 24, 
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.primary + '20',
  },
  saleSummaryLabel: { fontSize: 14, color: COLORS.textSecondary },
  saleSummaryValue: { fontSize: 32, fontWeight: 'bold', color: COLORS.success, marginTop: 8 },
});
