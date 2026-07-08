// Configuración Firebase opcional.
// 1) Crea proyecto en Firebase Console.
// 2) Activa Authentication > Google y Firestore Database.
// 3) Copia aquí tu firebaseConfig.
export const firebaseConfig = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: ""
};
export const firebaseEnabled = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);
