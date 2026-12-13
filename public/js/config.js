// Cấu hình Firebase web app của dự án nangsom-coffee-1312.
// Đây KHÔNG phải bí mật: bảo mật dữ liệu dựa vào firestore.rules.
export const firebaseConfig = {
  apiKey: "AIzaSyCpBshVOOuUPaaVVMq520HQVntzU1ODcPA",
  authDomain: "nangsom-coffee-1312.firebaseapp.com",
  projectId: "nangsom-coffee-1312",
  storageBucket: "nangsom-coffee-1312.firebasestorage.app",
  messagingSenderId: "27160927654",
  appId: "1:27160927654:web:aead34b4b075f8e1280367",
};

export const isConfigured = !String(firebaseConfig.apiKey).startsWith("YOUR_");
