import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import { MAX_SCHEDULED_REMINDERS, reminderDate, reminderIdentifier, staleReminderIds, type Appointment } from "./logic";

const CHANNEL_ID = "reminders";
const supported = Platform.OS !== "web";
const idFor = reminderIdentifier;

if (supported) {
  // Show reminders even while the app is open.
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: false,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

async function ensureChannel() {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: "Appointment reminders",
      // eslint-disable-next-line import/namespace -- enum is re-exported at runtime; the lint rule cannot follow the re-export
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
}

/** Ask for permission if we still can. Returns whether reminders can be delivered. */
export async function ensureNotificationPermission(): Promise<boolean> {
  if (!supported) return false;
  await ensureChannel(); // Android 13+ needs the channel to exist before the permission prompt
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

/**
 * Make this device's scheduled reminders match the given appointments (all for one pet):
 * schedule the upcoming ones, cancel the cancelled/past/no-reminder ones.
 * Never prompts for permission; does nothing if it was not granted.
 */
export async function syncReminders(appointments: Appointment[], petName: string): Promise<void> {
  if (!supported) return;
  const perms = await Notifications.getPermissionsAsync();
  if (!perms.granted) return;
  await ensureChannel();

  const now = new Date();
  const upcoming = appointments
    .map((a) => ({ a, fireAt: reminderDate(a, now) }))
    .filter((x): x is { a: Appointment; fireAt: Date } => x.fireAt !== null)
    .sort((x, y) => +x.fireAt - +y.fireAt)
    .slice(0, MAX_SCHEDULED_REMINDERS);
  const keep = new Set(upcoming.map((x) => x.a.id));

  await Promise.all(appointments.filter((a) => !keep.has(a.id)).map((a) => Notifications.cancelScheduledNotificationAsync(idFor(a.id))));

  await Promise.all(
    upcoming.map(({ a, fireAt }) =>
      // Same identifier replaces any earlier schedule for this appointment.
      Notifications.scheduleNotificationAsync({
        identifier: idFor(a.id),
        content: {
          title: `${a.title} · ${petName}`,
          body: `Starts at ${new Date(a.start_time).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`,
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: fireAt, channelId: CHANNEL_ID },
      }),
    ),
  );
}

/**
 * Make this phone’s reminders match ALL of the user’s upcoming appointments (every pet), not just one pet.
 * Also removes any miji reminder whose appointment is gone, cancelled, completed or no longer wants a reminder,
 * e.g. after a delete or edit made on another device. Never prompts for permission.
 */
export async function syncAllReminders(upcoming: Appointment[], petNameById: Record<string, string>): Promise<void> {
  if (!supported) return;
  const perms = await Notifications.getPermissionsAsync();
  if (!perms.granted) return;
  await ensureChannel();

  const now = new Date();
  const wanted = upcoming
    .map((a) => ({ a, fireAt: reminderDate(a, now) }))
    .filter((x): x is { a: Appointment; fireAt: Date } => x.fireAt !== null)
    .sort((x, y) => +x.fireAt - +y.fireAt)
    .slice(0, MAX_SCHEDULED_REMINDERS);

  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const keep = new Set(wanted.map((x) => idFor(x.a.id)));
  await Promise.all(staleReminderIds(scheduled.map((n) => n.identifier), keep).map((id) => Notifications.cancelScheduledNotificationAsync(id)));

  await Promise.all(
    wanted.map(({ a, fireAt }) =>
      Notifications.scheduleNotificationAsync({
        identifier: idFor(a.id),
        content: {
          title: `${a.title} · ${petNameById[a.pet_id] ?? "your pet"}`,
          body: `Starts at ${new Date(a.start_time).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`,
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: fireAt, channelId: CHANNEL_ID },
      }),
    ),
  );
}

/** Whether notifications are currently allowed (never prompts). */
export async function notificationsAllowed(): Promise<boolean> {
  if (!supported) return false;
  return (await Notifications.getPermissionsAsync()).granted;
}

/** Cancel one appointment’s reminder, e.g. right after deleting it. */
export async function cancelReminder(appointmentId: string): Promise<void> {
  if (!supported) return;
  await Notifications.cancelScheduledNotificationAsync(idFor(appointmentId));
}

/** Remove every reminder on this device (used on sign-out so the next user doesn't see them). */
export async function cancelAllReminders(): Promise<void> {
  if (!supported) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
}
