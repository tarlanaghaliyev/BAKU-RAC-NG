import React from 'react';
import { StyleSheet, View } from 'react-native';

interface BlackGoldIconProps {
  size?: number;
}

/**
 * Glossy black-and-gold Azerbaijan "Qara Qızıl" (Black Gold) oil drop emblem.
 * Pure React Native Views so it renders identically on iOS, Android, and Web.
 */
export const BlackGoldIcon: React.FC<BlackGoldIconProps> = ({ size = 18 }) => {
  const dropSize = Math.round(size * 0.74);
  return (
    <View
      pointerEvents="none"
      style={[
        styles.wrap,
        {
          width: size,
          height: size,
        },
      ]}
    >
      <View
        style={[
          styles.drop,
          {
            width: dropSize,
            height: dropSize,
            borderRadius: dropSize * 0.5,
            borderTopLeftRadius: 2,
          },
        ]}
      >
        <View
          style={[
            styles.sheen,
            {
              width: Math.max(3, Math.round(dropSize * 0.28)),
              height: Math.max(4, Math.round(dropSize * 0.42)),
              borderRadius: Math.max(2, Math.round(dropSize * 0.2)),
            },
          ]}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  drop: {
    backgroundColor: '#0E1117',
    borderWidth: 1.8,
    borderColor: '#F59E0B',
    transform: [{ rotate: '45deg' }, { translateY: 1 }],
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingRight: 2,
    shadowColor: '#FACC15',
    shadowOpacity: 0.55,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 0 },
  },
  sheen: {
    backgroundColor: '#FEF08A',
    opacity: 0.9,
    transform: [{ rotate: '-45deg' }],
  },
});
