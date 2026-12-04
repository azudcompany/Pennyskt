// Catálogo de la maqueta. Precios, talles y descripciones tomados de la tienda actual de Penny SKT.
// Las fotos recortadas (front/back) están en el CDN de Higgsfield; las fotos "puesta" vienen de Tiendanube.
// En producción esto se reemplaza por la API de Tiendanube.

const CDN = 'https://d2ol7oe51mr4n9.cloudfront.net/user_3KNFxFLTfx99H9YLuUnw1s6yYTc/';
const TN = 'https://acdn-us.mitiendanube.com/stores/004/541/260/products/';

export const ASSETS = {
  // Local con todo el catálogo a la vista: buzos a la izquierda, perchero de verano frente al ventanal,
  // mesa de pantalones en el medio, vitrina de accesorios en el mostrador, camisas y sweaters a la derecha.
  local: CDN + '992d80b6-ba3d-4e24-b1c0-00a41c356806.webp',
  localAspect: 2688 / 1520,
  // La misma foto con los caños vacíos: ahí se cuelgan las prendas en 3D (se vaciaron con un programa gratis, sin créditos).
  localClean: CDN + 'c99bcb8e-18ad-4526-a40f-9e8c510325e8.webp',
  // Hoja con las prendas recortadas de las fotos de la tienda (camisas, pantalones, trajes de baño y bermudas).
  atlas: CDN + '6a5079ba-4133-4260-a083-bc2b28092279.webp',
  campaign: CDN + 'f94af7b0-a6b4-4040-be31-0f7e89555440.webp',
  campaignMobile: CDN + '145f2000-94b5-4bb7-8d83-7143a80fe962.webp',
  // Fondo de la escena de cada perchero: el mismo rincón del local, desenfocado (recortes de la foto, sin créditos).
  rackBg: {
    buzos: CDN + 'a6c30e4a-a62d-43cc-8410-25bebc0cd7e2.webp',
    camisas: CDN + '69802e58-39d6-4957-8581-6cc2796f35cc.webp',
    verano: CDN + '2b597861-49f6-47f8-822e-90d9d615ded7.webp',
    pantalones: CDN + '8aa4fcb6-d01a-407f-bb07-cbb5cbbe9ca8.webp',
  },
  // Toma continua (IA): la cámara se arrima al perchero de la izquierda y termina con las prendas listas para pasar.
  // Un cuadro clave cada 2 para que avance suave con el scroll. Es la misma para compu y celu.
  walkVideo: CDN + '6e29a278-8017-49d1-810b-5d056700cb95.mp4',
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
    model: CDN + '12e6f881-7cae-4e82-9653-beed1270890e.glb',   // 3D Blender (Desktop/Penny 3D/penny_buzos.blend)
    look: TN + '_h7a5540-5fb6839651667f703c17887981785650-640-0.webp',
    desc: 'Calce oversize con un diseño moderno y minimalista. Tela de algodón, capucha amplia y bolsillo canguro. Gris melange con estampa frontal en celeste.',
  },
  {
    id: 'crewneck-negro', cat: 'buzo', name: 'Buzo Crewneck', color: 'Negro', price: 97000,
    sizes: ['S', 'M', 'L', 'XL'], neck: 0.1,
    front: CDN + '99e76b75-ddd9-430c-8a79-f625abd179c6.webp',
    back: CDN + '8d97e34a-a269-4015-b831-57ac6f51a149.webp',
    model: CDN + '2813c924-d790-4f4f-a4f4-34d2da45bbd7.glb',   // 3D Blender (Desktop/Penny 3D/penny_buzos.blend)
    look: TN + '_h7a0544-0e34f12721548b027d17887974464964-640-0.webp',
    desc: 'Calce oversize, cuello alto con cierre corto al frente. Estampas en contraste, costura horizontal y terminaciones en rib.',
  },
  {
    id: 'astro', cat: 'buzo', name: 'Buzo Astro Hood', color: 'Marrón', price: 82500,
    sizes: ['S', 'M', 'L', 'XL', 'XXL'], neck: 0.17,
    front: CDN + 'c31bdadc-54fa-43f2-9de6-0de51cced280.webp',
    back: CDN + 'a70a7446-d068-4f5f-a953-f193c2ab02e6.webp',
    model: CDN + '05f738a8-f12f-4164-8df8-d55a2241ef38.glb',   // 3D en Blender con caída de tela y relieve (Desktop/Penny 3D/buzo_astro_v2.blend, compu de Ciro)
    look: TN + 'model-2923c9ca34e89a5b0417912144829102-640-0.webp',
    desc: 'Oversize minimalista para un look relajado. Capucha amplia, bolsillo canguro y terminaciones en rib, con la estampa PENNY SKT.',
  },
  {
    id: 'restlessness', cat: 'campera', name: 'Campera Restlessness', color: 'Gris melange', price: 110500,
    sizes: ['S', 'M', 'L', 'XL'], neck: 0.17,
    front: CDN + '548d363f-e61e-4ab4-8fd5-7ef58e947cea.webp', back: null,
    model: CDN + '7e45f475-260f-4fc7-884c-ea6e95436ecd.glb',   // 3D Blender; espalda armada desde el frente sin estampa (no hay foto de atrás)
    look: TN + '3a2405a8-fac4-8c79-80d6-afe9121604b6-b9f146ad35a1851d7b17926246939952-640-0.webp',
    desc: 'Campera oversize con capucha, logo RESTLESSNESS en relieve, cierre completo, bolsillos canguro y puños elastizados.',
  },
  {
    id: 'crewneck-manteca', cat: 'buzo', name: 'Buzo Crewneck', color: 'Manteca', price: 97000,
    sizes: ['S', 'M', 'L', 'XL'], neck: 0.1,
    front: CDN + '52421398-1459-4f4c-8a36-0c57e1052b56.webp',
    back: CDN + '64d1fbb0-ed6b-4e23-a80b-304f6f262aba.webp',
    model: CDN + 'ed2190e0-0a2f-47c0-841c-88afa8666115.glb',   // 3D Blender (Desktop/Penny 3D/penny_buzos.blend)
    look: TN + '_h7a1155-99993864c695acb68117887971815029-640-0.webp',
    desc: 'Calce oversize color manteca, cuello alto con cierre corto, estampas negras, costura horizontal y terminaciones en rib.',
  },
  {
    id: 'campera-vintage', cat: 'campera', name: 'Campera Vintage', color: 'Marrón', price: 110456,
    sizes: ['M', 'L', 'XL'], neck: 0.17,
    front: CDN + '724bb52d-9588-41b4-95c4-546fb37728b5.webp', back: null,
    model: CDN + '97cdafa9-f29e-47d6-b4c9-9613682f457b.glb',   // 3D Blender; espalda armada desde el frente sin estampa (no hay foto de atrás)
    look: TN + '3a2405b0-2884-badd-19ba-6cdc3408d437-7f01e6e2f01d662c3f17926253001846-640-0.webp',
    desc: 'Campera oversize con capucha, cierre metálico, bolsillos y un bordado sutil en el pecho.',
  },
  {
    id: 'france', cat: 'buzo', name: 'Buzo France', color: 'Azul', price: 82500,
    sizes: ['S', 'M', 'L', 'XL', 'XXL'], neck: 0.17,
    front: CDN + '2a547045-01e3-407a-add6-7d9f02bbca65.webp',
    back: CDN + 'ba252a64-afd6-4acb-8486-4f15856abd06.webp',
    model: CDN + 'be7d6648-442b-4523-96cf-d98326646b98.glb',   // 3D Blender (Desktop/Penny 3D/penny_buzos.blend)
    look: TN + 'azul-b86b9a3a384c6247a217912126199664-640-0.webp',
    desc: 'Hoodie oversize de tela suave al tacto, capucha, bolsillo canguro, terminaciones en rib y estampas al frente en contraste.',
  },
  {
    id: 'vintage-washed', cat: 'buzo', name: 'Buzo Vintage Washed', color: 'Negro lavado', price: 97000,
    sizes: ['S', 'M', 'L', 'XL'], neck: 0.17,
    front: CDN + '401801d0-725d-4464-a41c-e8c841c22c76.webp',
    back: CDN + '43c3e48c-47b9-47c5-bd04-6dc8912c17cc.webp',
    model: CDN + '8a6d038f-502e-45d9-8cb3-d36ba39efb8b.glb',   // 3D Blender (Desktop/Penny 3D/penny_buzos.blend)
    look: TN + '3a2405b0-8c80-d02b-e3e8-f54d4bb46b18-1b92d5dff15b0437fb17925398460981-640-0-fc8d124f5ab5875abc17932199292728-640-0.webp',
    desc: 'Buzo oversize negro con efecto lavado, capucha, bolsillo canguro y bordado tono sobre tono al frente.',
  },
];

