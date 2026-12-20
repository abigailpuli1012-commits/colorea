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
