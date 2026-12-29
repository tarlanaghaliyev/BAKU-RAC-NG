import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import type { SavedProfile } from '../types/game';

interface StatsModalProps {
  visible: boolean;
  profile: SavedProfile;
  onClose: () => void;
}

export function getCrashZoneLabel(distanceMeters: number): string {
  if (distanceMeters < 200) return '0–200m';
  if (distanceMeters < 450) return '200–450m';
  if (distanceMeters < 750) return '450–750m';
  return '750m+';
}

function getMostFrequentCrashZone(
  counts: Record<string, number> | undefined
): string {
  if (!counts) return 'Hələ yoxdur';
  let bestZone = '';
  let bestCount = 0;
  for (const [zone, cnt] of Object.entries(counts)) {
    if (cnt > bestCount) {
      bestCount = cnt;
      bestZone = zone;
    }
  }
  return bestCount > 0 ? `${bestZone} (${bestCount}×)` : 'Hələ yoxdur';
}

/**
 * Compact offline Player Statistics modal ("📊 Statistika").
 */
export const StatsModal: React.FC<StatsModalProps> = ({
  visible,
  profile,
  onClose,
}) => {
  const totalKm = ((profile.stats?.totalDistanceMeters ?? 0) / 1000).toFixed(2);
  const melonsSold = profile.watermelonTotalDelivered ?? 0;
  const weddingWins = profile.weddingVictories ?? 0;
  const smoothLandings = profile.stats?.totalSmoothLandings ?? 0;
  const topCrashZone = getMostFrequentCrashZone(profile.stats?.crashZoneCounts);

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
            <Text style={styles.title}>📊 STATİSTİKA</Text>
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

          <View style={styles.grid}>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>ÜMUMİ MƏSAFƏ</Text>
              <Text style={[styles.statValue, { color: '#38BDF8' }]}>
                {totalKm} km
              </Text>
            </View>

            <View style={styles.statBox}>
              <Text style={styles.statLabel}>SATILAN QARPIZ</Text>
              <Text style={[styles.statValue, { color: '#4ADE80' }]}>
                🍉 {melonsSold}
              </Text>
            </View>

            <View style={styles.statBox}>
              <Text style={styles.statLabel}>TOY KARVANI QƏLƏBƏSİ</Text>
              <Text style={[styles.statValue, { color: '#FDE047' }]}>
                🎊 {weddingWins}
              </Text>
            </View>

            <View style={styles.statBox}>
              <Text style={styles.statLabel}>YUMŞAQ ENİŞLƏR</Text>
              <Text style={[styles.statValue, { color: '#A78BFA' }]}>
                ✨ {smoothLandings}
              </Text>
            </View>
          </View>

          <View style={styles.crashBox}>
            <Text style={styles.crashLabel}>ƏN ÇOX QƏZA ZONASI</Text>
            <Text style={styles.crashValue}>⚠️ {topCrashZone}</Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Bağla"
            onPress={onClose}
            style={({ pressed }) => [
              styles.doneBtn,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.doneBtnText}>Bağla</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(6, 10, 20, 0.74)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  card: {
    width: 390,
    maxWidth: '94%',
    backgroundColor: '#131B2E',
    borderColor: 'rgba(56, 189, 248, 0.45)',
    borderWidth: 1.5,
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 14,
    gap: 11,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    color: '#F2CC60',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 1.1,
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
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'space-between',
  },
  statBox: {
    width: '48.5%',
    backgroundColor: 'rgba(10, 15, 28, 0.84)',
    borderColor: 'rgba(148, 163, 184, 0.24)',
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 11,
    paddingVertical: 9,
    gap: 3,
  },
  statLabel: {
    color: '#94A3B8',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  statValue: {
    fontSize: 17,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  crashBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(127, 29, 29, 0.26)',
    borderColor: 'rgba(248, 113, 113, 0.42)',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  crashLabel: {
    color: '#CBD5E1',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  crashValue: {
    color: '#FCA5A5',
    fontSize: 13.5,
    fontWeight: '900',
  },
  doneBtn: {
    backgroundColor: '#2563EB',
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
  },
  doneBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '900',
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.97 }],
  },
});