export const PANTS = [
  { id: 'baggy-blue', name: 'Pantalón Baggy Blue', price: 115900, size: '42', img: TN + '3a2405b7-6e40-9081-7902-d56fc8b689ed-26646f8a020aebb16617927680191426-640-0.webp' },
  { id: 'jogging-vintage', name: 'Jogging Vintage', price: 92200, size: 'M', img: TN + '2daf8c81-df33-4980-a802-098cffcd4944-137c8af36d69a6345a17885632037596-640-0-9ee6af97e6f897d62b17932243912430-640-0.webp' },
  { id: 'combat', name: 'Pantalón Combat', price: 88200, size: '42', img: TN + 'estilo-urbano-con-pantalones-camuflaje-cabaedc62f8ab1f75b17913234076473-640-0.webp' },
];

/* Zonas del local. x, y: dónde está el mueble en la foto (fracción del ancho y del alto).
   span: qué parte del ancho de la foto ocupa el mueble al acercarse.
   kind: cómo se muestra lo que hay adentro (vitrina, mesa con pilas, perchero con perchas, pared de outfits). */
export const ZONES = [
  { id: 'buzos', label: 'Buzos y camperas', short: 'Buzos', x: 0.12, y: 0.45, span: 0.3, kind: 'perchero', cats: ['buzos'], walk: true, rack: true,
    title: 'Buzos y camperas', lead: 'Lo que está colgado en el perchero y todo lo demás de la temporada.' },
  { id: 'remeras', label: 'Remeras', x: 0.14, y: 0.705, span: 0.3, kind: 'mesa', cats: ['remeras'], frame: { x: 0, y: 960, w: 860, h: 560 },
    title: 'Remeras', lead: 'Oversize, boxy, overcrop, skinny, musculosas y chombas.' },
  { id: 'verano', label: 'Trajes de baño y bermudas', short: 'Verano', x: 0.335, y: 0.5, span: 0.2, kind: 'perchero', cats: ['mallas', 'bermudas-y-shorts'], rack: true,
    title: 'Verano', lead: 'Trajes de baño, bermudas y jorts.' },
  { id: 'accesorios', label: 'Accesorios', x: 0.64, y: 0.5, span: 0.22, kind: 'vitrina', cats: ['accesorios'], frame: { x: 1450, y: 600, w: 560, h: 300 },
    title: 'Accesorios', lead: 'Gorras, pilusos, cintos, lentes, billeteras, bags, abanicos y más.' },
  { id: 'pantalones', label: 'Pantalones', x: 0.49, y: 0.53, span: 0.25, kind: 'perchero', cats: ['pantalones'], rack: true,
    title: 'Pantalones', lead: 'Baggys, rectos, mom, cargo, joggings y jardineras.' },
  { id: 'outfits', label: 'Outfits', x: 0.672, y: 0.29, span: 0.2, kind: 'outfits', frame: { x: 1540, y: 300, w: 540, h: 330 },
    title: 'Outfits', lead: 'Looks armados por la crew. Tocá una prenda para verla.' },
  { id: 'gorras', label: 'Gorras', x: 0.885, y: 0.255, span: 0.16, kind: 'vitrina', cats: ['accesorios'], tab: 'Gorras y gorros', alias: 'accesorios', frame: { x: 2240, y: 290, w: 448, h: 250 },
    title: 'Accesorios', lead: 'Gorras, pilusos, cintos, lentes, billeteras, bags, abanicos y más.' },
  { id: 'camisas', label: 'Camisas', x: 0.872, y: 0.47, span: 0.22, kind: 'perchero', cats: ['camisas'], rack: true,
    title: 'Camisas', lead: 'Manga corta y manga larga, lino, cuadros y estampadas.' },
  { id: 'sweaters', label: 'Sweaters y chalecos', short: 'Sweaters', x: 0.91, y: 0.755, span: 0.2, kind: 'mesa', cats: ['chalecos'], frame: { x: 2160, y: 860, w: 528, h: 660 },
    title: 'Sweaters y chalecos', lead: 'Tejidos, crochet y cuero.' },
];

