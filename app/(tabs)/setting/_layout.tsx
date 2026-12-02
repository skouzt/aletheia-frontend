import { Stack } from 'expo-router';

export default function settingLayout() {
  return <Stack screenOptions={{ headerShown: false, animation: "fade", contentStyle: { backgroundColor: "#000" } }} />;
}
