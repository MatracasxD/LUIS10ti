// js/firebase-config.js - Inicialización de Firebase en la PWA
const firebaseConfig = {
  apiKey: "AIzaSyCbYCI9inh-PR5t4c9Lr1Gm5Y9nsxF-nIM",
  authDomain: "towerdenfend.firebaseapp.com",
  projectId: "towerdenfend",
  storageBucket: "towerdenfend.firebasestorage.app",
  messagingSenderId: "293746516688",
  appId: "1:293746516688:web:f5b4dcac8b25e2a854b4d5",
  measurementId: "G-K6W5CVWWGT"
};

firebase.initializeApp(firebaseConfig);
window.dbFirestore = firebase.firestore();

console.log('[Firebase] SDK conectado e inicializado correctamente.');