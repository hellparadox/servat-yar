import { Stack } from "expo-router";
import React from "react";

export default function BillsLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      {/* New Bill lives INSIDE the bills tab stack: it can never be the entry
          screen and the tab bar stays underneath it (default card, no modal). */}
      <Stack.Screen name="add-bill" />
    </Stack>
  );
}
