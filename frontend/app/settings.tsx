import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Switch,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import axios from 'axios';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface NotificationSettings {
  reminder_10_days: boolean;
  reminder_5_days: boolean;
  reminder_3_days: boolean;
  firebase_server_key: string | null;
}

export default function Settings() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState<NotificationSettings>({
    reminder_10_days: true,
    reminder_5_days: true,
    reminder_3_days: true,
    firebase_server_key: null,
  });
  const [showApiKey, setShowApiKey] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const response = await axios.get(`${BACKEND_URL}/api/settings`);
      setSettings(response.data);
    } catch (error) {
      console.error('Error fetching settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await axios.post(`${BACKEND_URL}/api/settings`, settings);
      Alert.alert('Success', 'Settings saved successfully!');
    } catch (error) {
      Alert.alert('Error', 'Failed to save settings');
    } finally {
      setSaving(false);
    }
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
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Settings</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Ionicons name="notifications" size={20} color="#00D9FF" />
              <Text style={styles.sectionTitle}>Push Notifications</Text>
            </View>
            <Text style={styles.sectionDescription}>
              Configure automatic reminders before membership expires.
            </Text>

            <View style={styles.settingCard}>
              <View style={styles.settingItem}>
                <View style={styles.settingInfo}>
                  <LinearGradient colors={['#667eea', '#764ba2']} style={styles.settingIcon}>
                    <Ionicons name="time" size={18} color="#FFFFFF" />
                  </LinearGradient>
                  <View style={styles.settingTextContainer}>
                    <Text style={styles.settingTitle}>10 Days Before</Text>
                    <Text style={styles.settingSubtitle}>First reminder</Text>
                  </View>
                </View>
                <Switch
                  value={settings.reminder_10_days}
                  onValueChange={(value) => setSettings({ ...settings, reminder_10_days: value })}
                  trackColor={{ false: 'rgba(255,255,255,0.2)', true: '#51cf66' }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={styles.settingDivider} />

              <View style={styles.settingItem}>
                <View style={styles.settingInfo}>
                  <LinearGradient colors={['#f093fb', '#f5576c']} style={styles.settingIcon}>
                    <Ionicons name="time" size={18} color="#FFFFFF" />
                  </LinearGradient>
                  <View style={styles.settingTextContainer}>
                    <Text style={styles.settingTitle}>5 Days Before</Text>
                    <Text style={styles.settingSubtitle}>Second reminder</Text>
                  </View>
                </View>
                <Switch
                  value={settings.reminder_5_days}
                  onValueChange={(value) => setSettings({ ...settings, reminder_5_days: value })}
                  trackColor={{ false: 'rgba(255,255,255,0.2)', true: '#51cf66' }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={styles.settingDivider} />

              <View style={styles.settingItem}>
                <View style={styles.settingInfo}>
                  <LinearGradient colors={['#fc4a1a', '#f7b733']} style={styles.settingIcon}>
                    <Ionicons name="alert" size={18} color="#FFFFFF" />
                  </LinearGradient>
                  <View style={styles.settingTextContainer}>
                    <Text style={styles.settingTitle}>3 Days Before</Text>
                    <Text style={styles.settingSubtitle}>Final urgent reminder</Text>
                  </View>
                </View>
                <Switch
                  value={settings.reminder_3_days}
                  onValueChange={(value) => setSettings({ ...settings, reminder_3_days: value })}
                  trackColor={{ false: 'rgba(255,255,255,0.2)', true: '#51cf66' }}
                  thumbColor="#FFFFFF"
                />
              </View>
            </View>
          </View>

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Ionicons name="key" size={20} color="#00D9FF" />
              <Text style={styles.sectionTitle}>Firebase Configuration</Text>
            </View>
            <Text style={styles.sectionDescription}>
              Add your Firebase Cloud Messaging server key to enable push notifications.
            </Text>

            <View style={styles.apiKeySection}>
              <View style={styles.apiKeyHeader}>
                <Text style={styles.apiKeyLabel}>FCM Server Key</Text>
                <TouchableOpacity onPress={() => setShowApiKey(!showApiKey)}>
                  <Ionicons name={showApiKey ? 'eye-off' : 'eye'} size={20} color="rgba(255,255,255,0.6)" />
                </TouchableOpacity>
              </View>
              <TextInput
                style={styles.apiKeyInput}
                value={settings.firebase_server_key || ''}
                onChangeText={(text) => setSettings({ ...settings, firebase_server_key: text || null })}
                placeholder="Enter your Firebase server key"
                placeholderTextColor="rgba(255,255,255,0.3)"
                secureTextEntry={!showApiKey}
                multiline
                numberOfLines={3}
              />
            </View>

            <View style={styles.infoCard}>
              <Ionicons name="information-circle" size={20} color="#00D9FF" />
              <Text style={styles.infoText}>
                To get your FCM server key:{"\n"}
                1. Go to Firebase Console{"\n"}
                2. Select your project{"\n"}
                3. Go to Project Settings {'>'} Cloud Messaging{"\n"}
                4. Copy the Server key
              </Text>
            </View>
          </View>

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Ionicons name="information-circle" size={20} color="#00D9FF" />
              <Text style={styles.sectionTitle}>About</Text>
            </View>
            <View style={styles.aboutCard}>
              <View style={styles.aboutItem}>
                <Text style={styles.aboutLabel}>App Version</Text>
                <Text style={styles.aboutValue}>2.0.0</Text>
              </View>
              <View style={styles.settingDivider} />
              <View style={styles.aboutItem}>
                <Text style={styles.aboutLabel}>Developer</Text>
                <Text style={styles.aboutValue}>Gym Admin</Text>
              </View>
            </View>
          </View>

          <TouchableOpacity onPress={handleSave} disabled={saving}>
            <LinearGradient
              colors={saving ? ['rgba(102,126,234,0.5)', 'rgba(118,75,162,0.5)'] : ['#667eea', '#764ba2']}
              style={styles.saveButton}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="checkmark-circle" size={20} color="#FFFFFF" />
                  <Text style={styles.saveButtonText}>Save Settings</Text>
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  backButton: { padding: 8 },
  headerTitle: { fontSize: 18, fontWeight: '600', color: '#FFFFFF' },
  scrollContent: { padding: 16 },
  section: { marginBottom: 24 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  sectionTitle: { fontSize: 18, fontWeight: '600', color: '#FFFFFF' },
  sectionDescription: { fontSize: 14, color: 'rgba(255,255,255,0.6)', marginBottom: 16, lineHeight: 20 },
  settingCard: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 16,
    padding: 4,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
  },
  settingInfo: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  settingIcon: { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  settingTextContainer: { marginLeft: 12, flex: 1 },
  settingTitle: { fontSize: 16, color: '#FFFFFF', fontWeight: '500' },
  settingSubtitle: { fontSize: 13, color: 'rgba(255,255,255,0.5)', marginTop: 2 },
  settingDivider: { height: 1, backgroundColor: 'rgba(255,255,255,0.1)', marginHorizontal: 12 },
  apiKeySection: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  apiKeyHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  apiKeyLabel: { fontSize: 16, color: '#FFFFFF', fontWeight: '500' },
  apiKeyInput: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 10,
    padding: 12,
    fontSize: 14,
    color: '#FFFFFF',
    minHeight: 80,
    textAlignVertical: 'top',
  },
  infoCard: {
    flexDirection: 'row',
    backgroundColor: 'rgba(0,217,255,0.1)',
    borderRadius: 12,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: 'rgba(0,217,255,0.2)',
  },
  infoText: { flex: 1, fontSize: 13, color: 'rgba(255,255,255,0.8)', lineHeight: 20 },
  aboutCard: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 16,
    padding: 4,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  aboutItem: { flexDirection: 'row', justifyContent: 'space-between', padding: 16 },
  aboutLabel: { fontSize: 16, color: 'rgba(255,255,255,0.8)' },
  aboutValue: { fontSize: 16, color: '#00D9FF' },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    padding: 18,
    gap: 8,
    marginBottom: 32,
  },
  saveButtonText: { fontSize: 17, fontWeight: '600', color: '#FFFFFF' },
});
