import { Tabs } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/src/Icon';
import { C, fontFor } from '@/src/theme';

const tab = (title: string, icon: IconName) => ({
  title,
  tabBarIcon: ({ focused }: { focused: boolean }) => (
    <View style={{ width: 44, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: focused ? '#e4efdb' : 'transparent' }}>
      <Icon name={icon} size={21} color={focused ? C.green : C.muted} />
    </View>
  ),
});

export default function TabLayout() {
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: C.green,
        tabBarInactiveTintColor: C.muted,
        tabBarStyle: { backgroundColor: C.card, borderTopColor: C.line, height: 62 + insets.bottom, paddingTop: 6 },
        tabBarIconStyle: { width: 44, height: 28 },
        tabBarLabelStyle: { fontFamily: fontFor('600'), fontSize: 12, marginTop: 3 },
        headerShown: false,
      }}>
      <Tabs.Screen name="index" options={tab('Home', 'home')} />
      <Tabs.Screen name="journal" options={tab('Journal', 'journal')} />
      <Tabs.Screen name="calendar" options={tab('Calendar', 'calendar')} />
      <Tabs.Screen name="room" options={tab('Room', 'room')} />
      <Tabs.Screen name="pets" options={tab('Pets', 'pets')} />
    </Tabs>
  );
}
