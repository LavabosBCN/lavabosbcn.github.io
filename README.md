# Lavabos públicos BCN

Web app gratuita (PWA) para localizar lavabos públicos en Barcelona, pensada para personas con urgencia miccional (próstata, incontinencia). Sin servidor, sin coste.
Mapa: OpenFreeMap (gratuito, sin clave) con datos de OpenStreetMap, mostrado con MapLibre GL.

## Cómo mantener los datos
Todos los datos están en `data/lavabos.csv`. Ábrelo con Excel, LibreOffice Calc o Google Sheets, edítalo y guárdalo como **CSV UTF-8**. La app acepta tanto comas como punto y coma como separador (Excel en español usa punto y coma), no hace falta tocar el código.

| Columna | Significado |
|---|---|
| id | Número único |
| nombre, direccion, distrito, barrio | Texto libre |
| lat, lon | Coordenadas con punto decimal (clic derecho en Google Maps, copiar coordenadas) |
| horario | Lo que usa la app para calcular "abierto ahora" (ver formato abajo). Vacío = sin datos |
| horario_texto | Texto que se muestra a la persona (libre, puede ser complejo) |
| precio | `Gratis` o importe, p. ej. `1 EUR` |
| accesible | `si`, `no` o `parcial` |
| cambiador | `si` / `no` |
| acceso_libre | `si` (se puede entrar sin ser cliente), `no` (solo clientes) o `dudoso` |
| tipo | Biblioteca, Mercat, Via pública, Parc o jardí... (informativo) |
| estado | `por_verificar` (muestra aviso) o `cerrado` (no se muestra). Cuando compruebes un lavabo, cámbialo a `verificado` y desaparecerá el aviso |
| fuente | De dónde viene el dato (Open Data BCN o identificador de OpenStreetMap) |
| notas | Uso interno |

### Formato de la columna `horario`
- `24h`: abierto siempre.
- `L-V 09:00-14:00`: de lunes a viernes. Días: `L M X J V S D` (X = miércoles).
- `S,D 10:00-13:00`: sábados y domingos. Varias franjas el mismo día: `L-D 08:00-14:00,16:00-20:00`.
- Varios bloques separados por `;`: `L-V 09:00-20:00;S 10:00-14:00`.
- Sin días (`09:00-22:00`) = todos los días. Para "hasta medianoche" usa `24:00`.
- Si el horario es complicado (por temporadas, festivos...), deja `horario` vacío y escribe todo en `horario_texto`.

## Origen de los datos
- **Open Data BCN** (Ajuntament de Barcelona), conjunto "Lavabos públics", licencia CC BY 4.0.
- **OpenStreetMap** (`amenity=toilets`, consulta de diciembre de 2026), licencia ODbL.
Los créditos aparecen en el pie de la app: si cambias el pie, mantenlos.

Notas de la conversión inicial:
- En `lavabos.csv` entran todos los de Open Data BCN y los de OpenStreetMap con acceso público indicado. Los que figuran en ambas fuentes (a menos de 50 m) se han fusionado.
- Open Data BCN no indica precio ni accesibilidad: se ha puesto `Gratis` por tratarse de WC públicos municipales (**verificar**) y se ha dejado la accesibilidad en blanco salvo que OpenStreetMap la indique.
- `data/candidatos_osm_sin_confirmar.csv` NO se muestra en la app: son lavabos de OpenStreetMap solo para clientes o sin dato de acceso. Si compruebas uno, copia su fila a `lavabos.csv`.

## Publicar en GitHub Pages (gratis)
1. Crea una cuenta en github.com y un repositorio público nuevo (p. ej. `lavabos`).
2. Sube todos los archivos de esta carpeta, ya descomprimidos (botón *Add file, Upload files*), con `index.html` en la raíz.
3. Ve a *Settings, Pages*, en *Source* elige *Deploy from a branch*, rama `main`, carpeta `/ (root)` y guarda.
4. En uno o dos minutos estará en `https://TU-USUARIO.github.io/lavabos/`.

Para actualizar datos: abre `data/lavabos.csv` en GitHub, pulsa el lápiz, o sube el archivo nuevo. La web se actualiza sola.

## Para probarlo en tu ordenador
Abre `lavabos-prueba.html` con doble clic (versión de un solo archivo, solo para pruebas) o, desde esta carpeta, `python3 -m http.server 8000` y entra en http://localhost:8000
