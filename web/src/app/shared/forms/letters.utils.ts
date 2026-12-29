/** How many letters a text has, as the API counts them: an emoji is one, not two. */
export function letterCount(text: string | null | undefined): number {
  return [...(text ?? '')].length;
}
