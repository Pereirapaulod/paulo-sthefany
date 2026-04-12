// =============================================
// APP — LISTA DE PRESENTES PAULO & STHEFANY
// =============================================

// ---- UTILITÁRIOS ----
function fmt(val) {
  return "R$ " + Number(val).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function showToast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 3500);
}

function abrirWhatsApp(mensagem) {
  const url = `https://wa.me/${DADOS.whatsapp}?text=${encodeURIComponent(mensagem)}`;
  window.open(url, "_blank");
}

// ---- PARTÍCULAS ----
function createParticles() {
  const wrap = document.getElementById("bgParticles");
  for (let i = 0; i < 25; i++) {
    const p = document.createElement("div");
    p.className = "particle";
    p.style.left = Math.random() * 100 + "%";
    p.style.bottom = "-10px";
    p.style.setProperty("--dur",   (6 + Math.random() * 10) + "s");
    p.style.setProperty("--delay", (Math.random() * 12) + "s");
    p.style.width = p.style.height = (2 + Math.random() * 4) + "px";
    wrap.appendChild(p);
  }
}

// ---- ESTADO GLOBAL ----
let STATE       = { presentes: {}, coletivas: {} };
let EXTRA       = { presentes: [], coletivas: [] };
let CORES       = {};
let adminLogado = false;

const CAT_KEYS   = ["sala", "cozinha", "quarto", "banheiro", "lavanderia"];
const CAT_LABELS = {
  sala:       "🛋️ Sala",
  cozinha:    "🍳 Cozinha",
  quarto:     "🛏️ Quarto",
  banheiro:   "🚿 Banheiro",
  lavanderia: "👕 Lavanderia",
};

// ---- FIREBASE ----
function initFirebase() {
  db.ref("extraPresentes").on("value", snap => {
    EXTRA.presentes = snap.val() || [];
    renderGifts();
    if (adminLogado) renderAdminPanel();
  });
  db.ref("extraColetivas").on("value", snap => {
    EXTRA.coletivas = snap.val() || [];
    renderColetivas();
    if (adminLogado) renderAdminPanel();
  });
  db.ref("presentes").on("value", snap => {
    STATE.presentes = snap.val() || {};
    renderGifts();
    if (adminLogado) renderAdminPanel();
  });
  db.ref("coletivas").on("value", snap => {
    STATE.coletivas = snap.val() || {};
    renderColetivas();
    if (adminLogado) renderAdminPanel();
  });
  db.ref("cores").on("value", snap => {
    CORES = snap.val() || {};
    renderCoresPublicas();
  });
}

function getAllItems(catKey) {
  return (EXTRA.presentes || []).filter(e => e.cat === catKey);
}

function getAllColetivas() {
  return EXTRA.coletivas || [];
}

// ---- REFERÊNCIA DE CORES (site público) ----
function renderCoresPublicas() {
  CAT_KEYS.forEach(key => {
    const wrap = document.getElementById("cores-" + key);
    if (!wrap) return;
    const c = CORES[key];
    if (!c || (!c.cor1Nome && !c.cor2Nome)) { wrap.style.display = "none"; return; }
    wrap.style.display = "";
    const items = [
      c.cor1Nome ? { hex: c.cor1 || "#fff", nome: c.cor1Nome } : null,
      c.cor2Nome ? { hex: c.cor2 || "#000", nome: c.cor2Nome } : null,
    ].filter(Boolean);
    wrap.innerHTML = `
      <div class="ref-cores-titulo">Referência de cores:</div>
      <div class="ref-cores-lista">
        ${items.map(it => `
          <div class="ref-cor-item">
            <div class="ref-cor-circulo" style="background:${it.hex};${it.hex.toLowerCase()==='#ffffff'||it.hex.toLowerCase()==='#fff'?'border:2px solid #e0d5c5;':''}"></div>
            <span class="ref-cor-nome">${it.nome}</span>
          </div>`).join("")}
      </div>`;
  });
}

