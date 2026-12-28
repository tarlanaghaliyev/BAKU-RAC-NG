import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { LicensePlateId } from '../types/game';

interface AzLicensePlateBadgeProps {
  plate: LicensePlateId;
  compact?: boolean;
}

/**
 * Reusable Azerbaijani License Plate pill (AZ tricolor flag band + plate number).
 */
export const AzLicensePlateBadge: React.FC<AzLicensePlateBadgeProps> = ({
  plate,
  compact,
}) => (
  <View style={[styles.azPlate, compact && styles.azPlateCompact]}>
    <View style={styles.azBand}>
      <View style={[styles.azStripe, { backgroundColor: '#00B5E2' }]} />
      <View style={[styles.azStripe, { backgroundColor: '#EF3340' }]} />
      <View style={[styles.azStripe, { backgroundColor: '#509E2F' }]} />
    </View>
    <Text style={[styles.azPlateText, compact && styles.azPlateTextCompact]}>
      {plate}
    </Text>
  </View>
);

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
  azPlateTextCompact: {
    fontSize: 10,
    paddingHorizontal: 5,
  },
});
