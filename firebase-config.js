/**
 * Shyama Watch & Electronics — Firebase Configuration
 * Initialize Firebase app and database connection.
 */

const firebaseConfig = {
  apiKey: "AIzaSyBXK1k47Fu144O-lapdpV43AIZq2tsKCWg",
  authDomain: "shyama-watch-db.firebaseapp.com",
  databaseURL: "https://shyama-watch-db-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "shyama-watch-db",
  storageBucket: "shyama-watch-db.firebasestorage.app",
  messagingSenderId: "830269721768",
  appId: "1:830269721768:web:36dbe77096e08eae6dc69d"
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);
