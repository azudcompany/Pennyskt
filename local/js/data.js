// Catálogo de la maqueta. Precios, talles y descripciones tomados de la tienda actual de Penny SKT.
// Las fotos recortadas (front/back) están en el CDN de Higgsfield; las fotos "puesta" vienen de Tiendanube.
// En producción esto se reemplaza por la API de Tiendanube.

const CDN = 'https://d2ol7oe51mr4n9.cloudfront.net/user_3KNFxFLTfx99H9YLuUnw1s6yYTc/';
const TN = 'https://acdn-us.mitiendanube.com/stores/004/541/260/products/';

export const ASSETS = {
  local: CDN + 'ef29fe6d-9761-4f43-8072-f3750d46313f.jpg',   // local con los buzos de Penny ya colgados en el perchero de la izquierda
  localBlur: CDN + 'cac23962-9851-4965-95f3-694d19dbb1b5.webp',
  campaign: CDN + 'f94af7b0-a6b4-4040-be31-0f7e89555440.webp',
  campaignMobile: CDN + '145f2000-94b5-4bb7-8d83-7143a80fe962.webp',
  // Toma continua (IA): la cámara se arrima al perchero de la izquierda y termina con las prendas listas para pasar.
  // Un cuadro clave cada 2 para que avance suave con el scroll. Es la misma para compu y celu.
  walkVideo: CDN + 'a7ede0e9-e1fc-471a-9bc3-7a3c20ff7300.mp4',
  walkVideoSmall: CDN + 'a7ede0e9-e1fc-471a-9bc3-7a3c20ff7300.mp4',
  // Último cuadro del video, desenfocado: queda de fondo cuando el perchero se vuelve interactivo.
  railBlur: CDN + '333dbcb9-4d22-49d0-8157-781807b615f1.webp',
  // Dónde está el caño del perchero en el video (fracción del alto del cuadro, medido en el último cuadro).
  railInVideo: 0.2,
  videoAspect: 1276 / 720,
};

export const SIZES = ['S', 'M', 'L', 'XL', 'XXL'];
export const FREE_SHIPPING = 120000;
export const TRANSFER_DISCOUNT = 0.2;

