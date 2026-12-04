import { clearSavedReceipt, useReceiptDraft } from "@/hooks/use-receipt-amount";
import { supabase } from "@/lib/supabase";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Group = { id: string; name: string };
type Member = { user_id: string; nickname: string };
type SplitMode = "equal" | "exact";

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export default function AddExpenseScreen() {
  const { amount: paramAmount, expenseId: paramExpenseId } = useLocalSearchParams<{
    amount?: string;
    expenseId?: string;
  }>();

  const draft = useReceiptDraft();
  const activeExpenseId =
    typeof paramExpenseId === "string" && paramExpenseId ? paramExpenseId : draft.id;

  const [groups, setGroups] = useState<Group[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string>("");
  const [members, setMembers] = useState<Member[]>([]);

  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState(
    (typeof paramAmount === "string" && paramAmount ? paramAmount : draft.amount).replace(".", ",")
  );
  const [dateText, setDateText] = useState(new Date().toISOString().slice(0, 10));
  const [paidBy, setPaidBy] = useState<string>("");
  const [splitMode, setSplitMode] = useState<SplitMode>("equal");
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [exactAmounts, setExactAmounts] = useState<Record<string, string>>({});

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const locked = useRef(false);

  useEffect(() => {
    let active = true;
    async function loadGroups() {
      try {
        const { data: auth, error: authError } = await supabase.auth.getUser();
        if (authError || !auth.user) throw new Error("Brak aktywnej sesji.");

        const { data, error } = await supabase
          .from("groups")
          .select("id, name, group_members!inner(user_id)")
          .eq("group_members.user_id", auth.user.id)
          .order("name");

        if (error) throw new Error(error.message);
        if (!active) return;

        const list = (data ?? []).map((g: any) => ({ id: g.id, name: g.name }));
        setGroups(list);
        if (list.length > 0) setSelectedGroupId(list[0].id);
        setPaidBy(auth.user.id);
      } catch (err: any) {
        Alert.alert("Błąd", err.message);
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadGroups();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedGroupId) return;
    let active = true;

    async function loadMembers() {
      const { data, error } = await supabase
        .from("group_members")
        .select("user_id, profiles(nickname)")
        .eq("group_id", selectedGroupId);

      if (error || !active) return;

      const list: Member[] = (data ?? []).map((row: any) => ({
        user_id: row.user_id,
        nickname: row.profiles?.nickname ?? "Użytkownik",
      }));
      setMembers(list);
      setSelectedUsers(list.map((m) => m.user_id));
    }

    void loadMembers();
    return () => {
      active = false;
    };
  }, [selectedGroupId]);

  const toggleUser = (userId: string) => {
    setSelectedUsers((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const equalSplitInfo = useMemo(() => {
    if (splitMode !== "equal" || selectedUsers.length === 0) return null;
    const clean = amount.trim().replace(",", ".");
    const total = Number(clean);
    if (!/^\d{1,8}(\.\d{1,2})?$/.test(clean) || total <= 0) return null;

    const totalCents = Math.round(total * 100);
    const count = selectedUsers.length;
    const baseCents = Math.floor(totalCents / count);
    const remainderCents = totalCents % count;

    if (remainderCents === 0) return null;

    const firstUserId = selectedUsers[0];
    const firstName =
      members.find((m) => m.user_id === firstUserId)?.nickname ?? "Pierwsza osoba";
    const firstAmount = ((baseCents + remainderCents) / 100).toFixed(2);
    const restAmount = (baseCents / 100).toFixed(2);

    return {
      remainder: (remainderCents / 100).toFixed(2),
      firstName,
      firstAmount,
      restAmount,
    };
  }, [amount, splitMode, selectedUsers, members]);

  const handleSave = async () => {
    if (locked.current) return;

    const cleanAmount = amount.trim().replace(",", ".");
    const total = Number(cleanAmount);

    if (!selectedGroupId) {
      Alert.alert("Błąd", "Wybierz grupę.");
      return;
    }
    if (!title.trim()) {
      Alert.alert("Błąd", "Podaj nazwę wydatku (np. Biedronka).");
      return;
    }
    if (!/^\d{1,8}(\.\d{1,2})?$/.test(cleanAmount) || total <= 0) {
      Alert.alert("Błąd", "Wpisz poprawną kwotę większą od 0.");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateText.trim())) {
      Alert.alert("Błąd", "Podaj datę w formacie RRRR-MM-DD.");
      return;
    }
    if (!paidBy) {
      Alert.alert("Błąd", "Wybierz płatnika.");
      return;
    }
    if (selectedUsers.length === 0) {
      Alert.alert("Błąd", "Wybierz co najmniej jedną osobę do podziału.");
      return;
    }

    let splitsToInsert: { user_id: string; amount_owed: number }[] = [];

    if (splitMode === "equal") {
      const totalCents = Math.round(total * 100);
      const count = selectedUsers.length;
      const baseCents = Math.floor(totalCents / count);
      const remainderCents = totalCents % count;

      splitsToInsert = selectedUsers.map((uid, idx) => ({
        user_id: uid,
        amount_owed:
          (idx === 0 ? baseCents + remainderCents : baseCents) / 100,
      }));
    } else {
      let sum = 0;
      for (const uid of selectedUsers) {
        const val = Number((exactAmounts[uid] ?? "0").replace(",", "."));
        if (isNaN(val) || val < 0) {
          Alert.alert("Błąd", "Wpisz poprawne kwoty przy podziale kwotowym.");
          return;
        }
        sum += val;
        splitsToInsert.push({ user_id: uid, amount_owed: Math.round(val * 100) / 100 });
      }
      if (Math.abs(sum - total) > 0.02) {
        Alert.alert(
          "Niezgodna suma",
          `Suma kwot podziału (${sum.toFixed(2)} zł) musi równać się kwocie wydatku (${total.toFixed(2)} zł).`
        );
        return;
      }
    }

    locked.current = true;
    setSaving(true);

    try {
      let receiptPath: string | null = null;
      if (draft.imageBase64) {
        const filePath = `${selectedGroupId}/${Date.now()}.jpg`;
        const bytes = base64ToUint8Array(draft.imageBase64);

        const { error: uploadError } = await supabase.storage
          .from("receipts")
          .upload(filePath, bytes, { contentType: "image/jpeg" });

        if (uploadError) throw uploadError;
        receiptPath = filePath;
      }

      const { data: expense, error: expError } = await supabase
        .from("expenses")
        .insert({
          group_id: selectedGroupId,
          paid_by: paidBy,
          title: title.trim(),
          amount: total,
          receipt_image_path: receiptPath,
          created_at: new Date(`${dateText.trim()}T12:00:00Z`).toISOString(),
        })
        .select("id")
        .single();

      if (expError) throw expError;

      const { error: splitError } = await supabase.from("expense_splits").insert(
        splitsToInsert.map((s) => ({
          expense_id: expense.id,
          user_id: s.user_id,
          amount_owed: s.amount_owed,
        }))
      );

      if (splitError) throw splitError;

      if (activeExpenseId) clearSavedReceipt(activeExpenseId);

      Alert.alert("Sukces! ✅", "Wydatek został dodany.", [
        { text: "OK", onPress: () => router.back() },
      ]);
    } catch (err: any) {
      locked.current = false;
      Alert.alert("Błąd zapisu", err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color="#1565c0" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.heading}>💸 Nowy wydatek</Text>

        {draft.imageBase64 ? (
          <View style={styles.photoAttachedBox}>
            <Text style={styles.photoAttachedText}>
              📎 Zdjęcie paragonu jest załączone i zostanie zapisane w bazie.
            </Text>
          </View>
        ) : null}

        {groups.length === 0 ? (
          <Text>Najpierw utwórz grupę lub dołącz do istniejącej.</Text>
        ) : (
          <>
            <Text style={styles.label}>Grupa:</Text>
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

            <Text style={styles.label}>Nazwa wydatku:</Text>
            <TextInput
              style={styles.input}
              placeholder="np. Biedronka - zakupy"
              value={title}
              onChangeText={setTitle}
            />

            <Text style={styles.label}>Kwota (zł):</Text>
            <TextInput
              style={styles.input}
              placeholder="0,00"
              keyboardType="decimal-pad"
              value={amount}
              onChangeText={setAmount}
            />

            <Text style={styles.label}>Data (RRRR-MM-DD):</Text>
            <TextInput
              style={styles.input}
              placeholder="2026-12-04"
              value={dateText}
              onChangeText={setDateText}
            />

            <Text style={styles.label}>Kto zapłacił:</Text>
            <View style={styles.chipRow}>
              {members.map((m) => (
                <Pressable
                  key={m.user_id}
                  style={[styles.chip, paidBy === m.user_id && styles.chipActive]}
                  onPress={() => setPaidBy(m.user_id)}
                >
                  <Text
                    style={[
                      styles.chipText,
                      paidBy === m.user_id && styles.chipTextActive,
                    ]}
                  >
                    {m.nickname}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.label}>Sposób podziału:</Text>
            <View style={styles.chipRow}>
              <Pressable
                style={[styles.chip, splitMode === "equal" && styles.chipActive]}
                onPress={() => setSplitMode("equal")}
              >
                <Text
                  style={[
                    styles.chipText,
                    splitMode === "equal" && styles.chipTextActive,
                  ]}
                >
                  Równo
                </Text>
              </Pressable>
              <Pressable
                style={[styles.chip, splitMode === "exact" && styles.chipActive]}
                onPress={() => setSplitMode("exact")}
              >
                <Text
                  style={[
                    styles.chipText,
                    splitMode === "exact" && styles.chipTextActive,
                  ]}
                >
                  Kwotowo
                </Text>
              </Pressable>
            </View>

            {equalSplitInfo && (
              <View style={styles.infoBox}>
                <Text style={styles.infoText}>
                  ℹ️ Kwota nie dzieli się równo (zostaje {equalSplitInfo.remainder} zł reszty).{" "}
                  Pierwsza osoba na liście ({equalSplitInfo.firstName}) otrzyma{" "}
                  {equalSplitInfo.firstAmount} zł, a pozostałe osoby po{" "}
                  {equalSplitInfo.restAmount} zł.
                </Text>
              </View>
            )}

            <Text style={styles.label}>Uczestnicy:</Text>
            {members.map((m) => {
              const checked = selectedUsers.includes(m.user_id);
              return (
                <View key={m.user_id} style={styles.memberRow}>
                  <Pressable
                    style={[styles.chip, checked && styles.chipActive]}
                    onPress={() => toggleUser(m.user_id)}
                  >
                    <Text style={[styles.chipText, checked && styles.chipTextActive]}>
                      {checked ? "☑ " : "☐ "}
                      {m.nickname}
                    </Text>
                  </Pressable>

                  {checked && splitMode === "exact" && (
                    <TextInput
                      style={styles.smallInput}
                      placeholder="0,00"
                      keyboardType="decimal-pad"
                      value={exactAmounts[m.user_id] ?? ""}
                      onChangeText={(txt) =>
                        setExactAmounts((prev) => ({ ...prev, [m.user_id]: txt }))
                      }
                    />
                  )}
                </View>
              );
            })}

            <Pressable style={styles.saveButton} onPress={handleSave} disabled={saving}>
              {saving ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.saveButtonText}>Zapisz wydatek</Text>
              )}
            </Pressable>
          </>
        )}

        <Pressable style={styles.cancelButton} onPress={() => router.back()}>
          <Text style={styles.cancelText}>Wróć</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#fff" },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  content: { padding: 20, gap: 12 },
  heading: { fontSize: 22, fontWeight: "700", marginBottom: 4 },
  photoAttachedBox: {
    backgroundColor: "#e8f5e9",
    padding: 10,
    borderRadius: 8,
  },
  photoAttachedText: { color: "#2e7d32", fontSize: 13, fontWeight: "600" },
  infoBox: {
    backgroundColor: "#fff8e1",
    borderLeftWidth: 4,
    borderLeftColor: "#f57c00",
    padding: 10,
    borderRadius: 6,
  },
  infoText: { color: "#5d4037", fontSize: 13, lineHeight: 18 },
  label: { fontSize: 14, fontWeight: "600", color: "#333", marginTop: 4 },
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
  },
  smallInput: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    width: 100,
    fontSize: 15,
  },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#ccc",
    backgroundColor: "#f7f7f7",
  },
  chipActive: { backgroundColor: "#1565c0", borderColor: "#1565c0" },
  chipText: { fontSize: 14, color: "#333" },
  chipTextActive: { color: "#fff", fontWeight: "600" },
  memberRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  saveButton: {
    backgroundColor: "#1565c0",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 12,
  },
  saveButtonText: { color: "#fff", fontSize: 16, fontWeight: "600" },
  cancelButton: { alignItems: "center", padding: 12 },
  cancelText: { color: "#666", fontSize: 15 },
});