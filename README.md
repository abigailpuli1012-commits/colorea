# Colorea

Libro de colorear para iPad/tablet: dibujos que se generan solos, pinceles con textura, cubo, goma y zoom con dos dedos.
Funciona sin conexión una vez abierta (la búsqueda de fotos sí necesita internet).

## Instalar en el iPad
1. Abre la dirección de la app en **Safari**.
2. Toca **Compartir** → **Añadir a pantalla de inicio**.
3. Abre Colorea desde el icono: queda como una app normal y funciona sin internet.

Al publicar cambios, sube el número de `CACHE` en `sw.js` para que los dispositivos se actualicen.

## Biblioteca de dibujos
Unos 300 dibujos de líneas limpias en `lib/`, organizados por categoría, dificultad (fácil, media, difícil) y estilo (infantil, adulto),
más mandalas y escenas que se generan solos. Los dibujos proceden de [Openclipart](https://openclipart.org) (dominio público, CC0).
La app los guarda en segundo plano la primera vez que se abre con internet, y luego funcionan sin conexión.

## Pinceles
47 pinceles en 11 secciones (Recientes, Favoritos, Nuevo, Boceto, Charcoal, Pintura, Mezcla, Pelo/Pelaje, Efectos, Texturas y Patrones).
La lista es continua: tocas una sección y baja hasta ella; la sección resaltada cambia sola al desplazar. Las vistas previas se dibujan al verlas.

## Versión 8 (arreglos para iPad)

- El pincel de la barra izquierda abre siempre la biblioteca de pinceles (antes había que tocarlo dos veces) y ya no se cierra solo: el «click» que iOS manda después de levantar el dedo caía sobre el fondo del panel y lo cerraba.
- En cuanto se detecta el Apple Pencil, el dedo deja de pintar (solo mueve y hace zoom con dos dedos) y las palmas grandes se ignoran.
- En iPad/iPhone el lienzo es de 1920×1350 (en ordenador, 2560×1800): menos memoria y menos tirones. El historial de deshacer ocupa una cuarta parte.
- Se guarda con más calma (6 s sin pintar) y nunca mientras se pinta; la biblioteca se descarga en segundo plano solo cuando estás en la galería.
- La app ahora baja siempre la versión más nueva si hay internet y usa la guardada si no hay (o si la conexión va muy lenta). La versión se ve junto al título.
- Ajustes → Información → «Datos técnicos en pantalla» enseña qué detecta la tablet (lápiz, dedo, toques) y cuánto tarda cada trazo. En la galería, tocar 5 veces la versión también lo activa.

## Versión 9 (rapidez en iPad)

- Las vistas previas del menú de pinceles son imágenes ya hechas (`lib/brush/`): abrir el menú no dibuja nada.
- Los pinceles de sello idéntico (pluma, tinta, rotulador, aerógrafo, pincel, círculo, cuadrado…) guardan su sello y lo estampan: unas 8 veces menos trabajo por trazo. El recorte a la zona de color se hace una vez por movimiento y no en cada sello.
- Si la tablet va justa, las pinceladas se separan un poco solas hasta que se recupera (nunca se atasca el lápiz); un salto enorme entre dos puntos ya no cuesta cientos de sellos de golpe.
- Si el sistema le quita el lápiz al lienzo en un trazo rápido, el trazo se cierra bien.
## v10 – v12 (Apple Pencil)
- v10: el zoom con dos dedos vuelve a funcionar (ya no se confunden los dedos con la palma).
- v11: pinceles con azar (pelo, pelaje, aerosol…) usan varias versiones guardadas de cada sello; los lienzos pequeños se reutilizan para no quedarse sin memoria.
- v12: **la presión del Apple Pencil cambiaba el tamaño exacto de cada sello, así que casi nunca se reutilizaban sellos guardados y los pinceles iban 3–10 veces más lentos que con dedo o ratón.** Ahora la presión se suaviza y se reparte en escalones de 1/16: con el lápiz los pinceles van igual de rápido que sin presión.
  - Punta adelantada (Ajustes → «Adelantar la punta del lápiz»): unos sellos por delante del último punto real, en una capa aparte que se borra en cada movimiento; respeta la zona de color. Se puede desactivar.
  - Los pinceles con textura recortan a la zona una sola vez por movimiento.
  - Sin oyentes de `touchmove` sobre el lienzo; guardado automático a los 15 s; el historial de deshacer en iPad usa menos memoria.
