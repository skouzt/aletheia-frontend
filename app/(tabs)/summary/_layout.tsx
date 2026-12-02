import { Stack } from 'expo-router';

export default function SummaryLayout() {
  return <Stack screenOptions={{ headerShown: false, animation: "fade", contentStyle: { backgroundColor: "#000" } }} />;
}