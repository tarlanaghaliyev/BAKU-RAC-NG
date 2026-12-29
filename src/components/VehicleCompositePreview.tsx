import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { UI_ASSETS, VEHICLE_SPRITES } from '../data/assets';
import { getVehicleById } from '../data/vehicles';
import type { VehicleId } from '../types/game';

interface VehicleCompositePreviewProps {
  vehicleId: VehicleId;
  /** Desired rendered width of the chassis sprite in dp. */
  width: number;
  showDriver?: boolean;
  showShadow?: boolean;
  dimmed?: boolean;
}

/**
 * Live studio vehicle preview composed from real chassis, driver, and wheel PNG sprites
 * with fadeDuration={0} so there is never a dark flash or floating driver frame.
 */
export const VehicleCompositePreview: React.FC<VehicleCompositePreviewProps> = ({
  vehicleId,
  width,
  showDriver = true,
  showShadow = false,
  dimmed = false,
}) => {
  const meta = VEHICLE_SPRITES[vehicleId] ?? VEHICLE_SPRITES.car_07;
  const isMotoRider = getVehicleById(vehicleId).riderType === 'moto';
  const shouldDrawDriver = showDriver && meta.showDriver;

  const chassisH = width / meta.aspect;
  const wheelSize = width * meta.wheelWidthFrac;
  const drvW = width * meta.drvSizeFrac;
  const drvH = isMotoRider ? drvW / (157 / 280) : drvW;

  const drvTopRaw = meta.drvV * chassisH - drvH * 0.5;
  const topPad = shouldDrawDriver && drvTopRaw < 0 ? Math.ceil(-drvTopRaw) + 2 : 0;

  const wheelCenterY = topPad + meta.vWheel * chassisH;
  const wheelBottom = wheelCenterY + wheelSize * 0.5;
  const chassisBottom = topPad + chassisH;
  const shadowExtra = showShadow ? Math.max(6, width * 0.035) : 2;
  const containerH = Math.ceil(Math.max(wheelBottom, chassisBottom) + shadowExtra);

  const rearLeft = meta.uRear * width - wheelSize * 0.5;
  const frontLeft = meta.uFront * width - wheelSize * 0.5;
  const wheelTop = wheelCenterY - wheelSize * 0.5;

  const drvLeft = meta.drvU * width - drvW * 0.5;
  const drvTop = topPad + drvTopRaw;

  return (
    <View
      style={[
        styles.root,
        { width, height: containerH, opacity: dimmed ? 0.52 : 1 },
      ]}
    >
      {showShadow ? (
        <View
          style={[
            styles.floorShadow,
            {
              width: width * 0.86,
              height: Math.max(9, width * 0.06),
              left: width * 0.07,
              top: wheelBottom - Math.max(4, width * 0.03),
              borderRadius: width * 0.43,
            },
          ]}
        />
      ) : null}

      {shouldDrawDriver && !isMotoRider ? (
        <Image
          source={UI_ASSETS.driver}
          fadeDuration={0}
          resizeMode="contain"
          style={[
            styles.layer,
            {
              left: drvLeft,
              top: drvTop,
              width: drvW,
              height: drvH,
            },
          ]}
        />
      ) : null}

      <Image
        source={meta.chassis}
        fadeDuration={0}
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

      <Image
        source={meta.wheel}
        fadeDuration={0}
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
        fadeDuration={0}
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

      {shouldDrawDriver && isMotoRider ? (
        <Image
          source={UI_ASSETS.driverMoto}
          fadeDuration={0}
          resizeMode="contain"
          style={[
            styles.layer,
            {
              left: drvLeft,
              top: drvTop,
              width: drvW,
              height: drvH,
            },
          ]}
        />
      ) : null}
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
    backgroundColor: 'rgba(0, 0, 0, 0.42)',
  },
});
