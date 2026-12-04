import { uuid } from "expo";
import { useSyncExternalStore } from "react";

const emptyDraft = { amount: "", id: "" };
let draft = emptyDraft;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
}

function getDraft() {
    return draft;
}

export function useReceiptDraft() {
    return useSyncExternalStore(subscribe, getDraft, () => emptyDraft);
}

export function setReceiptAmount(amount: string) {
    draft = amount ? { amount, id: uuid.v4() } : emptyDraft;
    for (const listener of listeners) listener();
}

export function clearSavedReceipt(id: string) {
    if (draft.id === id) setReceiptAmount("");
}
