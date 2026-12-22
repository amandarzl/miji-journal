import { SymbolView } from 'expo-symbols';
import { Tabs } from 'expo-router';

import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';

const tab = (title: string, ios: string, android: string) => ({
  title,
  tabBarIcon: ({ color }: { color: unknown }) => (
    <SymbolView name={{ ios, android, web: android } as never} tintColor={color as string} size={26} />
  ),
});

export default function TabLayout() {
  const colorScheme = useColorScheme();

  return (
    <Tabs screenOptions={{ tabBarActiveTintColor: Colors[colorScheme].tint }}>
      <Tabs.Screen name="index" options={tab('Home', 'house', 'home')} />
      <Tabs.Screen name="journal" options={tab('Journal', 'book', 'menu_book')} />
      <Tabs.Screen name="calendar" options={tab('Calendar', 'calendar', 'calendar_month')} />
      <Tabs.Screen name="room" options={{ ...tab('Room', 'sofa', 'chair'), headerShown: false }} />
      <Tabs.Screen name="pets" options={tab('Pets', 'pawprint', 'pets')} />
    </Tabs>
  );
}
