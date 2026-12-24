import { Text } from "@/components/Themed";

// react-native-maps is native-only; on the web the list below the map still works.
export default function PlacesMap() {
  return <Text style={{ padding: 20, borderRadius: 26, overflow: "hidden", textAlign: "center", color: "#53635b", backgroundColor: "#e6eddf" }}>The map is available in the phone app.</Text>;
}