// ---- RENDER PRESENTES ----
function renderGifts() {
  CAT_KEYS.forEach(key => {
    const grid = document.getElementById("grid-" + key);
    if (!grid) return;
    grid.innerHTML = "";
    const items = getAllItems(key);
    if (!items.length) {
      grid.innerHTML = `<p class="empty-cat">Nenhum presente cadastrado ainda.</p>`;
      return;
    }
    items.forEach(item => {
      const takenBy = STATE.presentes[item.id] || "";
      const card = document.createElement("div");
      card.className = "gift-card" + (takenBy ? " taken" : "");
      card.innerHTML = `
        <span class="gift-status">${takenBy ? "Escolhido ✓" : "Disponível"}</span>
        <div class="gift-name">${item.nome}</div>
        <div class="gift-giver">${takenBy ? "por " + takenBy : "Clique para escolher"}</div>
      `;
      if (!takenBy) card.addEventListener("click", () => openGiftModal(item));
      grid.appendChild(card);
    });
  });
}

// ---- RENDER COLETIVAS ----
function renderColetivas() {
  const grid = document.getElementById("coletivas-grid");
  grid.innerHTML = "";
  const cols = getAllColetivas();
  if (!cols.length) {
    grid.innerHTML = `<p class="empty-cat">Nenhum item coletivo cadastrado ainda.</p>`;
    return;
  }
  cols.forEach(col => {
    const contribsObj = STATE.coletivas[col.id] || {};
    const contribs    = Object.values(contribsObj);
    const total       = contribs.reduce((s, c) => s + Number(c.valor), 0);
    const pct         = col.meta ? Math.min(100, Math.round((total / col.meta) * 100)) : 0;
    const card = document.createElement("div");
    card.className = "coletiva-card";
    const contribsHtml = contribs.length
      ? contribs.map(c => `
          <div class="contributor-item">
            <span class="contributor-name">${c.nome}</span>
            <span class="contributor-val">${fmt(c.valor)}</span>
          </div>`).join("")
      : `<p class="no-contributors">Seja o primeiro a contribuir!</p>`;
    card.innerHTML = `
      <div class="coletiva-header">
        <div class="coletiva-title">${col.emoji || "🎁"} ${col.nome}</div>
        <div class="coletiva-progress-wrap">
          <div class="progress-bar"><div class="progress-fill" style="width:${pct}%"></div></div>
          <span class="progress-label">${pct}%${col.meta ? " de " + fmt(col.meta) : ""}</span>
        </div>
      </div>
      <div class="coletiva-body">
        <div class="coletiva-contributors">${contribsHtml}</div>
        <div class="coletiva-total"><span>Total arrecadado</span><span class="total-val">${fmt(total)}</span></div>
        <button class="btn-contribuir">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" style="margin-right:6px;vertical-align:middle"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/><path d="M12 0C5.373 0 0 5.373 0 12c0 2.117.554 4.103 1.523 5.824L0 24l6.336-1.501A11.94 11.94 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 21.818a9.793 9.793 0 01-5.001-1.37l-.36-.214-3.732.884.944-3.617-.235-.373A9.79 9.79 0 012.182 12C2.182 6.57 6.57 2.182 12 2.182S21.818 6.57 21.818 12 17.43 21.818 12 21.818z"/></svg>
          Quero contribuir
        </button>
      </div>`;
    card.querySelector(".btn-contribuir").addEventListener("click", () => openColetivaModal(col));
    grid.appendChild(card);
  });
}

// ---- MODAL CONVIDADO ----
const overlay  = document.getElementById("modalOverlay");
const mClose   = document.getElementById("modalClose");
const mCancel  = document.getElementById("modalCancel");
const mConfirm = document.getElementById("modalConfirm");
const mTitle   = document.getElementById("modalTitle");
const mSub     = document.getElementById("modalSub");
const mBody    = document.getElementById("modalBody");
const mIcon    = document.getElementById("modalIcon");
let currentConfirmFn = null;

function openModal()  { overlay.classList.add("open"); }
function closeModal() { overlay.classList.remove("open"); currentConfirmFn = null; }

mClose.addEventListener("click", closeModal);
mCancel.addEventListener("click", closeModal);
overlay.addEventListener("click", e => { if (e.target === overlay) closeModal(); });
mConfirm.addEventListener("click", () => { if (currentConfirmFn) currentConfirmFn(); });

