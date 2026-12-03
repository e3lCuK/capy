/**
 * Flask income help — tab copy, 1-game-second intervals, open-from-flask tone.
 */

import { energyWaitSecondsForCapital } from "@/lib/vaultCapitalCurve";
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

/** Sample object capitals for the handbook. Not the vault landmark list. */
export const GOLD_FLASK_HELP_CAPITALS = [1_000, 2_000, 5_000, 10_000] as const;

function formatObjectCapital(capital: number): string {
  return `${new Intl.NumberFormat("ru-RU").format(capital)}\u00A0₽`;
}

/** Nearest minute. A wait within half a second of that minute stays plain. */
export function formatGoldFlaskWait(capital: number): string {
  const seconds = energyWaitSecondsForCapital(capital);
  const rounded = Math.round(seconds / 60);
  const exact = Math.abs(seconds - rounded * 60) < 0.5;
  return exact ? `${rounded} мин` : `≈ ${rounded} мин`;
}

export function goldFlaskIntervalRows(): FlaskIncomeHelpInterval[] {
  return GOLD_FLASK_HELP_CAPITALS.map((capital) => ({
    label: formatObjectCapital(capital),
    wait: formatGoldFlaskWait(capital),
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
    tabLabel: "Без капитала",
    title: "Без капитала",
    badge: "Базовая скорость",
    body: "Без капитала одна игровая секунда энергии накапливается за 60 минут.\n\nТакая энергия позволяет получать опыт и развивать игровые объекты, но не приносит денежного вознаграждения.",
    artLabel: "60:00",
    fill: 0.55,
  },
  {
    id: "gold",
    tabLabel: "С капиталом",
    title: "С капиталом",
    badge: "Ускоренное производство",
    body: "Размещение капитала в игровом объекте ускоряет накопление энергии. Чем больше капитал объекта, тем меньше времени требуется для накопления одной игровой секунды.\n\nЭнергия, сформированная с капиталом, позволяет получать денежное вознаграждение за выполнение игровых активностей. Перемещение капитала не изменяет происхождение ранее накопленной энергии.",
    artLabel: "12:00",
    fill: 0.62,
  },
  {
    id: "grey",
    tabLabel: "Избыток",
    title: "Избыток",
    badge: "Накопление сверх запаса",
    body: "Когда запас энергии во всех объектах с размещённым капиталом заполнен, энергия начинает накапливаться на дворище. Капитал, который лежит только в сейфе, избыток не запускает.\n\nИзбыток приносит меньше денежного дохода, чем обычная энергия. По мере увеличения запаса избытка его накопление замедляется, а ставка доходности снижается.\n\nИспользуйте Метёлку, чтобы расходовать накопленный избыток. Она доступна от 5 секунд.",
    artLabel: "4:03:50",
    fill: 0.48,
  },
];

/** Short notes shared by the economy chapter. */
export const FLASK_HELP_NOTES: ReadonlyArray<{ title: string; body: string }> = [
  {
    title: "Капитал",
    body: "Игра начинается с 10 000 ₽ в сейфе. На объект капитал переводится шагом 1 000 ₽. Дворище его не принимает. Капитал в сейфе накопление энергии не ускоряет.",
  },
  {
    title: "Запас энергии",
    body: "У яблони, склада и завода в первый день 21 секунда. Каждый следующий день посещения добавляет секунду, до 25.",
  },
  {
    title: "Подсветка",
    body: "Объект пульсирует от 5 секунд энергии. Золотая подсветка — энергии с капиталом больше половины. Красная — половина или меньше. Серая — избыток на дворище. Перевод капитала цвет не меняет.",
  },
];
