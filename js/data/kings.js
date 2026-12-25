// Who plays: twelve plush kings. kind: the model (models/crowd.props), fur: its colour, paint: their drums, flags and marbles.
export const KINGS = [
  { id: 'bruno', name: 'Bruno', kind: 'bear', fur: 0xa87448, paint: [0xd8412f, 0xf6e7c6] },
  { id: 'flopsy', name: 'Flopsy', kind: 'bunny', fur: 0xf3eee6, paint: [0x2f6fc4, 0xf3eee6] },
  { id: 'ginger', name: 'Ginger', kind: 'cat', fur: 0xec9a4c, paint: [0x2f9a8a, 0xffe9c9] },
  { id: 'nelly', name: 'Nelly', kind: 'elephant', fur: 0x8fb3d9, paint: [0xe8649a, 0xeaf3ff] },
  { id: 'rex', name: 'Rex', kind: 'dino', fur: 0x6dbb5a, paint: [0xef7d2c, 0xf3f0c8] },
  { id: 'quack', name: 'Quack', kind: 'duckling', fur: 0xf6cf3a, paint: [0x3d7bd9, 0xfff2b8] },
  { id: 'snowy', name: 'Snowy', kind: 'bear', fur: 0xeee4d4, paint: [0x4aa0c8, 0xffffff] },
  { id: 'rosie', name: 'Rosie', kind: 'bunny', fur: 0xf2c4cf, paint: [0x8a55c9, 0xffe3ec] },
  { id: 'smoky', name: 'Smoky', kind: 'cat', fur: 0xa2a2a4, paint: [0xf0b429, 0xf0f0f0] },
  { id: 'lilac', name: 'Lilac', kind: 'elephant', fur: 0xc8a8d8, paint: [0x3f9a4e, 0xf4eaff] },
  { id: 'spike', name: 'Spike', kind: 'dino', fur: 0x9a7ad0, paint: [0xb5473a, 0xeee2ff] },
  { id: 'swan', name: 'Swanny', kind: 'duckling', fur: 0xf3eee6, paint: [0xc9546a, 0xffffff] },
];
export const kingById = (id) => KINGS.find((k) => k.id === id) || KINGS[0];
export const faceURL = (id) => new URL(`../../img/kings/${kingById(id).id}.webp`, import.meta.url).href;
