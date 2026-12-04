import { supabase } from "@/lib/supabase";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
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

export default function RecordSettlementScreen() {
  const [groups, setGroups] = useState<Group[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState("");
  const [members, setMembers] = useState<Member[]>([]);
  const [payerId, setPayerId] = useState("");
  const [receiverId, setReceiverId] = useState("");
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function loadGroups() {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) {
        setLoading(false);
        return;
      }
      const { data } = await supabase
        .from("groups")
        .select("id, name, group_members!inner(user_id)")
        .eq("group_members.user_id", auth.user.id)
        .order("name");

      const list = (data ?? []).map((g: any) => ({ id: g.id, name: g.name }));
      setGroups(list);
      if (list.length > 0) setSelectedGroupId(list[0].id);
      setPayerId(auth.user.id);
      setLoading(false);
    }
    void loadGroups();
  }, []);

  useEffect(() => {
    if (!selectedGroupId) return;
    async function loadMembers() {
      const { data } = await supabase
        .from("group_members")
        .select("user_id, profiles(nickname)")
        .eq("group_id", selectedGroupId);

      const list: Member[] = (data ?? []).map((m: any) => ({
        user_id: m.user_id,
        nickname: m.profiles?.nickname ?? "Użytkownik",
      }));
      setMembers(list);
      const other = list.find((m) => m.user_id !== payerId);
      if (other) setReceiverId(other.user_id);
    }
    void loadMembers();
  }, [selectedGroupId, payerId]);

  const handleSave = async () => {
    const clean = amount.trim().replace(",", ".");
    const val = Number(clean);

    if (!selectedGroupId || !payerId || !receiverId) {
      Alert.alert("Błąd", "Wybierz grupę, osobę spłacającą i odbiorcę.");
      return;
    }
    if (payerId === receiverId) {
      Alert.alert("Błąd", "Płacący i odbiorca muszą być różnymi osobami.");
      return;
    }
    if (!/^\d{1,8}(\.\d{1,2})?$/.test(clean) || val <= 0) {
      Alert.alert("Błąd", "Wpisz poprawną kwotę większą od 0.");
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase.from("settlements").insert({
        group_id: selectedGroupId,
        payer_id: payerId,
        receiver_id: receiverId,
        amount: val,
      });
      if (error) throw error;

      Alert.alert("Sukces! 🤝", "Zwrot został zarejestrowany.", [
        { text: "OK", onPress: () => router.back() },
      ]);
    } catch (err: any) {
      Alert.alert("Błąd", err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color="#ad1457" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.heading}>🤝 Zarejestruj zwrot</Text>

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

          <Text style={styles.label}>Kto oddaje pieniądze:</Text>
          <View style={styles.chipRow}>
            {members.map((m) => (
              <Pressable
                key={m.user_id}
                style={[styles.chip, payerId === m.user_id && styles.chipActive]}
                onPress={() => setPayerId(m.user_id)}
              >
                <Text
                  style={[
                    styles.chipText,
                    payerId === m.user_id && styles.chipTextActive,
                  ]}
                >
                  {m.nickname}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.label}>Komu oddaje:</Text>
          <View style={styles.chipRow}>
            {members.map((m) => (
              <Pressable
                key={m.user_id}
                style={[styles.chip, receiverId === m.user_id && styles.chipActive]}
                onPress={() => setReceiverId(m.user_id)}
              >
                <Text
                  style={[
                    styles.chipText,
                    receiverId === m.user_id && styles.chipTextActive,
                  ]}
                >
                  {m.nickname}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.label}>Spłacana kwota (zł):</Text>
          <TextInput
            style={styles.input}
            placeholder="0,00"
            keyboardType="decimal-pad"
            value={amount}
            onChangeText={setAmount}
          />

          <Pressable style={styles.saveButton} onPress={handleSave} disabled={saving}>
            {saving ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.saveButtonText}>Zapisz spłatę</Text>
            )}
          </Pressable>

          <Pressable style={styles.cancelButton} onPress={() => router.back()}>
            <Text style={styles.cancelText}>Wróć</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#fff" },
  flex: { flex: 1 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  content: { padding: 20, paddingBottom: 40, gap: 12 },
  heading: { fontSize: 22, fontWeight: "700" },
  label: { fontSize: 14, fontWeight: "600", color: "#333", marginTop: 4 },
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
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
  chipActive: { backgroundColor: "#ad1457", borderColor: "#ad1457" },
  chipText: { fontSize: 14, color: "#333" },
  chipTextActive: { color: "#fff", fontWeight: "600" },
  saveButton: {
    backgroundColor: "#ad1457",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 12,
  },
  saveButtonText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  cancelButton: { alignItems: "center", padding: 12 },
  cancelText: { color: "#666", fontSize: 15 },
});