export const CATEGORIES = [
  { key: 'all', label: 'Todo', test: () => true },
  { key: 'buzo', label: 'Buzos', test: (p) => p.cat === 'buzo' },
  { key: 'campera', label: 'Camperas', test: (p) => p.cat === 'campera' },
];

/* Percheros 3D sobre la foto. A y B: los extremos del caño en la foto [u, v en píxeles, metros hasta la cámara].
   wall: caño contra la pared, las prendas de frente (se pasan corriendo la de adelante).
   free: perchero de pie, las prendas de costado (la elegida gira y queda de frente).
   frame: qué parte de la foto se ve al acercarse. h: largo de las prendas en metros. */
export const RACK_GEO = {
  buzos: { type: 'wall', A: [60, 356, 2.3], B: [720, 512, 3.45], t0: 0.25, step: 0.11, out: 1.3, face: 0.7, h: 0.68, hanger: 'top',
    frame: { x: 0, y: 330, w: 900, h: 600 }, frameM: { x: 80, y: 340, w: 520, h: 640 } },
  camisas: { type: 'wall', A: [2650, 410, 2.75], B: [2190, 492, 3.85], t0: 0.38, step: 0.1, out: 1.3, face: 0.7, h: 0.6, hanger: 'top',
    frame: { x: 2160, y: 400, w: 528, h: 470 }, frameM: { x: 2250, y: 410, w: 438, h: 500 } },
  verano: { type: 'free', A: [752, 598, 4.3], B: [1030, 650, 4.0], sp1: 0.22, sp2: 0.045, ang: 1.12, h: 0.42, hanger: 'clip',
    frame: { x: 720, y: 575, w: 360, h: 320 }, frameM: { x: 760, y: 585, w: 300, h: 320 } },
  pantalones: { type: 'free', A: [1120, 740, 3.3], B: [1520, 740, 3.3], sp1: 0.22, sp2: 0.05, ang: 1.12, h: 0.75, hanger: 'clip', stand: 0.91,
    frame: { x: 1080, y: 690, w: 480, h: 470 }, frameM: { x: 1130, y: 690, w: 380, h: 540 } },
};
// Modelos 3D (Blender, Desktop/Penny 3D/penny_prendas.blend) de las prendas de la hoja, por foto de la tienda.
export const ATLAS_MODELS = {
  '4dc59a90-69a3-4398-a634-726f7e8aceae-17427e051df5e4c9c317933728603432': CDN + 'ad0b046d-af05-43e3-b6cc-85ddf52ac275.glb',   // Milano gris
  'duet-marron-9e76178bfcca5dc58317933726170011': CDN + '07f8bca6-ab2e-45ed-8981-412dfb37449b.glb',                              // Milano marrón
  'sastrero-duet-7675ed945ad408952417933720990543': CDN + 'd19dd0ab-951e-46fd-b7e8-dbdf346f7b91.glb',                            // Milano negro
  'pantalones-grises-con-cintura-fruncida-f18453d3153d0439f517950162178873': CDN + 'b67d9b47-96bb-4acf-baf8-2a369b1a5d88.glb',   // Loose
  'image-56-31c4f05fb8eadefe7f17962201793164': CDN + '983cfa24-ec72-4ff9-b39a-8591aaa24bd9.glb',                                 // Shelby
  'image-688ee67704912e5e6f17951001273192': CDN + 'd6e153f9-6576-4cff-8f05-783b3e97032c.glb',                                    // Jogging Hanz
  'camisa-gingham-amarilla-con-logo-pennykt-a66c6b29f5dde014e217960743840125': CDN + '5fb4a56d-ad92-4815-8897-107f557caab7.glb',   // Camisa Grunge amarilla
  'camisa-de-cuadros-con-logo-rojo-2b851f65854b25770717960733766201': CDN + 'de0bf4ef-ec3d-4d84-bf79-b088544a5a34.glb',   // Camisa Grunge azul
  'camisa-a-cuadros-roja-y-azul-ce9974484bb2aa26fc17960738138371': CDN + 'c33a8693-b5bc-4a39-a0c0-df1bcec6efce.glb',   // Camisa Grunge blanca
  'camisa-azul-a-cuadros-con-bordado-rojo-802d15d9f42edeec3d17960744707661': CDN + '278b21ff-733f-4322-9453-b0022e3c36a3.glb',   // Camisa Grunge celeste
  'camisa-de-cuadros-pennyket-0cd2ee1bf55c72f8e217960736027801': CDN + '6df11a91-2f23-4c50-933c-bc60ce8b636a.glb',   // Camisa Grunge marrón
  'camisa-a-cuadros-con-bordado-rojo-fd49e47b7ff92cc00c17960727735163': CDN + '458e5042-5713-4748-a76f-8e4fb6a8c979.glb',   // Camisa Grunge roja
  'camisa-a-cuadros-verde-y-gris-6d9d09a17106e49f2f17960742040674': CDN + 'e15f56a4-c83f-4bb1-aba0-53b32406dd34.glb',   // Camisa Grunge verde
  'moca-e8af062e147f588a0d17921677046473': CDN + '67773244-5503-477b-8d95-ff4f1fa905d4.glb',   // Malla Moca
  'nox-7901db1ab0d11e292917922493083125': CDN + '69bc29ed-e5d3-4eaa-a08a-8f337bbc5772.glb',   // Malla Nox
  'whatsapp-image-2026-11-19-at-11-39-51-am-1-e51746e71cb08a4cb617950993605563': CDN + '91565698-2ddb-4db1-97e0-8647499e6fb0.glb',   // Malla Summer gris
  'whatsapp-image-2026-11-19-at-11-43-07-am-1-19a9a8f37b47273c8317950994422624': CDN + '863eb028-b9b9-4736-970c-879c66965215.glb',   // Malla Summer azul
  '3a24059b-7f4c-cf83-1abc-9ac1133e3f81-d8a43aca20eab627e717925143546402': CDN + '9aeef7f0-5878-486a-9cb4-1de3c41ec035.glb',   // Malla Black to Black
  '3a24059b-76b1-955d-ef6a-7d399395bd4e-a6013f683c8d71928617926902740961': CDN + 'fd72786d-c780-40a2-9368-235f86de9a6d.glb',   // Malla Submarine (espalda armada desde el frente)
  'tyler-ca965e20f3c3c2704b17924288907464': CDN + '18dfb442-8f43-4731-ad0b-9e04424a886b.glb',   // Malla Tyler
  '3a24059b-2812-4d16-eca5-ffdb7d21e9c1-1cb9d0af706cb8cc4717926890394617': CDN + '8b32a08f-82fb-40a5-9c01-2f992a35d3af.glb',   // Malla Cornel
  'whatsapp-image-2026-11-19-at-11-22-23-am-c5ab34d88f8f066b8117950982029468': CDN + '4adbc0b5-fa2b-4166-8187-c3fd43db3d85.glb',   // Bermuda Windy negra
  'whatsapp-image-2026-11-19-at-11-18-00-am-1-558d6141a93c17ca0217950980249568': CDN + 'a4de5463-b914-42c7-a3ce-fadac59f4995.glb',   // Bermuda Windy verde
  'whatsapp-image-2026-11-19-at-11-29-04-am-9ae1916cb1608fa22317950986446953': CDN + '78c93ceb-8aa5-40cf-ba82-229911103e69.glb',   // Jort Russell
};
// Prendas recortadas de la hoja: [grupo, nombre, color, precio, talles, foto de la tienda, x, y, ancho, alto en la hoja]
export const ATLAS = [
  ["camisas", "Camisa Grunge", "Amarillo", 55900, "L XL XXL M", "camisa-gingham-amarilla-con-logo-pennykt-a66c6b29f5dde014e217960743840125", 12, 12, 579, 600],
  ["camisas", "Camisa Grunge", "Azul", 55900, "L XL XXL M", "camisa-de-cuadros-con-logo-rojo-2b851f65854b25770717960733766201", 603, 12, 586, 600],
  ["camisas", "Camisa Grunge", "Blanco", 55900, "L XL XXL M", "camisa-a-cuadros-roja-y-azul-ce9974484bb2aa26fc17960738138371", 1201, 12, 584, 600],
  ["camisas", "Camisa Grunge", "Celeste", 55900, "L XL XXL M", "camisa-azul-a-cuadros-con-bordado-rojo-802d15d9f42edeec3d17960744707661", 1797, 12, 579, 600],
  ["camisas", "Camisa Grunge", "Marrón", 55900, "L XL XXL M", "camisa-de-cuadros-pennyket-0cd2ee1bf55c72f8e217960736027801", 2388, 12, 579, 600],
  ["camisas", "Camisa Grunge", "Rojo", 55900, "L XL XXL M", "camisa-a-cuadros-con-bordado-rojo-fd49e47b7ff92cc00c17960727735163", 2979, 12, 585, 600],
  ["camisas", "Camisa Grunge", "Verde", 55900, "L XL XXL M", "camisa-a-cuadros-verde-y-gris-6d9d09a17106e49f2f17960742040674", 12, 624, 583, 600],
  ["pantalones", "Pantalón Milano", "Gris", 65900, "M S L XL XXL", "4dc59a90-69a3-4398-a634-726f7e8aceae-17427e051df5e4c9c317933728603432", 607, 624, 410, 600],
  ["pantalones", "Pantalón Milano", "Marrón", 65900, "M S L XL XXL", "duet-marron-9e76178bfcca5dc58317933726170011", 1029, 624, 411, 600],
  ["pantalones", "Pantalón Milano", "Negro", 65900, "M S L XL XXL", "sastrero-duet-7675ed945ad408952417933720990543", 1452, 624, 407, 600],
  ["pantalones", "Pantalon Loose", "Negro", 60000, "L XL", "pantalones-grises-con-cintura-fruncida-f18453d3153d0439f517950162178873", 1871, 624, 438, 600],
  ["pantalones", "Pantalon Shelby", "Negro", 92800, "44 46 48 50", "image-56-31c4f05fb8eadefe7f17962201793164", 2321, 624, 416, 600],
  ["pantalones", "Jogging Hanz", "Negro", 74600, "S", "image-688ee67704912e5e6f17951001273192", 2749, 624, 328, 600],
  ["mallas", "Malla Moca", "Marrón", 49900, "S M L XL XXL", "moca-e8af062e147f588a0d17921677046473", 3089, 624, 600, 560],
  ["mallas", "Malla Nox", "Negro", 49900, "S M L XXL XXXL", "nox-7901db1ab0d11e292917922493083125", 12, 1236, 600, 527],
  ["mallas", "Malla Summer", "Gris", 37700, "S M", "whatsapp-image-2026-11-19-at-11-39-51-am-1-e51746e71cb08a4cb617950993605563", 624, 1236, 600, 483],
  ["mallas", "Malla Summer", "Azul", 37700, "S M", "whatsapp-image-2026-11-19-at-11-43-07-am-1-19a9a8f37b47273c8317950994422624", 1236, 1236, 600, 495],
  ["mallas", "Malla Black to Black", "Negro", 73500, "S M XXL", "3a24059b-7f4c-cf83-1abc-9ac1133e3f81-d8a43aca20eab627e717925143546402", 1848, 1236, 600, 447],
  ["mallas", "Malla Submarine", "Amarillo", 73500, "S M L XL XXL", "3a24059b-76b1-955d-ef6a-7d399395bd4e-a6013f683c8d71928617926902740961", 2460, 1236, 600, 460],
  ["mallas", "Malla Tyler", "Negro", 73500, "S M L XL XXL", "tyler-ca965e20f3c3c2704b17924288907464", 3072, 1236, 600, 538],
  ["mallas", "Malla Cornel", "Negro", 73500, "S M XXL", "3a24059b-2812-4d16-eca5-ffdb7d21e9c1-1cb9d0af706cb8cc4717926890394617", 12, 1786, 600, 520],
  ["bermudas", "Bermuda Windy", "Negro", 110900, "S M L XL", "whatsapp-image-2026-11-19-at-11-22-23-am-c5ab34d88f8f066b8117950982029468", 624, 1786, 600, 581],
  ["bermudas", "Bermuda Windy", "Verde", 110900, "S M L XL", "whatsapp-image-2026-11-19-at-11-18-00-am-1-558d6141a93c17ca0217950980249568", 1236, 1786, 600, 590],
  ["bermudas", "Jort Russell", "Celeste", 91000, "40", "whatsapp-image-2026-11-19-at-11-29-04-am-9ae1916cb1608fa22317950986446953", 1848, 1786, 600, 600],
];
