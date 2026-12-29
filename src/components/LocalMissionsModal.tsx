import React from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { MissionId } from '../types/game';
import { BlackGoldIcon } from './BlackGoldIcon';

interface LocalMissionsModalProps {
  visible: boolean;
  completedMissions: MissionId[];
  onStartMission: (missionId: MissionId) => void;
  onClose: () => void;
}

interface MissionCardMeta {
  id: MissionId;
  emoji: string;
  title: string;
  description: string;
  coinRewardLabel: string;
  blackGoldRewardLabel: string;
  accentColor: string;
  borderColor: string;
}

const LOCAL_MISSIONS: MissionCardMeta[] = [
  {
    id: 'mission_watermelon',
    emoji: '🍉',
    title: 'Qarpız Daşıma',
    description: '3 qarpızı salmadan 500m-dəki bazara çatdır!',
    coinRewardLabel: '+900 Qəpik-ə qədər',
    blackGoldRewardLabel: '+4 Qara Qızıl',
    accentColor: '#22C55E',
    borderColor: 'rgba(34, 197, 94, 0.55)',
  },
  {
    id: 'mission_wedding',
    emoji: '🎊',
    title: 'Toy Karvanına Çat',
    description:
      '45 saniyə ərzində bəzəkli toy karvanına çat və 3 saniyə yanında sür!',
    coinRewardLabel: '+800 Qəpik',
    blackGoldRewardLabel: '+3 Qara Qızıl',
    accentColor: '#F59E0B',
    borderColor: 'rgba(245, 158, 11, 0.6)',
  },
];

export const LocalMissionsModal: React.FC<LocalMissionsModalProps> = ({
  visible,
  completedMissions,
  onStartMission,
  onClose,
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.headerRow}>
            <View>
              <Text style={styles.title}>YERLİ MİSSİYALAR</Text>
              <Text style={styles.subtitle}>
                Xüsusi Azərbaycan tapşırıqları — istənilən vaxt təkrar oyna və mükafat qazan
              </Text>
            </View>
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

          <View style={styles.cardsRow}>
            {LOCAL_MISSIONS.map((m) => {
              const isDone = completedMissions.includes(m.id);
              return (
                <View
                  key={m.id}
                  style={[styles.card, { borderColor: m.borderColor }]}
                >
                  <View style={styles.cardTopRow}>
                    <View style={styles.cardTitleGroup}>
                      <Text style={styles.cardEmoji}>{m.emoji}</Text>
                      <Text style={styles.cardTitle}>{m.title}</Text>
                    </View>
                    {isDone ? (
                      <View style={styles.doneBadge}>
                        <Text style={styles.doneBadgeText}>✓ TAMAMLANDI</Text>
                      </View>
                    ) : null}
                  </View>

                  <Text style={styles.cardDesc}>{m.description}</Text>

                  <View style={styles.rewardBox}>
                    <Text style={styles.rewardLabel}>MÜKAFAT</Text>
                    <View style={styles.rewardValuesRow}>
                      <Text style={styles.coinRewardText}>
                        🪙 {m.coinRewardLabel}
                      </Text>
                      <View style={styles.bgRewardPill}>
                        <BlackGoldIcon size={14} />
                        <Text style={styles.bgRewardText}>
                          {m.blackGoldRewardLabel}
                        </Text>
                      </View>
                    </View>
                  </View>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${m.title} Başla`}
                    onPress={() => onStartMission(m.id)}
                    style={({ pressed }) => [
                      styles.startBtn,
                      { backgroundColor: m.accentColor },
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={styles.startBtnText}>Başla ▶</Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(6, 10, 20, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  sheet: {
    width: '100%',
    maxWidth: 660,
    backgroundColor: 'rgba(14, 21, 38, 0.97)',
    borderColor: 'rgba(242, 204, 96, 0.45)',
    borderWidth: 1.5,
    borderRadius: 18,
    padding: 16,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  title: {
    color: '#FEF08A',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  subtitle: {
    color: '#94A3B8',
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderColor: 'rgba(255,255,255,0.2)',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: {
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '900',
  },
  cardsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  card: {
    flex: 1,
    backgroundColor: 'rgba(22, 33, 56, 0.92)',
    borderWidth: 1.5,
    borderRadius: 14,
    padding: 13,
    justifyContent: 'space-between',
    gap: 10,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  cardTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  cardEmoji: {
    fontSize: 22,
  },
  cardTitle: {
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '900',
  },
  doneBadge: {
    backgroundColor: 'rgba(34, 197, 94, 0.2)',
    borderColor: 'rgba(74, 222, 128, 0.65)',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  doneBadgeText: {
    color: '#86EFAC',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  cardDesc: {
    color: '#CBD5E1',
    fontSize: 12.5,
    fontWeight: '600',
    lineHeight: 17.5,
  },
  rewardBox: {
    backgroundColor: 'rgba(10, 15, 28, 0.78)',
    borderColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 4,
  },
  rewardLabel: {
    color: '#94A3B8',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  rewardValuesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  coinRewardText: {
    color: '#FDE047',
    fontSize: 12,
    fontWeight: '900',
  },
  bgRewardPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(14, 17, 23, 0.9)',
    borderColor: 'rgba(245, 158, 11, 0.55)',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  bgRewardText: {
    color: '#FEF08A',
    fontSize: 11,
    fontWeight: '900',
  },
  startBtn: {
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  startBtnText: {
    color: '#0B1324',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  pressed: {
    opacity: 0.84,
    transform: [{ scale: 0.97 }],
  },
});
