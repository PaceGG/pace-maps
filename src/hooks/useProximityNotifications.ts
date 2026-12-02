import { MarkerData, ProximityConfig } from "@/types";
import type { LocationObject } from "expo-location";
import { useEffect, useRef } from "react";
import { notificationManager } from "../services/notifications";
import { checkProximity, DEFAULT_PROXIMITY } from "../services/proximity";

interface Params {
  location: LocationObject | null;
  markers: MarkerData[];
  config?: ProximityConfig;
  enabled?: boolean;
}

export const useProximityNotifications = ({
  location,
  markers,
  config = DEFAULT_PROXIMITY,
  enabled = true,
}: Params) => {
  // Актуальные markers без перезапуска эффекта на каждый рендер
  const markersRef = useRef(markers);
  markersRef.current = markers;

  // Запрос разрешений один раз
  useEffect(() => {
    notificationManager
      .requestPermissions()
      .catch((e) => console.warn("Notification permission:", e.message));
  }, []);

  // Проверка приближения при каждом обновлении координат
  useEffect(() => {
    if (!enabled || !location) return;
    checkProximity(location, markersRef.current, config);
  }, [location, enabled, config.thresholdMeters, config.hysteresisMeters]);

  // Очистка уведомлений при удалении меток или размонтировании
  useEffect(() => {
    const existingIds = new Set(markers.map((m) => m.id));
    for (const id of notificationManager.getActiveMarkerIds()) {
      if (!existingIds.has(id)) {
        notificationManager.removeNotification(id);
      }
    }
  }, [markers]);

  useEffect(() => {
    return () => {
      // при размонтировании снимаем все уведомления этого экрана
      notificationManager.removeAll();
    };
  }, []);
};
