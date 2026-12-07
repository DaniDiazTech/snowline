# Presentación de Snowline

El contenido, el orden y los tiempos están en `index.html`. Cada sección es una diapositiva. Los atributos `data-seconds` suman 18 minutos y quedan dos minutos para preguntas. El QR se genera a partir del enlace de la última slide.

- `slides.css` contiene la composición, los temas y las transiciones.
- `architecture.css` y `architecture.js` controlan las láminas de arquitectura. Después de editar el CSS, ejecuta `node exposicion/scripts/inline-architecture.mjs` para incluirlo en el HTML de la presentación.
- `slides.js` maneja la navegación, la vista de pantalla completa y el QR.
- `demos.js` usa los módulos del juego para generar el perfil de altura, reproducir el salto, calcular la paleta del cielo e interpolar un corredor remoto. La composición de capas y la visualización del salto son diagramas de la exposición.
- `mqtt.js` define los tres temas del diagrama. `mqtt-race.js` simula dos corredores y sus mensajes localmente para mostrar el estado propio y el rival interpolado.
- `media/` contiene las capturas, el clip de Snowline, una [captura oficial de Alto’s Adventure](https://www.altosadventure.com/resources/screenshots/1_Chasm.png) y los iconos de [Simple Icons](https://github.com/simple-icons/simple-icons).

Para previsualizar, ejecuta `python3 -m http.server 8102` desde la raíz del repositorio y abre [localhost:8102/exposicion/](http://localhost:8102/exposicion/). GitHub Pages publica esta carpeta en `/snowline/exposicion/`. La presentación no requiere compilación ni dependencias adicionales.

Usa las flechas del teclado o un deslizamiento horizontal para avanzar o retroceder. Pulsa **F** para entrar o salir de pantalla completa y **Esc** para salir.

## Verificar las demos

Con el servidor local activo, ejecuta `node exposicion/tests/audit.mjs`. La prueba requiere Playwright con Chromium y WebKit instalados. Usa la instalación local del repositorio o define `SNOWLINE_PLAYWRIGHT_PATH` con la ruta absoluta al módulo `index.mjs` de una instalación existente. Puedes pasar una URL como argumento para probar GitHub Pages.

La revisión prueba los extremos del comparador, los límites de celda de Perlin, las tres semillas, cada capa y clima, los aterrizajes antes y después del barranco, la pausa, el paso por cuadros, el cruce, los temas de MQTT y la pérdida de una muestra.

## Editar una fórmula

Cambia el LaTeX en el atributo `data-tex` de la fórmula en `index.html` y ejecuta `node exposicion/scripts/render-math.mjs` con KaTeX instalado. También puedes indicar el archivo `katex.mjs` de otra instalación mediante `SNOWLINE_KATEX_PATH`. El script actualiza el MathML incluido en el HTML. GitHub Pages y el navegador leen ese HTML directamente.
