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
  const markersRef = useRef(markers);
  markersRef.current = markers;

  useEffect(() => {
    notificationManager.requestPermissions();

    return () => {
      notificationManager.removeAll();
    };
  }, []);

  useEffect(() => {
    if (!enabled || !location) return;
    checkProximity(location, markersRef.current, config);
  }, [location, enabled, config.thresholdMeters, config.hysteresisMeters]);

  useEffect(() => {
    const existingIds = new Set(markers.map((m) => m.id));
    for (const id of notificationManager.getActiveMarkerIds()) {
      if (!existingIds.has(id)) {
        notificationManager.removeNotification(id);
      }
    }
  }, [markers]);
};
