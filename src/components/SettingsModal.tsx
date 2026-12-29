import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import type { AppSettings } from '../types/game';

interface SettingsModalProps {
  visible: boolean;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onOpenStats: () => void;
  onReplayTutorial: () => void;
  onResetProgress: () => void;
  onClose: () => void;
}

/**
 * Clean landscape Settings modal (Sound, Music/Wind, Haptics, Ghost Car, Stats, Replay Tutorial, and 2-step Reset Progress).
 */
export const SettingsModal: React.FC<SettingsModalProps> = ({
  visible,
  settings,
  onUpdateSettings,
  onOpenStats,
  onReplayTutorial,
  onResetProgress,
  onClose,
}) => {
  const [confirmingReset, setConfirmingReset] = useState(false);

  const handleClose = () => {
    setConfirmingReset(false);
    onClose();
  };

  const handleConfirmReset = () => {
    setConfirmingReset(false);
    onResetProgress();
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.title}>AYARLAR</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Bağla"
              onPress={handleClose}
              style={({ pressed }) => [
                styles.closeBtn,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.closeBtnText}>✕</Text>
            </Pressable>
          </View>

          {!confirmingReset ? (
            <View style={styles.body}>
              <View style={styles.row}>
                <View style={styles.rowText}>
                  <Text style={styles.rowLabel}>Səs effektləri</Text>
                  <Text style={styles.rowSub}>Mühərrik, qəpik və oyun səsləri</Text>
                </View>
                <Switch
                  value={settings.soundEnabled}
                  onValueChange={(v) => onUpdateSettings({ soundEnabled: v })}
                  trackColor={{ false: '#334155', true: '#16A34A' }}
                  thumbColor="#F8FAFC"
                />
              </View>

              <View style={styles.row}>
                <View style={styles.rowText}>
                  <Text style={styles.rowLabel}>Musiqi / Xəzri Küləyi</Text>
                  <Text style={styles.rowSub}>Atmosfer və yüksək sürət küləyi</Text>
                </View>
                <Switch
                  value={settings.musicWindEnabled}
                  onValueChange={(v) =>
                    onUpdateSettings({ musicWindEnabled: v })
                  }
                  trackColor={{ false: '#334155', true: '#16A34A' }}
                  thumbColor="#F8FAFC"
                />
              </View>

              <View style={styles.row}>
                <View style={styles.rowText}>
                  <Text style={styles.rowLabel}>Titrəmə (Haptics)</Text>
                  <Text style={styles.rowSub}>Qəpik, salto və qəza vibrasiyası</Text>
                </View>
                <Switch
                  value={settings.hapticsEnabled}
                  onValueChange={(v) => onUpdateSettings({ hapticsEnabled: v })}
                  trackColor={{ false: '#334155', true: '#16A34A' }}
                  thumbColor="#F8FAFC"
                />
              </View>

              <View style={styles.row}>
                <View style={styles.rowText}>
                  <Text style={styles.rowLabel}>Manual Çay Nitro</Text>
                  <Text style={styles.rowSub}>
                    Açıq: düymə ilə özün işə sal · Bağlı: avtomatik
                  </Text>
                </View>
                <Switch
                  value={settings.manualNitro}
                  onValueChange={(v) => onUpdateSettings({ manualNitro: v })}
                  trackColor={{ false: '#334155', true: '#F59E0B' }}
                  thumbColor="#F8FAFC"
                />
              </View>

              <View style={styles.row}>
                <View style={styles.rowText}>
                  <Text style={styles.rowLabel}>Rekord Kölgəsi (Ghost)</Text>
                  <Text style={styles.rowSub}>
                    Şəxsi rekordunla canlı yarış
                  </Text>
                </View>
                <Switch
                  value={settings.ghostCarEnabled !== false}
                  onValueChange={(v) =>
                    onUpdateSettings({ ghostCarEnabled: v })
                  }
                  trackColor={{ false: '#334155', true: '#38BDF8' }}
                  thumbColor="#F8FAFC"
                />
              </View>

              <View style={styles.row}>
                <View style={styles.rowText}>
                  <Text style={styles.rowLabel}>Qəza fotosu (Kamera 📷)</Text>
                  <Text style={styles.rowSub}>
                    Qəza və ya finiş anında Polaroid foto çək
                  </Text>
                </View>
                <Switch
                  value={settings.crashPhotoEnabled !== false}
                  onValueChange={(v) =>
                    onUpdateSettings({ crashPhotoEnabled: v })
                  }
                  trackColor={{ false: '#334155', true: '#38BDF8' }}
                  thumbColor="#F8FAFC"
                />
              </View>

              <View style={{ flexDirection: 'row', gap: 8, marginTop: 2 }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Statistika"
                  onPress={() => {
                    onClose();
                    onOpenStats();
                  }}
                  style={({ pressed }) => [
                    styles.cancelBtn,
                    {
                      borderColor: 'rgba(56, 189, 248, 0.55)',
                      backgroundColor: 'rgba(14, 116, 144, 0.25)',
                    },
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={[styles.cancelBtnText, { color: '#7DD3FC' }]} numberOfLines={1}>
                    📊 Statistika
                  </Text>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Təlimi yenidən göstər"
                  onPress={() => {
                    onReplayTutorial();
                    onClose();
                  }}
                  style={({ pressed }) => [
                    styles.cancelBtn,
                    {
                      borderColor: 'rgba(250, 204, 21, 0.5)',
                      backgroundColor: 'rgba(161, 98, 7, 0.22)',
                    },
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[styles.cancelBtnText, { color: '#FEF08A' }]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.82}
                  >
                    🎓 Təlimi yenidən göstər
                  </Text>
                </Pressable>
              </View>

              <View style={styles.divider} />

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="İrəliləyişi sıfırla"
                onPress={() => setConfirmingReset(true)}
                style={({ pressed }) => [
                  styles.resetTriggerBtn,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.resetTriggerText}>
                  Bütün irəliləyişi sıfırla
                </Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.confirmBox}>
              <Text style={styles.confirmTitle}>Əminsiniz?</Text>
              <Text style={styles.confirmDesc}>
                Bütün qəpiklər, açılmış maşınlar, xəritələr və rekordlar
                silinəcək. Bu əməliyyat geri qaytarılmır.
              </Text>
              <View style={styles.confirmActions}>
                <Pressable
                  onPress={() => setConfirmingReset(false)}
                  style={({ pressed }) => [
                    styles.cancelBtn,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.cancelBtnText}>Ləğv et</Text>
                </Pressable>
                <Pressable
                  onPress={handleConfirmReset}
                  style={({ pressed }) => [
                    styles.dangerBtn,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.dangerBtnText}>Bəli, Sıfırla</Text>
                </Pressable>
              </View>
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
    padding: 16,
  },
  card: {
    width: 390,
    maxWidth: '94%',
    backgroundColor: '#131B2E',
    borderColor: 'rgba(182, 204, 232, 0.34)',
    borderWidth: 1.5,
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  title: {
    color: '#F2CC60',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 1.2,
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
  body: {
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  rowText: {
    flex: 1,
  },
  rowLabel: {
    color: '#F4F7FB',
    fontSize: 13,
    fontWeight: '800',
  },
  rowSub: {
    color: '#93A3B8',
    fontSize: 10.5,
    fontWeight: '600',
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    marginVertical: 2,
  },
  resetTriggerBtn: {
    backgroundColor: 'rgba(239, 68, 68, 0.16)',
    borderColor: 'rgba(239, 68, 68, 0.55)',
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
  },
  resetTriggerText: {
    color: '#FCA5A5',
    fontSize: 12.5,
    fontWeight: '800',
  },
  confirmBox: {
    gap: 12,
    paddingVertical: 4,
  },
  confirmTitle: {
    color: '#FF7B72',
    fontSize: 17,
    fontWeight: '900',
    textAlign: 'center',
  },
  confirmDesc: {
    color: '#CBD5E1',
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: 'center',
  },
  confirmActions: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderColor: 'rgba(182, 204, 232, 0.35)',
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  cancelBtnText: {
    color: '#F1F5F9',
    fontSize: 13,
    fontWeight: '800',
  },
  dangerBtn: {
    flex: 1,
    backgroundColor: '#DC2626',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  dangerBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
  },
  pressed: {
    opacity: 0.8,
    transform: [{ scale: 0.96 }],
  },
});
