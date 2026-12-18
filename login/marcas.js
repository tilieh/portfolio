/* =========================================================
   marcas.js: aba Marcas do painel (acompanhamento de contatos)
   Carregado pelo painel.html depois do auth.js.
   ========================================================= */
window.iniciarMarcas = function ({ sb, cache, esc, num, aoMudar }) {
  const $ = (id) => document.getElementById(id);

  const ETAPAS = [
    ["nova", "Nova"],
    ["respondida", "Respondida"],
    ["proposta", "Proposta enviada"],
    ["fechada", "Fechada"],
    ["perdida", "Perdida"]
  ];
  const CANAIS = {
    contact: "Formulário do site", popup: "Formulário do site", whatsapp: "WhatsApp",
    instagram: "Instagram", email: "E-mail", indicacao: "Indicação", outro: "Outro"
  };
  const ENCERRADAS = ["fechada", "perdida"];

  let filtro = "todas";
  let editando = null; // id do contato aberto, ou null quando é um novo

  // ---------- Utilidades ----------
  const etapa = (l) => l.status || "nova";
  const titulo = (l) => l.brand || l.name || "Sem nome";
  const dinheiro = (v) => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const dataBr = (iso) => iso.slice(0, 10).split("-").reverse().join("/");
  const somar = (lista) => lista.reduce((t, l) => t + (Number(l.value) || 0), 0);
  function hoje() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  const temRetorno = (l) => !!l.follow_up && !ENCERRADAS.includes(etapa(l));
  const atrasada = (l) => temRetorno(l) && l.follow_up <= hoje();

  // Aceita "1500", "1.500", "1.500,50" e "R$ 1.500,50". Devolve número, null (vazio) ou NaN (inválido)
  function lerValor(texto) {
    let t = texto.replace(/R\$|\s/g, "");
    if (!t) return null;
    if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
    else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");
    return /^\d+(\.\d{1,2})?$/.test(t) && Number(t) < 1e10 ? Number(t) : NaN;
  }

  function telefoneWhats(telefone) {
    const d = String(telefone || "").replace(/\D/g, "");
    return d.length === 10 || d.length === 11 ? "55" + d : d;
  }

  // ---------- Desenho ----------
  function desenhar() {
    const todas = cache.leads;
    const abertas = todas.filter((l) => !ENCERRADAS.includes(etapa(l)));
    const fechadas = todas.filter((l) => etapa(l) === "fechada");
    const pendentes = todas.filter(atrasada);

    $("marcas-resumo").innerHTML = [
      ["Em andamento", num(abertas.length)],
      ["Valor em propostas", dinheiro(somar(todas.filter((l) => etapa(l) === "proposta")))],
      ["Fechadas", num(fechadas.length)],
      ["Valor fechado", dinheiro(somar(fechadas))]
    ].map(([r, v]) => `<div class="numero"><span class="rotulo">${r}</span><span class="valor valor-medio">${esc(v)}</span></div>`).join("");

    const filtros = [["todas", "Todas", todas.length], ["retorno", "Retornar", pendentes.length],
      ...ETAPAS.map(([k, n]) => [k, n, todas.filter((l) => etapa(l) === k).length])];
    $("marcas-filtros").innerHTML = filtros.map(([k, n, q]) =>
      `<button type="button" class="chip" data-etapa="${k}" aria-pressed="${k === filtro}">${n} <small>${num(q)}</small></button>`).join("");

    let lista = filtro === "todas" ? todas : filtro === "retorno" ? pendentes : todas.filter((l) => etapa(l) === filtro);
    // primeiro quem precisa de retorno, depois as mais recentes
    lista = [...lista].sort((a, b) => (atrasada(b) - atrasada(a)) || String(b.created_at).localeCompare(String(a.created_at)));
    $("marcas-lista").innerHTML = lista.length ? lista.map(cartao).join("")
      : `<p class="vazio">${todas.length ? "Nenhuma marca nesta etapa." : "Nenhuma marca ainda. As mensagens do site aparecem aqui sozinhas, e você pode cadastrar as outras em \"Nova marca\"."}</p>`;

    // Lembrete no Menu Principal
    $("lembrete-retorno").hidden = !pendentes.length;
    $("lembrete-texto").textContent = pendentes.length === 1
      ? "1 marca está esperando o seu retorno." : `${num(pendentes.length)} marcas estão esperando o seu retorno.`;
  }

  function cartao(l) {
    const whats = telefoneWhats(l.phone);
    const detalhes = [l.brand && l.name ? l.name : "", CANAIS[l.source] || "", l.origin ? "veio de: " + l.origin : "", "desde " + new Date(l.created_at).toLocaleDateString("pt-BR")];
    return `
      <article class="marca-card etapa-${esc(etapa(l))}">
        <div class="marca-topo">
          <div>
            <h3>${esc(titulo(l))}</h3>
            <p class="marca-meta">${esc(detalhes.filter(Boolean).join(" · "))}</p>
          </div>
          <select class="campo-etapa" data-id="${esc(l.id)}" aria-label="Etapa de ${esc(titulo(l))}">
            ${ETAPAS.map(([k, n]) => `<option value="${k}"${k === etapa(l) ? " selected" : ""}>${n}</option>`).join("")}
          </select>
        </div>
        ${l.value != null || temRetorno(l) ? `<p class="marca-info">
          ${l.value != null ? `<strong>${esc(dinheiro(l.value))}</strong>` : ""}
          ${temRetorno(l) ? `<span class="retorno${atrasada(l) ? " atrasado" : ""}">Retornar em ${esc(dataBr(l.follow_up))}</span>` : ""}</p>` : ""}
        ${l.message ? `<details class="marca-msg"><summary>Ver mensagem</summary><p class="lead-msg">${esc(l.message)}</p></details>` : ""}
        ${l.notes ? `<p class="marca-notas">${esc(l.notes)}</p>` : ""}
        <div class="acoes">
          <button type="button" class="acao neutra" data-editar="${esc(l.id)}">Editar</button>
          ${whats ? `<a class="acao whats" href="https://wa.me/${whats}" target="_blank" rel="noopener">WhatsApp</a>` : ""}
          ${l.email ? `<a class="acao email" href="mailto:${esc(l.email)}">E-mail</a>` : ""}
        </div>
      </article>`;
  }

  // ---------- Gravação ----------
  function aviso(texto) {
    $("marcas-erro").textContent = texto || "";
    $("marcas-erro").hidden = !texto;
  }

  async function salvar(id, campos) {
    const tabela = sb.from("portfolio_leads");
    const { data, error } = await (id ? tabela.update(campos).eq("id", id) : tabela.insert(campos)).select().single();
    if (error) throw error;
    if (id) cache.leads = cache.leads.map((l) => (l.id === id ? data : l));
    else cache.leads = [data, ...cache.leads];
    aoMudar();
  }

  const ERRO_SALVAR = "Não consegui salvar. Confira sua conexão e se o acompanhar-marcas.sql já foi rodado no Supabase.";

  // ---------- Janela de cadastro e edição ----------
  const dialogo = $("marca-dialogo");
  const form = $("marca-form");

  function abrir(id) {
    const l = id ? cache.leads.find((x) => x.id === id) : null;
    if (id && !l) return;
    editando = id || null;
    form.reset();
    $("marca-form-erro").hidden = true;
    $("marca-form-titulo").textContent = l ? titulo(l) : "Nova marca";
    $("marca-excluir").hidden = !l;
    const doSite = !!l && ["contact", "popup"].includes(l.source);
    $("campo-canal").hidden = doSite; // a origem do formulário do site não muda
    if (l) {
      ["brand", "name", "phone", "email", "notes", "follow_up"].forEach((c) => (form.elements[c].value = l[c] || ""));
      form.elements.value.value = l.value != null ? Number(l.value).toLocaleString("pt-BR", { minimumFractionDigits: 2 }) : "";
      if (!doSite) form.elements.source.value = l.source || "outro";
    }
    form.elements.status.value = l ? etapa(l) : "nova";
    dialogo.showModal();
  }

  function erroForm(texto) {
    $("marca-form-erro").textContent = texto;
    $("marca-form-erro").hidden = false;
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const ler = (c) => form.elements[c].value.trim() || null;
    const valor = lerValor(form.elements.value.value);
    if (!ler("brand") && !ler("name")) return erroForm("Preencha a marca ou o nome do contato.");
    if (Number.isNaN(valor)) return erroForm("Confira o valor. Exemplo: 1.500,00");
    if (!form.elements.email.checkValidity()) return erroForm("Confira o e-mail.");
    const campos = {
      brand: ler("brand"), name: ler("name"), phone: ler("phone"), email: ler("email"),
      notes: ler("notes"), follow_up: ler("follow_up"), status: form.elements.status.value, value: valor
    };
    if (!$("campo-canal").hidden) campos.source = form.elements.source.value;
    const botao = $("marca-salvar");
    botao.disabled = true;
    try { await salvar(editando, campos); aviso(""); dialogo.close(); }
    catch (erro) { console.error(erro); erroForm(ERRO_SALVAR); }
    finally { botao.disabled = false; }
  });

  $("marca-cancelar").addEventListener("click", () => dialogo.close());
  $("marca-excluir").addEventListener("click", async () => {
    const id = editando;
    if (!id || !window.confirm("Excluir este contato? Não dá para desfazer.")) return;
    const { data, error } = await sb.from("portfolio_leads").delete().eq("id", id).select("id");
    if (error || !data.length) { console.error(error); return erroForm("Não consegui excluir. Tente de novo."); }
    cache.leads = cache.leads.filter((l) => l.id !== id);
    dialogo.close();
    aoMudar();
  });

  // ---------- Cliques na aba ----------
  $("marca-nova").addEventListener("click", () => abrir());
  $("marcas-filtros").addEventListener("click", (e) => {
    const b = e.target.closest(".chip");
    if (!b) return;
    filtro = b.dataset.etapa;
    desenhar();
    $("marcas-filtros").querySelector('[aria-pressed="true"]').focus();
  });
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-editar]");
    if (b) abrir(b.dataset.editar);
  });
  $("marcas-lista").addEventListener("change", async (e) => {
    const s = e.target.closest(".campo-etapa");
    if (!s) return;
    s.disabled = true;
    try { await salvar(s.dataset.id, { status: s.value }); aviso(""); }
    catch (erro) { console.error(erro); aviso(ERRO_SALVAR); desenhar(); }
  });

  return { desenhar, mostrarRetornos() { filtro = "retorno"; desenhar(); } };
};
