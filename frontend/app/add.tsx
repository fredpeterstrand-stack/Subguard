import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import axios from 'axios';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface PopularService {
  key: string;
  name: string;
  category: string;
}

const CATEGORIES = [
  { key: 'streaming', label: 'Streaming', icon: 'play-circle' },
  { key: 'music', label: 'Musik', icon: 'musical-notes' },
  { key: 'fitness', label: 'Träning', icon: 'barbell' },
  { key: 'shopping', label: 'Shopping', icon: 'cart' },
  { key: 'productivity', label: 'Produktivitet', icon: 'briefcase' },
  { key: 'news', label: 'Nyheter', icon: 'newspaper' },
  { key: 'other', label: 'Övrigt', icon: 'apps' },
];

const BILLING_CYCLES = [
  { key: 'monthly', label: 'Månad' },
  { key: 'yearly', label: 'År' },
  { key: 'weekly', label: 'Vecka' },
];

export default function AddSubscriptionScreen() {
  const insets = useSafeAreaInsets();
  const [popularServices, setPopularServices] = useState<PopularService[]>([]);
  const [selectedService, setSelectedService] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [cost, setCost] = useState('');
  const [category, setCategory] = useState('other');
  const [billingCycle, setBillingCycle] = useState('monthly');
  const [paymentDay, setPaymentDay] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchServices();
  }, []);

  const fetchServices = async () => {
    try {
      const response = await axios.get(`${API_URL}/api/services`);
      setPopularServices(response.data.services);
    } catch (error) {
      console.error('Error fetching services:', error);
    }
  };

  const handleSelectService = (service: PopularService) => {
    setSelectedService(service.key);
    setName(service.name);
    setCategory(service.category);
  };

  const getNextPaymentDate = () => {
    const day = parseInt(paymentDay) || 15;
    const now = new Date();
    let nextDate = new Date(now.getFullYear(), now.getMonth(), day);
    
    if (nextDate <= now) {
      nextDate = new Date(now.getFullYear(), now.getMonth() + 1, day);
    }
    
    return nextDate.toISOString();
  };

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Fel', 'Ange ett namn på prenumerationen');
      return;
    }
    if (!cost || parseFloat(cost) <= 0) {
      Alert.alert('Fel', 'Ange en giltig kostnad');
      return;
    }
    if (!paymentDay || parseInt(paymentDay) < 1 || parseInt(paymentDay) > 31) {
      Alert.alert('Fel', 'Ange en giltig betalningsdag (1-31)');
      return;
    }

    setSaving(true);
    try {
      await axios.post(`${API_URL}/api/subscriptions`, {
        name: name.trim(),
        category,
        cost: parseFloat(cost),
        billing_cycle: billingCycle,
        next_payment_date: getNextPaymentDate(),
        logo_key: selectedService,
      });
      
      router.back();
    } catch (error) {
      console.error('Error saving subscription:', error);
      Alert.alert('Fel', 'Kunde inte spara prenumerationen');
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={[styles.container, { paddingTop: insets.top }]}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
            <Ionicons name="close" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Lägg till prenumeration</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Popular Services */}
          <Text style={styles.sectionTitle}>Populära tjänster</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.servicesScroll}
            contentContainerStyle={styles.servicesContent}
          >
            {popularServices.map((service) => (
              <TouchableOpacity
                key={service.key}
                style={[
                  styles.serviceChip,
                  selectedService === service.key && styles.serviceChipSelected,
                ]}
                onPress={() => handleSelectService(service)}
              >
                <Text
                  style={[
                    styles.serviceChipText,
                    selectedService === service.key && styles.serviceChipTextSelected,
                  ]}
                >
                  {service.name}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Name Input */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Namn</Text>
            <TextInput
              style={styles.textInput}
              value={name}
              onChangeText={setName}
              placeholder="T.ex. Netflix, Gym, etc."
              placeholderTextColor="#64748B"
            />
          </View>

          {/* Cost Input */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Kostnad (kr)</Text>
            <TextInput
              style={styles.textInput}
              value={cost}
              onChangeText={setCost}
              placeholder="0"
              placeholderTextColor="#64748B"
              keyboardType="numeric"
            />
          </View>

          {/* Billing Cycle */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Betalas per</Text>
            <View style={styles.cycleContainer}>
              {BILLING_CYCLES.map((cycle) => (
                <TouchableOpacity
                  key={cycle.key}
                  style={[
                    styles.cycleButton,
                    billingCycle === cycle.key && styles.cycleButtonSelected,
                  ]}
                  onPress={() => setBillingCycle(cycle.key)}
                >
                  <Text
                    style={[
                      styles.cycleButtonText,
                      billingCycle === cycle.key && styles.cycleButtonTextSelected,
                    ]}
                  >
                    {cycle.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Payment Day */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Betalningsdag i månaden</Text>
            <TextInput
              style={styles.textInput}
              value={paymentDay}
              onChangeText={setPaymentDay}
              placeholder="15"
              placeholderTextColor="#64748B"
              keyboardType="numeric"
              maxLength={2}
            />
          </View>

          {/* Category */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Kategori</Text>
            <View style={styles.categoriesContainer}>
              {CATEGORIES.map((cat) => (
                <TouchableOpacity
                  key={cat.key}
                  style={[
                    styles.categoryButton,
                    category === cat.key && styles.categoryButtonSelected,
                  ]}
                  onPress={() => setCategory(cat.key)}
                >
                  <Ionicons
                    name={cat.icon as any}
                    size={20}
                    color={category === cat.key ? '#fff' : '#64748B'}
                  />
                  <Text
                    style={[
                      styles.categoryButtonText,
                      category === cat.key && styles.categoryButtonTextSelected,
                    ]}
                  >
                    {cat.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </ScrollView>

        {/* Save Button */}
        <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>
          <TouchableOpacity
            style={[styles.saveButton, saving && styles.saveButtonDisabled]}
            onPress={handleSave}
            disabled={saving}
          >
            <Text style={styles.saveButtonText}>
              {saving ? 'Sparar...' : 'Spara prenumeration'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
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
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#94A3B8',
    marginBottom: 12,
  },
  servicesScroll: {
    marginBottom: 24,
    marginHorizontal: -20,
  },
  servicesContent: {
    paddingHorizontal: 20,
    gap: 8,
  },
  serviceChip: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    marginRight: 8,
  },
  serviceChipSelected: {
    backgroundColor: '#6366F1',
  },
  serviceChipText: {
    color: '#94A3B8',
    fontSize: 14,
    fontWeight: '500',
  },
  serviceChipTextSelected: {
    color: '#fff',
  },
  inputGroup: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#94A3B8',
    marginBottom: 8,
  },
  textInput: {
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: '#fff',
  },
  cycleContainer: {
    flexDirection: 'row',
    gap: 8,
  },
  cycleButton: {
    flex: 1,
    backgroundColor: '#1E293B',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  cycleButtonSelected: {
    backgroundColor: '#6366F1',
  },
  cycleButtonText: {
    color: '#94A3B8',
    fontSize: 15,
    fontWeight: '500',
  },
  cycleButtonTextSelected: {
    color: '#fff',
  },
  categoriesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  categoryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    gap: 6,
  },
  categoryButtonSelected: {
    backgroundColor: '#6366F1',
  },
  categoryButtonText: {
    color: '#64748B',
    fontSize: 13,
    fontWeight: '500',
  },
  categoryButtonTextSelected: {
    color: '#fff',
  },
  footer: {
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
  },
  saveButton: {
    backgroundColor: '#6366F1',
    padding: 18,
    borderRadius: 14,
    alignItems: 'center',
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '600',
  },
});
