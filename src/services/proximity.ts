import type { LocationObject } from "expo-location";
import type { MarkerData, ProximityConfig } from "../types";
import { notificationManager } from "./notifications";

const EARTH_RADIUS_M = 6_371_000;

export const calculateDistance = (
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number => {
  const toRad = (deg: number) => (deg * Math.PI) / 180;

  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;

  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(a));
};

export const DEFAULT_PROXIMITY: ProximityConfig = {
  thresholdMeters: 100,
  hysteresisMeters: 20, // выход из зоны — на 20 м дальше
};

/**
 * Проверяет расстояние до всех меток и управляет уведомлениями.
 * Возвращает карту markerId -> расстояние (полезно для UI).
 */
export const checkProximity = (
  userLocation: LocationObject,
  markers: MarkerData[],
  config: ProximityConfig = DEFAULT_PROXIMITY,
): Map<number, number> => {
  const { latitude, longitude } = userLocation.coords;
  const distances = new Map<number, number>();
  const hysteresis = config.hysteresisMeters ?? 0;

  for (const marker of markers) {
    const distance = calculateDistance(
      latitude,
      longitude,
      marker.latitude,
      marker.longitude,
    );
    distances.set(marker.id, distance);

    const isActive = notificationManager.isActive(marker.id);

    if (!isActive && distance <= config.thresholdMeters) {
      // Вошли в зону — показываем (fire-and-forget, менеджер сам защитит от дублей)
      notificationManager
        .showNotification(marker)
        .catch((e) => console.warn("showNotification failed:", e));
    } else if (isActive && distance > config.thresholdMeters + hysteresis) {
      // Вышли из зоны с запасом — убираем
      notificationManager
        .removeNotification(marker.id)
        .catch((e) => console.warn("removeNotification failed:", e));
    }
  }

  return distances;
};
