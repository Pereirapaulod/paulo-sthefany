// =============================================
// FIREBASE — CONFIGURAÇÃO
// Paulo & Sthefany
// =============================================

const firebaseConfig = {
  apiKey:            "AIzaSyD4r-8eaxXy8N0uSnHQm40FdORMvUF9EmY",
  authDomain:        "paulo-e-sthefany.firebaseapp.com",
  databaseURL:       "https://lista-de-presentes-352b3-default-rtdb.firebaseio.com/",
  projectId:         "paulo-e-sthefany",
  storageBucket:     "paulo-e-sthefany.firebasestorage.app",
  messagingSenderId: "216583512221",
  appId:             "1:216583512221:web:fbbb2775b4d10166af3474"
};

// Inicializa Firebase
firebase.initializeApp(firebaseConfig);
const db = firebase.database();
