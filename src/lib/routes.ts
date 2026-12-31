/** URL of the editor for a date: today lives at "/". */
export function dayHref(date: string, today: string): string {
  return date === today ? "/" : `/day/${date}`;
}
