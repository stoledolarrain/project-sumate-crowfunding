let proyectosGlobal = [];
let categoriaActiva = "todas";
let textoBusqueda = "";
let ordenActual = "recientes";

document.addEventListener("DOMContentLoaded", async () => {
  configurarAccesoCrear();
  leerParametrosIniciales();
  enlazarControles();
  await cargarProyectos();
});

function configurarAccesoCrear() {
  const usuario = localStorage.getItem("usuario");
  const destino = usuario ? "crear-project.html" : "register.html";
  const btnHero = document.getElementById("btnHeroCrear");
  if (btnHero) btnHero.setAttribute("href", destino);
  document.querySelectorAll("[data-cta-crear]").forEach((el) => {
    el.setAttribute("href", destino);
  });
}

function leerParametrosIniciales() {
  const params = new URLSearchParams(window.location.search);
  const cat = params.get("categoria");
  const q = params.get("q");

  if (cat) {
    categoriaActiva = cat;
    actualizarChipsActivos();
  }

  if (q) {
    textoBusqueda = q.trim();
    const searchInput = document.getElementById("searchInput");
    if (searchInput) searchInput.value = textoBusqueda;
  }
}

function enlazarControles() {
  const searchInput = document.getElementById("searchInput");
  const sortSelect = document.getElementById("sortSelect");
  const chipsContainer = document.getElementById("categoryChips");
  const btnClear = document.getElementById("btnClearFilters");

  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      textoBusqueda = e.target.value.trim();
      aplicarFiltrosYRenderizar();
    });
  }

  if (sortSelect) {
    sortSelect.addEventListener("change", (e) => {
      ordenActual = e.target.value;
      aplicarFiltrosYRenderizar();
    });
  }

  if (chipsContainer) {
    chipsContainer.addEventListener("click", (e) => {
      const chip = e.target.closest(".cat-chip");
      if (!chip) return;
      categoriaActiva = chip.dataset.categoria || "todas";
      actualizarChipsActivos();
      sincronizarUrl();
      aplicarFiltrosYRenderizar();
    });
  }

  if (btnClear) {
    btnClear.addEventListener("click", () => {
      limpiarFiltros();
    });
  }
}

function actualizarChipsActivos() {
  document.querySelectorAll(".cat-chip").forEach((chip) => {
    chip.classList.toggle("is-active", chip.dataset.categoria === String(categoriaActiva));
  });
}

function sincronizarUrl() {
  const url = new URL(window.location.href);
  if (categoriaActiva && categoriaActiva !== "todas") {
    url.searchParams.set("categoria", categoriaActiva);
  } else {
    url.searchParams.delete("categoria");
  }
  window.history.replaceState({}, "", url.toString());
}

function limpiarFiltros() {
  categoriaActiva = "todas";
  textoBusqueda = "";
  ordenActual = "recientes";

  const searchInput = document.getElementById("searchInput");
  const sortSelect = document.getElementById("sortSelect");
  if (searchInput) searchInput.value = "";
  if (sortSelect) sortSelect.value = "recientes";

  actualizarChipsActivos();
  sincronizarUrl();
  aplicarFiltrosYRenderizar();
}

async function cargarProyectos() {
  const container = document.getElementById("projectsContainer");
  const resultsCount = document.getElementById("resultsCount");

  try {
    const response = await fetch("/api/projects");
    if (!response.ok) throw new Error("Error en el servidor");
    proyectosGlobal = await response.json();
    aplicarFiltrosYRenderizar();
  } catch (error) {
    console.error(error);
    if (resultsCount) resultsCount.textContent = "Error de conexión";
    if (container) {
      container.innerHTML = "";
      const empty = document.createElement("div");
      empty.className = "empty-state";
      const h3 = document.createElement("h3");
      h3.textContent = "No pudimos cargar los proyectos";
      const p = document.createElement("p");
      p.textContent = "Verifica tu conexión e intenta recargar la página.";
      empty.appendChild(h3);
      empty.appendChild(p);
      container.appendChild(empty);
    }
  }
}

function aplicarFiltrosYRenderizar() {
  let lista = [...proyectosGlobal];

  if (categoriaActiva !== "todas") {
    lista = lista.filter((p) => String(p.categoria_id) === String(categoriaActiva));
  }

  if (textoBusqueda !== "") {
    const term = textoBusqueda.toLowerCase();
    lista = lista.filter((p) => {
      const titulo = (p.titulo || "").toLowerCase();
      const desc = (p.descripcion || "").toLowerCase();
      const autor = (p.autor || "").toLowerCase();
      const cat = (p.categoria || "").toLowerCase();
      return (
        titulo.includes(term) ||
        desc.includes(term) ||
        autor.includes(term) ||
        cat.includes(term)
      );
    });
  }

  lista.sort((a, b) => {
    const recA = parseFloat(a.monto_recaudado) || 0;
    const recB = parseFloat(b.monto_recaudado) || 0;
    const metaA = parseFloat(a.meta_financiera) || 1;
    const metaB = parseFloat(b.meta_financiera) || 1;

    if (ordenActual === "progreso") {
      return recB / metaB - recA / metaA;
    }
    if (ordenActual === "recaudado") {
      return recB - recA;
    }
    if (ordenActual === "meta-asc") {
      return metaA - metaB;
    }
    return new Date(b.created_at || 0) - new Date(a.created_at || 0);
  });

  const btnClear = document.getElementById("btnClearFilters");
  const hayFiltros = categoriaActiva !== "todas" || textoBusqueda !== "";
  if (btnClear) btnClear.classList.toggle("hidden", !hayFiltros);

  renderizarProyectos(lista, hayFiltros);
}

