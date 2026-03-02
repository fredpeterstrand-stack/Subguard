import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Linking,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import axios from 'axios';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface PriceHistory {
  date: string;
  amount: number;
}

interface Subscription {
  id: string;
  name: string;
  category: string;
  cost: number;
  billing_cycle: string;
  next_payment_date: string;
  start_date: string;
  usage_score: number;
  logo_key?: string;
  is_active: boolean;
  total_spent: number;
  price_history: PriceHistory[];
  cancel_url?: string;
  cancel_guide?: string[];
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

const getCategoryName = (category: string) => {
  const categories: { [key: string]: string } = {
    streaming: 'Streaming',
    music: 'Musik',
    fitness: 'Träning',
    shopping: 'Shopping',
    productivity: 'Produktivitet',
    news: 'Nyheter',
    other: 'Övrigt',
  };
  return categories[category] || category;
};

const getBillingCycleName = (cycle: string) => {
  const cycles: { [key: string]: string } = {
    monthly: 'Månatlig',
    yearly: 'Årlig',
    weekly: 'Veckovis',
  };
  return cycles[cycle] || cycle;
};

const formatDate = (dateStr: string) => {
  const date = new Date(dateStr);
  return date.toLocaleDateString('sv-SE', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
};

const getMonthsSince = (dateStr: string) => {
  const start = new Date(dateStr);
  const now = new Date();
  const months = (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth());
  if (months < 1) return 'Mindre än 1 månad';
  if (months === 1) return '1 månad';
  if (months < 12) return `${months} månader`;
  const years = Math.floor(months / 12);
  const remainingMonths = months % 12;
  if (remainingMonths === 0) return years === 1 ? '1 år' : `${years} år`;
  return `${years} år och ${remainingMonths} mån`;
};

export default function SubscriptionDetailScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [showCancelGuide, setShowCancelGuide] = useState(false);

  useEffect(() => {
    fetchSubscription();
  }, [id]);

  const fetchSubscription = async () => {
    try {
      const response = await axios.get(`${API_URL}/api/subscriptions/${id}`);
      setSubscription(response.data);
    } catch (error) {
      console.error('Error fetching subscription:', error);
      Alert.alert('Fel', 'Kunde inte hämta prenumerationen');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = () => {
    Alert.alert(
      'Ta bort prenumeration',
      `Vill du ta bort ${subscription?.name} från din lista?`,
      [
        { text: 'Avbryt', style: 'cancel' },
        {
          text: 'Ta bort',
          style: 'destructive',
          onPress: async () => {
            try {
              await axios.delete(`${API_URL}/api/subscriptions/${id}`);
              router.back();
            } catch (error) {
              Alert.alert('Fel', 'Kunde inte ta bort prenumerationen');
            }
          },
        },
      ]
    );
  };

  const handleOpenCancelUrl = async () => {
    if (subscription?.cancel_url) {
      const supported = await Linking.canOpenURL(subscription.cancel_url);
      if (supported) {
        await Linking.openURL(subscription.cancel_url);
      } else {
        Alert.alert('Fel', 'Kunde inte öppna länken');
      }
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.centered, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color="#6366F1" />
      </View>
    );
  }

  if (!subscription) {
    return (
      <View style={[styles.container, styles.centered, { paddingTop: insets.top }]}>
        <Text style={styles.errorText}>Prenumerationen hittades inte</Text>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backButtonText}>Tillbaka</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const serviceIcon = getServiceIcon(subscription.logo_key);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Detaljer</Text>
        <TouchableOpacity style={styles.deleteBtn} onPress={handleDelete}>
          <Ionicons name="trash-outline" size={22} color="#EF4444" />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Service Info Card */}
        <View style={styles.serviceCard}>
          <View style={[styles.largeIconContainer, { backgroundColor: serviceIcon.color + '20' }]}>
            <Ionicons name={serviceIcon.icon as any} size={48} color={serviceIcon.color} />
          </View>
          <Text style={styles.serviceName}>{subscription.name}</Text>
          <View style={styles.categoryBadge}>
            <Text style={styles.categoryText}>{getCategoryName(subscription.category)}</Text>
          </View>
        </View>

        {/* Cost Info */}
        <View style={styles.infoSection}>
          <Text style={styles.sectionTitle}>Kostnad</Text>
          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Pris</Text>
              <Text style={styles.infoValue}>{subscription.cost} kr</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Betalningsperiod</Text>
              <Text style={styles.infoValue}>{getBillingCycleName(subscription.billing_cycle)}</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Nästa betalning</Text>
              <Text style={styles.infoValue}>{formatDate(subscription.next_payment_date)}</Text>
            </View>
          </View>
        </View>

        {/* Duration Info */}
        <View style={styles.infoSection}>
          <Text style={styles.sectionTitle}>Historik</Text>
          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Prenumerant sedan</Text>
              <Text style={styles.infoValue}>{formatDate(subscription.start_date)}</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Tid som prenumerant</Text>
              <Text style={styles.infoValue}>{getMonthsSince(subscription.start_date)}</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Totalt spenderat</Text>
              <Text style={[styles.infoValue, styles.totalSpent]}>
                {Math.round(subscription.total_spent).toLocaleString('sv-SE')} kr
              </Text>
            </View>
          </View>
        </View>

        {/* Price History */}
        {subscription.price_history && subscription.price_history.length > 1 && (
          <View style={styles.infoSection}>
            <Text style={styles.sectionTitle}>Prishistorik</Text>
            <View style={styles.infoCard}>
              {subscription.price_history.map((item, index) => (
                <React.Fragment key={index}>
                  {index > 0 && <View style={styles.divider} />}
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>{formatDate(item.date)}</Text>
                    <Text style={styles.infoValue}>{item.amount} kr</Text>
                  </View>
                </React.Fragment>
              ))}
            </View>
          </View>
        )}

        {/* Cancel Section */}
        <View style={styles.cancelSection}>
          <Text style={styles.sectionTitle}>Avsluta prenumeration</Text>
          
          {subscription.cancel_url && (
            <TouchableOpacity style={styles.cancelUrlButton} onPress={handleOpenCancelUrl}>
              <Ionicons name="open-outline" size={20} color="#fff" />
              <Text style={styles.cancelUrlText}>Gå till uppsägningssida</Text>
            </TouchableOpacity>
          )}

          {subscription.cancel_guide && subscription.cancel_guide.length > 0 && (
            <>
              <TouchableOpacity
                style={styles.guideToggle}
                onPress={() => setShowCancelGuide(!showCancelGuide)}
              >
                <Text style={styles.guideToggleText}>Steg-för-steg guide</Text>
                <Ionicons
                  name={showCancelGuide ? 'chevron-up' : 'chevron-down'}
                  size={20}
                  color="#6366F1"
                />
              </TouchableOpacity>

              {showCancelGuide && (
                <View style={styles.guideContainer}>
                  {subscription.cancel_guide.map((step, index) => (
                    <View key={index} style={styles.guideStep}>
                      <View style={styles.stepNumber}>
                        <Text style={styles.stepNumberText}>{index + 1}</Text>
                      </View>
                      <Text style={styles.stepText}>{step}</Text>
                    </View>
                  ))}
                </View>
              )}
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    color: '#94A3B8',
    fontSize: 16,
  },
  backButton: {
    marginTop: 16,
    padding: 12,
    backgroundColor: '#1E293B',
    borderRadius: 8,
  },
  backButtonText: {
    color: '#fff',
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
  deleteBtn: {
    padding: 8,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  serviceCard: {
    backgroundColor: '#1E293B',
    borderRadius: 24,
    padding: 28,
    alignItems: 'center',
    marginBottom: 24,
  },
  largeIconContainer: {
    width: 100,
    height: 100,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  serviceName: {
    fontSize: 24,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 8,
  },
  categoryBadge: {
    backgroundColor: '#334155',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
  },
  categoryText: {
    color: '#94A3B8',
    fontSize: 14,
  },
  infoSection: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#94A3B8',
    marginBottom: 12,
  },
  infoCard: {
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 4,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 16,
  },
  infoLabel: {
    color: '#64748B',
    fontSize: 15,
  },
  infoValue: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '500',
  },
  totalSpent: {
    color: '#EF4444',
  },
  divider: {
    height: 1,
    backgroundColor: '#334155',
    marginHorizontal: 16,
  },
  cancelSection: {
    marginBottom: 24,
  },
  cancelUrlButton: {
    backgroundColor: '#EF4444',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 12,
    gap: 10,
    marginBottom: 12,
  },
  cancelUrlText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  guideToggle: {
    backgroundColor: '#1E293B',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 12,
  },
  guideToggleText: {
    color: '#6366F1',
    fontSize: 15,
    fontWeight: '500',
  },
  guideContainer: {
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 16,
    marginTop: 8,
  },
  guideStep: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  stepNumber: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#6366F1',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  stepNumberText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 14,
  },
  stepText: {
    flex: 1,
    color: '#E2E8F0',
    fontSize: 14,
    lineHeight: 22,
  },
});
