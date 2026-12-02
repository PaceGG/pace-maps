import * as Location from "expo-location";
import { useCallback, useEffect, useRef, useState } from "react";
import type MapView from "react-native-maps";

export interface LocationConfig {
  accuracy: Location.Accuracy;
  timeInterval: number; // мс
  distanceInterval: number; // м
}

export const DEFAULT_LOCATION_CONFIG: LocationConfig = {
  accuracy: Location.Accuracy.Balanced,
  timeInterval: 5000,
  distanceInterval: 5,
};

/** Регион, на который анимируем камеру */
const DEFAULT_CAMERA_DELTA = 0.05;
const CAMERA_ANIMATION_MS = 1000;

export interface UseLocationResult {
  location: Location.LocationObject | null;
  error: string | null;
  isLoading: boolean;
  isTracking: boolean;
  /** Перейти к текущей позиции (или запросить её, если ещё нет) */
  goToMyLocation: () => Promise<void>;
  /** Перезапустить трекинг (например, после отказа в разрешении) */
  retry: () => void;
}

interface UseLocationOptions {
  config?: LocationConfig;
  enabled?: boolean;
  /**
   * Геттер на MapView. Передаём функцию, а не сам ref,
   * чтобы хук не зависел от react-native-maps и не тянул его типы.
   */
  getMapRef?: () => MapView | null;
  /** Колбэк на случай ошибки, чтобы UI мог показать Alert */
  onError?: (message: string) => void;
}

export const useLocation = ({
  config = DEFAULT_LOCATION_CONFIG,
  enabled = true,
  getMapRef,
  onError,
}: UseLocationOptions = {}): UseLocationResult => {
  const [location, setLocation] = useState<Location.LocationObject | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isTracking, setIsTracking] = useState(false);
  const [retryToken, setRetryToken] = useState(0);

  // чтобы onError не пересоздавал эффект при каждом рендере
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  const retry = useCallback(() => setRetryToken((t) => t + 1), []);

  // --- подписка на обновления ---
  useEffect(() => {
    if (!enabled) return;

    let subscription: Location.LocationSubscription | undefined;
    let cancelled = false;

    const setup = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (cancelled) return;

        if (status !== "granted") {
          const msg = "Доступ к местоположению не разрешён";
          setError(msg);
          onErrorRef.current?.(msg);
          setIsLoading(false);
          return;
        }

        const servicesEnabled = await Location.hasServicesEnabledAsync();
        if (cancelled) return;
        if (!servicesEnabled) {
          const msg = "Службы геолокации отключены";
          setError(msg);
          onErrorRef.current?.(msg);
          setIsLoading(false);
          return;
        }

        subscription = await Location.watchPositionAsync(
          {
            accuracy: config.accuracy,
            timeInterval: config.timeInterval,
            distanceInterval: config.distanceInterval,
          },
          (loc) => {
            if (cancelled) return;
            setLocation(loc);
            setError(null);
            setIsLoading(false);
          },
        );

        if (cancelled) {
          subscription.remove();
          return;
        }
        setIsTracking(true);
      } catch (e) {
        if (cancelled) return;
        const msg =
          e instanceof Error ? e.message : "Не удалось запустить геолокацию";
        console.error("useLocation setup failed:", e);
        setError(msg);
        onErrorRef.current?.(msg);
        setIsLoading(false);
      }
    };

    setup();

    return () => {
      cancelled = true;
      subscription?.remove();
      subscription = undefined;
      setIsTracking(false);
    };
  }, [
    enabled,
    retryToken,
    config.accuracy,
    config.timeInterval,
    config.distanceInterval,
  ]);

  // --- переход к текущей позиции ---
  const goToMyLocation = useCallback(async () => {
    const animateTo = (lat: number, lon: number) => {
      getMapRef?.()?.animateToRegion(
        {
          latitude: lat,
          longitude: lon,
          latitudeDelta: DEFAULT_CAMERA_DELTA,
          longitudeDelta: DEFAULT_CAMERA_DELTA,
        },
        CAMERA_ANIMATION_MS,
      );
    };

    // 1. Уже есть координаты — просто анимируем
    if (location) {
      animateTo(location.coords.latitude, location.coords.longitude);
      return;
    }

    // 2. Первого апдейта ещё нет — запрашиваем разово
    setIsLoading(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        const msg = "Отказано в доступе к геолокации.";
        onErrorRef.current?.(msg);
        return;
      }

      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      setLocation(loc); // чтобы пункт 2 увидел координаты
      setError(null);
      animateTo(loc.coords.latitude, loc.coords.longitude);
    } catch (e) {
      console.error("goToMyLocation failed:", e);
      onErrorRef.current?.("Не удалось определить местоположение.");
    } finally {
      setIsLoading(false);
    }
  }, [location, getMapRef]);

  return { location, error, isLoading, isTracking, goToMyLocation, retry };
};
