export interface Tema {
  scuro: boolean;
  fondo: string;
  inchiostro: string;
  attenuato: string;
  linea: string;
  accento: string;
  barra: string;
  cielo: [string, string, string];
  lunaLuce: string;
  lunaOmbra: string;
  anelli: string;
  crateri: string;
  colli: [string, string, string];
  stupa: [string, string, string];
}

const blu: Tema = {
  scuro: true,
  fondo: '#1B36A6',
  inchiostro: '#F7F1E3',
  attenuato: '#CFD9FF',
  linea: '#536DD8',
  accento: '#F4B68C',
  barra: '#F4B68C',
  cielo: ['#0C1A22', '#17283A', '#2B2927'],
  lunaLuce: '#F3E7CF',
  lunaOmbra: '#1B3290',
  anelli: '#F3E7CF',
  crateri: '#E2D2B4',
  colli: ['#78A99D', '#D98970', '#1F3D51'],
  stupa: ['#E0A64B', '#B9843A', '#8E6430']
};

export function useTema(): Tema {
  return blu;
}

export const font = {
  serif: 'Lora_400Regular',
  serifCorsivo: 'Lora_400Regular_Italic',
  sans: 'NunitoSans_400Regular',
  sansMedio: 'NunitoSans_600SemiBold'
};
