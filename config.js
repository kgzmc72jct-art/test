// Configuration Supabase — à remplir avec les valeurs de VOTRE projet
// (Supabase → Project Settings → API).
//
// ✅ supabaseAnonKey : la clé « anon » ou « publishable » (sb_publishable_…). Elle peut être publique :
//    la sécurité est assurée par les règles RLS du fichier supabase-setup.sql.
// ⛔ NE JAMAIS mettre ici la clé « service_role » ou « secret » (sb_secret_…) : ce fichier est public.
window.APP_CONFIG = {
  supabaseUrl: 'https://gufhytakvoyytfuuuvga.supabase.co',
  supabaseAnonKey: 'sb_publishable_iRVJ4eXmAWPSkrME2k816g_DzWz61GC',
  // Adresse qui reçoit les remarques (bouton « 💬 Envoyer une remarque ») — visible par les utilisateurs de l'app.
  // Laisser vide ('') pour masquer le bouton.
  feedbackEmail: 'valerie@fautra.com',
};
