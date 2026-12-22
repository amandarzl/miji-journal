import { File, Paths } from "expo-file-system";
import { Share } from "react-native";

import { buildIcs, shareText, type Appointment } from "./logic";

/**
 * Hand the appointment to the share sheet as a calendar file; on iPhone, choosing "Calendar" adds it with its alarm.
 * If writing the file fails, shares the plain-text summary instead. Returns false only when nothing could be shared.
 */
export async function shareAsCalendarFile(a: Appointment, petName: string | undefined, petLines: string[] = []): Promise<boolean> {
  try {
    const file = new File(Paths.cache, `miji-${a.id}.ics`);
    if (!file.exists) file.create();
    file.write(buildIcs(a, petName));
    await Share.share({ url: file.uri });
    return true;
  } catch {
    try {
      await Share.share({ message: shareText(a, petName, petLines) });
      return true;
    } catch {
      return false;
    }
  }
}

/** Share the plain-text summary (Messages, WhatsApp, email…). */
export async function shareAppointmentText(a: Appointment, petName: string | undefined, petLines: string[] = []): Promise<void> {
  await Share.share({ message: shareText(a, petName, petLines) });
}
