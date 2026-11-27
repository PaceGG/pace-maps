import { colors } from "@/constants/colors";
import { DatabaseProvider } from "@/contexts/DatabaseContext";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";

export default function RootLayout() {
  return (
    <DatabaseProvider>
      <Stack
        screenOptions={{
          headerStyle: {
            backgroundColor: colors.primary,
          },
          headerTitleStyle: {
            color: colors.foreground,
          },
          headerTitleAlign: "center",
          headerTintColor: colors.foreground,
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
      </Stack>
      <StatusBar style="light" />
    </DatabaseProvider>
  );
}
