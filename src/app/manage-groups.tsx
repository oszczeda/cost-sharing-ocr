import { supabase } from "@/lib/supabase";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
    ActivityIndicator,
    Button,
    FlatList,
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

    useFocusEffect(
        useCallback(() => {
            let active = true;

            async function loadGroups() {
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
                    if (active) setGroups(data ?? []);
                } catch (err) {
                    if (active) {
                        setError(err instanceof Error ? err.message : "Nie udało się pobrać grup.");
                    }
                } finally {
                    if (active) setLoading(false);
                }
            }

            void loadGroups();
            return () => {
                active = false;
            };
        }, [])
    );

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
                            <Text style={styles.amount}>
                                {money.format(item.assigned_amount)}
                            </Text>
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
        paddingVertical: 16,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: "#ccc",
    },
    name: { flex: 1, fontSize: 17 },
    amount: { fontSize: 17, fontWeight: "700", color: "#216638" },
    error: { color: "#b3261e" },
});