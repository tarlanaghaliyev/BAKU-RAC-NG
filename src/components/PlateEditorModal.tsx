import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AzLicensePlateBadge } from './AzLicensePlateBadge';
import type { LicensePlateId } from '../types/game';

interface RegionalPrefix {
  code: string;
  city: string;
}

const REGIONAL_PREFIXES: RegionalPrefix[] = [
  { code: '99', city: 'Bakı' },
  { code: '90', city: 'Bakı' },
  { code: '10', city: 'Bakı' },
  { code: '55', city: 'Şəki' },
  { code: '42', city: 'Lənkəran' },
  { code: '40', city: 'Quba' },
  { code: '20', city: 'Gəncə' },
  { code: '70', city: 'Naxçıvan' },
  { code: '50', city: 'Sumqayıt' },
];

interface PlateEditorModalProps {
  visible: boolean;
  currentPlate: LicensePlateId;
  onSavePlate: (plate: LicensePlateId) => void;
  onClose: () => void;
}

function parsePlateParts(plate: string): {
  prefix: string;
  series: string;
  digits: string;
} {
  const match = /^(\d{2})-([A-Z]{2})-(\d{3})$/.exec(plate.toUpperCase());
  if (match) {
    return { prefix: match[1], series: match[2], digits: match[3] };
  }
  return { prefix: '10', series: 'YX', digits: '007' };
}

/**
 * Compact landscape modal for selecting Regional Azerbaijan License Plate prefixes
 * (99/90/10 Bakı, 55 Şəki, 42 Lənkəran, 40 Quba, 20 Gəncə, 70 Naxçıvan, 50 Sumqayıt)
 * and customizing series + number.
 */
export const PlateEditorModal: React.FC<PlateEditorModalProps> = ({
  visible,
  currentPlate,
  onSavePlate,
  onClose,
}) => {
  const [prefix, setPrefix] = useState('10');
  const [series, setSeries] = useState('YX');
  const [digits, setDigits] = useState('007');

  useEffect(() => {
    if (visible) {
      const parts = parsePlateParts(currentPlate);
      setPrefix(parts.prefix);
      setSeries(parts.series);
      setDigits(parts.digits);
    }
  }, [visible, currentPlate]);

  const cleanPrefix = prefix.replace(/\D/g, '').padStart(2, '0').slice(-2);
  const cleanSeries = (series.replace(/[^A-Za-z]/g, '').toUpperCase() + 'YX').slice(
    0,
    2
  );
  const cleanDigits = digits.replace(/\D/g, '').padStart(3, '0').slice(-3);
  const previewPlate = `${cleanPrefix}-${cleanSeries}-${cleanDigits}`;

  const handleSave = () => {
    onSavePlate(previewPlate);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.title}>NÖMRƏ NİŞANI</Text>
            <AzLicensePlateBadge plate={previewPlate} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Bağla"
              onPress={onClose}
              style={({ pressed }) => [
                styles.closeBtn,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.closeBtnText}>✕</Text>
            </Pressable>
          </View>

          <Text style={styles.sectionLabel}>REGİON SEÇİMİ</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            {REGIONAL_PREFIXES.map((item) => {
              const selected = cleanPrefix === item.code;
              return (
                <Pressable
                  key={item.code}
                  onPress={() => setPrefix(item.code)}
                  style={({ pressed }) => [
                    styles.regionChip,
                    selected && styles.regionChipActive,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.regionCode,
                      selected && styles.regionCodeActive,
                    ]}
                  >
                    {item.code}
                  </Text>
                  <Text
                    style={[
                      styles.regionCity,
                      selected && styles.regionCityActive,
                    ]}
                  >
                    {item.city}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Text style={styles.sectionLabel}>FƏRDİ NÖMRƏ</Text>
          <View style={styles.inputsRow}>
            <View style={styles.inputBox}>
              <Text style={styles.inputHint}>Region</Text>
              <TextInput
                value={prefix}
                onChangeText={(t) => setPrefix(t.replace(/\D/g, '').slice(0, 2))}
                keyboardType="number-pad"
                maxLength={2}
                disableFullscreenUI={true}
                selectTextOnFocus={true}
                placeholder="99"
                placeholderTextColor="#64748B"
                style={styles.inputField}
              />
            </View>
            <Text style={styles.dash}>-</Text>
            <View style={styles.inputBox}>
              <Text style={styles.inputHint}>Seriya</Text>
              <TextInput
                value={series}
                onChangeText={(t) =>
                  setSeries(t.replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, 2))
                }
                autoCapitalize="characters"
                maxLength={2}
                disableFullscreenUI={true}
                selectTextOnFocus={true}
                placeholder="YX"
                placeholderTextColor="#64748B"
                style={styles.inputField}
              />
            </View>
            <Text style={styles.dash}>-</Text>
            <View style={[styles.inputBox, styles.inputBoxWide]}>
              <Text style={styles.inputHint}>Rəqəm</Text>
              <TextInput
                value={digits}
                onChangeText={(t) => setDigits(t.replace(/\D/g, '').slice(0, 3))}
                keyboardType="number-pad"
                maxLength={3}
                disableFullscreenUI={true}
                selectTextOnFocus={true}
                placeholder="007"
                placeholderTextColor="#64748B"
                style={styles.inputField}
              />
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Təsdiqlə"
              onPress={handleSave}
              style={({ pressed }) => [
                styles.saveBtn,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.saveBtnText}>Təsdiqlə ✓</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(6, 10, 20, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
  },
  card: {
    width: 470,
    maxWidth: '96%',
    backgroundColor: '#131B2E',
    borderColor: 'rgba(182, 204, 232, 0.36)',
    borderWidth: 1.5,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 13,
    gap: 9,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  title: {
    color: '#F2CC60',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 1,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: {
    color: '#E6EDF3',
    fontSize: 14,
    fontWeight: '900',
  },
  sectionLabel: {
    color: '#94A3B8',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  chipsRow: {
    flexDirection: 'row',
    gap: 7,
    paddingVertical: 2,
  },
  regionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(182, 204, 232, 0.25)',
  },
  regionChipActive: {
    backgroundColor: 'rgba(245, 158, 11, 0.22)',
    borderColor: '#F59E0B',
  },
  regionCode: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  regionCodeActive: {
    color: '#FDE68A',
  },
  regionCity: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '700',
  },
  regionCityActive: {
    color: '#FFFBEB',
  },
  inputsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  inputBox: {
    width: 64,
    gap: 3,
  },
  inputBoxWide: {
    width: 78,
  },
  inputHint: {
    color: '#94A3B8',
    fontSize: 9.5,
    fontWeight: '700',
    textAlign: 'center',
  },
  inputField: {
    height: 38,
    borderRadius: 9,
    backgroundColor: 'rgba(8, 13, 25, 0.88)',
    borderWidth: 1.2,
    borderColor: 'rgba(182, 204, 232, 0.34)',
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: 1.2,
  },
  dash: {
    color: '#94A3B8',
    fontSize: 18,
    fontWeight: '900',
    marginBottom: 8,
  },
  saveBtn: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#16A34A',
    borderWidth: 1.2,
    borderColor: '#86EFAC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.96 }],
  },
});