function openGiftModal(item) {
  mIcon.textContent = "🎁";
  mTitle.textContent = item.nome;
  mSub.textContent = "Informe seu nome e te levamos direto ao nosso WhatsApp!";
  mBody.innerHTML = `
    <label class="field-label">Seu nome completo</label>
    <input class="field-input" id="inputNome" type="text" placeholder="Ex: Maria da Silva" autocomplete="off"/>
    <p class="field-hint">Uma mensagem já estará pronta para você enviar 😊</p>`;
  openModal();
  setTimeout(() => document.getElementById("inputNome").focus(), 100);
  currentConfirmFn = () => {
    const nome = document.getElementById("inputNome").value.trim();
    if (!nome) { showToast("Por favor, informe seu nome ✦"); return; }
    const msg = `Olá casal! Sou *${nome}* e gostaria de presentear vocês com *${item.nome}*. Fico feliz em fazer parte desse momento especial!`;
    closeModal(); showToast("Abrindo WhatsApp... 💬");
    setTimeout(() => abrirWhatsApp(msg), 400);
  };
  document.getElementById("inputNome").addEventListener("keydown", e => {
    if (e.key === "Enter") currentConfirmFn && currentConfirmFn();
  });
}

function openColetivaModal(col) {
  mIcon.textContent = col.emoji || "🎁";
  mTitle.textContent = col.nome;
  mSub.textContent = "Informe seus dados e te levamos ao nosso WhatsApp!";
  mBody.innerHTML = `
    <label class="field-label">Seu nome completo</label>
    <input class="field-input" id="inputNomeC" type="text" placeholder="Ex: João Pereira" autocomplete="off"/>
    <label class="field-label" style="margin-top:1rem">Valor que deseja contribuir (R$)</label>
    <input class="field-input" id="inputValor" type="number" placeholder="Ex: 150" min="1" step="10"/>`;
  openModal();
  setTimeout(() => document.getElementById("inputNomeC").focus(), 100);
  currentConfirmFn = () => {
    const nome  = document.getElementById("inputNomeC").value.trim();
    const valor = parseFloat(document.getElementById("inputValor").value);
    if (!nome)                { showToast("Por favor, informe seu nome ✦"); return; }
    if (!valor || valor <= 0) { showToast("Por favor, informe um valor válido ✦"); return; }
    const msg = `Olá casal! Sou *${nome}* e quero contribuir para o item *${col.nome}* com o valor de *${fmt(valor)}*. Fico feliz em fazer parte desse momento especial! 💛`;
    closeModal(); showToast("Abrindo WhatsApp... 💬");
    setTimeout(() => abrirWhatsApp(msg), 400);
  };
}

// ====================================================
// ---- PAINEL ADMIN ----
// ====================================================
const adminBtn      = document.getElementById("adminBtn");
const adminOverlay  = document.getElementById("adminOverlay");
const adminClose    = document.getElementById("adminClose");
const adminCancelar = document.getElementById("adminCancelar");
const adminEntrar   = document.getElementById("adminEntrar");
const adminSair     = document.getElementById("adminSair");
const adminSenha    = document.getElementById("adminSenha");
const loginView     = document.getElementById("adminLoginView");
const painelView    = document.getElementById("adminPainelView");
const adminLista    = document.getElementById("adminLista");

adminBtn.addEventListener("click", () => {
  adminOverlay.classList.add("open");
  if (!adminLogado) {
    loginView.style.display = "";
    painelView.style.display = "none";
    setTimeout(() => adminSenha.focus(), 100);
  } else {
    renderAdminPanel();
  }
});

function fecharAdmin() { adminOverlay.classList.remove("open"); }
adminClose.addEventListener("click", fecharAdmin);
adminCancelar.addEventListener("click", fecharAdmin);
adminOverlay.addEventListener("click", e => { if (e.target === adminOverlay) fecharAdmin(); });
adminSenha.addEventListener("keydown", e => { if (e.key === "Enter") adminEntrar.click(); });

