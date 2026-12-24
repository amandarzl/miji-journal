import { SymbolView, type SymbolViewProps } from "expo-symbols";

// iOS uses SF Symbols; Android and web use Material Symbols.
const ICONS = {
  home: { ios: "house", android: "home", web: "home" },
  journal: { ios: "book", android: "menu_book", web: "menu_book" },
  calendar: { ios: "calendar", android: "calendar_month", web: "calendar_month" },
  room: { ios: "sofa", android: "chair", web: "chair" },
  pets: { ios: "pawprint", android: "pets", web: "pets" },
  walk: { ios: "figure.walk", android: "directions_walk", web: "directions_walk" },
  meal: { ios: "fork.knife", android: "restaurant", web: "restaurant" },
  sleep: { ios: "moon", android: "bedtime", web: "bedtime" },
  health: { ios: "cross.case", android: "medical_services", web: "medical_services" },
  weight: { ios: "scalemass", android: "monitor_weight", web: "monitor_weight" },
  coin: { ios: "dollarsign.circle", android: "paid", web: "paid" },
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
  lock: { ios: "lock", android: "lock", web: "lock" },
  inRoom: { ios: "checkmark.circle", android: "check_circle", web: "check_circle" },
  rug: { ios: "square.grid.3x3", android: "texture", web: "texture" },
  plant: { ios: "leaf", android: "potted_plant", web: "potted_plant" },
  lamp: { ios: "lamp.floor", android: "floor_lamp", web: "floor_lamp" },
  table: { ios: "table.furniture", android: "table_restaurant", web: "table_restaurant" },
  basket: { ios: "basket", android: "shopping_basket", web: "shopping_basket" },
  wall: { ios: "photo.artframe", android: "wall_art", web: "wall_art" },
  down: { ios: "chevron.down", android: "expand_more", web: "expand_more" },
} satisfies Record<string, SymbolViewProps["name"]>;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 20, color }: { name: IconName; size?: number; color: string }) {
  return <SymbolView name={ICONS[name]} size={size} tintColor={color} />;
}
