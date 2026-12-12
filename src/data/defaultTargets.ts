import { TargetItem } from '../types/ar';

export const TARGET_EXPOSICION_URL =
  'https://lh3.googleusercontent.com/aida/ALJJyrCJ06f97B6_tBdbhqwD9WUnNSDRjZVHpykMdxTSP-5npz5YD34W3XVnHJv9Z6D_IMS-yiyACsaQghYVmXd_nXpRXJybwLQOD_v0LeZjy7p_nXvgqmqdZzpeJX7IA4iwMoclSWV9xlNmv_BCi3QvrEwmHaIZdTbE1gJoNUi3wj7k6MnNscDe9btxA-P6gjWadsTQKjhdKmKNNthDU5rlWW6979Q22MzXV66-3MgVGZpAZ_nnUdMKrHNCdWvb';

export const TARGET_PRODUCTO_URL =
  'https://lh3.googleusercontent.com/aida/ALJJyrCMXqpU8g9CehaHrRTkQTjwKb-opNzP2NIWug9fLNzLuCWZfy3kjBd2y74kRhieTx8qf-vIyqXqrPOHV0TqsJADVnG0WlCApZFQHRbA5cJ6WeVBz0EGaJPP4UOVm8QkgvvQS-haHnWSqMRhP6Jrr1D8sfX5q63KNkeXN_olx_bCDgs029KzVpeObgzL_Q0fLdqlXebe7U33wBlqOdS6XJiNpJMeve47boxbZz1xKjy_j5_rdipJkuqfIg';

export const CAMERA_FEED_SCENE_URL =
  'https://lh3.googleusercontent.com/aida/ALJJyrDI_QwUj2uS0_2BBJ9pcV9qXwdskZGqwjn0EacRF2aCa2R3HuxwkuE7wA-JpsWw-Kjuy82TDHAVQhmBZcXxGMMaJAUjUluo1YsIhkiIvK0jYavtBs37ly5DIgKspRGUkStjw9ALwi9DLgZqMGshoRQidC_GIQxjzOMDUAkx_4N2D0ztEn2CyjFo5IaAKwUHpYd58aQQqGaS5TH2BJTH34siwqdCTtDi8DUN-WrRls6G_yKcOPv6nyhnnM84';

export const DEFAULT_TARGETS: TargetItem[] = [
  {
    id: 'target-1',
    title: 'Cartel Exposición',
    subtitle: 'Sala 2 — Arquitectura Brutalista y Luz Natural',
    fileName: 'cartel_exposicion.jpg',
    width: 900,
    height: 600,
    imageUrl: TARGET_EXPOSICION_URL,
    aspectVariant: 'landscape',
  },
  {
    id: 'target-2',
    title: 'Etiqueta Café Origen',
    subtitle: 'Tueste medio · Notas de cacao y naranja',
    fileName: 'etiqueta_cafe_origen.jpg',
    width: 500,
    height: 800,
    imageUrl: TARGET_PRODUCTO_URL,
    aspectVariant: 'portrait',
  },
];
