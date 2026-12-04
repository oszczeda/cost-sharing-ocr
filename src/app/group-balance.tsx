import { supabase } from "@/lib/supabase";
import {
  calculateGroupBalances,
  DebtTransfer,
  MemberBalance,
} from "@/utils/settlements";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Group = { id: string; name: string };
type ExpenseItem = {
  id: string;
  title: string;
  amount: number;
  paidByName: string;
  receiptUrl: string | null;
};

export default function GroupBalanceScreen() {
  const [groups, setGroups] = useState<Group[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState("");
  const [balances, setBalances] = useState<MemberBalance[]>([]);
  const [transfers, setTransfers] = useState<DebtTransfer[]>([]);
  const [expensesList, setExpensesList] = useState<ExpenseItem[]>([]);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      async function load() {
        setLoading(true);
        const { data: auth } = await supabase.auth.getUser();
        if (!auth.user || !active) {
          setLoading(false);
          return;
        }
        const { data } = await supabase
          .from("groups")
          .select("id, name, group_members!inner(user_id)")
          .eq("group_members.user_id", auth.user.id)
          .order("name");

        if (!active) return;
        const list = (data ?? []).map((g: any) => ({ id: g.id, name: g.name }));
        setGroups(list);
        if (list.length > 0 && !selectedGroupId) {
          setSelectedGroupId(list[0].id);
        }
        setLoading(false);
      }
      void load();
      return () => {
        active = false;
      };
    }, [selectedGroupId])
  );

  useFocusEffect(
    useCallback(() => {
      if (!selectedGroupId) return;
      let active = true;

      async function loadBalance() {
        setLoading(true);
        const [membersRes, expensesRes, settlementsRes] = await Promise.all([
          supabase
            .from("group_members")
            .select("user_id, profiles(nickname)")
            .eq("group_id", selectedGroupId),
          supabase
            .from("expenses")
            .select("id, paid_by, title, amount, receipt_image_path")
            .eq("group_id", selectedGroupId)
            .order("created_at", { ascending: false }),
          supabase
            .from("settlements")
            .select("payer_id, receiver_id, amount")
            .eq("group_id", selectedGroupId),
        ]);

        const expenseIds = (expensesRes.data ?? []).map((e: any) => e.id);
        const splitsRes =
          expenseIds.length > 0
            ? await supabase
                .from("expense_splits")
                .select("expense_id, user_id, amount_owed")
                .in("expense_id", expenseIds)
            : { data: [] };

        if (!active) return;

        const members = (membersRes.data ?? []).map((m: any) => ({
          user_id: m.user_id,
          nickname: m.profiles?.nickname ?? "Użytkownik",
        }));

        const nameMap = new Map(members.map((m) => [m.user_id, m.nickname]));

        const formattedExpenses: ExpenseItem[] = await Promise.all(
          (expensesRes.data ?? []).map(async (e: any) => {
            let receiptUrl: string | null = null;
            if (e.receipt_image_path) {
              const { data } = await supabase.storage
                .from("receipts")
                .createSignedUrl(e.receipt_image_path, 3600);
              receiptUrl = data?.signedUrl ?? null;
            }
            return {
              id: e.id,
              title: e.title,
              amount: Number(e.amount),
              paidByName: nameMap.get(e.paid_by) ?? "Użytkownik",
              receiptUrl,
            };
          })
        );

        if (!active) return;

        const res = calculateGroupBalances(
          members,
          expensesRes.data ?? [],
          splitsRes.data ?? [],
          settlementsRes.data ?? []
        );

        setBalances(res.balances);
        setTransfers(res.transfers);
        setExpensesList(formattedExpenses);
        setLoading(false);
      }

      void loadBalance();
      return () => {
        active = false;
      };
    }, [selectedGroupId])
  );

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.heading}>📊 Bilans i długi grupy</Text>

        <View style={styles.chipRow}>
          {groups.map((g) => (
            <Pressable
              key={g.id}
              style={[styles.chip, selectedGroupId === g.id && styles.chipActive]}
              onPress={() => setSelectedGroupId(g.id)}
            >
              <Text
                style={[
                  styles.chipText,
                  selectedGroupId === g.id && styles.chipTextActive,
                ]}
              >
                {g.name}
              </Text>
            </Pressable>
          ))}
        </View>

        {loading ? (
          <ActivityIndicator size="large" color="#00695c" />
        ) : (
          <>
            <Text style={styles.sectionTitle}>Salda członków:</Text>
            {balances.map((b) => (
              <View key={b.userId} style={styles.row}>
                <Text style={styles.name}>{b.nickname}</Text>
                <Text
                  style={[
                    styles.amount,
                    { color: b.balance >= 0 ? "#2e7d32" : "#c62828" },
                  ]}
                >
                  {b.balance > 0 ? `+${b.balance.toFixed(2)}` : b.balance.toFixed(2)} zł
                </Text>
              </View>
            ))}

            <Text style={styles.sectionTitle}>Kto komu ma oddać:</Text>
            {transfers.length === 0 ? (
              <Text style={styles.empty}>Wszystko jest rozliczone! 🎉</Text>
            ) : (
              transfers.map((t, idx) => (
                <View key={idx} style={styles.transferCard}>
                  <Text style={styles.transferText}>
                    <Text style={{ fontWeight: "700" }}>{t.fromName}</Text> ➔{" "}
                    <Text style={{ fontWeight: "700" }}>{t.toName}</Text>
                  </Text>
                  <Text style={styles.transferAmount}>{t.amount.toFixed(2)} zł</Text>
                </View>
              ))
            )}

            <Text style={styles.sectionTitle}>Wydatki i paragony w grupie:</Text>
            {expensesList.length === 0 ? (
              <Text style={styles.empty}>Brak dodanych wydatków.</Text>
            ) : (
              expensesList.map((exp) => (
                <View key={exp.id} style={styles.expenseCard}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.expenseTitle}>{exp.title}</Text>
                    <Text style={styles.expenseMeta}>
                      Zapłacił: {exp.paidByName} • {exp.amount.toFixed(2)} zł
                    </Text>
                  </View>
                  {exp.receiptUrl && (
                    <Pressable
                      style={styles.receiptBtn}
                      onPress={() => setPreviewUrl(exp.receiptUrl)}
                    >
                      <Text style={styles.receiptBtnText}>🖼️ Paragon</Text>
                    </Pressable>
                  )}
                </View>
              ))
            )}
          </>
        )}

        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backText}>Wróć</Text>
        </Pressable>
      </ScrollView>

      <Modal
        visible={Boolean(previewUrl)}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewUrl(null)}
      >
        <View style={styles.modalBg}>
          {previewUrl && (
            <Image
              source={{ uri: previewUrl }}
              style={styles.receiptImage}
              resizeMode="contain"
            />
          )}
          <Pressable style={styles.closeModalBtn} onPress={() => setPreviewUrl(null)}>
            <Text style={styles.closeModalText}>✕ Zamknij</Text>
          </Pressable>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#fff" },
  content: { padding: 20, gap: 14 },
  heading: { fontSize: 22, fontWeight: "700" },
  sectionTitle: { fontSize: 16, fontWeight: "700", marginTop: 8 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#ccc",
    backgroundColor: "#f7f7f7",
  },
  chipActive: { backgroundColor: "#00695c", borderColor: "#00695c" },
  chipText: { fontSize: 14, color: "#333" },
  chipTextActive: { color: "#fff", fontWeight: "600" },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#ddd",
  },
  name: { fontSize: 16 },
  amount: { fontSize: 16, fontWeight: "700" },
  transferCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#e0f2f1",
    padding: 14,
    borderRadius: 10,
  },
  transferText: { fontSize: 15 },
  transferAmount: { fontSize: 16, fontWeight: "700", color: "#004d40" },
  expenseCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f7f7f7",
    padding: 12,
    borderRadius: 10,
    gap: 10,
  },
  expenseTitle: { fontSize: 15, fontWeight: "600" },
  expenseMeta: { fontSize: 13, color: "#666" },
  receiptBtn: {
    backgroundColor: "#1565c0",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  receiptBtnText: { color: "#fff", fontSize: 13, fontWeight: "600" },
  empty: { color: "#666", fontStyle: "italic" },
  backButton: { alignItems: "center", padding: 14, marginTop: 8 },
  backText: { color: "#666", fontSize: 15 },
  modalBg: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.9)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
    gap: 16,
  },
  receiptImage: { width: "100%", height: "75%" },
  closeModalBtn: {
    backgroundColor: "#fff",
    paddingVertical: 12,
    paddingHorizontal: 28,
    borderRadius: 10,
  },
  closeModalText: { fontSize: 16, fontWeight: "700", color: "#000" },
});