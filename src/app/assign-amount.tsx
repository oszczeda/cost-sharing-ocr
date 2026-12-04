import { clearSavedReceipt } from "@/hooks/use-receipt-amount";
import { supabase } from "@/lib/supabase";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Button, FlatList, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Group = { id: string; name: string };

export default function AssignAmountScreen() {
    const { amount, expenseId } = useLocalSearchParams<{ amount?: string; expenseId?: string }>();
    const value = typeof amount === "string" ? amount.trim().replace(",", ".") : "";
    const valid = typeof expenseId === "string" && /^\d{1,8}(\.\d{1,2})?$/.test(value) && Number(value) > 0;
    const [groups, setGroups] = useState<Group[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [savedGroup, setSavedGroup] = useState<Group | null>(null);
    const locked = useRef(false);

    useEffect(() => {
        let active = true;
        async function load() {
            if (!valid) return;
            try {
                const { data: auth, error: authError } = await supabase.auth.getUser();
                if (authError || !auth.user) throw new Error("Brak aktywnej sesji.");
                const { data, error } = await supabase.from("groups")
                    .select("id, name, group_members!inner(user_id)")
                    .eq("group_members.user_id", auth.user.id)
                    .order("name");
                if (error) throw new Error(error.message);
                if (active) setGroups(data ?? []);
            } catch (err) {
                if (active) setError(err instanceof Error ? err.message : "Nie udało się pobrać grup.");
            } finally {
                if (active) setLoading(false);
            }
        }
        void load();
        return () => { active = false; };
    }, [valid]);

    async function save(group: Group) {
        if (!valid || locked.current) return;
        locked.current = true;
        setSaving(true);
        setError("");
        try {
            const { error } = await supabase.rpc("assign_group_expense", {
                p_expense_id: expenseId, p_group_id: group.id, p_amount: value,
            });
            if (error) throw new Error(error.message);
            clearSavedReceipt(expenseId);
            setSavedGroup(group);
        } catch (err) {
            locked.current = false;
            setError(err instanceof Error ? err.message : "Nie udało się zapisać wydatku.");
        } finally {
            setSaving(false);
        }
    }

    const formatted = Number(value).toLocaleString("pl-PL", {
        style: "currency", currency: "PLN",
    });
    return (
        <SafeAreaView style={styles.screen}>
            {!valid ? <Text>Wróć i wpisz kwotę od 0,01 do 99 999 999,99 zł.</Text>
                : savedGroup ? <Text style={styles.heading}>Dodano {formatted} do grupy „{savedGroup.name}”.</Text>
                    : <>
                        <Text style={styles.heading}>Do której grupy dodać {formatted}?</Text>
                        {(loading || saving) && <ActivityIndicator />}
                        {error ? <Text accessibilityRole="alert">{error}</Text> : null}
                        <FlatList data={groups} keyExtractor={group => group.id}
                            ListEmptyComponent={!loading && !error ? <Text>Utwórz grupę lub dołącz do istniejącej.</Text> : undefined}
                            renderItem={({ item }) => (
                                <View style={styles.row}>
                                    <Button title={item.name} disabled={saving} onPress={() => save(item)} />
                                </View>
                            )}
                        />
                    </>}
            {savedGroup && <Button title="Pokaż moje grupy" onPress={() => router.replace("/manage-groups")} />}
            <Button title="Wróć" disabled={saving} onPress={() => router.canGoBack() ? router.back() : router.replace("/")} />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1, padding: 20, gap: 16 },
    heading: { fontSize: 22, fontWeight: "700" },
    row: { paddingVertical: 6 },
});
