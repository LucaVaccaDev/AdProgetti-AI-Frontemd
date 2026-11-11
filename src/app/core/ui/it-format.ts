const dateLong = new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const monthLong = new Intl.DateTimeFormat('it-IT', { month: 'long' });
const monthYear = new Intl.DateTimeFormat('it-IT', { month: 'long', year: 'numeric' });
const euro = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "Lunedì 2 novembre 2026" */
export const formatDateLong = (d: Date) => capitalize(dateLong.format(d));
/** "Novembre 2026" */
export const formatMonthYear = (d: Date) => capitalize(monthYear.format(d));
/** "novembre" */
export const formatMonth = (d: Date) => monthLong.format(d);
/** "186.400 €" */
export const formatEuro = (n: number) => euro.format(n).replace(/ /g, ' ');

/** "Buongiorno" until 12:00, "Buon pomeriggio" until 18:00, otherwise "Buonasera". */
export function greeting(d: Date): string {
  const h = d.getHours();
  return h < 12 ? 'Buongiorno' : h < 18 ? 'Buon pomeriggio' : 'Buonasera';
}

/** "28/11" from a local date `yyyy-mm-dd` (parsed by hand: no time zone shifts). */
export const formatDayMonth = (iso: string): string => {
  const [, m, d] = iso.split('-');
  return m && d ? `${d}/${m}` : iso;
};

/** Tender amounts as in MENU §12 and the screens: "€ 184.300", "€ 1,2 mln" from one million up; `compact=false` always writes the full figure (requirements). */
export function formatAmount(n: number, compact = true): string {
  if (compact && n >= 1_000_000) return `€ ${(n / 1_000_000).toLocaleString('it-IT', { maximumFractionDigits: 1 })} mln`;
  return `€ ${n.toLocaleString('it-IT', { maximumFractionDigits: 0 })}`;
}