adminEntrar.addEventListener("click", () => {
  if (adminSenha.value === DADOS.senhaAdmin) {
    adminLogado = true;
    adminSenha.value = "";
    loginView.style.display = "none";
    painelView.style.display = "";
    renderAdminPanel();
  } else {
    showToast("Senha incorreta ✦");
    adminSenha.value = "";
    adminSenha.focus();
  }
});

adminSair.addEventListener("click", () => { adminLogado = false; fecharAdmin(); });

// ---- RENDER ADMIN PANEL ----
function renderAdminPanel() {
  let html = "";

  // ---- PRESENTES INDIVIDUAIS ----
  CAT_KEYS.forEach(key => {
    const items = getAllItems(key);
    html += `
      <div class="admin-cat-title">
        ${CAT_LABELS[key]}
        <button class="admin-btn-add-item" data-cat="${key}">＋ Adicionar</button>
      </div>`;

    items.forEach((item, idx) => {
      const takenBy = STATE.presentes[item.id] || "";
      const isFirst = idx === 0;
      const isLast  = idx === items.length - 1;
      html += `
        <div class="admin-item">
          <div class="admin-reorder">
            <button class="admin-btn-up"   data-cat="${key}" data-idx="${idx}" ${isFirst ? "disabled" : ""} title="Mover para cima">▲</button>
            <button class="admin-btn-down" data-cat="${key}" data-idx="${idx}" ${isLast  ? "disabled" : ""} title="Mover para baixo">▼</button>
          </div>
          <div class="admin-item-info">
            <span class="admin-item-name">${item.nome}</span>
            ${takenBy ? `<span class="admin-item-giver">por ${takenBy}</span>` : ""}
          </div>
          <div class="admin-item-actions">
            ${takenBy
              ? `<button class="admin-btn-desmarcar" data-cat="${key}" data-id="${item.id}">Desmarcar</button>`
              : `<button class="admin-btn-marcar"    data-cat="${key}" data-id="${item.id}" data-nome="${item.nome}">Marcar</button>`
            }
            <button class="admin-btn-editar-item"  data-cat="${key}" data-idx="${idx}" title="Editar">✏️</button>
            <button class="admin-btn-excluir-item" data-cat="${key}" data-idx="${idx}" title="Excluir">🗑</button>
          </div>
        </div>`;
    });

    // Bloco de cores
    const coresCat = CORES[key] || {};
    const c1 = coresCat.cor1 || "#ffffff";
    const c2 = coresCat.cor2 || "#000000";
    const borda1 = c1.toLowerCase() === "#ffffff" ? "border:2px solid #d0c8bc;" : "";
    const borda2 = c2.toLowerCase() === "#ffffff" ? "border:2px solid #d0c8bc;" : "";
    html += `
      <div class="admin-cores-bloco">
        <div class="admin-cores-titulo">🎨 Referência de cores — ${CAT_LABELS[key].replace(/^\S+\s*/,"")}</div>
        <div class="admin-cores-linha">

          <div class="admin-cor-card">
            <label class="admin-cor-circulo-label" title="Clique para escolher a cor">
              <div class="admin-cor-circulo" id="prev-${key}-1" style="background:${c1};${borda1}"></div>
              <input class="admin-cor-native" id="pick-${key}-1" type="color" value="${c1}"/>
            </label>
            <div class="admin-cor-fields">
              <input class="admin-cor-hex" id="hex-${key}-1" type="text" placeholder="#ffffff" value="${c1}" maxlength="7" spellcheck="false"/>
              <input class="admin-cor-nome-input" id="nome-${key}-1" type="text" placeholder="Nome (ex: Branco)" value="${coresCat.cor1Nome||''}"/>
            </div>
          </div>

          <div class="admin-cor-card">
            <label class="admin-cor-circulo-label" title="Clique para escolher a cor">
              <div class="admin-cor-circulo" id="prev-${key}-2" style="background:${c2};${borda2}"></div>
              <input class="admin-cor-native" id="pick-${key}-2" type="color" value="${c2}"/>
            </label>
            <div class="admin-cor-fields">
              <input class="admin-cor-hex" id="hex-${key}-2" type="text" placeholder="#000000" value="${c2}" maxlength="7" spellcheck="false"/>
              <input class="admin-cor-nome-input" id="nome-${key}-2" type="text" placeholder="Nome (ex: Preto)" value="${coresCat.cor2Nome||''}"/>
            </div>
          </div>

          <div class="admin-cores-btns">
            <button class="admin-btn-salvar-cores"  data-cat="${key}">Salvar</button>
            <button class="admin-btn-remover-cores" data-cat="${key}">Remover</button>
          </div>
        </div>
      </div>`;
  });

  // ---- COLETIVAS ----
  html += `
    <div class="admin-cat-title" style="margin-top:1.5rem">
      💰 Contribuições Coletivas
      <button class="admin-btn-add-coletiva">＋ Adicionar</button>
    </div>`;

  getAllColetivas().forEach((col, idx) => {
    const contribsObj = STATE.coletivas[col.id] || {};
    const entries     = Object.entries(contribsObj);
    const total       = entries.reduce((s, [, c]) => s + Number(c.valor), 0);
    const isFirst     = idx === 0;
    const isLast      = idx === getAllColetivas().length - 1;
    html += `
      <div class="admin-coletiva-item">
        <div class="admin-coletiva-header-row">
          <div class="admin-reorder">
            <button class="admin-col-up"   data-idx="${idx}" ${isFirst ? "disabled" : ""}>▲</button>
            <button class="admin-col-down" data-idx="${idx}" ${isLast  ? "disabled" : ""}>▼</button>
          </div>
          <div class="admin-item-name">${col.emoji || "🎁"} ${col.nome}
            <span style="font-size:0.72rem;color:var(--text-muted)">— meta: ${fmt(col.meta)}</span>
          </div>
          <div style="display:flex;gap:4px;align-items:center">
            <button class="admin-btn-editar-coletiva"  data-idx="${idx}" title="Editar">✏️</button>
            <button class="admin-btn-excluir-coletiva" data-idx="${idx}">🗑 Excluir</button>
          </div>
        </div>
        <div class="admin-contribs">
          ${entries.length
            ? entries.map(([k, c]) => `
                <div class="admin-contrib-row">
                  <span>${c.nome} — ${fmt(c.valor)}</span>
                  <button class="admin-btn-editar-contrib" data-colid="${col.id}" data-key="${k}" data-nome="${c.nome}" data-valor="${c.valor}" title="Editar contribuição">✏️</button>
                  <button class="admin-btn-rm" data-colid="${col.id}" data-key="${k}">✕</button>
                </div>`).join("")
            : `<span class="no-contributors">Nenhuma contribuição ainda</span>`
          }
          ${total > 0 ? `<div class="admin-total">Total: ${fmt(total)}</div>` : ""}
        </div>
        <button class="admin-btn-marcar admin-add-contrib" data-colid="${col.id}">+ Registrar contribuição</button>
      </div>`;
  });

  adminLista.innerHTML = html;
  bindAdminEvents();
}

