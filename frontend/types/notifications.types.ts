import type { NotificationPreferencesUpdate } from "@/lib/api/notifications";

export interface NotificationPrefRow {
  key: keyof NotificationPreferencesUpdate;
  label: string;
  description: string;
}

export type {
  NotificationItem,
  NotificationPreferencesUpdate,
} from "@/lib/api/notifications";
