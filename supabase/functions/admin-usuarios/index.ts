// Gestão de usuários do app (somente admin).
// Ações: bootstrap (cria o 1º admin quando ainda não existe nenhum), criar, atualizar, excluir.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

// Perfis: admin, colaborador (nome interno "repositor") e cliente (vinculado a um cadastro de cliente).
const PAPEIS = ["admin", "repositor", "cliente"];
const EMAIL_PRIMEIRO_ADMIN = "leobas.rafael@gmail.com";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método não permitido" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(url, service, { auth: { persistSession: false } });

  let body: Record<string, any>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "JSON inválido" }, 400);
  }
  const acao = body.acao as string;

  // ---- Bootstrap: primeiro administrador ----
  if (acao === "bootstrap") {
    const { count } = await admin.from("profiles").select("id", { count: "exact", head: true })
      .eq("papel", "admin").eq("ativo", true);
    if ((count ?? 0) > 0) return json({ error: "Já existe um administrador" }, 403);
    const { email, senha, nome } = body;
    if (!email || !senha || String(senha).length < 6) return json({ error: "Informe e-mail e senha (mín. 6 caracteres)" }, 400);
    // Só o dono do app pode criar o primeiro administrador (evita que outra pessoa reivindique o acesso).
    if (String(email).trim().toLowerCase() !== EMAIL_PRIMEIRO_ADMIN) return json({ error: "Este e-mail não pode criar o administrador" }, 403);
    const { data, error } = await admin.auth.admin.createUser({
      email, password: senha, email_confirm: true, user_metadata: { nome },
    });
    if (error) return json({ error: error.message }, 400);
    await admin.from("profiles").upsert({ id: data.user.id, email, nome: nome || email, papel: "admin", ativo: true });
    return json({ ok: true });
  }

  // ---- Demais ações: exige admin autenticado ----
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: who, error: whoErr } = await admin.auth.getUser(token);
  if (whoErr || !who?.user) return json({ error: "Não autenticado" }, 401);
  const { data: perfil } = await admin.from("profiles").select("papel, ativo").eq("id", who.user.id).single();
  if (!perfil || perfil.papel !== "admin" || !perfil.ativo) return json({ error: "Apenas administradores" }, 403);

  if (acao === "criar") {
    const { email, senha, nome, telefone, papel, cliente_id } = body;
    if (!email || !senha || String(senha).length < 6) return json({ error: "Informe e-mail e senha (mín. 6 caracteres)" }, 400);
    if (!PAPEIS.includes(papel)) return json({ error: "Papel inválido" }, 400);
    if (papel === "cliente" && !cliente_id) return json({ error: "Selecione o cliente deste usuário" }, 400);
    const { data, error } = await admin.auth.admin.createUser({
      email, password: senha, email_confirm: true, user_metadata: { nome },
    });
    if (error) return json({ error: error.message }, 400);
    const { error: pErr } = await admin.from("profiles").upsert({
      id: data.user.id, email, nome: nome || email, telefone: telefone || null, papel,
      cliente_id: papel === "cliente" ? cliente_id : null, ativo: true,
    });
    if (pErr) return json({ error: pErr.message }, 400);
    return json({ ok: true, id: data.user.id });
  }

  if (acao === "atualizar") {
    const { id, email, senha, nome, telefone, papel, cliente_id, ativo } = body;
    if (!id) return json({ error: "id obrigatório" }, 400);
    if (papel && !PAPEIS.includes(papel)) return json({ error: "Papel inválido" }, 400);
    if (id === who.user.id && (ativo === false || (papel && papel !== "admin"))) {
      return json({ error: "Você não pode remover o seu próprio acesso de administrador" }, 400);
    }
    const authUpd: Record<string, unknown> = {};
    if (email) authUpd.email = email;
    if (senha) {
      if (String(senha).length < 6) return json({ error: "Senha com mín. 6 caracteres" }, 400);
      authUpd.password = senha;
    }
    if (typeof ativo === "boolean") authUpd.ban_duration = ativo ? "none" : "876000h";
    if (Object.keys(authUpd).length) {
      if (email) authUpd.email_confirm = true;
      const { error } = await admin.auth.admin.updateUserById(id, authUpd);
      if (error) return json({ error: error.message }, 400);
    }
    const upd: Record<string, unknown> = {};
    if (email !== undefined) upd.email = email;
    if (nome !== undefined) upd.nome = nome;
    if (telefone !== undefined) upd.telefone = telefone || null;
    if (papel !== undefined) {
      upd.papel = papel;
      upd.cliente_id = papel === "cliente" ? cliente_id ?? null : null;
    } else if (cliente_id !== undefined) upd.cliente_id = cliente_id;
    if (typeof ativo === "boolean") upd.ativo = ativo;
    const { error: pErr } = await admin.from("profiles").update(upd).eq("id", id);
    if (pErr) return json({ error: pErr.message }, 400);
    return json({ ok: true });
  }

  if (acao === "excluir") {
    const { id } = body;
    if (!id || id === who.user.id) return json({ error: "Não é possível excluir este usuário" }, 400);
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) return json({ error: error.message }, 400);
    return json({ ok: true });
  }

  return json({ error: "Ação desconhecida" }, 400);
});
