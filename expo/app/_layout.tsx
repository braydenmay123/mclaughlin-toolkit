import { Stack } from "expo-router";
import Colors from "@/constants/colors";

export const unstable_settings = {
  initialRouteName: "(app)",
};

/**
 * Root layout: a header-less Stack so screens outside the (app) group
 * (asset map, education, tax and large-purchase calculators, advisor tools)
 * keep navigation history and the native back gesture.
 * The (app) group holds the providers.
 */
export default function RootLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: Colors.background },
      }}
    />
  );
}
