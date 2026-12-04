# Penny SKT — maqueta de tienda online

Propuesta de web para Penny SKT (Mendoza): una tienda online donde entrás al local y elegís las prendas del perchero, como en persona.

Hecho por **AZUD**.

## Dos propuestas

- **Desde la calle** (raíz del sitio, `/`): arranca en el frente del local de Arístides 415, se abre la puerta y la cámara entra hasta el caño con las prendas.
- **Adentro del local** (`/local/`): arranca con la foto del local y un botón sobre cada mueble. Es una copia independiente en `local/` (su propio HTML, CSS y JS). Las reglas que pidió Nacho están en `BRIEF.md`.
  - **El local**: de fondo va la foto del local con los caños vacíos y, encima, las prendas en 3D colgadas en esos mismos caños desde que abre la página (`local/js/store3d.js`). Los botones mueven la cámara sobre esa foto.
  - **Percheros, cada uno en su escena**: buzos y camperas (pared izquierda), camisas (pared derecha), trajes de baño y bermudas (perchero del ventanal) y pantalones (perchero de pie). Al tocar uno la cámara se acerca a ese mueble y, llegando, se abre su escena aparte (`local/js/rack3d.js`): un caño solo con las prendas de esa sección, separadas para que no se toquen, la de adelante de frente y las otras de costado, que llegan corriéndose. El fondo es el mismo rincón del local desenfocado (`ASSETS.rackBg`, recortes de la foto, sin créditos). Ahí se pasan (deslizando, con las flechas o el teclado), se da vuelta la de adelante, se elige talle y se agrega a la bolsa. Bermudas, mallas y pantalones cuelgan de perchas de broches. Todos se abren solo con su botón: bajar con el scroll sigue de largo a la colección. "Volver al local" hace el camino inverso.
  - **Mesas, vitrina y outfits**: remeras y sweaters (mesas), accesorios (vitrina del mostrador), gorras (repisa) y outfits (tablas de skate). La cámara se acerca al mueble y entra un panel al costado con lo que hay.
  - **Prendas**: todas las prendas colgadas (buzos, camperas, camisas, pantalones, trajes de baño y bermudas) son modelos 3D hechos en Blender con las fotos de frente y espalda de la tienda, con caída de tela y relieve (`model` en los productos y `ATLAS_MODELS` en `local/js/data.js`; los archivos de Blender están en la compu de Ciro, Escritorio/Penny 3D). Mientras carga el modelo se ve el recorte de la foto (`ATLAS`, una sola hoja) y después se reemplaza en el mismo lugar. Si a una prenda le falta la foto de espalda, la espalda se arma desde el frente sin estampas. La posición de cada caño en la foto está en `RACK_GEO`.
  - **Catálogo real**: `local/js/catalog.js` tiene una selección de pennyskt.com.ar con todas las subcategorías y los outfits de su sección Outfits. La grilla "Toda la colección" filtra por categoría y busca en todo.
  - En el celu se ve una parte del local: se recorre deslizando la foto de costado, o con los botones de abajo.

Cada una tiene en el pie un link a la otra.

## Qué tiene

- **Entrada al local en una sola escena**: arranca con el frente del local de Arístides 415 "cerrado". Al bajar se prenden las luces, se abre la puerta y la cámara entra hasta la pared con el caño. Las prendas ya cuelgan de ese caño desde que se ven a través de la puerta, y ahí mismo se eligen: no hay cambio de escenario. Son dos fotos en capas (frente y pared) movidas con transformaciones, sin video, así que en el celu va nítido y fluido. Hay versión vertical (celu) y horizontal (compu).
- **Perchero**: las prendas reales cuelgan en perchas de madera. En el celu se deslizan con el dedo y en la compu se arrastran con el mouse o se usan las flechas. La del centro se ve más grande y se da vuelta tocándola. Al moverse, las perchas se inclinan y vuelven con un rebote. Abajo está el panel con talles y "Agregar a la bolsa".
- **Colección**: al seguir bajando, las prendas se sueltan del caño y cada una cae a su nicho con luz. Tiene búsqueda (sin importar tildes), orden por precio y agregado rápido por talle.
- **Detalle de prenda** con visor 3D que se gira (three.js se carga recién al abrir una prenda), foto puesta, talles, guía de talles y "Combinalo con". Cada prenda tiene su propio link (`#prenda-astro`).
- **Bolsa** que se guarda en el navegador, con barra de envío gratis desde $120.000 y precio con transferencia.
- **Cambiar las fotos de la escena**: están en `SCENE` dentro de `js/data.js`, con las medidas de la puerta, las luces y el caño (fracciones del ancho y alto de cada foto). Si se reemplazan por fotos reales del local, hay que volver a medir esos valores.

## Estructura

```
index.html        estructura de la página
css/styles.css    estilos
js/data.js        catálogo: productos, precios, talles y fotos
js/app.js         tienda: une la escena, el perchero, la colección, el detalle y la bolsa
js/scene.js       escena de entrada: frente, puerta, luces y cámara según el scroll
js/rail.js        prendas colgadas del caño (deslizar, dar vuelta, balanceo)
js/rack3d.js      visor 3D del detalle
favicon.svg
```

Sin build ni dependencias que instalar: three.js se carga desde jsDelivr con un import map, y las fotos desde CDN.

## Probarla en la compu

Los módulos de JavaScript no funcionan abriendo el archivo con doble clic. Hay que servir la carpeta:

```
npx serve .
# o
python3 -m http.server 8000
```

## Publicar en Cloudflare Pages

1. Cloudflare → Workers & Pages → Crear → Pages → Conectar a Git → `azudcompany/Pennyskt`.
2. Framework: ninguno. Comando de build: vacío. Directorio de salida: `/`.
3. Cada push a `main` se publica solo.

## Pendiente para la versión real

- Conectar el catálogo y el pago a la API de Tiendanube (hoy los datos están en `js/data.js`).
- Reemplazar el frente y la pared recreados con IA por fotos reales del local.
- Cargar la guía de talles real (las medidas actuales son de ejemplo).
- En `/local/`: traer el catálogo completo y el stock desde Tiendanube (hoy es una selección bajada a mano el 2/12/2026) y reemplazar la foto del local, hecha con IA, por una foto real con los mismos muebles.
