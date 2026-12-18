/* =========================================================
   auth.js: autenticação compartilhada do meu.painel
   Carregue DEPOIS do script do Supabase (CDN).
   ========================================================= */

// Dados do projeto Supabase. A chave anon é pública por natureza:
// quem protege os dados é o Row Level Security (veja setup.sql).
const SUPABASE_URL = "https://jgrheufvekvvpppmkloz.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpncmhldWZ2ZWt2dnBwcG1rbG96Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc0NDExNDQsImV4cCI6MjExMzAxNzE0NH0.AthjBqgTdH7P8VWrYwufnd-OVpWnBP70N_7LAR-gl0A";

(function () {
  if (!window.supabase || !window.supabase.createClient) {
    console.error("Supabase não carregou. Confira a tag <script> do CDN.");
    return;
  }

  // Cliente criado uma única vez e compartilhado pelas páginas
  const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

  // Endereço da página de login, na mesma pasta da página atual.
  // No site publicado é https://portfolio.tilieharnoni.com.br/login/
  function urlLogin() {
    return new URL(window.location.protocol === "file:" ? "index.html" : "./", window.location.href).href;
  }

  // Faz login com e-mail e senha. Devolve o usuário ou lança um erro legível.
  async function login(email, senha) {
    const { data, error } = await sb.auth.signInWithPassword({ email, password: senha });
    if (error) {
      if (error.message === "Invalid login credentials") throw new Error("E-mail ou senha incorretos.");
      if (error.message === "Email not confirmed") throw new Error("Confirme seu e-mail antes de entrar.");
      throw new Error("Não foi possível entrar agora. Tente de novo em instantes.");
    }
    return data.user;
  }

  // Devolve o usuário da sessão atual, ou null. Não redireciona.
  async function usuarioAtual() {
    const { data } = await sb.auth.getSession();
    return data.session ? data.session.user : null;
  }

  // Guarda das páginas protegidas: sem sessão, volta para o login.
  async function checkAuth() {
    const usuario = await usuarioAtual();
    if (!usuario) {
      window.location.replace(urlLogin());
      return null;
    }
    return usuario;
  }

  // Encerra a sessão e volta para o login.
  async function logout() {
    try { await sb.auth.signOut(); } finally { window.location.replace(urlLogin()); }
  }

  // Envia o e-mail de recuperação. O link do e-mail volta para a tela de login,
  // onde a pessoa define a nova senha.
  async function recuperarSenha(email) {
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: urlLogin() });
    if (error) throw new Error("Não foi possível enviar o e-mail agora. Tente de novo em instantes.");
  }

  // Define a nova senha (usado depois de clicar no link de recuperação).
  async function definirNovaSenha(senha) {
    const { error } = await sb.auth.updateUser({ password: senha });
    if (error) throw new Error("Não foi possível salvar a nova senha. Peça um novo link e tente de novo.");
  }

  window.Auth = { sb, login, logout, checkAuth, recuperarSenha, definirNovaSenha, usuarioAtual };
})();
