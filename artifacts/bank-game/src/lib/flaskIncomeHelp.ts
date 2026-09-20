/**
 * Flask income help — tab copy, 1-game-second intervals, open-from-flask tone.
 */

import {
  formatEnergyWaitMinutes,
  VAULT_CAPITAL_CURVE_MARKS,
} from "@/lib/vaultCapitalCurve";
import {
  EXCESS_LEDGER_WALL_SECONDS,
  wallSecondsToFormVisibleT,
} from "@/lib/v3ExcessTFlask";

export type FlaskIncomeHelpTone = "red" | "gold" | "grey";

export type FlaskIncomeHelpInterval = {
  label: string;
  wait: string;
};

/** Landmark T values for the grey flask interval table. */
export const GREY_FLASK_T_HELP_MARKS = [6, 7, 8, 10, 15, 20, 25] as const;

export function resolveFlaskIncomeHelpTone(input: {
  flaskGrey: boolean;
  treeCapital: number;
}): FlaskIncomeHelpTone {
  if (input.flaskGrey) return "grey";
  if (!(Number(input.treeCapital) > 0)) return "red";
  return "gold";
}

/** Human wait: "12 мин", "4 ч 4 мин", "2 д 8 ч". */
export function formatFlaskWaitLabel(wallSeconds: number): string {
  const s = Math.max(0, Math.round(Number(wallSeconds) || 0));
  if (s < 60) return `${Math.max(1, s)} с`;
  const days = Math.floor(s / 86400);
  const hours = Math.floor((s % 86400) / 3600);
  const minutes = Math.round((s % 3600) / 60);
  const parts: string[] = [];
  if (days > 0) parts.push(`${days} д`);
  if (hours > 0) parts.push(`${hours} ч`);
  if (minutes > 0 && days === 0) parts.push(`${minutes} мин`);
  if (minutes > 0 && days > 0 && hours === 0) parts.push(`${minutes} мин`);
  return parts.length > 0 ? parts.join(" ") : "1 мин";
}

export function greyFlaskIntervalRows(): FlaskIncomeHelpInterval[] {
  return [
    { label: "1–5 с", wait: formatFlaskWaitLabel(EXCESS_LEDGER_WALL_SECONDS) },
    ...GREY_FLASK_T_HELP_MARKS.map((t) => ({
      label: `${t} с`,
      wait: formatFlaskWaitLabel(wallSecondsToFormVisibleT(t)),
    })),
  ];
}

export function goldFlaskIntervalRows(): FlaskIncomeHelpInterval[] {
  return VAULT_CAPITAL_CURVE_MARKS.filter((m) => m.capital > 0).map((m) => ({
    label: m.label,
    wait: formatEnergyWaitMinutes(m.capital),
  }));
}

export const FLASK_INCOME_HELP_TABS: ReadonlyArray<{
  id: FlaskIncomeHelpTone;
  tabLabel: string;
  title: string;
  badge: string;
  body: string;
  artLabel: string;
  fill: number;
}> = [
  {
    id: "red",
    tabLabel: "Красная",
    title: "Красная колба",
    badge: "Базовое время",
    body: "Капитал лежит в\u00A0сейфе. Колба красная: энергия копится базовым временем, без ускорения. Перенесите капитал в\u00A0сундук дерева — колба станет золотой и ускорится.",
    artLabel: "60:00",
    fill: 0.55,
  },
  {
    id: "gold",
    tabLabel: "Золотая",
    title: "Золотая колба",
    badge: "Основной доход",
    body: "Капитал в\u00A0сундуке дерева. Пока таймер тикает, капитал работает — это обычный доход корней и ухода. Чем больше сумма в\u00A0сундуке, тем короче 1\u00A0игровая секунда.",
    artLabel: "12:00",
    fill: 0.62,
  },
  {
    id: "grey",
    tabLabel: "Серая",
    title: "Серая колба",
    badge: "В запасе",
    body: "Обычный запас полон — доход не пропадает, он копится серым на дворище. Заберите его Метелкой. Перенос секунд на кнопку не сбрасывает колбу.",
    artLabel: "4:03:50",
    fill: 0.48,
  },
];
