# Obras CTC 2000 · Aplicación de gestión de obras

Aplicación de prueba para **Construcción Tecnológica y Casas 2000 S.L.** (Valencia), creada con Claude como ejemplo final del *Curso de automatización de tareas con Claude aplicado a la gestión de obras* de **DAPEN Centro de Estudios**.

> **Todos los datos son simulados.** Nombres, CIF, teléfonos, correos, direcciones e importes son ficticios. Fecha de referencia de los datos: 15/11/2026.

## Qué hace

- **Panel de control:** cartera contratada, margen previsto, pendiente de cobro y obras con retraso.
- **Avisos automáticos** ordenados por urgencia: facturas con número repetido, totales mal sumados, facturas sin albarán o archivadas en otra obra, cobros vencidos, adicionales sin aprobar, tareas fuera de plazo, documentación de subcontratas y propuestas sin respuesta.
- **Ficha de cada obra** con 9 apartados: presupuesto y datos, planning, ofertas, pedidos y albaranes, facturas, visitas y actas, adicionales, certificaciones y cobros, y documentos.
- **Añadir documentos:** facturas, albaranes, ofertas, actas, adicionales y documentos, con comprobaciones antes de guardar.
- **Compras:** petición de ofertas P-2026-114 por lotes, industriales, base de precios y subcontratas.
- **Perfiles y permisos:** Dirección, Administración, Oficina técnica, Aparejador y Jefes de obra, según la tabla de permisos de la empresa.

## Cómo usarla

| Dónde | Cómo |
|---|---|
| **En el móvil** | Abre la dirección web de la aplicación (GitHub Pages) y elige **«Instalar aplicación»** o **«Añadir a pantalla de inicio»**. Queda con el icono de CTC 2000. |
| **En el ordenador (Windows)** | Descarga y ejecuta `instalador/Instalar Obras CTC 2000.exe`. Crea accesos directos en el escritorio y en el menú Inicio. |
| **Sin instalar** | Descarga el repositorio, descomprímelo y abre `index.html` con doble clic. |

Dirección web prevista, una vez activado GitHub Pages:
`https://cursoscondaniel2025-coder.github.io/app-obras-ctc2000/`

**Nota sobre el instalador:** no está firmado digitalmente, así que Windows mostrará el aviso «Windows protegió su PC». Pulsa *Más información* y después *Ejecutar de todas formas*.

**Nota sobre los datos:** en esta versión, cada dispositivo guarda sus propios cambios en el navegador. La versión publicada en Claude sí comparte los datos con todo el equipo y lee los documentos con IA.

## Estructura del repositorio

```
index.html             La aplicación (archivo que se abre)
app.js                 Pantallas y funcionamiento
logica.js              Cálculos, permisos y avisos
data.json / data.js    Datos de las 6 obras (el mismo contenido en dos formatos)
manifest.webmanifest   Permite instalarla en el móvil
sw.js                  Hace que abra sin cobertura una vez instalada
icono-192.png, icono-512.png, obras-ctc2000.ico, simbolo.png   Iconos y logotipo
instalador/            Instalador para Windows
datos-prueba/          ZIP con los Excel, PDF y textos de prueba de las 6 obras (origen de los datos)
docs/                  Ficha 19 del curso: cómo se creó esta aplicación
```

## Cambiar los datos

Los datos están en `data.json` y `data.js`. El archivo `data.js` es el mismo contenido, precedido de `window.DATOS_CTC=`. Si cambias uno, actualiza también el otro y sube la versión de `sw.js` (`obras-ctc2000-v2`) para que los móviles descarguen los datos nuevos.

## De prueba a aplicación real

Para que mucha gente la use y actualice a la vez, haría falta:
- un servidor con base de datos y usuarios, por ejemplo Supabase en una región de la UE o Firebase en la región de Madrid;
- la API de Claude para leer documentos;
- copias de seguridad;
- cumplir el RGPD.

Todo ello se explica en la ficha de `docs/`.

---
DAPEN Centro de Estudios · www.dapencentroestudios.com · daniel@grupodapen.es
