import React from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { UI_ASSETS } from '../data/assets';
import type { SavedProfile } from '../types/game';
import {
  DAILY_LOGIN_REWARDS,
  getDailyLoginStatus,
} from '../utils/storage';

interface DailyBonusModalProps {
  visible: boolean;
  profile: SavedProfile;
  onClaim: () => void;
  onClose: () => void;
}

/**
 * 100% offline 7-Day Daily Login Bonus modal (Day 1..7 progressive coin rewards).
 */
export const DailyBonusModal: React.FC<DailyBonusModalProps> = ({
  visible,
  profile,
  onClaim,
  onClose,
}) => {
  const status = getDailyLoginStatus(profile);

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
            <View style={styles.titleGroup}>
              <Image
                source={UI_ASSETS.dailyChest}
                fadeDuration={0}
                resizeMode="contain"
                style={styles.chestIcon}
              />
              <View>
                <Text style={styles.title}>GÜNDƏLİK BONUS</Text>
                <Text style={styles.subtitle}>
                  Ardıcıl 7 gün daxil ol, böyük mükafatı qazan!
                </Text>
              </View>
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

          <View style={styles.daysRow}>
            {DAILY_LOGIN_REWARDS.map((reward, idx) => {
              const dayNum = idx + 1;
              const isPast =
                dayNum < status.activeDay ||
                (status.claimedToday && dayNum === status.activeDay);
              const isTodayReady = status.canClaim && dayNum === status.activeDay;
              const isGrand = dayNum === 7;

              return (
                <View
                  key={dayNum}
                  style={[
                    styles.dayTile,
                    isGrand && styles.dayTileGrand,
                    isPast && styles.dayTileClaimed,
                    isTodayReady && styles.dayTileReady,
                  ]}
                >
                  <Text
                    style={[
                      styles.dayLabel,
                      isTodayReady && styles.dayLabelReady,
                    ]}
                  >
                    GÜN {dayNum}
                  </Text>
                  <Image
                    source={UI_ASSETS.pickupCoin}
                    fadeDuration={0}
                    resizeMode="contain"
                    style={styles.dayCoin}
                  />
                  <Text
                    style={[
                      styles.dayReward,
                      isGrand && styles.dayRewardGrand,
                      isPast && styles.dayRewardClaimed,
                    ]}
                  >
                    +{reward}
                  </Text>
                  {isPast ? (
                    <Text style={styles.checkBadge}>✓</Text>
                  ) : null}
                </View>
              );
            })}
          </View>

          {status.canClaim ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Gündəlik bonusu götür +${status.rewardCoins}`}
              onPress={onClaim}
              style={({ pressed }) => [
                styles.claimBtn,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.claimBtnText}>
                GÜN {status.activeDay} BONUSUNU GÖTÜR (+{status.rewardCoins})
              </Text>
            </Pressable>
          ) : (
            <View style={styles.claimedFooter}>
              <Text style={styles.claimedFooterText}>
                Bu günün bonusu götürüldü ✓ · Sabah yenidən gəl!
              </Text>
            </View>
          )}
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
    width: 560,
    maxWidth: '96%',
    backgroundColor: '#131B2E',
    borderColor: 'rgba(245, 158, 11, 0.55)',
    borderWidth: 1.5,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  chestIcon: {
    width: 34,
    height: 34,
  },
  title: {
    color: '#FDE047',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 1,
  },
  subtitle: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '600',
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
  daysRow: {
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'space-between',
  },
  dayTile: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderColor: 'rgba(182, 204, 232, 0.22)',
    borderWidth: 1,
    borderRadius: 11,
    paddingVertical: 8,
    paddingHorizontal: 4,
    alignItems: 'center',
    gap: 4,
  },
  dayTileGrand: {
    borderColor: 'rgba(250, 204, 21, 0.55)',
    backgroundColor: 'rgba(250, 204, 21, 0.1)',
  },
  dayTileClaimed: {
    opacity: 0.62,
    borderColor: 'rgba(74, 222, 128, 0.45)',
    backgroundColor: 'rgba(22, 101, 52, 0.24)',
  },
  dayTileReady: {
    borderWidth: 2,
    borderColor: '#FACC15',
    backgroundColor: 'rgba(245, 158, 11, 0.22)',
  },
  dayLabel: {
    color: '#94A3B8',
    fontSize: 9.5,
    fontWeight: '800',
  },
  dayLabelReady: {
    color: '#FEF08A',
  },
  dayCoin: {
    width: 22,
    height: 22,
  },
  dayReward: {
    color: '#F8FAFC',
    fontSize: 11.5,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  dayRewardGrand: {
    color: '#FDE047',
  },
  dayRewardClaimed: {
    color: '#86EFAC',
  },
  checkBadge: {
    color: '#4ADE80',
    fontSize: 11,
    fontWeight: '900',
  },
  claimBtn: {
    height: 42,
    borderRadius: 11,
    backgroundColor: '#16A34A',
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  claimBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  claimedFooter: {
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  claimedFooterText: {
    color: '#86EFAC',
    fontSize: 12,
    fontWeight: '800',
  },
  pressed: {
    opacity: 0.84,
    transform: [{ scale: 0.97 }],
  },
});