export const PRODUCTS = [
  {
    id: 'project', cat: 'buzo', name: 'Buzo Project', color: 'Gris melange', price: 88000,
    sizes: ['S', 'M', 'L', 'XL'], neck: 0.17,
    front: CDN + 'a1a20938-a291-4d20-910f-ce5afa7a3eee.webp',
    back: CDN + 'a9b63af8-a507-4c31-b666-5b9324ad65c3.webp',
    look: TN + '_h7a5540-5fb6839651667f703c17887981785650-640-0.webp',
    desc: 'Calce oversize con un diseño moderno y minimalista. Tela de algodón, capucha amplia y bolsillo canguro. Gris melange con estampa frontal en celeste.',
  },
  {
    id: 'crewneck-negro', cat: 'buzo', name: 'Buzo Crewneck', color: 'Negro', price: 97000,
    sizes: ['S', 'M', 'L', 'XL'], neck: 0.1,
    front: CDN + '99e76b75-ddd9-430c-8a79-f625abd179c6.webp',
    back: CDN + '8d97e34a-a269-4015-b831-57ac6f51a149.webp',
    look: TN + '_h7a0544-0e34f12721548b027d17887974464964-640-0.webp',
    desc: 'Calce oversize, cuello alto con cierre corto al frente. Estampas en contraste, costura horizontal y terminaciones en rib.',
  },
  {
    id: 'astro', cat: 'buzo', name: 'Buzo Astro Hood', color: 'Marrón', price: 82500,
    sizes: ['S', 'M', 'L', 'XL', 'XXL'], neck: 0.17,
    front: CDN + 'c31bdadc-54fa-43f2-9de6-0de51cced280.webp',
    back: CDN + 'a70a7446-d068-4f5f-a953-f193c2ab02e6.webp',
    look: TN + 'model-2923c9ca34e89a5b0417912144829102-640-0.webp',
    desc: 'Oversize minimalista para un look relajado. Capucha amplia, bolsillo canguro y terminaciones en rib, con la estampa PENNY SKT.',
  },
  {
    id: 'restlessness', cat: 'campera', name: 'Campera Restlessness', color: 'Gris melange', price: 110500,
    sizes: ['S', 'M', 'L', 'XL'], neck: 0.17,
    front: CDN + '548d363f-e61e-4ab4-8fd5-7ef58e947cea.webp', back: null,
    look: TN + '3a2405a8-fac4-8c79-80d6-afe9121604b6-b9f146ad35a1851d7b17926246939952-640-0.webp',
    desc: 'Campera oversize con capucha, logo RESTLESSNESS en relieve, cierre completo, bolsillos canguro y puños elastizados.',
  },
  {
    id: 'crewneck-manteca', cat: 'buzo', name: 'Buzo Crewneck', color: 'Manteca', price: 97000,
    sizes: ['S', 'M', 'L', 'XL'], neck: 0.1,
    front: CDN + '52421398-1459-4f4c-8a36-0c57e1052b56.webp',
    back: CDN + '64d1fbb0-ed6b-4e23-a80b-304f6f262aba.webp',
    look: TN + '_h7a1155-99993864c695acb68117887971815029-640-0.webp',
    desc: 'Calce oversize color manteca, cuello alto con cierre corto, estampas negras, costura horizontal y terminaciones en rib.',
  },
  {
    id: 'campera-vintage', cat: 'campera', name: 'Campera Vintage', color: 'Marrón', price: 110456,
    sizes: ['M', 'L', 'XL'], neck: 0.17,
    front: CDN + '724bb52d-9588-41b4-95c4-546fb37728b5.webp', back: null,
    look: TN + '3a2405b0-2884-badd-19ba-6cdc3408d437-7f01e6e2f01d662c3f17926253001846-640-0.webp',
    desc: 'Campera oversize con capucha, cierre metálico, bolsillos y un bordado sutil en el pecho.',
  },
  {
    id: 'france', cat: 'buzo', name: 'Buzo France', color: 'Azul', price: 82500,
    sizes: ['S', 'M', 'L', 'XL', 'XXL'], neck: 0.17,
    front: CDN + '2a547045-01e3-407a-add6-7d9f02bbca65.webp',
    back: CDN + 'ba252a64-afd6-4acb-8486-4f15856abd06.webp',
    look: TN + 'azul-b86b9a3a384c6247a217912126199664-640-0.webp',
    desc: 'Hoodie oversize de tela suave al tacto, capucha, bolsillo canguro, terminaciones en rib y estampas al frente en contraste.',
  },
  {
    id: 'vintage-washed', cat: 'buzo', name: 'Buzo Vintage Washed', color: 'Negro lavado', price: 97000,
    sizes: ['S', 'M', 'L', 'XL'], neck: 0.17,
    front: CDN + '401801d0-725d-4464-a41c-e8c841c22c76.webp',
    back: CDN + '43c3e48c-47b9-47c5-bd04-6dc8912c17cc.webp',
    look: TN + '3a2405b0-8c80-d02b-e3e8-f54d4bb46b18-1b92d5dff15b0437fb17925398460981-640-0-fc8d124f5ab5875abc17932199292728-640-0.webp',
    desc: 'Buzo oversize negro con efecto lavado, capucha, bolsillo canguro y bordado tono sobre tono al frente.',
  },
];

export const PANTS = [
  { id: 'baggy-blue', name: 'Pantalón Baggy Blue', price: 115900, size: '42', img: TN + '3a2405b7-6e40-9081-7902-d56fc8b689ed-26646f8a020aebb16617927680191426-640-0.webp' },
  { id: 'jogging-vintage', name: 'Jogging Vintage', price: 92200, size: 'M', img: TN + '2daf8c81-df33-4980-a802-098cffcd4944-137c8af36d69a6345a17885632037596-640-0-9ee6af97e6f897d62b17932243912430-640-0.webp' },
  { id: 'combat', name: 'Pantalón Combat', price: 88200, size: '42', img: TN + 'estilo-urbano-con-pantalones-camuflaje-cabaedc62f8ab1f75b17913234076473-640-0.webp' },
];

export const CATEGORIES = [
  { key: 'all', label: 'Todo', test: () => true },
  { key: 'buzo', label: 'Buzos', test: (p) => p.cat === 'buzo' },
  { key: 'campera', label: 'Camperas', test: (p) => p.cat === 'campera' },
];
