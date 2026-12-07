# Presentación de Snowline

El contenido, el orden y los tiempos están en `index.html`. Cada sección es una diapositiva. El atributo `data-seconds` indica su duración y su plantilla `notes` contiene el guion que se abre con **Guion**. El apéndice de preguntas está al final del HTML. El QR se genera a partir del enlace de la última slide.

- `slides.css` contiene la composición, los temas y las transiciones.
- `slides.js` maneja la navegación, los paneles y el QR.
- `demos.js` usa los módulos del juego para generar el perfil de altura, reproducir el salto, calcular la paleta del cielo e interpolar un corredor remoto. La composición de capas y la visualización del salto son diagramas de la exposición.
- `media/` contiene las capturas y el clip de Snowline.

Para previsualizar, ejecuta `python3 -m http.server 8102` desde la raíz del repositorio y abre [localhost:8102/exposicion/](http://localhost:8102/exposicion/). GitHub Pages publica esta carpeta en `/snowline/exposicion/`. La presentación no requiere compilación ni dependencias adicionales.

En la presentación, usa las flechas para cambiar de slide, **G** para el guion, **P** para las preguntas y **F** para pantalla completa.
