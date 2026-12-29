import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { LicensePlateId } from '../types/game';

interface AzLicensePlateBadgeProps {
  plate: LicensePlateId;
  compact?: boolean;
}

export const VIP_BLACK_GOLD_PLATES = [
  '99-AA-001',
  '10-AZ-777',
  '77-OO-777',
  '55-AA-055',
] as const;

export function isVipPlate(plate: string): boolean {
  return (VIP_BLACK_GOLD_PLATES as readonly string[]).includes(
    plate.toUpperCase()
  );
}

/**
 * Reusable Azerbaijani License Plate pill (AZ tricolor flag band + plate number).
 * VIP Qara Qızıl series plates render with a sleek obsidian-and-gold trimmed finish.
 */
export const AzLicensePlateBadge: React.FC<AzLicensePlateBadgeProps> = ({
  plate,
  compact,
}) => {
  const vip = isVipPlate(plate);
  return (
    <View
      style={[
        styles.azPlate,
        compact && styles.azPlateCompact,
        vip && styles.azPlateVip,
      ]}
    >
      <View style={styles.azBand}>
        <View style={[styles.azStripe, { backgroundColor: '#00B5E2' }]} />
        <View style={[styles.azStripe, { backgroundColor: '#EF3340' }]} />
        <View style={[styles.azStripe, { backgroundColor: '#509E2F' }]} />
      </View>
      <Text
        style={[
          styles.azPlateText,
          compact && styles.azPlateTextCompact,
          vip && styles.azPlateTextVip,
        ]}
      >
        {vip ? `★ ${plate}` : plate}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  azPlate: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#1E2530',
    borderWidth: 1.5,
    borderRadius: 5,
    overflow: 'hidden',
    height: 25,
  },
  azPlateVip: {
    backgroundColor: '#111622',
    borderColor: '#F59E0B',
    borderWidth: 1.8,
  },
  azPlateCompact: {
    height: 21,
    borderRadius: 4,
  },
  azBand: {
    width: 6,
    height: '100%',
    flexDirection: 'column',
  },
  azStripe: {
    flex: 1,
  },
  azPlateText: {
    color: '#11161D',
    fontSize: 12,
    fontWeight: '900',
    paddingHorizontal: 7,
    letterSpacing: 0.6,
    fontVariant: ['tabular-nums'],
  },
  azPlateTextVip: {
    color: '#FEF08A',
  },
  azPlateTextCompact: {
    fontSize: 10,
    paddingHorizontal: 5,
  },
});
