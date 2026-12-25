import { SymbolView, type SymbolViewProps } from "expo-symbols";

// iOS uses SF Symbols; Android and web use Material Symbols.
const ICONS = {
  home: { ios: "house", android: "home", web: "home" },
  journal: { ios: "book", android: "menu_book", web: "menu_book" },
  care: { ios: "heart", android: "favorite", web: "favorite" },
  calendar: { ios: "calendar", android: "calendar_month", web: "calendar_month" },
  pets: { ios: "pawprint", android: "pets", web: "pets" },
  walk: { ios: "figure.walk", android: "directions_walk", web: "directions_walk" },
  meal: { ios: "fork.knife", android: "restaurant", web: "restaurant" },
  sleep: { ios: "moon", android: "bedtime", web: "bedtime" },
  health: { ios: "cross.case", android: "medical_services", web: "medical_services" },
  weight: { ios: "scalemass", android: "monitor_weight", web: "monitor_weight" },
  pin: { ios: "mappin.and.ellipse", android: "location_on", web: "location_on" },
  plus: { ios: "plus", android: "add", web: "add" },
  check: { ios: "checkmark", android: "check", web: "check" },
  close: { ios: "xmark", android: "close", web: "close" },
  next: { ios: "chevron.right", android: "chevron_right", web: "chevron_right" },
  back: { ios: "chevron.left", android: "chevron_left", web: "chevron_left" },
  settings: { ios: "gearshape", android: "settings", web: "settings" },
  sparkle: { ios: "sparkles", android: "auto_awesome", web: "auto_awesome" },
  store: { ios: "bag", android: "storefront", web: "storefront" },
  groomer: { ios: "scissors", android: "content_cut", web: "content_cut" },
  more: { ios: "ellipsis", android: "more_horiz", web: "more_horiz" },
  edit: { ios: "pencil", android: "edit", web: "edit" },
  share: { ios: "person.badge.plus", android: "person_add", web: "person_add" },
  camera: { ios: "camera.fill", android: "photo_camera", web: "photo_camera" },
  trash: { ios: "trash", android: "delete", web: "delete" },
  folder: { ios: "folder", android: "folder", web: "folder" },
  search: { ios: "magnifyingglass", android: "search", web: "search" },
  send: { ios: "paperplane", android: "send", web: "send" },
  pen: { ios: "square.and.pencil", android: "edit_square", web: "edit_square" },
  addTo: { ios: "square.stack.3d.up", android: "library_add", web: "library_add" },
  sliders: { ios: "slider.horizontal.3", android: "tune", web: "tune" },
  palette: { ios: "paintpalette", android: "palette", web: "palette" },
  looks: { ios: "camera.filters", android: "filter_vintage", web: "filter_vintage" },
  details: { ios: "textformat", android: "text_fields", web: "text_fields" },
  photos: { ios: "photo.on.rectangle", android: "photo_library", web: "photo_library" },
  size: { ios: "aspectratio", android: "aspect_ratio", web: "aspect_ratio" },
  mic: { ios: "mic", android: "mic", web: "mic" },
  music: { ios: "music.note", android: "music_note", web: "music_note" },
  link: { ios: "link", android: "link", web: "link" },
  play: { ios: "play.fill", android: "play_arrow", web: "play_arrow" },
  pause: { ios: "pause.fill", android: "pause", web: "pause" },
  stop: { ios: "stop.fill", android: "stop", web: "stop" },
  done: { ios: "checkmark.circle", android: "check_circle", web: "check_circle" },
  eventOff: { ios: "calendar.badge.minus", android: "event_busy", web: "event_busy" },
  down: { ios: "chevron.down", android: "expand_more", web: "expand_more" },
} satisfies Record<string, SymbolViewProps["name"]>;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 20, color }: { name: IconName; size?: number; color: string }) {
  return <SymbolView name={ICONS[name]} size={size} tintColor={color} />;
}
