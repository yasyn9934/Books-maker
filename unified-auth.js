/**
 * unified-auth.js — طبقة الهوية الموحَّدة (تُحمَّل قبل auth.js في كل صفحة)
 * ------------------------------------------------------------------------
 *  • في المتصفح : Firebase Authentication (نفس حساب التطبيق).
 *  • في التطبيق : الجلسة يديرها التطبيق الأصلي، وتصل هنا عبر RoyalNative.getSession()/getToken().
 *  • تُبقي كائن localStorage.royal_user بنفس الشكل القديم فلا تتغيّر بقية الصفحات.
 *  • تعترض fetch الموجّه للخلفية وتضع فيه رمز Firebase الحديث تلقائياً (الرمز ينتهي كل ساعة).
 */
(function () {
  'use strict';
  var FB_VER = '10.12.2';
  var native = window.RoyalNative && typeof window.RoyalNative.getSession === 'function' ? window.RoyalNative : null;
  var BACKEND_RE = /script\.google\.com\/macros/;
  var fbReady = null, auth = null;

  function readUser() { try { return JSON.parse(localStorage.getItem('royal_user')); } catch (e) { return null; } }
  function writeUser(u) {
    try { localStorage.setItem('royal_user', JSON.stringify(u)); } catch (e) {}
    try { window.dispatchEvent(new CustomEvent('royal-user-updated')); } catch (e) {}
  }
  function clearUser() {
    ['royal_user', 'royal_books_list', 'royal_categories_list', 'royal_notifications', 'royal_viewed_shares', 'royal_following',
     'royal_posts', 'royal_docs', 'royal_deleted_books', 'royal_pending_profile_sync', 'royal_pending_posts_sync',
     'pending_sync_book', 'pending_sync_categories', 'royal_last_sync'].forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} });
  }

  // ───────────── وضع التطبيق: الجلسة من الغلاف الأصلي ─────────────
  if (native) {
    try {
      var s = JSON.parse(native.getSession() || 'null');
      if (s && s.uid) writeUser(Object.assign({}, s.user || {}, { id: s.uid, email: s.email || '', role: 'member', token: s.token || '' }));
      else { clearUser(); }
    } catch (e) {}
  }

  // ───────────── Firebase للمتصفح (تحميل كسول) ─────────────
  function loadScript(src) {
    return new Promise(function (res, rej) {
      var el = document.createElement('script'); el.src = src; el.onload = res; el.onerror = function () { rej(new Error('تعذّر تحميل ' + src)); };
      document.head.appendChild(el);
    });
  }
  function ensureFirebase() {
    if (native) return Promise.reject(new Error('native'));
    if (fbReady) return fbReady;
    var base = 'https://www.gstatic.com/firebasejs/' + FB_VER + '/';
    fbReady = loadScript(base + 'firebase-app-compat.js').then(function () { return loadScript(base + 'firebase-auth-compat.js'); }).then(function () {
      if (!window.firebase.apps.length) window.firebase.initializeApp(window.ROYAL_FIREBASE);
      auth = window.firebase.auth();
      return auth;
    });
    return fbReady;
  }

  function getToken() {
    if (native) { try { return Promise.resolve(native.getToken() || null); } catch (e) { return Promise.resolve(null); } }
    var u = readUser();
    if (!u || u.role !== 'member') return Promise.resolve(null);
    return ensureFirebase().then(function (a) {
      return new Promise(function (resolve) {
        var done = false;
        var off = a.onAuthStateChanged(function (user) {
          if (done) return; done = true; off();
          if (!user) return resolve(null);
          user.getIdToken().then(resolve, function () { resolve(null); });
        });
      });
    }).catch(function () { return null; });
  }
  window.royalGetToken = getToken;

  // ───────────── اعتراض fetch: رمز حديث دائماً في كل طلب للخلفية ─────────────
  var _fetch = window.fetch ? window.fetch.bind(window) : null;
  if (_fetch) {
    window.fetch = function (input, init) {
      try {
        var url = typeof input === 'string' ? input : (input && input.url) || '';
        if (BACKEND_RE.test(url) && init && typeof init.body === 'string' && init.body.charAt(0) === '{') {
          var b = JSON.parse(init.body);
          if (b && b.action && b.action !== 'legacy_login' && b.action !== 'check_account_name') {
            return getToken().then(function (t) {
              if (t) b.token = t;
              return _fetch(input, Object.assign({}, init, { body: JSON.stringify(b) }));
            });
          }
        }
      } catch (e) {}
      return _fetch(input, init);
    };
  }

  function backendUrl() { return window.ROYAL_BACKEND_URL || ''; }
  function api(action, payload) {
    return window.fetch(backendUrl(), { method: 'POST', body: JSON.stringify(Object.assign({ action: action }, payload || {})) })
      .then(function (r) { return r.json(); });
  }
  window.royalApi = api;

  /** يحدّث royal_user من الخلفية (الرتبة، الشارات، الصورة…) */
  function refreshProfile(force) {
    var u = readUser();
    if (!u || u.role !== 'member') return Promise.resolve(null);
    var last = Number(sessionStorage.getItem('royal_profile_at') || 0);
    if (!force && Date.now() - last < 10 * 60 * 1000) return Promise.resolve(u);
    return api('whoami', { userId: u.id }).then(function (r) {
      if (r && r.success && r.user) {
        sessionStorage.setItem('royal_profile_at', String(Date.now()));
        var merged = Object.assign({}, u, r.user, { role: 'member' });
        writeUser(merged);
        return merged;
      }
      return u;
    }).catch(function () { return u; });
  }
  window.royalRefreshProfile = refreshProfile;

  // ───────────── واجهة تسجيل الدخول/الخروج (يستعملها login.html و auth.js) ─────────────
  var MSG = {
    'auth/email-already-in-use': 'هذا البريد مسجّل بالفعل. سجّل الدخول، أو استعمل «نسيت كلمة المرور».',
    'auth/invalid-email': 'صيغة البريد الإلكتروني غير صحيحة.',
    'auth/weak-password': 'كلمة المرور ضعيفة (6 أحرف على الأقل، والأفضل 8).',
    'auth/user-disabled': 'هذا الحساب معطَّل.',
    'auth/too-many-requests': 'محاولات كثيرة. حاول لاحقاً.',
    'auth/network-request-failed': 'تعذّر الاتصال بالإنترنت.',
    'auth/invalid-credential': 'البريد الإلكتروني أو كلمة المرور غير صحيحة.',
    'auth/wrong-password': 'البريد الإلكتروني أو كلمة المرور غير صحيحة.',
    'auth/user-not-found': 'البريد الإلكتروني أو كلمة المرور غير صحيحة.'
  };
  window.royalAuthMessage = function (e) { return (e && MSG[e.code]) || (e && e.message) || 'حدث خطأ غير متوقع'; };

  window.royalAuth = {
    ensureFirebase: ensureFirebase,
    signIn: function (email, pass) { return ensureFirebase().then(function (a) { return a.signInWithEmailAndPassword(email, pass); }); },
    signUp: function (email, pass) { return ensureFirebase().then(function (a) { return a.createUserWithEmailAndPassword(email, pass); }); },
    reset: function (email) { return ensureFirebase().then(function (a) { return a.sendPasswordResetEmail(email); }); },
    /** بعد نجاح Firebase: يخزّن royal_user ويجلب الملف الكامل من الخلفية */
    adopt: function (fbUser) {
      return fbUser.getIdToken().then(function (token) {
        writeUser({ id: fbUser.uid, email: fbUser.email || '', username: fbUser.displayName || '', role: 'member', token: token });
        sessionStorage.removeItem('royal_profile_at');
        return refreshProfile(true);
      });
    },
    signOut: function () {
      if (native) { try { native.logout(); } catch (e) {} return Promise.resolve(); }
      return ensureFirebase().then(function (a) { return a.signOut(); }).catch(function () {});
    }
  };

  // ───────────── مراقبة الجلسة في المتصفح ─────────────
  function watch() {
    var u = readUser();
    if (native || !u || u.role !== 'member') return;
    ensureFirebase().then(function (a) {
      a.onAuthStateChanged(function (user) {
        if (!user) {
          // انتهت جلسة Firebase (أو سُجّل الخروج من جهاز آخر): نعيد الصفحة كزائر مرة واحدة
          if (sessionStorage.getItem('royal_signed_out_once')) return;
          sessionStorage.setItem('royal_signed_out_once', '1');
          clearUser(); location.reload();
        } else {
          sessionStorage.removeItem('royal_signed_out_once');
          refreshProfile(false);
        }
      });
    }).catch(function () {});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch); else watch();
  if (native) { refreshProfile(false); }
})();
