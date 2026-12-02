import * as Notifications from "expo-notifications";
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
  /** Защита от гонок: маркеры, для которых уже идёт создание уведомления */
  private pending = new Set<number>();

  async requestPermissions(): Promise<boolean> {
    const { status: existing } = await Notifications.getPermissionsAsync();
    if (existing === "granted") return true;

    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== "granted") {
      throw new Error("Разрешение на уведомления не получено");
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
    // 1. Уже показано — выходим
    if (this.activeNotifications.has(marker.id)) return;
    // 2. Уже в процессе создания — выходим (защита от гонки)
    if (this.pending.has(marker.id)) return;

    this.pending.add(marker.id);
    try {
      const notificationId = await Notifications.scheduleNotificationAsync({
        content: {
          title: "Вы рядом с меткой!",
          body: `Вы находитесь рядом с точкой «${marker.name}».`,
          data: { markerId: marker.id },
        },
        trigger: null, // сразу
      });

      // Перепроверка: пока ждали — метку могли удалить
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
    // Если создание ещё в процессе — просто снимаем флаг pending,
    // showNotification сам отменит уведомление после await.
    this.pending.delete(markerId);

    const notification = this.activeNotifications.get(markerId);
    if (!notification) return;

    try {
      await Notifications.cancelScheduledNotificationAsync(
        notification.notificationId,
      );
    } catch (e) {
      // Уведомление могло быть уже удалено пользователем — не критично
      console.warn("cancelScheduledNotificationAsync failed:", e);
    } finally {
      this.activeNotifications.delete(markerId);
    }
  }

  /** Очистить все активные уведомления (например, при размонтировании экрана) */
  async removeAll(): Promise<void> {
    const ids = this.getActiveMarkerIds();
    await Promise.all(ids.map((id) => this.removeNotification(id)));
  }
}

export const notificationManager = new NotificationManager();
