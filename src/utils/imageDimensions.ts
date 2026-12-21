export interface ImageDimension {
  width: number;
  height: number;
}

const IMAGE_DIMENSIONS_BY_PATH: Record<string, ImageDimension> = {
  '/assets/aistudio/_DSC1622_2d268ac1.webp': { width: 1400, height: 933 },
  '/assets/aistudio/_DSC1625_b3b69202.webp': { width: 933, height: 1400 },
  '/assets/aistudio/_DSC1634_a8af3e20.webp': { width: 1400, height: 933 },
  '/assets/aistudio/_DSC1663_662fa75b.webp': { width: 1400, height: 933 },
  '/assets/aistudio/_MG_9703_8fc03d2e.webp': { width: 1400, height: 933 },
  '/assets/aistudio/150-removebg-preview__1__d91627ef.webp': { width: 612, height: 408 },
  '/assets/aistudio/1litre_s-removebg-preview__2__ca6944ba.webp': { width: 408, height: 612 },
  '/assets/aistudio/1ltr-removebg-preview__2__-_Copy_df92a049.webp': { width: 408, height: 612 },
  '/assets/aistudio/250_straw-removebg-preview__1__1cee3171.webp': { width: 612, height: 408 },
  '/assets/aistudio/250-removebg-preview_f9a7124d.webp': { width: 612, height: 408 },
  '/assets/aistudio/2litre-removebg-preview__1__5e0b4ed9.webp': { width: 348, height: 717 },
  '/assets/aistudio/500_straw-removebg-preview__1__9f36e748.webp': { width: 408, height: 612 },
  '/assets/aistudio/500-removebg-preview__5__bfe74132.webp': { width: 612, height: 408 },
  '/assets/aistudio/5litre-removebg-preview__1__8281a889.webp': { width: 408, height: 612 },
  '/assets/aistudio/DSC_0127_fbb33261.webp': { width: 1400, height: 724 },
  '/assets/aistudio/edit_21_017b5c23.webp': { width: 1400, height: 933 },
  '/assets/aistudio/hero_lineup_poster.webp': { width: 1280, height: 720 },
  '/assets/aistudio/hero_lineup_poster_v2.webp': { width: 1280, height: 720 },
  '/assets/aistudio/IMG_0389_4e8dfba6.webp': { width: 1400, height: 933 },
  '/assets/aistudio/IMG_0398_1317e502.webp': { width: 1400, height: 933 },
  '/assets/aistudio/IMG_0408__2__4b74aca0.webp': { width: 1400, height: 933 },
  '/assets/aistudio/IMG_0409_d1493bb1.webp': { width: 1400, height: 933 },
  '/assets/aistudio/IMG_0419_7e68ca6e.webp': { width: 1400, height: 933 },
  '/assets/aistudio/IMG_0428__2__e7f6b55c.webp': { width: 933, height: 1400 },
  '/assets/aistudio/IMG_0433__2__64b262cd.webp': { width: 933, height: 1400 },
  '/assets/aistudio/IMG_0455_c747daf8.webp': { width: 1400, height: 933 },
  '/assets/aistudio/IMG_0472_590e4c9e.webp': { width: 933, height: 1400 },
  '/assets/aistudio/IMG_0496_bd6e1da1.webp': { width: 1400, height: 933 },
  '/assets/aistudio/IMG_0505_1e6fb00e.webp': { width: 1400, height: 933 },
  '/assets/aistudio/IMG_0509__2__49c79c68.webp': { width: 1400, height: 933 },
  '/assets/aistudio/IMG_4751_6b954f0d.webp': { width: 1400, height: 1258 },
  '/assets/aistudio/IMG_5021-removebg-preview__1__3ac120c3.webp': { width: 367, height: 679 },
  '/assets/aistudio/IMG_5029-removebg-preview__1___1__7ac7d5e9.webp': { width: 408, height: 612 },
  '/assets/aistudio/IMG_5759_37aab0de.webp': { width: 933, height: 1400 },
  '/assets/aistudio/IMG_5958_7709b32c.webp': { width: 1400, height: 933 },
  '/assets/aistudio/IMG_6293_7a029c5c.webp': { width: 1400, height: 933 },
  '/assets/aistudio/IMG_6295_27a85e44.webp': { width: 1400, height: 933 },
  '/assets/aistudio/IMG_6303_489ddcb8.webp': { width: 1400, height: 933 },
  '/assets/aistudio/IMG_6314_059ee2dd.webp': { width: 1400, height: 933 },
  '/assets/aistudio/IMG_6325_5237ff89.webp': { width: 1400, height: 933 },
  '/assets/aistudio/IMG_7707__2__26f52958.webp': { width: 1400, height: 933 },
  '/assets/aistudio/IMG_7773_2424efcb.webp': { width: 1400, height: 933 },
  '/assets/aistudio/IMG_7781__2__1f70f768.webp': { width: 1400, height: 1230 },
  '/assets/aistudio/IMG_7815__2__66751618.webp': { width: 1400, height: 933 },
  '/assets/aistudio/IMG_7832_f32eaf76.webp': { width: 1400, height: 933 },
  '/assets/aistudio/IMG_8003_9838f803.webp': { width: 1400, height: 933 },
  '/assets/aistudio/IMG_8104_c231dfd9.webp': { width: 1400, height: 1250 },
  '/assets/aistudio/IMG_8106_dd212b3b.webp': { width: 1400, height: 933 },
  '/assets/aistudio/IMG_8113_8a54a225.webp': { width: 1400, height: 1020 },
  '/assets/aistudio/IMG_8883_4b8bedb4.webp': { width: 1400, height: 933 },
  '/assets/aistudio/IMG_8904_086f8e12.webp': { width: 1285, height: 1400 },
  '/assets/aistudio/IMG_8909_b50584ef.webp': { width: 933, height: 1400 },
  '/assets/aistudio/IMG_8924_f52553d9.webp': { width: 1400, height: 933 },
  '/assets/aistudio/IMG_8980_58a394cd.webp': { width: 1400, height: 933 },
  '/assets/aistudio/IMG_9045_2e1e054e.webp': { width: 1400, height: 933 },
  '/assets/aistudio/lemon_design_b_0ba95b62.webp': { width: 683, height: 1024 },
  '/assets/aistudio/limda_group-removebg-preview__2__-_Copy_b1e2a916.webp': { width: 252, height: 639 },
  '/assets/aistudio/LIMURU_FRESH_LOGO__2__-_Copy_726569a9.webp': { width: 720, height: 446 },
  '/assets/aistudio/Maziwa_hse_555665bd.webp': { width: 854, height: 1202 },
  '/assets/aistudio/maziwa-1__2_-removebg-preview__5__ef5427d8.webp': { width: 223, height: 264 },
  '/assets/aistudio/milk_cartons_f9659651.webp': { width: 1400, height: 1050 },
  '/assets/aistudio/passion_design_b_4ff26a5f.webp': { width: 734, height: 1100 },
  '/assets/aistudio/Scrolling_Vet_-_Copy_0deeb412.webp': { width: 1024, height: 683 },
};

export function getImageDimensions(src: string): ImageDimension {
  const cleanPath = src.split('?')[0];
  if (IMAGE_DIMENSIONS_BY_PATH[cleanPath]) {
    return IMAGE_DIMENSIONS_BY_PATH[cleanPath];
  }
  const idx = cleanPath.indexOf('/assets/aistudio/');
  if (idx !== -1) {
    const sub = cleanPath.slice(idx);
    if (IMAGE_DIMENSIONS_BY_PATH[sub]) {
      return IMAGE_DIMENSIONS_BY_PATH[sub];
    }
  }
  return { width: 800, height: 600 };
}
