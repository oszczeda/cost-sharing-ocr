import AddExpenseButton from "@/components/AddExpenseButton";
import LoadingScreen from "@/components/LoadingScreen";
import NicknameForm from "@/components/NicknameForm";
import OcrScanButton, { OcrResult } from "@/components/OCR-ScanButton";
import { setReceiptAmount, useReceiptDraft } from "@/hooks/use-receipt-amount";
import { useUserProfile } from "@/hooks/use-user-profile";
import { parseModeC_Keywords } from "@/utils/parseReceiptAmount";
import { useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function ParagonTabScreen() {
  const { loading, userId, nickname, saveNickname } = useUserProfile();

  const [ocrResult, setOcrResult] = useState<OcrResult | null>(null);
  const { amount: receiptAmount } = useReceiptDraft();
  const [error, setError] = useState<string | null>(null);

  const handleOcrResult = (result: OcrResult) => {
    const parsed = parseModeC_Keywords(result.rawText);
    const formatted = parsed.amountFormatted?.replace(".", ",") ?? "";

    setOcrResult(result);
    setReceiptAmount(formatted, result.imageBase64);
    setError(
      parsed.found
        ? null
        : "Nie znaleziono sumy na paragonie. Możesz wpisać ją ręcznie."
    );
  };

  if (loading) {
    return <LoadingScreen message="Inicjalizacja tożsamości..." />;
  }

  if (!nickname) {
    return <NicknameForm onSave={saveNickname} />;
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>📷 Skaner paragonu</Text>
        <Text style={styles.subtitle}>
          Cześć, {nickname}! ({userId?.slice(0, 8)}...)
        </Text>

        <View style={styles.amountField}>
          <Text>Kwota z paragonu (zł)</Text>
          <TextInput
            style={styles.amountInput}
            accessibilityLabel="Kwota z paragonu w złotych"
            value={receiptAmount}
            onChangeText={(val) => setReceiptAmount(val)}
            keyboardType="decimal-pad"
            placeholder="0,00"
          />
        </View>

        <View style={styles.buttonsGroup}>
          <OcrScanButton
            onResult={handleOcrResult}
            onError={(err: Error) => setError(err.message)}
          />
          <AddExpenseButton />
        </View>

        <View style={styles.fixedOutputContainer}>
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>
              {error ? `❌ ${error}` : "Status: gotowy do skanowania"}
            </Text>
          </View>

          <ScrollView
            style={styles.resultBox}
            contentContainerStyle={styles.resultContent}
            nestedScrollEnabled
          >
            <Text style={styles.resultLabel}>📄 Podgląd OCR:</Text>
            <Text style={styles.resultText}>
              {ocrResult
                ? ocrResult.rawText || "(brak tekstu)"
                : "Brak zeskanowanego paragonu."}
            </Text>
          </ScrollView>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#fff" },
  container: { alignItems: "center", padding: 20, gap: 12 },
  title: { fontSize: 22, fontWeight: "700" },
  subtitle: { fontSize: 14, color: "#666", textAlign: "center" },
  amountField: { width: "100%", gap: 4 },
  amountInput: {
    borderWidth: 1,
    borderColor: "#888",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 18,
  },
  buttonsGroup: { width: "100%", gap: 10 },
  fixedOutputContainer: { width: "100%", gap: 8, marginTop: 4 },
  errorBox: {
    backgroundColor: "#f5f5f5",
    padding: 12,
    borderRadius: 8,
    width: "100%",
    minHeight: 44,
    justifyContent: "center",
  },
  errorText: { color: "#333", fontSize: 14 },
  resultBox: {
    width: "100%",
    height: 200,
    backgroundColor: "#f4f4f4",
    borderRadius: 8,
    padding: 12,
  },
  resultContent: { gap: 8 },
  resultLabel: { fontWeight: "700", fontSize: 15 },
  resultText: { fontSize: 14, color: "#333", lineHeight: 20 },
});