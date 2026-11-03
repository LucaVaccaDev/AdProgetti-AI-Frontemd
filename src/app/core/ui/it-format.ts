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
