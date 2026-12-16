# Lector de planos y modelos

Extrae datos de archivos DWG, DXF, SKP, MAX y FBX sin AutoCAD, SketchUp ni 3ds Max: capas, tipos de objeto, textos, cotas, bloques, layouts, etiquetas, materiales, texturas, modificadores y escenas. También marca posibles errores de dibujo.

## Cómo leer un archivo

No hay que instalar nada, solo tener Node 20 o posterior:

```
node leer.js plano.dwg
node leer.js entrega1.dwg entrega2.skp escena.max modelo.fbx
node leer.js plano.dwg --json
```

Sin opciones imprime un informe de texto. Con `--json` da los datos completos. Prueba con `node leer.js ejemplo/casa-ejemplo.dxf`.

## Página web

La carpeta `docs` es la página con visor. Para publicarla: Settings > Pages > Deploy from a branch > `main` y `/docs`.

## Límites

- El lector de SKP no es oficial y puede no entender partes de algunos modelos.
- De un `.max` se leen los datos de la escena, no la geometría. Para medidas y vista del modelo, expórtalo a FBX binario.
- Los datos no dicen cómo se ve el plano. Para eso hace falta un PDF o una imagen.
- Las observaciones son pistas, no una calificación.

## No subas aquí entregas de alumnos

`.gitignore` ya excluye los DWG, DXF, SKP, MAX, FBX y PDF, salvo el ejemplo.

## Licencias

GPL-3.0 o posterior, porque incluye [LibreDWG](https://github.com/LibreDWG/libredwg) mediante [libredwg-web](https://github.com/mlightcad/libredwg-web). [OpenSKP](https://github.com/iamahsanmehmood/openskp) es MIT (`LICENSE-openskp.txt`).
