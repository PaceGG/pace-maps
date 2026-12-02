import * as Notifications from "expo-notifications";
import { Alert } from "react-native";
import type { ActiveNotification, MarkerData } from "../types";

// Глобальный обработчик — показывать уведомление, когда приложение активно
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export class NotificationManager {
  private activeNotifications = new Map<number, ActiveNotification>();
  private pending = new Set<number>();

  async requestPermissions(): Promise<boolean> {
    const { status: existing } = await Notifications.getPermissionsAsync();
    if (existing === "granted") return true;

    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Разрешение на уведомления не получено");
      return false;
    }
    return true;
  }

  isActive(markerId: number): boolean {
    return this.activeNotifications.has(markerId);
  }

  getActiveMarkerIds(): number[] {
    return Array.from(this.activeNotifications.keys());
  }

  async showNotification(marker: MarkerData): Promise<void> {
    if (this.activeNotifications.has(marker.id)) return;
    if (this.pending.has(marker.id)) return;

    this.pending.add(marker.id);
    try {
      const notificationId = await Notifications.scheduleNotificationAsync({
        content: {
          title: "Вы рядом с меткой!",
          body: `Вы находитесь рядом с точкой: ${marker.name}.`,
          data: { markerId: marker.id },
        },
        trigger: null,
      });

      if (!this.pending.has(marker.id)) {
        await Notifications.cancelScheduledNotificationAsync(notificationId);
        return;
      }

      this.activeNotifications.set(marker.id, {
        markerId: marker.id,
        notificationId,
        timestamp: Date.now(),
      });
    } finally {
      this.pending.delete(marker.id);
    }
  }

  async removeNotification(markerId: number): Promise<void> {
    this.pending.delete(markerId);

    const notification = this.activeNotifications.get(markerId);
    if (!notification) return;

    try {
      await Notifications.cancelScheduledNotificationAsync(
        notification.notificationId,
      );
    } catch (error) {
      console.warn("cancelScheduledNotificationAsync failed:", error);
    } finally {
      this.activeNotifications.delete(markerId);
    }
  }

  async removeAll(): Promise<void> {
    const ids = this.getActiveMarkerIds();
    await Promise.all(ids.map((id) => this.removeNotification(id)));
  }
}

export const notificationManager = new NotificationManager();