// ---- BIND EVENTOS ----
function bindAdminEvents() {

  // ── REORDENAR PRESENTES (▲ ▼) ──
  adminLista.querySelectorAll(".admin-btn-up, .admin-btn-down").forEach(btn => {
    btn.addEventListener("click", () => {
      const cat  = btn.dataset.cat;
      const idx  = parseInt(btn.dataset.idx);
      const lista = [...getAllItems(cat)];
      const dir  = btn.classList.contains("admin-btn-up") ? -1 : 1;
      const swap = idx + dir;
      if (swap < 0 || swap >= lista.length) return;
      [lista[idx], lista[swap]] = [lista[swap], lista[idx]];
      db.ref("extraPresentes").set(
        (EXTRA.presentes || []).filter(e => e.cat !== cat).concat(lista)
      ).then(() => showToast("Ordem atualizada ✓"))
       .catch(() => showToast("Erro ✦"));
    });
  });

  // ── REORDENAR COLETIVAS (▲ ▼) ──
  adminLista.querySelectorAll(".admin-col-up, .admin-col-down").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx  = parseInt(btn.dataset.idx);
      const lista = [...getAllColetivas()];
      const dir  = btn.classList.contains("admin-col-up") ? -1 : 1;
      const swap = idx + dir;
      if (swap < 0 || swap >= lista.length) return;
      [lista[idx], lista[swap]] = [lista[swap], lista[idx]];
      db.ref("extraColetivas").set(lista)
        .then(() => showToast("Ordem atualizada ✓"))
        .catch(() => showToast("Erro ✦"));
    });
  });

  // ── ADICIONAR PRESENTE ──
  adminLista.querySelectorAll(".admin-btn-add-item").forEach(btn => {
    btn.addEventListener("click", () => {
      const cat  = btn.dataset.cat;
      const nome = prompt(`Nome do presente em "${CAT_LABELS[cat]}":`);
      if (!nome?.trim()) return;
      const id   = "extra-" + Date.now();
      const lista = [...(EXTRA.presentes || []), { id, cat, nome: nome.trim() }];
      db.ref("extraPresentes").set(lista)
        .then(() => showToast("Presente adicionado ✓"))
        .catch(() => showToast("Erro ✦"));
    });
  });

  // ── EDITAR PRESENTE (nome + quem deu) ──
  adminLista.querySelectorAll(".admin-btn-editar-item").forEach(btn => {
    btn.addEventListener("click", () => {
      const cat  = btn.dataset.cat;
      const idx  = parseInt(btn.dataset.idx);
      const lista = [...getAllItems(cat)];
      const item  = lista[idx];
      if (!item) return;

      const novoNome = prompt("Novo nome do presente:", item.nome);
      if (!novoNome?.trim()) return;

      const takenBy    = STATE.presentes[item.id] || "";
      const novoTaken  = prompt(`Quem está dando este presente? (deixe vazio para remover reserva):`, takenBy);

      lista[idx] = { ...item, nome: novoNome.trim() };
      const novasExtras = (EXTRA.presentes || []).filter(e => e.cat !== cat).concat(lista);
      db.ref("extraPresentes").set(novasExtras);

      if (novoTaken === null) { showToast("Presente atualizado ✓"); return; }
      if (novoTaken.trim()) {
        db.ref("presentes/" + item.id).set(novoTaken.trim())
          .then(() => showToast("Presente atualizado ✓"));
      } else {
        db.ref("presentes/" + item.id).remove()
          .then(() => showToast("Presente atualizado ✓"));
      }
    });
  });

  // ── EXCLUIR PRESENTE ──
  adminLista.querySelectorAll(".admin-btn-excluir-item").forEach(btn => {
    btn.addEventListener("click", () => {
      const cat  = btn.dataset.cat;
      const idx  = parseInt(btn.dataset.idx);
      const lista = [...getAllItems(cat)];
      const item  = lista[idx];
      if (!item || !confirm(`Excluir "${item.nome}"?`)) return;
      lista.splice(idx, 1);
      db.ref("presentes/" + item.id).remove();
      const novasExtras = (EXTRA.presentes || []).filter(e => e.cat !== cat).concat(lista);
      db.ref("extraPresentes").set(novasExtras.length ? novasExtras : null)
        .then(() => showToast("Excluído ✓"))
        .catch(() => showToast("Erro ✦"));
    });
  });

  // ── MARCAR PRESENTE ──
  adminLista.querySelectorAll(".admin-btn-marcar:not(.admin-add-contrib)").forEach(btn => {
    btn.addEventListener("click", () => {
      const { id, nome } = btn.dataset;
      const quem = prompt(`Nome de quem vai dar "${nome}":`);
      if (!quem?.trim()) return;
      db.ref("presentes/" + id).set(quem.trim())
        .then(() => showToast("Marcado ✓"))
        .catch(() => showToast("Erro ✦"));
    });
  });

  // ── DESMARCAR PRESENTE ──
  adminLista.querySelectorAll(".admin-btn-desmarcar").forEach(btn => {
    btn.addEventListener("click", () => {
      const { id } = btn.dataset;
      if (!confirm("Desmarcar este presente?")) return;
      db.ref("presentes/" + id).remove()
        .then(() => showToast("Desmarcado ✓"))
        .catch(() => showToast("Erro ✦"));
    });
  });

  // ── CORES — native picker ↔ hex ↔ círculo preview ──
  adminLista.querySelectorAll(".admin-cor-native").forEach(picker => {
    const parts  = picker.id.replace("pick-","").split("-");
    const num    = parts.pop();
    const cat    = parts.join("-");
    const hex    = adminLista.querySelector(`#hex-${cat}-${num}`);
    const prev   = adminLista.querySelector(`#prev-${cat}-${num}`);
    const update = v => {
      if (hex)  hex.value = v;
      if (prev) { prev.style.background = v; prev.style.border = v === "#ffffff" ? "2px solid #d0c8bc" : "none"; }
    };
    picker.addEventListener("input",  () => update(picker.value));
    picker.addEventListener("change", () => update(picker.value));
  });

  adminLista.querySelectorAll(".admin-cor-hex").forEach(hexInput => {
    const parts  = hexInput.id.replace("hex-","").split("-");
    const num    = parts.pop();
    const cat    = parts.join("-");
    const picker = adminLista.querySelector(`#pick-${cat}-${num}`);
    const prev   = adminLista.querySelector(`#prev-${cat}-${num}`);
    hexInput.addEventListener("input", () => {
      const v = hexInput.value.trim();
      if (/^#[0-9a-fA-F]{6}$/.test(v)) {
        if (picker) picker.value = v;
        if (prev)   { prev.style.background = v; prev.style.border = v === "#ffffff" ? "2px solid #d0c8bc" : "none"; }
      }
    });
  });

  // ── SALVAR CORES ──
  adminLista.querySelectorAll(".admin-btn-salvar-cores").forEach(btn => {
    btn.addEventListener("click", () => {
      const cat      = btn.dataset.cat;
      const cor1     = adminLista.querySelector(`#hex-${cat}-1`)?.value.trim() || adminLista.querySelector(`#pick-${cat}-1`)?.value;
      const cor2     = adminLista.querySelector(`#hex-${cat}-2`)?.value.trim() || adminLista.querySelector(`#pick-${cat}-2`)?.value;
      const cor1Nome = adminLista.querySelector(`#nome-${cat}-1`)?.value.trim();
      const cor2Nome = adminLista.querySelector(`#nome-${cat}-2`)?.value.trim();
      if (!cor1Nome && !cor2Nome) { showToast("Informe ao menos um nome de cor ✦"); return; }
      const valido1 = /^#[0-9a-fA-F]{6}$/.test(cor1||"");
      const valido2 = /^#[0-9a-fA-F]{6}$/.test(cor2||"");
      if (!valido1 || !valido2) { showToast("Informe um hex válido (ex: #c8c7c2) ✦"); return; }
      db.ref("cores/" + cat).set({ cor1, cor2, cor1Nome, cor2Nome })
        .then(() => showToast("Cores salvas ✓"))
        .catch(() => showToast("Erro ✦"));
    });
  });

  // ── REMOVER CORES ──
  adminLista.querySelectorAll(".admin-btn-remover-cores").forEach(btn => {
    btn.addEventListener("click", () => {
      const cat = btn.dataset.cat;
      if (!confirm(`Remover referência de cores?`)) return;
      db.ref("cores/" + cat).remove()
        .then(() => showToast("Cores removidas ✓"))
        .catch(() => showToast("Erro ✦"));
    });
  });

  // ── ADICIONAR COLETIVA ──
  adminLista.querySelector(".admin-btn-add-coletiva")?.addEventListener("click", () => {
    const nome    = prompt("Nome do item coletivo:");
    if (!nome?.trim()) return;
    const emoji   = prompt("Emoji (ex: 🧊):") || "🎁";
    const metaStr = prompt("Valor total em R$:");
    const meta    = parseFloat(metaStr);
    if (!meta || meta <= 0) { showToast("Valor inválido ✦"); return; }
    const id   = "col-extra-" + Date.now();
    const lista = [...(EXTRA.coletivas || []), { id, nome: nome.trim(), emoji: emoji.trim(), meta }];
    db.ref("extraColetivas").set(lista)
      .then(() => showToast("Item coletivo adicionado ✓"))
      .catch(() => showToast("Erro ✦"));
  });

  // ── EDITAR COLETIVA (nome, emoji, meta) ──
  adminLista.querySelectorAll(".admin-btn-editar-coletiva").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx  = parseInt(btn.dataset.idx);
      const lista = [...getAllColetivas()];
      const col   = lista[idx];
      if (!col) return;
      const novoNome  = prompt("Novo nome:", col.nome);
      if (!novoNome?.trim()) return;
      const novoEmoji = prompt("Novo emoji:", col.emoji || "🎁") || "🎁";
      const novaMeta  = parseFloat(prompt("Nova meta em R$:", col.meta));
      if (!novaMeta || novaMeta <= 0) { showToast("Valor inválido ✦"); return; }
      lista[idx] = { ...col, nome: novoNome.trim(), emoji: novoEmoji.trim(), meta: novaMeta };
      db.ref("extraColetivas").set(lista)
        .then(() => showToast("Item coletivo atualizado ✓"))
        .catch(() => showToast("Erro ✦"));
    });
  });

  // ── EXCLUIR COLETIVA ──
  adminLista.querySelectorAll(".admin-btn-excluir-coletiva").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx  = parseInt(btn.dataset.idx);
      const lista = [...getAllColetivas()];
      const col   = lista[idx];
      if (!col || !confirm(`Excluir "${col.nome}" e todas as contribuições?`)) return;
      lista.splice(idx, 1);
      db.ref("coletivas/" + col.id).remove();
      db.ref("extraColetivas").set(lista.length ? lista : null)
        .then(() => showToast("Excluído ✓"))
        .catch(() => showToast("Erro ✦"));
    });
  });

  // ── REGISTRAR CONTRIBUIÇÃO ──
  adminLista.querySelectorAll(".admin-add-contrib").forEach(btn => {
    btn.addEventListener("click", () => {
      const colId = btn.dataset.colid;
      const col   = getAllColetivas().find(c => c.id === colId);
      const nome  = prompt(`Nome do contribuinte para "${col?.nome}":`);
      if (!nome?.trim()) return;
      const valor = parseFloat(prompt("Valor (R$):"));
      if (!valor || valor <= 0) { showToast("Valor inválido ✦"); return; }
      db.ref("coletivas/" + colId).push({ nome: nome.trim(), valor })
        .then(() => showToast("Contribuição registrada ✓"))
        .catch(() => showToast("Erro ✦"));
    });
  });

  // ── EDITAR CONTRIBUIÇÃO (nome + valor) ──
  adminLista.querySelectorAll(".admin-btn-editar-contrib").forEach(btn => {
    btn.addEventListener("click", () => {
      const { colid, key, nome, valor } = btn.dataset;
      const novoNome  = prompt("Nome do contribuinte:", nome);
      if (!novoNome?.trim()) return;
      const novoValor = parseFloat(prompt("Valor da contribuição (R$):", valor));
      if (!novoValor || novoValor <= 0) { showToast("Valor inválido ✦"); return; }
      db.ref("coletivas/" + colid + "/" + key).set({ nome: novoNome.trim(), valor: novoValor })
        .then(() => showToast("Contribuição atualizada ✓"))
        .catch(() => showToast("Erro ✦"));
    });
  });

  // ── REMOVER CONTRIBUIÇÃO ──
  adminLista.querySelectorAll(".admin-btn-rm").forEach(btn => {
    btn.addEventListener("click", () => {
      const { colid, key } = btn.dataset;
      if (!confirm("Remover esta contribuição?")) return;
      db.ref("coletivas/" + colid + "/" + key).remove()
        .then(() => showToast("Removida ✓"))
        .catch(() => showToast("Erro ✦"));
    });
  });
}

// ---- INIT ----
createParticles();
initFirebase();

function copiarPix() {
  const emailPix = "noivadodepauloesthefany@gmail.com";

  navigator.clipboard.writeText(emailPix).then(() => {
    document.getElementById("pixMsg").textContent = "PIX copiado com sucesso!";
  }).catch(() => {
    document.getElementById("pixMsg").textContent = "Não foi possível copiar o PIX.";
  });
}