function renderizarProyectos(lista, hayFiltros) {
  const container = document.getElementById("projectsContainer");
  const resultsCount = document.getElementById("resultsCount");
  if (!container) return;

  if (resultsCount) {
    resultsCount.textContent =
      lista.length === 1
        ? "Mostrando 1 proyecto"
        : `Mostrando ${lista.length} proyectos`;
  }

  container.innerHTML = "";

  if (lista.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-state";

    const h3 = document.createElement("h3");
    h3.textContent = hayFiltros
      ? "No encontramos proyectos con esos filtros"
      : "Aún no hay proyectos publicados";

    const p = document.createElement("p");
    p.textContent = hayFiltros
      ? "Prueba con otra búsqueda o selecciona otra categoría."
      : "Sé el primero en compartir una campaña con la comunidad.";

    empty.appendChild(h3);
    empty.appendChild(p);

    if (hayFiltros) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn-catalog-create";
      btn.textContent = "Ver todos los proyectos";
      btn.addEventListener("click", limpiarFiltros);
      empty.appendChild(btn);
    }

    container.appendChild(empty);
    return;
  }

  lista.forEach((proyecto, index) => {
    const recaudado = parseFloat(proyecto.monto_recaudado) || 0;
    const meta = parseFloat(proyecto.meta_financiera) || 0;
    const porcentaje = meta > 0 ? Math.round((recaudado / meta) * 100) : 0;
    const barWidth = Math.min(porcentaje, 100);
    const completado = proyecto.estado_campana === "finalizada" || porcentaje >= 100;

    const card = document.createElement("article");
    card.className = "project-card";
    card.style.setProperty("--card-delay", `${Math.min(index, 8) * 65}ms`);

    // Imagen y badges
    const media = document.createElement("figure");
    media.className = "card-media";

    const img = document.createElement("img");
    img.src = proyecto.imagen_url || "img/logos/sumateLogo500x500.png";
    img.alt = proyecto.titulo || "Proyecto";
    img.loading = "lazy";
    img.onerror = () => {
      img.src = "img/logos/sumateLogo500x500.png";
    };

    const overlay = document.createElement("div");
    overlay.className = "card-media-overlay";

    const badges = document.createElement("div");
    badges.className = "card-badges";

    const catBadge = document.createElement("span");
    catBadge.className = "card-category";
    catBadge.textContent = proyecto.categoria || "Proyecto";
    badges.appendChild(catBadge);

    if (completado) {
      const doneBadge = document.createElement("span");
      doneBadge.className = "card-status card-status--done";
      doneBadge.textContent = "Meta lograda";
      badges.appendChild(doneBadge);
    }

    media.appendChild(img);
    media.appendChild(overlay);
    media.appendChild(badges);

    // Cuerpo
    const body = document.createElement("div");
    body.className = "card-body";

    const metaTop = document.createElement("div");
    metaTop.className = "card-meta-top";

    const authorSpan = document.createElement("span");
    authorSpan.textContent = `Por ${proyecto.autor || "Comunidad Súmate"}`;

    const dateSpan = document.createElement("span");
    dateSpan.textContent = formatearFechaLimite(proyecto.fecha_limite);

    metaTop.appendChild(authorSpan);
    metaTop.appendChild(dateSpan);

    const title = document.createElement("h3");
    title.className = "card-title";
    title.textContent = proyecto.titulo;

    const desc = document.createElement("p");
    desc.className = "card-text";
    desc.textContent = proyecto.descripcion || "Sin descripción disponible.";

    // Footer de la card (progreso + botón)
    const footer = document.createElement("div");
    footer.className = "card-footer";

    const track = document.createElement("div");
    track.className = "card-progress-track";

    const fill = document.createElement("div");
    fill.className = `card-progress-fill${completado ? " card-progress-fill--done" : ""}`;
    fill.style.width = `${barWidth}%`;
    track.appendChild(fill);

    const amounts = document.createElement("div");
    amounts.className = "card-amounts";

    const leftAmt = document.createElement("div");
    const raised = document.createElement("span");
    raised.className = "card-raised";
    raised.textContent = `Bs ${formatMoney(recaudado)} `;
    const goal = document.createElement("span");
    goal.className = "card-goal";
    goal.textContent = `de Bs ${formatMoney(meta)}`;
    leftAmt.appendChild(raised);
    leftAmt.appendChild(goal);

    const pct = document.createElement("span");
    pct.className = `card-pct${completado ? " card-pct--done" : ""}`;
    pct.textContent = `${porcentaje}%`;

    amounts.appendChild(leftAmt);
    amounts.appendChild(pct);

    const btn = document.createElement("a");
    btn.className = "card-btn";
    btn.href = `projects-details.html?id=${encodeURIComponent(proyecto.id)}`;
    btn.textContent = completado ? "Ver campaña" : "Ver detalles y donar";

    footer.appendChild(track);
    footer.appendChild(amounts);
    footer.appendChild(btn);

    body.appendChild(metaTop);
    body.appendChild(title);
    body.appendChild(desc);
    body.appendChild(footer);

    card.appendChild(media);
    card.appendChild(body);
    container.appendChild(card);
  });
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
