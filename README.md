# Proyecto Digitalización · Prototipo

Prototipo del sistema web **Proyecto Digitalización**, que digitaliza la recepción y validación de la documentación necesaria para iniciar una solicitud de crédito, con OCR. Forma parte del *Trabajo Integrado de Ingeniería de Requisitos* (sección 7: prototipo con vibe coding).

**Sitio publicado:** https://mycrpp.github.io/proyecto-digitalizacion/

El prototipo es un sitio estático (HTML, CSS y JavaScript sin dependencias): no necesita instalar nada ni compilar. El OCR, el correo y la integración con el sistema core están **simulados**, y todos los datos son ficticios.

## Qué muestra

| Vista | Qué se puede hacer | Requisitos |
| --- | --- | --- |
| **Cliente** | Elegir tipo de crédito y perfil, ver el checklist, subir o fotografiar documentos (o usar ejemplos), ver el resultado del OCR, recibir rechazos y reemplazar documentos | RF-01, RF-02, RF-03, RF-04, RF-06, RF-07, RNF-04 |
| **Analista** | Cola de documentos en revisión, imagen y datos lado a lado, corregir campos, aprobar o rechazar con motivo obligatorio | RF-05, RN-03 |
| **Ejecutivo** | Avance de los expedientes de sus clientes y aviso cuando un expediente queda validado y enviado al core | RF-07, RF-08 |
| **Administración** | Matriz documental editable, vigencia máxima, umbral de confianza, indicadores y bitácora de auditoría | RF-01, RN-01, RNF-02 |

**Recorrido sugerido para la demo (2 minutos):** en *Cliente*, con crédito hipotecario, dependiente y casado(a), presiona *Usar ejemplo* en los 5 documentos. El certificado de antecedentes (45 días) y el de nacimiento (78 % de confianza) pasan a revisión. En *Analista*, aprueba el certificado de nacimiento y rechaza el de antecedentes con un motivo. Vuelve a *Cliente*, reemplaza el documento rechazado y revisa *Ejecutivo* y *Administración*.

## Ejecutar en tu computador

Abre `index.html` con doble clic. También puedes servirlo localmente:

```bash
python3 -m http.server 8080
# luego abre http://localhost:8080
```

## Pruebas de las reglas de negocio

Las reglas RN-01, RN-02 y RN-03 están en `js/reglas.js`, separadas de la interfaz, y tienen pruebas automáticas (incluido el caso TC-02 del informe: un certificado de 45 días no se aprueba solo). Requiere Node.js 18 o superior:

```bash
node --test tests/reglas.test.js
```

## Deploy

Elige **una** de estas tres opciones. Todas son gratuitas para un proyecto como este.

### Opción A · GitHub Pages (recomendada: queda con pruebas automáticas)

1. Crea un repositorio nuevo en GitHub (por ejemplo `proyecto-digitalizacion`) y sube esta carpeta:
   ```bash
   git init -b main
   git add .
   git commit -m "Prototipo Proyecto Digitalización"
   git remote add origin https://github.com/TU-USUARIO/proyecto-digitalizacion.git
   git push -u origin main
   ```
2. En el repositorio, ve a **Settings → Pages** y en *Source* elige **GitHub Actions**.
3. El workflow `.github/workflows/deploy-pages.yml` se ejecuta en cada push a `main`: primero corre las pruebas y, si pasan, publica el sitio. Puedes verlo en la pestaña **Actions**.
4. La URL queda así: `https://TU-USUARIO.github.io/proyecto-digitalizacion/`.

> Si el repositorio es privado, GitHub Pages requiere un plan pago; con un repositorio público funciona gratis.

### Opción B · Netlify (la más rápida, sin Git)

1. Entra a [app.netlify.com/drop](https://app.netlify.com/drop) con tu cuenta.
2. Arrastra **esta carpeta completa** a la página.
3. Netlify entrega una URL pública en segundos; puedes cambiarle el nombre en *Site settings*.

Si en cambio conectas el repositorio de GitHub a Netlify, el archivo `netlify.toml` ya indica que se publica la raíz y que antes se corren las pruebas.

### Opción C · Vercel

1. En [vercel.com/new](https://vercel.com/new), importa el repositorio de GitHub.
2. En *Framework Preset* deja **Other**; no hace falta comando de build.
3. Presiona **Deploy**. `vercel.json` activa URLs limpias.

## Estructura

```
proyecto-digitalizacion/
├── index.html                  Estructura de las 4 vistas
├── css/styles.css              Estilos (responsive desde 360 px)
├── js/reglas.js                Reglas de negocio RN-01, RN-02, RN-03 (sin DOM, probadas)
├── js/datos.js                 Datos de ejemplo y OCR simulado
├── js/app.js                   Lógica de la interfaz
├── tests/reglas.test.js        Pruebas automáticas (node --test)
├── .github/workflows/          Pruebas + deploy a GitHub Pages
├── netlify.toml / vercel.json  Configuración para Netlify y Vercel
└── package.json                Scripts: npm test, npm start
```

## Limitaciones

- No hay OCR real: los resultados están predefinidos por tipo de documento. Un archivo propio se acepta (se validan formato y tamaño) y se procesa con el resultado de ejemplo de ese tipo.
- No hay backend ni base de datos: el estado vive en la memoria del navegador y se pierde al recargar.
- No hay autenticación real; el inicio de sesión con segundo factor solo aparece en la bitácora.
