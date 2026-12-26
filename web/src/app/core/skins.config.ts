import { Skin } from './models/skin.model';

/**
 * The app's own look (src/styles/tokens.css): what a school wears until it
 * picks another skin, and when the one it picked is gone. Every other skin
 * comes from the API, one folder each (docs/en/skins.md).
 */
export const DEFAULT_SKIN: Skin = {
  id: 'escenario',
  name: 'Escenario',
  description: null,
  css: '',
  removable: false,
  preview: {
    stage: '#1a1530',
    brand: '#6d28d9',
    page: '#fbf8f3',
    pastels: ['#fde9c8', '#fbd9e4', '#d3f2e2'],
    dark_stage: '#2a2042',
    dark_page: '#141118',
    dark_brand: '#c5a8ff',
    font: "'Unbounded Variable', sans-serif",
    upper: false,
    corner: '9999px',
  },
};
