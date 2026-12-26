/**
 * The ready-made colours for a dance discipline: the app's automatic colours
 * (oklch 0.66 0.14 at their hues) plus a few between them, and a grey. Each
 * name is a translation key under colours.*.
 */
export const COLOUR_PALETTE: readonly { value: string; name: string }[] = [
  { value: '#da6a76', name: 'red' },
  { value: '#d8714c', name: 'orange' },
  { value: '#cf7b26', name: 'amber' },
  { value: '#989912', name: 'olive' },
  { value: '#6ba547', name: 'green' },
  { value: '#23ac74', name: 'emerald' },
  { value: '#00aab4', name: 'turquoise' },
  { value: '#4697e4', name: 'blue' },
  { value: '#7a89e7', name: 'indigo' },
  { value: '#9680df', name: 'violet' },
  { value: '#c170bb', name: 'magenta' },
  { value: '#d36a96', name: 'pink' },
  { value: '#808080', name: 'grey' },
];
