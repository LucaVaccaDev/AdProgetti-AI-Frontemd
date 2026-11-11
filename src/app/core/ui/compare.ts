/** "Every number has its comparison" (GRAFICA §1.8, §5.6). Nothing is invented when the previous value is missing. */
export interface Comparison {
  /** "+6", "−2", "invariato" or empty when there is nothing to compare with. */
  value: string;
  text: string;
  tone: 'better' | 'worse' | 'same' | 'none';
}

export function compare(current: number, previous: number | null | undefined, label: string, higherIsBetter = true): Comparison {
  if (previous === null || previous === undefined) return { value: '', text: 'Confronto non disponibile', tone: 'none' };
  const delta = current - previous;
  if (delta === 0) return { value: 'invariato', text: label, tone: 'same' };
  const value = `${delta > 0 ? '+' : '−'}${Math.abs(delta).toLocaleString('it-IT')}`;
  return { value, text: label, tone: delta > 0 === higherIsBetter ? 'better' : 'worse' };
}
