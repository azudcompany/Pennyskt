# Penny SKT — maqueta de tienda online

Propuesta de web para Penny SKT (Mendoza): una tienda online donde las prendas se eligen de un perchero 3D, como en el local.

Hecho por **AZUD**.

## Qué tiene

- **Entrada al local y perchero en una sola escena**: al bajar, la cámara gira hacia el caño de la izquierda (video generado con IA que avanza cuadro a cuadro con el scroll). Al llegar, el fondo se desenfoca y las prendas reales entran por ese mismo caño: el perchero 3D se dibuja encima del caño del video (`railInVideo` en `js/data.js`) y desde ahí ya se pueden pasar. No hay un segundo perchero más abajo. Si el video no carga, la foto hace el recorrido con CSS.
- **Perchero 3D** (three.js r186): cada prenda es una malla curvada con su foto de frente y de espalda, colgada de una percha que se balancea. Se arrastra con el mouse o el dedo, con las flechas del teclado o con el gesto lateral del trackpad. Tocando la prenda del centro se da vuelta.
- **Cambiar el video**: si se reemplaza por uno grabado en el local, hay que medir a qué altura queda el caño en el último cuadro (fracción del alto) y ponerla en `railInVideo`, y subir ese último cuadro desenfocado como `railBlur`.
- **Plan B sin 3D**: si el navegador no tiene WebGL, si three.js no carga o si las fotos tardan más de 15 segundos, el perchero pasa a una fila de prendas en 2D. Nunca queda trabado.
- **Detalle de prenda** con visor 3D que se gira, foto puesta, talles, guía de talles y "Combinalo con". Cada prenda tiene su propio link (`#prenda-astro`).
- **Bolsa** que se guarda en el navegador, con barra de envío gratis desde $120.000 y precio con transferencia.
- **Colección** con búsqueda (sin importar tildes), orden por precio y agregado rápido por talle.

## Estructura

```
index.html        estructura de la página
css/styles.css    estilos
js/data.js        catálogo: productos, precios, talles y fotos
js/app.js         tienda: perchero, detalle, bolsa, grilla
js/rack3d.js      escena 3D del perchero y del visor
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
- Reemplazar la foto ilustrativa del local por el video real del recorrido.
- Cargar la guía de talles real (las medidas actuales son de ejemplo).
- Pasar el perchero a remeras, pantalones, camisas y accesorios.
