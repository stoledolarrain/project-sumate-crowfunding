let listaFavoritos = [];

document.addEventListener("DOMContentLoaded", async () => {
  try {
    const raw = localStorage.getItem("usuario");
    if (!raw) {
      window.location.href = "login.html";
      return;
    }
    JSON.parse(raw);
  } catch {
    localStorage.removeItem("usuario");
    window.location.href = "login.html";
    return;
  }

  await cargarFavoritos();
});

async function cargarFavoritos() {
  const container = document.getElementById("favoritesContainer");
  const countEl = document.getElementById("favoritesCount");

  try {
    const response = await apiFetch("/api/favoritos/mios");
    if (!response.ok) throw new Error("Error al consultar favoritos");

    listaFavoritos = await response.json();
    renderFavoritos();
  } catch (error) {
    console.error(error);
    if (countEl) countEl.textContent = "Error de conexión";
    if (container) {
      container.innerHTML = "";
      const box = document.createElement("div");
      box.className = "empty-favorites";
      const h3 = document.createElement("h3");
      h3.textContent = "No pudimos cargar tus favoritos";
      const p = document.createElement("p");
      p.textContent = "Verifica tu conexión e intenta recargar la página.";
      box.appendChild(h3);
      box.appendChild(p);
      container.appendChild(box);
    }
  }
}

function renderFavoritos() {
  const container = document.getElementById("favoritesContainer");
  const countEl = document.getElementById("favoritesCount");
  if (!container) return;

  if (countEl) {
    countEl.textContent =
      listaFavoritos.length === 0
        ? "0 proyectos guardados"
        : listaFavoritos.length === 1
        ? "1 proyecto guardado"
        : `${listaFavoritos.length} proyectos guardados`;
  }

  container.innerHTML = "";

  if (listaFavoritos.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-favorites";

    const h3 = document.createElement("h3");
    h3.textContent = "Todavía no tienes favoritos";

    const p = document.createElement("p");
    p.textContent =
      "Explora las campañas disponibles y guarda las que quieras seguir de cerca.";

    const cta = document.createElement("a");
    cta.href = "projects-lists.html";
    cta.className = "btn-empty-cta";
    cta.textContent = "Explorar Proyectos";

    empty.appendChild(h3);
    empty.appendChild(p);
    empty.appendChild(cta);
    container.appendChild(empty);
    return;
  }

  listaFavoritos.forEach((p, index) => {
    const recaudado = parseFloat(p.monto_recaudado) || 0;
    const meta = parseFloat(p.meta_financiera) || 0;
    const pct = meta > 0 ? Math.round((recaudado / meta) * 100) : 0;
    const barWidth = Math.min(pct, 100);

    const card = document.createElement("article");
    card.className = "fav-card";
    card.style.setProperty("--card-delay", `${Math.min(index, 8) * 60}ms`);

    const media = document.createElement("figure");
    media.className = "fav-media";

    const img = document.createElement("img");
    img.src = p.imagen_url || "img/logos/sumateLogo500x500.png";
    img.alt = p.titulo || "Proyecto";
    img.loading = "lazy";
    img.onerror = () => {
      img.src = "img/logos/sumateLogo500x500.png";
    };

    const badge = document.createElement("span");
    badge.className = "fav-badge";
    badge.textContent = p.categoria || "Proyecto";

    media.appendChild(img);
    media.appendChild(badge);

    const body = document.createElement("div");
    body.className = "fav-body";

    const metaRow = document.createElement("div");
    metaRow.className = "fav-meta";

    const author = document.createElement("span");
    author.textContent = `Por ${p.autor || "Comunidad Súmate"}`;

    const date = document.createElement("span");
    date.textContent = formatearFechaLimite(p.fecha_limite);

    metaRow.appendChild(author);
    metaRow.appendChild(date);

    const title = document.createElement("h3");
    title.className = "fav-title";
    title.textContent = p.titulo;

    const desc = document.createElement("p");
    desc.className = "fav-desc";
    desc.textContent = p.descripcion || "Sin descripción disponible.";

    const footer = document.createElement("div");
    footer.className = "fav-footer";

    const track = document.createElement("div");
    track.className = "fav-progress-track";
    const fill = document.createElement("div");
    fill.className = "fav-progress-fill";
    fill.style.width = `${barWidth}%`;
    track.appendChild(fill);

    const amounts = document.createElement("div");
    amounts.className = "fav-amounts";

    const leftAmt = document.createElement("div");
    const raised = document.createElement("span");
    raised.className = "fav-raised";
    raised.textContent = `Bs ${formatMoney(recaudado)} `;
    const goal = document.createElement("span");
    goal.className = "fav-goal";
    goal.textContent = `de Bs ${formatMoney(meta)}`;
    leftAmt.appendChild(raised);
    leftAmt.appendChild(goal);

    const pctEl = document.createElement("span");
    pctEl.className = "fav-pct";
    pctEl.textContent = `${pct}%`;

    amounts.appendChild(leftAmt);
    amounts.appendChild(pctEl);

    const actions = document.createElement("div");
    actions.className = "fav-actions";

    const btnVer = document.createElement("a");
    btnVer.className = "fav-btn-primary";
    btnVer.href = `projects-details.html?id=${encodeURIComponent(p.id)}`;
    btnVer.textContent = "Ver detalles y donar";

    const btnRemove = document.createElement("button");
    btnRemove.type = "button";
    btnRemove.className = "fav-btn-remove";
    btnRemove.textContent = "Quitar de favoritos";
    btnRemove.addEventListener("click", () => {
      quitarFavorito(p.id, card, btnRemove);
    });

    actions.appendChild(btnVer);
    actions.appendChild(btnRemove);

    footer.appendChild(track);
    footer.appendChild(amounts);
    footer.appendChild(actions);

    body.appendChild(metaRow);
    body.appendChild(title);
    body.appendChild(desc);
    body.appendChild(footer);

    card.appendChild(media);
    card.appendChild(body);
    container.appendChild(card);
  });
}

async function quitarFavorito(proyectoId, cardEl, btnEl) {
  btnEl.disabled = true;
  btnEl.textContent = "Quitando...";

  try {
    const res = await apiFetch("/api/favoritos/toggle", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ proyecto_id: proyectoId }),
    });

    if (!res.ok) throw new Error("No se pudo actualizar favorito");

    cardEl.classList.add("is-removing");
    setTimeout(() => {
      listaFavoritos = listaFavoritos.filter((item) => item.id !== proyectoId);
      renderFavoritos();
    }, 220);
  } catch (error) {
    console.error(error);
    btnEl.disabled = false;
    btnEl.textContent = "Quitar de favoritos";
  }
}

function formatearFechaLimite(fechaStr) {
  if (!fechaStr) return "";
  const fecha = new Date(fechaStr);
  if (Number.isNaN(fecha.getTime())) return "";
  return `Hasta ${fecha.toLocaleDateString("es-BO", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC", // es una fecha sin hora: evita que se muestre el día anterior
  })}`;
}

function formatMoney(value) {
  return Number(value || 0).toLocaleString("es-BO", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}
