import { Text } from "@/components/Themed";

// react-native-maps is native-only; on the web the list below the map still works.
export default function PlacesMap() {
  return <Text style={{ opacity: 0.65 }}>The map is available in the phone app.</Text>;
}
