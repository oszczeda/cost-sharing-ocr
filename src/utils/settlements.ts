export type MemberProfile = {
  user_id: string;
  nickname: string;
};

export type ExpenseRow = {
  id: string;
  paid_by: string;
  amount: number;
};

export type ExpenseSplitRow = {
  expense_id: string;
  user_id: string;
  amount_owed: number;
};

export type SettlementRow = {
  payer_id: string;
  receiver_id: string;
  amount: number;
};

export type MemberBalance = {
  userId: string;
  nickname: string;
  balance: number;
};

export type DebtTransfer = {
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  amount: number;
};

const round2 = (n: number) => Math.round(n * 100) / 100;

export function calculateGroupBalances(
  members: MemberProfile[],
  expenses: ExpenseRow[],
  splits: ExpenseSplitRow[],
  settlements: SettlementRow[]
): { balances: MemberBalance[]; transfers: DebtTransfer[] } {
  const map = new Map<string, number>();
  const names = new Map<string, string>();

  for (const m of members) {
    map.set(m.user_id, 0);
    names.set(m.user_id, m.nickname || "Użytkownik");
  }

  for (const exp of expenses) {
    map.set(exp.paid_by, (map.get(exp.paid_by) ?? 0) + Number(exp.amount));
  }

  for (const sp of splits) {
    map.set(sp.user_id, (map.get(sp.user_id) ?? 0) - Number(sp.amount_owed));
  }

  for (const st of settlements) {
    const amt = Number(st.amount);
    map.set(st.payer_id, (map.get(st.payer_id) ?? 0) + amt);
    map.set(st.receiver_id, (map.get(st.receiver_id) ?? 0) - amt);
  }

  const balances: MemberBalance[] = [];
  const debtors: { id: string; amount: number }[] = [];
  const creditors: { id: string; amount: number }[] = [];

  for (const [userId, raw] of map.entries()) {
    const balance = round2(raw);
    balances.push({
      userId,
      nickname: names.get(userId) ?? "Nieznany",
      balance,
    });
    if (balance < -0.01) debtors.push({ id: userId, amount: -balance });
    if (balance > 0.01) creditors.push({ id: userId, amount: balance });
  }

  debtors.sort((a, b) => b.amount - a.amount);
  creditors.sort((a, b) => b.amount - a.amount);

  const transfers: DebtTransfer[] = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const d = debtors[i];
    const c = creditors[j];
    const pay = round2(Math.min(d.amount, c.amount));

    if (pay > 0) {
      transfers.push({
        fromId: d.id,
        fromName: names.get(d.id) ?? "Nieznany",
        toId: c.id,
        toName: names.get(c.id) ?? "Nieznany",
        amount: pay,
      });
    }

    d.amount = round2(d.amount - pay);
    c.amount = round2(c.amount - pay);

    if (d.amount <= 0.01) i++;
    if (c.amount <= 0.01) j++;
  }

  return { balances, transfers };
}