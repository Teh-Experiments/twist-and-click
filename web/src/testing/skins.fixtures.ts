import { Skin, SkinList } from '../app/core/school.model';

/** An installed skin the school added itself. */
export function skin(over: Partial<Skin> = {}): Skin {
  const id = over.id ?? 'neon';
  return {
    id,
    name: 'Neon',
    description: 'Bright.',
    css: `:root[data-skin='${id}'] { --stage: #101010; }`,
    removable: true,
    preview: {
      stage: '#101010',
      brand: '#ff0066',
      page: '#ffffff',
      pastels: ['#ffee99', '#ffccdd', '#99ffcc'],
      dark_stage: '#202020',
      dark_page: '#000000',
      dark_brand: '#ff99bb',
      font: 'serif',
      upper: true,
      corner: '6px',
    },
    ...over,
  };
}

/** One skin that came with the app and one the school added. */
export function skinList(over: Partial<SkinList> = {}): SkinList {
  return {
    data: [skin({ id: 'bosque', name: 'Bosque', removable: false }), skin()],
    problems: [],
    can_import: true,
    ...over,
  };
}
