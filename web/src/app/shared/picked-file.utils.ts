/**
 * The file just chosen in a file input, which is emptied: the browser says
 * nothing when the same file is chosen again, corrected in the meantime or not.
 */
export function pickedFile(event: Event): File | null {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0] ?? null;
  input.value = '';
  return file;
}
