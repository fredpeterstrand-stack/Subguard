import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import axios from 'axios';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface DetectedSubscription {
  name: string;
  cost: number;
  logo_key: string;
  detected_date: string;
}

const SERVICE_ICONS: { [key: string]: { icon: string; color: string } } = {
  netflix: { icon: 'play-circle', color: '#E50914' },
  spotify: { icon: 'musical-notes', color: '#1DB954' },
  disney_plus: { icon: 'planet', color: '#0063E5' },
  hbo_max: { icon: 'film', color: '#5822B4' },
  youtube_premium: { icon: 'logo-youtube', color: '#FF0000' },
  apple_music: { icon: 'musical-note', color: '#FA243C' },
  amazon_prime: { icon: 'cube', color: '#FF9900' },
  microsoft_365: { icon: 'document-text', color: '#0078D4' },
  gym: { icon: 'barbell', color: '#10B981' },
  viaplay: { icon: 'tv', color: '#FF6B35' },
};

const getServiceIcon = (logoKey?: string) => {
  if (logoKey && SERVICE_ICONS[logoKey]) {
    return SERVICE_ICONS[logoKey];
  }
  return { icon: 'card', color: '#6366F1' };
};

export default function BankDetectScreen() {
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [detecting, setDetecting] = useState(false);
  const [detected, setDetected] = useState<DetectedSubscription[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    detectSubscriptions();
  }, []);

  const detectSubscriptions = async () => {
    setDetecting(true);
    try {
      // Simulate bank connection delay
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      const response = await axios.get(`${API_URL}/api/bank/detect`);
      setDetected(response.data.detected);
      // Select all by default
      setSelected(new Set(response.data.detected.map((d: DetectedSubscription) => d.name)));
    } catch (error) {
      console.error('Error detecting subscriptions:', error);
      Alert.alert('Fel', 'Kunde inte söka efter prenumerationer');
    } finally {
      setLoading(false);
      setDetecting(false);
    }
  };

  const toggleSelection = (name: string) => {
    const newSelected = new Set(selected);
    if (newSelected.has(name)) {
      newSelected.delete(name);
    } else {
      newSelected.add(name);
    }
    setSelected(newSelected);
  };

  const handleAddSelected = async () => {
    if (selected.size === 0) {
      Alert.alert('Välj prenumerationer', 'Välj minst en prenumeration att lägga till');
      return;
    }

    setAdding(true);
    try {
      const selectedSubs = detected.filter(d => selected.has(d.name));
      
      for (const sub of selectedSubs) {
        // Calculate next payment date (15th of next month)
        const now = new Date();
        const nextPayment = new Date(now.getFullYear(), now.getMonth() + 1, 15);
        
        await axios.post(`${API_URL}/api/subscriptions`, {
          name: sub.name,
          cost: sub.cost,
          billing_cycle: 'monthly',
          next_payment_date: nextPayment.toISOString(),
          logo_key: sub.logo_key,
        });
      }
      
      Alert.alert(
        'Klart!',
        `${selected.size} prenumeration${selected.size > 1 ? 'er' : ''} har lagts till`,
        [{ text: 'OK', onPress: () => router.back() }]
      );
    } catch (error) {
      console.error('Error adding subscriptions:', error);
      Alert.alert('Fel', 'Kunde inte lägga till prenumerationerna');
    } finally {
      setAdding(false);
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Hitta prenumerationer</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Info Card */}
        <View style={styles.infoCard}>
          <Ionicons name="shield-checkmark" size={32} color="#10B981" />
          <Text style={styles.infoTitle}>Säker bankskanning</Text>
          <Text style={styles.infoText}>
            Vi söker igenom dina bankutdrag efter återkommande betalningar som kan vara prenumerationer.
          </Text>
          <View style={styles.mockBadge}>
            <Ionicons name="information-circle" size={16} color="#F59E0B" />
            <Text style={styles.mockText}>Demo-läge: Mockad data</Text>
          </View>
        </View>

        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#6366F1" />
            <Text style={styles.loadingText}>
              {detecting ? 'Söker efter prenumerationer...' : 'Laddar...'}
            </Text>
          </View>
        ) : detected.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="checkmark-circle" size={64} color="#10B981" />
            <Text style={styles.emptyTitle}>Inga nya prenumerationer</Text>
            <Text style={styles.emptyText}>
              Vi hittade inga nya prenumerationer som inte redan är tillagda.
            </Text>
          </View>
        ) : (
          <>
            <Text style={styles.sectionTitle}>
              Hittade {detected.length} möjliga prenumerationer
            </Text>

            {detected.map((sub) => {
              const serviceIcon = getServiceIcon(sub.logo_key);
              const isSelected = selected.has(sub.name);

              return (
                <TouchableOpacity
                  key={sub.name}
                  style={[
                    styles.subscriptionCard,
                    isSelected && styles.subscriptionCardSelected,
                  ]}
                  onPress={() => toggleSelection(sub.name)}
                  activeOpacity={0.7}
                >
                  <View style={[styles.iconContainer, { backgroundColor: serviceIcon.color + '20' }]}>
                    <Ionicons
                      name={serviceIcon.icon as any}
                      size={28}
                      color={serviceIcon.color}
                    />
                  </View>
                  <View style={styles.subscriptionInfo}>
                    <Text style={styles.subscriptionName}>{sub.name}</Text>
                    <Text style={styles.detectedDate}>
                      Upptäckt betalning: {sub.detected_date}
                    </Text>
                  </View>
                  <View style={styles.costContainer}>
                    <Text style={styles.subscriptionCost}>{sub.cost} kr/mån</Text>
                  </View>
                  <View style={[
                    styles.checkbox,
                    isSelected && styles.checkboxSelected,
                  ]}>
                    {isSelected && (
                      <Ionicons name="checkmark" size={16} color="#fff" />
                    )}
                  </View>
                </TouchableOpacity>
              );
            })}
          </>
        )}
      </ScrollView>

      {detected.length > 0 && (
        <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>
          <TouchableOpacity
            style={[styles.addButton, adding && styles.addButtonDisabled]}
            onPress={handleAddSelected}
            disabled={adding}
          >
            <Text style={styles.addButtonText}>
              {adding
                ? 'Lägger till...'
                : `Lägg till ${selected.size} prenumeration${selected.size !== 1 ? 'er' : ''}`}
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  backBtn: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 20,
  },
  infoCard: {
    backgroundColor: '#1E293B',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    marginBottom: 24,
  },
  infoTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    marginTop: 12,
    marginBottom: 8,
  },
  infoText: {
    fontSize: 14,
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 20,
  },
  mockBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F59E0B20',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginTop: 16,
    gap: 6,
  },
  mockText: {
    color: '#F59E0B',
    fontSize: 12,
    fontWeight: '500',
  },
  loadingContainer: {
    alignItems: 'center',
    paddingVertical: 48,
  },
  loadingText: {
    color: '#94A3B8',
    marginTop: 16,
    fontSize: 15,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 48,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    marginTop: 16,
  },
  emptyText: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 8,
    paddingHorizontal: 32,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#94A3B8',
    marginBottom: 16,
  },
  subscriptionCard: {
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  subscriptionCardSelected: {
    borderColor: '#6366F1',
  },
  iconContainer: {
    width: 52,
    height: 52,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  subscriptionInfo: {
    flex: 1,
    marginLeft: 14,
  },
  subscriptionName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 4,
  },
  detectedDate: {
    fontSize: 13,
    color: '#64748B',
  },
  costContainer: {
    marginRight: 12,
  },
  subscriptionCost: {
    fontSize: 15,
    fontWeight: '600',
    color: '#fff',
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#475569',
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxSelected: {
    backgroundColor: '#6366F1',
    borderColor: '#6366F1',
  },
  footer: {
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
  },
  addButton: {
    backgroundColor: '#6366F1',
    padding: 18,
    borderRadius: 14,
    alignItems: 'center',
  },
  addButtonDisabled: {
    opacity: 0.6,
  },
  addButtonText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '600',
  },
});
