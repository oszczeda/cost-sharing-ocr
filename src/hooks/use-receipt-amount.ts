import { uuid } from "expo";
import { create } from "zustand";

type ReceiptDraftState = {
  amount: string;
  id: string;
  imageBase64: string;
  setDraft: (amount: string, imageBase64?: string) => void;
  clearDraft: (id: string) => void;
};

export const useReceiptStore = create<ReceiptDraftState>((set, get) => ({
  amount: "",
  id: "",
  imageBase64: "",
  setDraft: (amount, imageBase64 = "") =>
    set(
      amount || imageBase64
        ? { amount, id: uuid.v4(), imageBase64 }
        : { amount: "", id: "", imageBase64: "" }
    ),
  clearDraft: (id) => {
    if (get().id === id) {
      set({ amount: "", id: "", imageBase64: "" });
    }
  },
}));

export function useReceiptDraft() {
  return useReceiptStore();
}

export function setReceiptAmount(amount: string, imageBase64 = "") {
  useReceiptStore.getState().setDraft(amount, imageBase64);
}

export function clearSavedReceipt(id: string) {
  useReceiptStore.getState().clearDraft(id);
}