import { useRouter } from 'expo-router';
import { ScanLine, Ticket as TicketIcon } from 'lucide-react-native';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/EmptyState';
import { RenameModal } from '@/components/RenameModal';
import { ScreenHeader } from '@/components/ScreenHeader';
import { useNotifications } from '@/contexts/NotificationContext';
import { TicketRow } from '@/features/tickets/TicketRow';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { useTickets } from '@/hooks/useTickets';
import { triggerSelectionHaptic } from '@/services/hapticsService';
import { FLOATING_TAB_CLEARANCE, SPACING, TYPOGRAPHY } from '@/theme/tokens';
import type { Ticket } from '@/types/ticket';

export default function MyTicketsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { settings } = useSettings();
  const { notify } = useNotifications();
  const { tickets, loading, error, rename, remove } = useTickets();
  const [renamingTicket, setRenamingTicket] = useState<Ticket | null>(null);

  const handleOpen = (ticket: Ticket) => {
    router.push({ pathname: '/ticket/[id]', params: { id: ticket.id } });
  };

  const handleDeletePrompt = (ticket: Ticket) => {
    Alert.alert(
      'Delete Ticket',
      `Remove "${ticket.label}" from this device? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void triggerSelectionHaptic(settings.hapticsEnabled);
            void remove(ticket.id);
            notify({
              title: 'Ticket deleted',
              message: `"${ticket.label}" removed from this device.`,
              tone: 'info',
              category: 'ticket',
            });
          },
        },
      ]
    );
  };

  const handleSaveRename = async (newName: string) => {
    if (!renamingTicket) return;
    await rename(renamingTicket.id, newName);
    setRenamingTicket(null);
    notify({
      title: 'Ticket renamed',
      message: `Updated label to "${newName}".`,
      tone: 'success',
      category: 'ticket',
    });
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <ScreenHeader
        title="My Tickets"
        subtitle={
          tickets.length > 0
            ? `${tickets.length} saved · Most recent first`
            : 'Stored locally on this device'
        }
      />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="small" color={colors.primary} />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={[TYPOGRAPHY.body, { color: colors.error, textAlign: 'center' }]}>
            {error}
          </Text>
        </View>
      ) : tickets.length === 0 ? (
        <View style={[styles.center, { paddingBottom: FLOATING_TAB_CLEARANCE - 24 }]}>
          <EmptyState
            icon={<TicketIcon size={28} color={colors.textSecondary} strokeWidth={1.8} />}
            title="No tickets saved"
            description="Tickets you scan and save will appear here for quick offline access."
            actionLabel="Scan QR"
            actionIcon={<ScanLine size={18} color={colors.onPrimary} strokeWidth={2.2} />}
            onAction={() => router.push('/scanner')}
          />
        </View>
      ) : (
        <FlatList
          data={tickets}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <TicketRow
              ticket={item}
              onPress={handleOpen}
              onRename={setRenamingTicket}
              onDelete={handleDeletePrompt}
            />
          )}
        />
      )}

      <RenameModal
        visible={Boolean(renamingTicket)}
        initialName={renamingTicket?.label ?? ''}
        onCancel={() => setRenamingTicket(null)}
        onSave={handleSaveRename}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
  },
  listContent: {
    paddingHorizontal: SPACING.md + 2,
    paddingTop: SPACING.sm,
    paddingBottom: FLOATING_TAB_CLEARANCE,
  },
  separator: {
    height: 10,
  },
});
