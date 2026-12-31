import type { ImageSource } from 'expo-image';

export interface RealPicture { source: ImageSource | number; by: string; licence: string; link: string }

/** Real photos that come with the app. A parent's own one always goes first. Whose they are is also in docs/CREDITS.md. */
export const realPictures: Record<string, RealPicture> = {
  'motorbikes/naked': { source: require('../../../../assets/kids/motorbikes/naked.jpg'), by: 'Trougnouf', licence: 'CC BY 4.0', link: 'https://commons.wikimedia.org/wiki/File:Yellow_Yamaha_MT-07_(side-view).jpg' },
  'motorbikes/sport': { source: require('../../../../assets/kids/motorbikes/sport.jpg'), by: 'BrokenSphere', licence: 'CC BY-SA 3.0', link: 'https://commons.wikimedia.org/wiki/File:Black_Yamaha_YZF-R1_side.JPG' },
  'motorbikes/cruiser': { source: require('../../../../assets/kids/motorbikes/cruiser.jpg'), by: 'Wikimedia Commons', licence: 'public domain', link: 'https://commons.wikimedia.org/wiki/File:Fxstc1998.jpg' },
  'motorbikes/muscle': { source: require('../../../../assets/kids/motorbikes/muscle.jpg'), by: 'Auge=mit', licence: 'CC BY-SA 4.0', link: 'https://commons.wikimedia.org/wiki/File:Ducati_Diavel_01_noBG.jpg' },
  'motorbikes/offroad': { source: require('../../../../assets/kids/motorbikes/offroad.jpg'), by: 'Y Sekiai', licence: 'CC BY-SA 4.0', link: 'https://commons.wikimedia.org/wiki/File:KTM_350_EXC-F.JPG' },
  'motorbikes/scooter': { source: require('../../../../assets/kids/motorbikes/scooter.jpg'), by: 'redfox (Pixnio)', licence: 'CC0', link: 'https://commons.wikimedia.org/wiki/File:Piaggio_Vespa_Sprint.jpg' },
  'motorbikes/monkey': { source: require('../../../../assets/kids/motorbikes/monkey.jpg'), by: 'Holger Sahlmann', licence: 'public domain', link: 'https://commons.wikimedia.org/wiki/File:Honda_Z50M.jpg' },
};
