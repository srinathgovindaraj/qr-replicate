import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { NotificationProvider } from '@/contexts/NotificationContext';
import { getDatabase } from '@/database/sqlite';
import { useTheme } from '@/hooks/useTheme';
import { ThemeProvider } from '@/theme/ThemeContext';

void SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { colors, isDark } = useTheme();

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="index" options={{ animation: 'none' }} />
        <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
        <Stack.Screen
          name="scanner"
          options={{
            animation: 'slide_from_bottom',
            contentStyle: { backgroundColor: '#000000' },
          }}
        />
        <Stack.Screen name="preview" />
        <Stack.Screen name="compare" />
        <Stack.Screen
          name="fullscreen"
          options={{
            animation: 'fade',
            presentation: 'fullScreenModal',
            contentStyle: { backgroundColor: '#FFFFFF' },
          }}
        />
        <Stack.Screen name="ticket/[id]" />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });
  const [dbReady, setDbReady] = useState(false);

  useEffect(() => {
    getDatabase()
      .catch(() => {
        // Proceed gracefully; individual screens display errors if storage fails
      })
      .finally(() => setDbReady(true));
  }, []);

  const appReady = (fontsLoaded || Boolean(fontError)) && dbReady;

  useEffect(() => {
    if (appReady) {
      void SplashScreen.hideAsync();
    }
  }, [appReady]);

  if (!appReady) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <NotificationProvider>
          <RootNavigator />
        </NotificationProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
