export type BouquetPaletteId = 'classic' | 'blush' | 'sunset';

export interface RosePalette {
  inner: string;
  mid: string;
  outer: string;
  edge: string;
  sheen: string;
}

export interface TulipPalette {
  base: string;
  mid: string;
  flame: string;
  tip: string;
  innerGlow: string;
}

export interface BouquetTheme {
  id: BouquetPaletteId;
  label: string;
  swatch: string;
  rosePalettes: RosePalette[];
  tulipPalettes: TulipPalette[];
  ribbonColor: string;
  ribbonSheen: string;
  kraftColor: string;
  tissueColor: string;
  tissueAccent: string;
  petalColors: string[];
}

export const BOUQUET_THEMES: Record<BouquetPaletteId, BouquetTheme> = {
  classic: {
    id: 'classic',
    label: 'Crimson Velvet',
    swatch: '#a81e38',
    rosePalettes: [
      // Deep velvet crimson red
      {
        inner: '#4f0717',
        mid: '#8e132c',
        outer: '#b8203f',
        edge: '#d43a59',
        sheen: '#ff8da3',
      },
      // Rich ruby rose
      {
        inner: '#5c0a1d',
        mid: '#9f1a36',
        outer: '#c72c4b',
        edge: '#e35d78',
        sheen: '#ffa6b7',
      },
      // Soft blush pink
      {
        inner: '#d47488',
        mid: '#eb9eb0',
        outer: '#f6cad4',
        edge: '#fde6eb',
        sheen: '#fff3f6',
      },
      // Creamy ivory garden rose
      {
        inner: '#d8b798',
        mid: '#eedcc7',
        outer: '#f8efe4',
        edge: '#fffaf4',
        sheen: '#fff8ec',
      },
    ],
    tulipPalettes: [
      // Soft pink tulip
      {
        base: '#e5e0a8',
        mid: '#f1a1b7',
        flame: '#e35b83',
        tip: '#f9d4df',
        innerGlow: '#ffe59c',
      },
      // Coral / peach tulip
      {
        base: '#e9cc78',
        mid: '#f29577',
        flame: '#e0584a',
        tip: '#ffd2bc',
        innerGlow: '#ffdf88',
      },
      // Creamy white tulip
      {
        base: '#c7cf8e',
        mid: '#f3ede0',
        flame: '#efc8cc',
        tip: '#fffdf8',
        innerGlow: '#f6e79a',
      },
      // Magenta tulip
      {
        base: '#c8709e',
        mid: '#b82d69',
        flame: '#821442',
        tip: '#f08db7',
        innerGlow: '#ffd485',
      },
    ],
    ribbonColor: '#9b162f',
    ribbonSheen: '#d64561',
    kraftColor: '#c39c76',
    tissueColor: '#f6dce0',
    tissueAccent: '#fbf0ec',
    petalColors: ['#b92140', '#ec9fb2', '#f7e9dc', '#d64c6e', '#f2987e'],
  },
  blush: {
    id: 'blush',
    label: 'Blush Peony',
    swatch: '#e8a2b2',
    rosePalettes: [
      {
        inner: '#c65a75',
        mid: '#e68ea3',
        outer: '#f5c2cf',
        edge: '#fde5eb',
        sheen: '#fff5f8',
      },
      {
        inner: '#ab3d5a',
        mid: '#d46b87',
        outer: '#ec9db2',
        edge: '#fad3dd',
        sheen: '#ffedf2',
      },
      {
        inner: '#d9b5a0',
        mid: '#f1dcd0',
        outer: '#faf0e8',
        edge: '#fffaf6',
        sheen: '#ffffff',
      },
      {
        inner: '#c5727b',
        mid: '#e4a3aa',
        outer: '#f5cdd1',
        edge: '#fde8ea',
        sheen: '#fff4f5',
      },
    ],
    tulipPalettes: [
      {
        base: '#e8dfad',
        mid: '#f3b2c4',
        flame: '#e37799',
        tip: '#fce0e8',
        innerGlow: '#ffeaab',
      },
      {
        base: '#d7d8a3',
        mid: '#f7ece4',
        flame: '#f2bac8',
        tip: '#fffcfa',
        innerGlow: '#f9eab0',
      },
      {
        base: '#ebcfa1',
        mid: '#f5c3b6',
        flame: '#ea8d8d',
        tip: '#fde5de',
        innerGlow: '#ffe5a3',
      },
      {
        base: '#d6a4c2',
        mid: '#dc79a4',
        flame: '#b84979',
        tip: '#f4c7db',
        innerGlow: '#ffdf9e',
      },
    ],
    ribbonColor: '#9e5367',
    ribbonSheen: '#df8ea3',
    kraftColor: '#cfb399',
    tissueColor: '#fae8ec',
    tissueAccent: '#fff6f4',
    petalColors: ['#ee9fb4', '#f9d8e1', '#fff4ee', '#d87690', '#f6c8c0'],
  },
  sunset: {
    id: 'sunset',
    label: 'Sunset Coral',
    swatch: '#df6b52',
    rosePalettes: [
      {
        inner: '#9a2920',
        mid: '#d4513b',
        outer: '#ed7d62',
        edge: '#fab39b',
        sheen: '#ffd8c4',
      },
      {
        inner: '#821c34',
        mid: '#bd334f',
        outer: '#e36374',
        edge: '#f79fa5',
        sheen: '#ffc9cc',
      },
      {
        inner: '#d48d53',
        mid: '#f0b87d',
        outer: '#fadab3',
        edge: '#fff1de',
        sheen: '#fff8ec',
      },
      {
        inner: '#c87166',
        mid: '#e7a093',
        outer: '#f6cdc5',
        edge: '#fdeae5',
        sheen: '#fff5f2',
      },
    ],
    tulipPalettes: [
      {
        base: '#ebd278',
        mid: '#f59969',
        flame: '#d94d3b',
        tip: '#ffd8b8',
        innerGlow: '#ffe793',
      },
      {
        base: '#ded989',
        mid: '#f7d8a3',
        flame: '#ee8958',
        tip: '#fff2db',
        innerGlow: '#fff0a8',
      },
      {
        base: '#e3a572',
        mid: '#df565f',
        flame: '#a4233f',
        tip: '#f9b3ac',
        innerGlow: '#ffdd88',
      },
      {
        base: '#d8d49c',
        mid: '#f8e6c8',
        flame: '#f2a57c',
        tip: '#fffaf0',
        innerGlow: '#ffe89c',
      },
    ],
    ribbonColor: '#8d2a2f',
    ribbonSheen: '#d6695e',
    kraftColor: '#bc9167',
    tissueColor: '#fae4d5',
    tissueAccent: '#fff4eb',
    petalColors: ['#e36b54', '#f8b989', '#e55c72', '#fff0de', '#f29574'],
  },
};

export const PALETTE_ORDER: BouquetPaletteId[] = ['classic', 'blush', 'sunset'];
