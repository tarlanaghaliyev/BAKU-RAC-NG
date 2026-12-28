import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { UI_ASSETS, VEHICLE_SPRITES } from '../data/assets';
import type { VehicleId } from '../types/game';

interface VehicleCompositePreviewProps {
  vehicleId: VehicleId;
  /** Desired rendered width of the chassis sprite in dp. */
  width: number;
  showDriver?: boolean;
  showShadow?: boolean;
}

/**
 * Live studio vehicle preview composed from the real chassis, driver, and wheel PNG sprites
 * using pixel-calibrated wheel-arch and driver coordinates.
 */
export const VehicleCompositePreview: React.FC<VehicleCompositePreviewProps> = ({
  vehicleId,
  width,
  showDriver = true,
  showShadow = false,
}) => {
  const meta = VEHICLE_SPRITES[vehicleId];
  const chassisH = width / meta.aspect;
  const wheelSize = width * meta.wheelWidthFrac;
  const drvSize = width * meta.drvSizeFrac;

  // Allow headroom above chassis top (e.g. moped rider) and bottom extension for tall wheels (Niva)
  const drvTopRaw = meta.drvV * chassisH - drvSize * 0.5;
  const topPad = showDriver && drvTopRaw < 0 ? Math.ceil(-drvTopRaw) + 2 : 0;

  const wheelCenterY = topPad + meta.vWheel * chassisH;
  const wheelBottom = wheelCenterY + wheelSize * 0.5;
  const chassisBottom = topPad + chassisH;
  const shadowExtra = showShadow ? Math.max(6, width * 0.035) : 2;
  const containerH = Math.ceil(Math.max(wheelBottom, chassisBottom) + shadowExtra);

  const rearLeft = meta.uRear * width - wheelSize * 0.5;
  const frontLeft = meta.uFront * width - wheelSize * 0.5;
  const wheelTop = wheelCenterY - wheelSize * 0.5;

  const drvLeft = meta.drvU * width - drvSize * 0.5;
  const drvTop = topPad + drvTopRaw;

  return (
    <View style={[styles.root, { width, height: containerH }]}>
      {showShadow ? (
        <View
          style={[
            styles.floorShadow,
            {
              width: width * 0.88,
              height: Math.max(10, width * 0.065),
              left: width * 0.06,
              top: wheelBottom - Math.max(5, width * 0.032),
              borderRadius: width * 0.44,
            },
          ]}
        />
      ) : null}

      {/* 1. Driver inside open cabin window / on moped saddle */}
      {showDriver ? (
        <Image
          source={UI_ASSETS.driver}
          resizeMode="contain"
          style={[
            styles.layer,
            {
              left: drvLeft,
              top: drvTop,
              width: drvSize,
              height: drvSize,
            },
          ]}
        />
      ) : null}

      {/* 2. Chassis sprite with transparent wheel arches */}
      <Image
        source={meta.chassis}
        resizeMode="contain"
        style={[
          styles.layer,
          {
            left: 0,
            top: topPad,
            width,
            height: chassisH,
          },
        ]}
      />

      {/* 3. Rear & Front Wheel sprites tucked cleanly into wheel arches */}
      <Image
        source={meta.wheel}
        resizeMode="contain"
        style={[
          styles.layer,
          {
            left: rearLeft,
            top: wheelTop,
            width: wheelSize,
            height: wheelSize,
          },
        ]}
      />
      <Image
        source={meta.wheel}
        resizeMode="contain"
        style={[
          styles.layer,
          {
            left: frontLeft,
            top: wheelTop,
            width: wheelSize,
            height: wheelSize,
          },
        ]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    position: 'relative',
  },
  layer: {
    position: 'absolute',
  },
  floorShadow: {
    position: 'absolute',
    backgroundColor: 'rgba(0, 0, 0, 0.52)',
  },
});
