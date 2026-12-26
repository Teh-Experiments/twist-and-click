/**
 * A flag as an icon: 16 by 12 in the middle of the square every icon has, with
 * round corners and a thin edge, so white and black stripes don't melt into
 * the page in light or dark mode.
 */
const flag = (id: string, drawing: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -2 16 16" fill="none">
    <clipPath id="flag-${id}"><rect width="16" height="12" rx="1.5"/></clipPath>
    <g clip-path="url(#flag-${id})">${drawing}</g>
    <rect x=".25" y=".25" width="15.5" height="11.5" rx="1.25" stroke="currentColor" stroke-opacity=".3" stroke-width=".5"/>
  </svg>`;

/**
 * The flag of each language in the language menu. Drawn for the app, with the
 * details that show at this size: Spain's coat of arms is only a small shield.
 */
export const FLAG_ICONS = {
  flagSpain: flag(
    'spain',
    `<path fill="#aa151b" d="M0 0h16v12H0z"/>
    <path fill="#f1bf00" d="M0 3h16v6H0z"/>
    <path fill="#aa151b" d="M3.6 5h2.8v1.6a1.4 1.4 0 0 1-2.8 0zM4 3.8h2v.7H4z"/>`,
  ),
  flagUnitedKingdom: flag(
    'united-kingdom',
    `<path fill="#012169" d="M0 0h16v12H0z"/>
    <path stroke="#fff" stroke-width="2.4" d="m0 0 16 12M16 0 0 12"/>
    <path fill="#c8102e" d="m0 0 8 6-.48.64-8-6zM16 12 8 6l.48-.64 8 6zM16 0 8 6l-.48-.64 8-6zM0 12l8-6 .48.64-8 6z"/>
    <path stroke="#fff" stroke-width="4" d="M8 0v12M0 6h16"/>
    <path stroke="#c8102e" stroke-width="2.4" d="M8 0v12M0 6h16"/>`,
  ),
  flagFrance: flag(
    'france',
    `<path fill="#fff" d="M0 0h16v12H0z"/>
    <path fill="#000091" d="M0 0h5.33v12H0z"/>
    <path fill="#e1000f" d="M10.67 0H16v12h-5.33z"/>`,
  ),
  flagGermany: flag(
    'germany',
    `<path fill="#000" d="M0 0h16v4H0z"/>
    <path fill="#d00" d="M0 4h16v4H0z"/>
    <path fill="#ffce00" d="M0 8h16v4H0z"/>`,
  ),
};
