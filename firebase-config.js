/* firebase-config.js — إعدادات Firebase للموقع (نفس مشروع التطبيق، فالحساب واحد).
 * هذه المفاتيح عامة بطبيعتها (ليست أسراراً)، وحمايتها بقواعد قاعدة البيانات وبـ Authorized domains.
 * ⚠️ مطلوب: Firebase Console ← Project settings ← Your apps ← أضف تطبيق Web، وانسخ appId هنا،
 *    ثم Authentication ← Settings ← Authorized domains ← أضف yasyn9934.github.io
 *    وإن كان المفتاح مقيَّداً بحزمة أندرويد في Google Cloud Console فاستعمل مفتاح تطبيق الويب الجديد بدلاً منه.
 */
window.ROYAL_FIREBASE = {
  apiKey: "AIzaSyA2Iwuu0rL2VFtp56fW8qwnZXXh8Mw2w3s",
  authDomain: "appproject-29bd8.firebaseapp.com",
  projectId: "appproject-29bd8",
  databaseURL: "https://appproject-29bd8-default-rtdb.firebaseio.com",
  appId: "1:572945663293:web:891d4ed2e1a02b08fdb154"
};

// عنوان نشر الخلفية الموحَّدة (Apps Script Web App). إن نشرتها كإصدار جديد من المشروع القديم يبقى العنوان كما هو.
window.ROYAL_BACKEND_URL = "https://script.google.com/macros/s/AKfycbzVIL8_9oYVEfAIvIlzcQjz9SV1SR2Fni0k2Euo__92mtERHfiPJHnoxQKSkvYM5lB6/exec";
/* رابط تحميل التطبيق (اختياري): يظهر زر «تحميل التطبيق» في صفحة الملف الشخصي. */
window.ROYAL_APK_URL = "";
