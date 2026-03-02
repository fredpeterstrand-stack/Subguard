import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import axios from 'axios';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface Subscription {
  id: string;
  name: string;
  category: string;
  cost: number;
  billing_cycle: string;
  next_payment_date: string;
  usage_score: number;
  logo_key?: string;
  is_active: boolean;
}

interface Overview {
  monthly_cost: number;
  yearly_cost: number;
  active_subscriptions: number;
  currency: string;
}

// Logo mapping for popular services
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

const getUsageColor = (score: number) => {
  if (score >= 70) return '#10B981'; // Green - high usage
  if (score >= 40) return '#F59E0B'; // Yellow - medium usage
  return '#EF4444'; // Red - low usage, potentially unnecessary
};

const formatDate = (dateStr: string) => {
  const date = new Date(dateStr);
  const day = date.getDate();
  const month = date.toLocaleDateString('sv-SE', { month: 'short' });
  return `${day} ${month}`;
};

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const fetchData = async () => {
    try {
      const [subsRes, overviewRes, notifsRes] = await Promise.all([
        axios.get(`${API_URL}/api/subscriptions?active_only=true`),
        axios.get(`${API_URL}/api/overview`),
        axios.get(`${API_URL}/api/notifications?unread_only=true`),
      ]);
      setSubscriptions(subsRes.data);
      setOverview(overviewRes.data);
      setUnreadNotifications(notifsRes.data.length);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.centered, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color="#6366F1" />
        <Text style={styles.loadingText}>Laddar prenumerationer...</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Prenumerations-vakten</Text>
        <TouchableOpacity
          style={styles.notificationButton}
          onPress={() => router.push('/notifications')}
        >
          <Ionicons name="notifications-outline" size={24} color="#fff" />
          {unreadNotifications > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{unreadNotifications}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#6366F1" />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Cost Overview Card */}
        <View style={styles.overviewCard}>
          <Text style={styles.overviewLabel}>Du betalar</Text>
          <View style={styles.costRow}>
            <Text style={styles.mainCost}>
              {overview?.monthly_cost?.toLocaleString('sv-SE') || '0'}
            </Text>
            <Text style={styles.currency}>kr/mån</Text>
          </View>
          <Text style={styles.yearlyCost}>
            {overview?.yearly_cost?.toLocaleString('sv-SE') || '0'} kr per år
          </Text>
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Ionicons name="checkmark-circle" size={20} color="#10B981" />
              <Text style={styles.statText}>
                {overview?.active_subscriptions || 0} aktiva
              </Text>
            </View>
          </View>
        </View>

        {/* Quick Actions */}
        <View style={styles.quickActions}>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => router.push('/add')}
          >
            <Ionicons name="add-circle" size={24} color="#6366F1" />
            <Text style={styles.actionText}>Lägg till</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => router.push('/bank-detect')}
          >
            <Ionicons name="search" size={24} color="#10B981" />
            <Text style={styles.actionText}>Hitta fler</Text>
          </TouchableOpacity>
        </View>

        {/* Subscriptions List */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Dina prenumerationer</Text>
          <Text style={styles.sectionCount}>{subscriptions.length} st</Text>
        </View>

        {subscriptions.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="wallet-outline" size={64} color="#475569" />
            <Text style={styles.emptyTitle}>Inga prenumerationer ännu</Text>
            <Text style={styles.emptyText}>
              Lägg till din första prenumeration för att få överblick
            </Text>
            <TouchableOpacity
              style={styles.emptyButton}
              onPress={() => router.push('/add')}
            >
              <Text style={styles.emptyButtonText}>Lägg till prenumeration</Text>
            </TouchableOpacity>
          </View>
        ) : (
          subscriptions.map((sub) => {
            const serviceIcon = getServiceIcon(sub.logo_key);
            const usageColor = getUsageColor(sub.usage_score);
            
            return (
              <TouchableOpacity
                key={sub.id}
                style={styles.subscriptionCard}
                onPress={() => router.push(`/subscription/${sub.id}`)}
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
                  <Text style={styles.nextPayment}>
                    Nästa betalning: {formatDate(sub.next_payment_date)}
                  </Text>
                </View>
                <View style={styles.costContainer}>
                  <Text style={styles.subscriptionCost}>{sub.cost} kr</Text>
                  <View style={[styles.usageIndicator, { backgroundColor: usageColor }]} />
                </View>
                <Ionicons name="chevron-forward" size={20} color="#64748B" />
              </TouchableOpacity>
            );
          })
        )}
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
  loadingText: {
    color: '#94A3B8',
    marginTop: 16,
    fontSize: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#fff',
  },
  notificationButton: {
    position: 'relative',
    padding: 8,
  },
  badge: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: '#EF4444',
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  badgeText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  overviewCard: {
    backgroundColor: '#1E293B',
    borderRadius: 24,
    padding: 28,
    alignItems: 'center',
    marginBottom: 20,
  },
  overviewLabel: {
    fontSize: 16,
    color: '#94A3B8',
    marginBottom: 8,
  },
  costRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  mainCost: {
    fontSize: 56,
    fontWeight: '700',
    color: '#fff',
  },
  currency: {
    fontSize: 20,
    color: '#94A3B8',
    marginLeft: 8,
  },
  yearlyCost: {
    fontSize: 16,
    color: '#64748B',
    marginTop: 8,
  },
  statsRow: {
    flexDirection: 'row',
    marginTop: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: '#334155',
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statText: {
    color: '#94A3B8',
    marginLeft: 8,
    fontSize: 14,
  },
  quickActions: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
  },
  actionButton: {
    flex: 1,
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  actionText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
  },
  sectionCount: {
    fontSize: 14,
    color: '#64748B',
  },
  subscriptionCard: {
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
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
  nextPayment: {
    fontSize: 13,
    color: '#64748B',
  },
  costContainer: {
    alignItems: 'flex-end',
    marginRight: 8,
  },
  subscriptionCost: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  usageIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 6,
  },
  emptyState: {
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
  emptyButton: {
    backgroundColor: '#6366F1',
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 24,
  },
  emptyButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
});
