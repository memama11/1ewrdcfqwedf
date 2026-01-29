/**
 * ไฟล์ตั้งค่า Firebase (v9 Modular)
 * ใช้ค่าคอนฟิกจาก Firebase Console
 */

// Import Firebase modules (v9+ modular)
import { initializeApp } from "https://www.gstatic.com/firebasejs/9.22.2/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/9.22.2/firebase-firestore.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/9.22.2/firebase-auth.js";
import { getStorage } from "https://www.gstatic.com/firebasejs/9.22.2/firebase-storage.js";

// Firebase configuration (ใช้ค่าจากโปรเจคของคุณ)
const firebaseConfig = {
    apiKey: "AIzaSyBfIxz7EpJMdbzgSMMGTUKyoyLdhCeHX84",
    authDomain: "mpro-c75a0.firebaseapp.com",
    projectId: "mpro-c75a0",
    storageBucket: "mpro-c75a0.firebasestorage.app",
    messagingSenderId: "395092738308",
    appId: "1:395092738308:web:5c9b97486237b02bc55051",
    measurementId: "G-L8PZH6BQVD"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize services
const db = getFirestore(app);
const auth = getAuth(app);
const storage = getStorage(app);

// Export services สำหรับใช้ในไฟล์อื่น
export { app, db, auth, storage };