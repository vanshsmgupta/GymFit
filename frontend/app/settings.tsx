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
import { Ionicons } from '@expo/vector-icons';
import axios from 'axios';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface NotificationSettings {
  reminder_5_days: boolean;
  reminder_3_days: boolean;
  reminder_1_day: boolean;
  firebase_server_key: string | null;
}

export default function Settings() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState<NotificationSettings>({
    reminder_5_days: true,
    reminder_3_days: true,
    reminder_1_day: true,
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
      console.error('Error saving settings:', error);
      Alert.alert('Error', 'Failed to save settings');
    } finally {
      setSaving(false);
    }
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
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Push Notifications</Text>
          <Text style={styles.sectionDescription}>
            Configure when to send reminders to members before their plan expires.
          </Text>

          <View style={styles.settingItem}>
            <View style={styles.settingInfo}>
              <Ionicons name="notifications" size={24} color="#FF9500" />
              <View style={styles.settingTextContainer}>
                <Text style={styles.settingTitle}>5 Days Before Expiry</Text>
                <Text style={styles.settingSubtitle}>First reminder notification</Text>
              </View>
            </View>
            <Switch
              value={settings.reminder_5_days}
              onValueChange={(value) =>
                setSettings({ ...settings, reminder_5_days: value })
              }
              trackColor={{ false: '#38383A', true: '#FF6B35' }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View style={styles.settingItem}>
            <View style={styles.settingInfo}>
              <Ionicons name="notifications" size={24} color="#FF9500" />
              <View style={styles.settingTextContainer}>
                <Text style={styles.settingTitle}>3 Days Before Expiry</Text>
                <Text style={styles.settingSubtitle}>Second reminder notification</Text>
              </View>
            </View>
            <Switch
              value={settings.reminder_3_days}
              onValueChange={(value) =>
                setSettings({ ...settings, reminder_3_days: value })
              }
              trackColor={{ false: '#38383A', true: '#FF6B35' }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View style={styles.settingItem}>
            <View style={styles.settingInfo}>
              <Ionicons name="notifications" size={24} color="#FF3B30" />
              <View style={styles.settingTextContainer}>
                <Text style={styles.settingTitle}>1 Day Before Expiry</Text>
                <Text style={styles.settingSubtitle}>Final urgent reminder</Text>
              </View>
            </View>
            <Switch
              value={settings.reminder_1_day}
              onValueChange={(value) =>
                setSettings({ ...settings, reminder_1_day: value })
              }
              trackColor={{ false: '#38383A', true: '#FF6B35' }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Firebase Configuration</Text>
          <Text style={styles.sectionDescription}>
            Add your Firebase Cloud Messaging server key to enable push notifications.
          </Text>

          <View style={styles.apiKeySection}>
            <View style={styles.apiKeyHeader}>
              <Ionicons name="key" size={20} color="#FF6B35" />
              <Text style={styles.apiKeyLabel}>FCM Server Key</Text>
              <TouchableOpacity onPress={() => setShowApiKey(!showApiKey)}>
                <Ionicons
                  name={showApiKey ? 'eye-off' : 'eye'}
                  size={20}
                  color="#8E8E93"
                />
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.apiKeyInput}
              value={settings.firebase_server_key || ''}
              onChangeText={(text) =>
                setSettings({ ...settings, firebase_server_key: text || null })
              }
              placeholder="Enter your Firebase server key"
              placeholderTextColor="#8E8E93"
              secureTextEntry={!showApiKey}
              multiline
              numberOfLines={3}
            />
          </View>

          <View style={styles.infoCard}>
            <Ionicons name="information-circle" size={20} color="#007AFF" />
            <Text style={styles.infoText}>
              To get your FCM server key:{"\n"}
              1. Go to Firebase Console{"\n"}
              2. Select your project{"\n"}
              3. Go to Project Settings {">"}  Cloud Messaging{"\n"}
              4. Copy the Server key
            </Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>About</Text>
          <View style={styles.aboutItem}>
            <Text style={styles.aboutLabel}>App Version</Text>
            <Text style={styles.aboutValue}>1.0.0</Text>
          </View>
          <View style={styles.aboutItem}>
            <Text style={styles.aboutLabel}>Developer</Text>
            <Text style={styles.aboutValue}>Gym Admin</Text>
          </View>
        </View>

        <TouchableOpacity
          style={[styles.saveButton, saving && styles.saveButtonDisabled]}
          onPress={handleSave}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <Ionicons name="checkmark-circle" size={20} color="#FFFFFF" />
              <Text style={styles.saveButtonText}>Save Settings</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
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
  },
  section: {
    marginBottom: 32,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  sectionDescription: {
    fontSize: 14,
    color: '#8E8E93',
    marginBottom: 16,
    lineHeight: 20,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1C1C1E',
    borderRadius: 12,
    padding: 16,
    marginBottom: 10,
  },
  settingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  settingTextContainer: {
    marginLeft: 12,
    flex: 1,
  },
  settingTitle: {
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '500',
  },
  settingSubtitle: {
    fontSize: 13,
    color: '#8E8E93',
    marginTop: 2,
  },
  apiKeySection: {
    backgroundColor: '#1C1C1E',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  apiKeyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  apiKeyLabel: {
    flex: 1,
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '500',
  },
  apiKeyInput: {
    backgroundColor: '#2C2C2E',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    color: '#FFFFFF',
    minHeight: 80,
    textAlignVertical: 'top',
  },
  infoCard: {
    flexDirection: 'row',
    backgroundColor: '#1C1C1E',
    borderRadius: 12,
    padding: 16,
    gap: 12,
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    color: '#EBEBF5',
    lineHeight: 20,
  },
  aboutItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#1C1C1E',
    borderRadius: 12,
    padding: 16,
    marginBottom: 10,
  },
  aboutLabel: {
    fontSize: 16,
    color: '#FFFFFF',
  },
  aboutValue: {
    fontSize: 16,
    color: '#8E8E93',
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FF6B35',
    borderRadius: 12,
    padding: 16,
    gap: 8,
    marginTop: 8,
    marginBottom: 32,
  },
  saveButtonDisabled: {
    opacity: 0.7,
  },
  saveButtonText: {
    fontSize: 17,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
