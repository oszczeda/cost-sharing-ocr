import { supabase } from "@/lib/supabase";
import { calculateGroupBalances } from "@/utils/settlements";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Button,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Group = {
  id: string;
  name: string;
  assigned_amount: number;
};

const money = new Intl.NumberFormat("pl-PL", {
  style: "currency",
  currency: "PLN",
});

export default function ManageGroupsScreen() {
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [leavingId, setLeavingId] = useState<string | null>(null);

  const loadGroups = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError) throw new Error(authError.message);
      if (!auth.user) throw new Error("Brak aktywnej sesji użytkownika.");

      const { data, error: queryError } = await supabase
        .from("groups")
        .select("id, name, assigned_amount, group_members!inner(user_id)")
        .eq("group_members.user_id", auth.user.id)
        .order("name");

      if (queryError) throw new Error(queryError.message);
      setGroups(data ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nie udało się pobrać grup.");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadGroups();
    }, [loadGroups])
  );

  const handleLeaveGroup = async (group: Group) => {
    setLeavingId(group.id);
    try {
      const { data: auth } = await supabase.auth.getUser();
      const userId = auth.user?.id;
      if (!userId) throw new Error("Brak aktywnej sesji.");

      const [membersRes, expensesRes, settlementsRes] = await Promise.all([
        supabase
          .from("group_members")
          .select("user_id, profiles(nickname)")
          .eq("group_id", group.id),
        supabase
          .from("expenses")
          .select("id, paid_by, amount")
          .eq("group_id", group.id),
        supabase
          .from("settlements")
          .select("payer_id, receiver_id, amount")
          .eq("group_id", group.id),
      ]);

      const expenseIds = (expensesRes.data ?? []).map((e: any) => e.id);
      const splitsRes =
        expenseIds.length > 0
          ? await supabase
              .from("expense_splits")
              .select("expense_id, user_id, amount_owed")
              .in("expense_id", expenseIds)
          : { data: [] };

      const members = (membersRes.data ?? []).map((m: any) => ({
        user_id: m.user_id,
        nickname: m.profiles?.nickname ?? "Użytkownik",
      }));

      const { balances } = calculateGroupBalances(
        members,
        expensesRes.data ?? [],
        splitsRes.data ?? [],
        settlementsRes.data ?? []
      );

      const myBalance = balances.find((b) => b.userId === userId)?.balance ?? 0;

      if (Math.abs(myBalance) > 0.01) {
        Alert.alert(
          "Nie możesz wyjść z grupy",
          `Masz nieuregulowane rozliczenia w grupie "${group.name}" (Twoje saldo: ${myBalance.toFixed(2)} zł). Rozlicz się najpierw.`
        );
        return;
      }

      const { error: deleteError } = await supabase
        .from("group_members")
        .delete()
        .eq("group_id", group.id)
        .eq("user_id", userId);

      if (deleteError) throw new Error(deleteError.message);

      Alert.alert("Opuszczono grupę", `Wyszedłeś z grupy "${group.name}".`);
      await loadGroups();
    } catch (err: any) {
      Alert.alert("Błąd", err.message);
    } finally {
      setLeavingId(null);
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <Text style={styles.title}>Moje grupy</Text>

      {loading ? (
        <ActivityIndicator accessibilityLabel="Ładowanie grup" />
      ) : error ? (
        <Text style={styles.error}>Nie udało się wczytać grup. {error}</Text>
      ) : (
        <FlatList
          data={groups}
          keyExtractor={(item) => String(item.id)}
          ListEmptyComponent={<Text>Nie należysz jeszcze do żadnej grupy.</Text>}
          renderItem={({ item }) => (
            <View style={styles.row}>
              <Text style={styles.name}>{item.name}</Text>
              <Text style={styles.amount}>{money.format(item.assigned_amount ?? 0)}</Text>
              <Pressable
                style={styles.leaveButton}
                disabled={leavingId === item.id}
                onPress={() => handleLeaveGroup(item)}
              >
                <Text style={styles.leaveText}>
                  {leavingId === item.id ? "..." : "Opuść"}
                </Text>
              </Pressable>
            </View>
          )}
        />
      )}

      <Button title="Wróć" onPress={() => router.back()} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: 20, gap: 16, backgroundColor: "#fff" },
  title: { fontSize: 24, fontWeight: "700" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#ccc",
  },
  name: { flex: 1, fontSize: 17 },
  amount: { fontSize: 16, fontWeight: "700", color: "#216638" },
  leaveButton: {
    backgroundColor: "#fdecea",
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  leaveText: { color: "#c62828", fontWeight: "600", fontSize: 13 },
  error: { color: "#b3261e" },
});