# Gestor de publicaciones Facebook — PWA

App gratis para marcar Reel 1, Imagen y Reel 2 por página, guardar links de Facebook, notas, progreso diario, calendario, estadísticas, modo oscuro y respaldo.

## Uso rápido sin Firebase

1. Abre `index.html` con un servidor local o súbelo a GitHub Pages.
2. Pulsa **Google / local** para usar modo local.
3. Todo se guarda en el navegador.
4. Usa **Configuración > Exportar respaldo** para no perder datos.

## Subir gratis a GitHub Pages

1. Crea un repositorio en GitHub, por ejemplo: `facebook-calendar-pwa`.
2. Sube todos estos archivos.
3. En GitHub: **Settings > Pages**.
4. En **Build and deployment**, elige:
   - Source: `Deploy from a branch`
   - Branch: `main`
   - Folder: `/root`
5. Guarda.
6. Tu app queda en:
   `https://TU_USUARIO.github.io/facebook-calendar-pwa/`

## Activar Google + Firebase gratis

1. Entra a https://console.firebase.google.com/
2. Crea proyecto.
3. Ve a **Build > Authentication > Sign-in method**.
4. Activa **Google**.
5. Ve a **Build > Firestore Database** y crea base de datos.
6. Ve a **Project settings > General > Your apps > Web app**.
7. Copia el objeto `firebaseConfig`.
8. Pégalo en `js/firebase.js` reemplazando los campos vacíos.
9. En Authentication > Settings > Authorized domains, agrega tu dominio de GitHub Pages:
   `TU_USUARIO.github.io`

### Reglas Firestore recomendadas

```txt
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
```

## Instalar como app

- Android Chrome: abre la URL > menú ⋮ > **Agregar a pantalla principal**.
- Windows Chrome/Edge: icono de instalar en la barra de direcciones.

## Archivos principales

- `index.html` — entrada.
- `css/style.css` — diseño responsive/móvil.
- `js/app.js` — aplicación completa.
- `js/firebase.js` — configuración Firebase opcional.
- `manifest.json` + `service-worker.js` — PWA instalable/offline.
