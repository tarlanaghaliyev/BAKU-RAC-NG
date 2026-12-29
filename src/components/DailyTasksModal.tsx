import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { UI_ASSETS } from '../data/assets';
import type { DailyTasksState } from '../types/game';

interface DailyTasksModalProps {
  visible: boolean;
  dailyTasks: DailyTasksState;
  onClaimTask: (taskId: string) => void;
  onClaimChest: () => void;
  onClose: () => void;
}

const CHEST_BONUS_COINS = 1000;

/**
 * Offline Daily Tasks modal with 3 persistent tasks ("500m sür", "3 salto vur", "2 radar keç")
 * and an animated reward celebration using ui_daily_chest & ui_record_medal.
 */
export const DailyTasksModal: React.FC<DailyTasksModalProps> = ({
  visible,
  dailyTasks,
  onClaimTask,
  onClaimChest,
  onClose,
}) => {
  const [rewardBanner, setRewardBanner] = useState<string | null>(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  const allCompleted = dailyTasks.tasks.every((t) => t.progress >= t.target);
  const chestReady = allCompleted && !dailyTasks.chestClaimed;

  useEffect(() => {
    if (!visible || !chestReady) {
      pulseAnim.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.12,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [visible, chestReady, pulseAnim]);

  const handleClaimTask = (taskId: string, reward: number) => {
    onClaimTask(taskId);
    setRewardBanner(`+${reward} ₼ Mükafat alındı!`);
    setTimeout(() => setRewardBanner(null), 1800);
  };

  const handleClaimChest = () => {
    onClaimChest();
    setRewardBanner(`★ GÜNLÜK SANDIQ! +${CHEST_BONUS_COINS} ₼`);
    setTimeout(() => setRewardBanner(null), 2200);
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
            <View style={styles.titleRow}>
              <Image
                source={UI_ASSETS.recordMedal}
                fadeDuration={0}
                resizeMode="contain"
                style={styles.headerMedal}
              />
              <Text style={styles.title}>GÜNLÜK TAPŞIRIQLAR</Text>
            </View>
            <Pressable
              onPress={onClose}
              style={({ pressed }) => [
                styles.closeBtn,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.closeBtnText}>✕</Text>
            </Pressable>
          </View>

          {rewardBanner ? (
            <View style={styles.rewardToast}>
              <Text style={styles.rewardToastText}>{rewardBanner}</Text>
            </View>
          ) : null}

          <View style={styles.splitRow}>
            {/* Left: 3 Daily Tasks */}
            <View style={styles.tasksCol}>
              {dailyTasks.tasks.map((task) => {
                const done = task.progress >= task.target;
                const pct = Math.min(100, (task.progress / task.target) * 100);
                return (
                  <View key={task.id} style={styles.taskRow}>
                    <View style={styles.taskInfo}>
                      <View style={styles.taskHeaderLine}>
                        <Text style={styles.taskTitle}>{task.title}</Text>
                        <Text style={styles.taskProgText}>
                          {task.progress}/{task.target}
                        </Text>
                      </View>
                      <View style={styles.progTrack}>
                        <View
                          style={[
                            styles.progFill,
                            { width: `${pct}%` },
                            done && styles.progFillDone,
                          ]}
                        />
                      </View>
                    </View>

                    <Pressable
                      disabled={!done || task.claimed}
                      onPress={() => handleClaimTask(task.id, task.rewardCoins)}
                      style={({ pressed }) => [
                        styles.claimBtn,
                        done && !task.claimed && styles.claimBtnReady,
                        task.claimed && styles.claimBtnClaimed,
                        pressed && done && !task.claimed && styles.pressed,
                      ]}
                    >
                      <Text
                        style={[
                          styles.claimBtnText,
                          !done && styles.claimBtnTextDim,
                        ]}
                      >
                        {task.claimed
                          ? '✓ Alındı'
                          : done
                          ? `Al +${task.rewardCoins}`
                          : `₼ ${task.rewardCoins}`}
                      </Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>

            {/* Right: Daily Bonus Chest */}
            <View style={styles.chestCol}>
              <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
                <Image
                  source={UI_ASSETS.dailyChest}
                  fadeDuration={0}
                  resizeMode="contain"
                  style={[
                    styles.chestImg,
                    !allCompleted && styles.chestDimmed,
                  ]}
                />
              </Animated.View>
              <Text style={styles.chestLabel}>3/3 Bonus Sandıq</Text>
              <Text style={styles.chestReward}>+1000 ₼</Text>

              <Pressable
                disabled={!chestReady}
                onPress={handleClaimChest}
                style={({ pressed }) => [
                  styles.chestBtn,
                  chestReady && styles.chestBtnReady,
                  dailyTasks.chestClaimed && styles.claimBtnClaimed,
                  pressed && chestReady && styles.pressed,
                ]}
              >
                <Text style={styles.chestBtnText}>
                  {dailyTasks.chestClaimed
                    ? '✓ Açıldı'
                    : chestReady
                    ? 'Sandığı Aç!'
                    : 'Kilidli'}
                </Text>
              </Pressable>
            </View>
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
    padding: 16,
  },
  card: {
    width: 520,
    maxWidth: '95%',
    backgroundColor: '#131B2E',
    borderColor: 'rgba(247, 183, 49, 0.52)',
    borderWidth: 1.5,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerMedal: {
    width: 24,
    height: 24,
  },
  title: {
    color: '#FFE07D',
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
  rewardToast: {
    backgroundColor: 'rgba(34, 197, 94, 0.22)',
    borderColor: '#4ADE80',
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 5,
    alignItems: 'center',
  },
  rewardToastText: {
    color: '#86EFAC',
    fontSize: 12.5,
    fontWeight: '900',
  },
  splitRow: {
    flexDirection: 'row',
    gap: 12,
  },
  tasksCol: {
    flex: 1,
    gap: 8,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.055)',
    borderColor: 'rgba(182, 204, 232, 0.22)',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  taskInfo: {
    flex: 1,
    gap: 5,
  },
  taskHeaderLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  taskTitle: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
  },
  taskProgText: {
    color: '#93C5FD',
    fontSize: 11,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  progTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    overflow: 'hidden',
  },
  progFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: '#38BDF8',
  },
  progFillDone: {
    backgroundColor: '#4ADE80',
  },
  claimBtn: {
    minWidth: 78,
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
  },
  claimBtnReady: {
    backgroundColor: '#16A34A',
  },
  claimBtnClaimed: {
    backgroundColor: 'rgba(34, 197, 94, 0.18)',
    borderColor: '#4ADE80',
    borderWidth: 1,
  },
  claimBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
  },
  claimBtnTextDim: {
    color: '#CBD5E1',
  },
  chestCol: {
    width: 136,
    backgroundColor: 'rgba(247, 183, 49, 0.08)',
    borderColor: 'rgba(247, 183, 49, 0.34)',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  chestImg: {
    width: 72,
    height: 72,
  },
  chestDimmed: {
    opacity: 0.55,
  },
  chestLabel: {
    color: '#E2E8F0',
    fontSize: 11,
    fontWeight: '800',
    textAlign: 'center',
  },
  chestReward: {
    color: '#FFE07D',
    fontSize: 13,
    fontWeight: '900',
  },
  chestBtn: {
    width: '100%',
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
  },
  chestBtnReady: {
    backgroundColor: '#D97706',
  },
  chestBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.96 }],
  },
});
