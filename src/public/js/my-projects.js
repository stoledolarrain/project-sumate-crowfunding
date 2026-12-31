let misProyectosGlobal = [];
let filtroEstado = "todos";
let proyectoAEliminar = null;

const ETIQUETAS_APROBACION = {
  borrador: "Borrador",
  en_revision: "En revisión",
  observado: "Observado",
  publicado: "Publicado",
  rechazado: "Rechazado",
};

const ETIQUETAS_CAMPANA = {
  no_iniciada: "Campaña sin iniciar",
  en_progreso: "En progreso",
  en_pausa: "En pausa",
  finalizada: "Finalizada",
};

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

  enlazarFiltros();
  enlazarModalEliminar();
  await cargarMisProyectos();
});

function enlazarFiltros() {
  const container = document.getElementById("statusFilterChips");
  if (!container) return;

  container.addEventListener("click", (e) => {
    const chip = e.target.closest(".mp-chip");
    if (!chip) return;
    filtroEstado = chip.dataset.status || "todos";
    container.querySelectorAll(".mp-chip").forEach((c) => {
      c.classList.toggle("is-active", c === chip);
    });
    renderizarLista();
  });
}

function enlazarModalEliminar() {
  const modal = document.getElementById("deleteModal");
  const btnCancel = document.getElementById("btnCancelDelete");
  const btnConfirm = document.getElementById("btnConfirmDelete");

  btnCancel.addEventListener("click", cerrarModalEliminar);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) cerrarModalEliminar();
  });

  btnConfirm.addEventListener("click", async () => {
    if (!proyectoAEliminar) return;
    btnConfirm.disabled = true;
    btnConfirm.textContent = "Eliminando...";

    try {
      const res = await apiFetch(
        `/api/projects/${encodeURIComponent(proyectoAEliminar.id)}`,
        { method: "DELETE" }
      );
      const data = await res.json();

      if (res.ok) {
        cerrarModalEliminar();
        mostrarFeedback("Proyecto eliminado correctamente.", "success");
        await cargarMisProyectos();
      } else {
        cerrarModalEliminar();
        mostrarFeedback(data.message || "No se pudo eliminar el proyecto.", "error");
      }
    } catch (error) {
      console.error(error);
      cerrarModalEliminar();
      mostrarFeedback("Error de conexión al intentar eliminar.", "error");
    } finally {
      btnConfirm.disabled = false;
      btnConfirm.textContent = "Eliminar";
    }
  });
}

function abrirModalEliminar(proyecto) {
  proyectoAEliminar = proyecto;
  const text = document.getElementById("deleteModalText");
  text.textContent = `¿Seguro que deseas eliminar "${proyecto.titulo}"? Esta acción no se puede deshacer.`;
  document.getElementById("deleteModal").classList.remove("hidden");
}

function cerrarModalEliminar() {
  proyectoAEliminar = null;
  document.getElementById("deleteModal").classList.add("hidden");
}

async function cargarMisProyectos() {
  const listEl = document.getElementById("myProjectsList");
  const countEl = document.getElementById("mpCount");

  try {
    const response = await apiFetch("/api/projects/mios");
    if (!response.ok) throw new Error("Error cargando proyectos");

    misProyectosGlobal = await response.json();
    renderizarLista();
  } catch (error) {
    console.error(error);
    if (countEl) countEl.textContent = "Error de conexión";
    if (listEl) {
      listEl.innerHTML = "";
      const empty = document.createElement("div");
      empty.className = "mp-empty";
      const h3 = document.createElement("h3");
      h3.textContent = "No pudimos cargar tus proyectos";
      const p = document.createElement("p");
      p.textContent = "Verifica tu conexión e intenta recargar la página.";
      empty.appendChild(h3);
      empty.appendChild(p);
      listEl.appendChild(empty);
    }
  }
}

function renderizarLista() {
  const listEl = document.getElementById("myProjectsList");
  const countEl = document.getElementById("mpCount");
  if (!listEl) return;

  const filtrados = misProyectosGlobal.filter((p) => {
    if (filtroEstado === "todos") return true;
    if (filtroEstado === "pendientes") {
      return p.estado_aprobacion === "borrador" || p.estado_aprobacion === "observado";
    }
    return p.estado_aprobacion === filtroEstado;
  });

  if (countEl) {
    countEl.textContent =
      filtrados.length === 1
        ? "Mostrando 1 proyecto"
        : `Mostrando ${filtrados.length} proyectos`;
  }

  listEl.innerHTML = "";

  if (filtrados.length === 0) {
    const empty = document.createElement("div");
    empty.className = "mp-empty";

    const h3 = document.createElement("h3");
    h3.textContent =
      misProyectosGlobal.length === 0
        ? "Todavía no has creado ningún proyecto"
        : "No tienes proyectos en este estado";

    const p = document.createElement("p");
    p.textContent =
      misProyectosGlobal.length === 0
        ? "Publica tu primera campaña y compártela con la comunidad para empezar a recibir apoyo."
        : "Prueba seleccionando otro filtro arriba para ver el resto de tus campañas.";

    empty.appendChild(h3);
    empty.appendChild(p);

    if (misProyectosGlobal.length === 0) {
      const btn = document.createElement("a");
      btn.href = "crear-project.html";
      btn.className = "btn-mp-create";
      btn.textContent = "Crear mi primera campaña";
      empty.appendChild(btn);
    }

    listEl.appendChild(empty);
    return;
  }

  filtrados.forEach((p, index) => {
    const card = construirCardProyecto(p, index);
    listEl.appendChild(card);
  });
}

function construirCardProyecto(p, index) {
  const recaudado = parseFloat(p.monto_recaudado) || 0;
  const meta = parseFloat(p.meta_financiera) || 0;
  const pct = meta > 0 ? Math.round((recaudado / meta) * 100) : 0;
  const barWidth = Math.min(pct, 100);

  const card = document.createElement("article");
  card.className = "mp-card";
  card.style.setProperty("--card-delay", `${Math.min(index, 8) * 55}ms`);

  // Imagen
  const media = document.createElement("div");
  media.className = "mp-card-media";
  const img = document.createElement("img");
  img.src = p.imagen_url || "img/logos/sumateLogo500x500.png";
  img.alt = p.titulo || "Proyecto";
  img.loading = "lazy";
  img.onerror = () => {
    img.src = "img/logos/sumateLogo500x500.png";
  };
  media.appendChild(img);

  // Contenido
  const content = document.createElement("div");
  content.className = "mp-card-content";

  // Cabecera de card
  const top = document.createElement("div");
  top.className = "mp-card-top";

  const heading = document.createElement("div");
  heading.className = "mp-card-heading";

  const title = document.createElement("h2");
  title.className = "mp-card-title";
  const titleLink = document.createElement("a");
  titleLink.href = `projects-details.html?id=${encodeURIComponent(p.id)}`;
  titleLink.textContent = p.titulo;
  title.appendChild(titleLink);

  const metaLine = document.createElement("span");
  metaLine.className = "mp-card-meta";
  const partesMeta = [];
  if (p.categoria) partesMeta.push(p.categoria);
  if (p.fecha_limite) partesMeta.push(formatearFechaLimite(p.fecha_limite));
  metaLine.textContent = partesMeta.join(" · ");

  heading.appendChild(title);
  heading.appendChild(metaLine);

  const badges = document.createElement("div");
  badges.className = "mp-badges";

  const badgeApr = document.createElement("span");
  badgeApr.className = `status-badge badge-${p.estado_aprobacion}`;
  badgeApr.textContent =
    ETIQUETAS_APROBACION[p.estado_aprobacion] || p.estado_aprobacion;
  badges.appendChild(badgeApr);

  if (p.estado_aprobacion === "publicado") {
    const badgeCamp = document.createElement("span");
    badgeCamp.className = "status-badge badge-campana";
    badgeCamp.textContent =
      ETIQUETAS_CAMPANA[p.estado_campana] || p.estado_campana.replace("_", " ");
    badges.appendChild(badgeCamp);
  }

  top.appendChild(heading);
  top.appendChild(badges);
  content.appendChild(top);

  // Observación del administrador si existe
  if (p.estado_aprobacion === "observado" && p.observaciones_admin) {
    const obsBox = document.createElement("div");
    obsBox.className = "mp-observation";
    const strong = document.createElement("strong");
    strong.textContent = "Observación de revisión:";
    const obsText = document.createElement("span");
    obsText.textContent = p.observaciones_admin;
    obsBox.appendChild(strong);
    obsBox.appendChild(obsText);
    content.appendChild(obsBox);
  }

  // Barra de progreso
  const progressBox = document.createElement("div");
  progressBox.className = "mp-progress-box";

  const track = document.createElement("div");
  track.className = "mp-progress-track";
  const fill = document.createElement("div");
  fill.className = "mp-progress-fill";
  fill.style.width = `${barWidth}%`;
  track.appendChild(fill);

  const info = document.createElement("div");
  info.className = "mp-progress-info";

  const leftInfo = document.createElement("div");
  const raised = document.createElement("span");
  raised.className = "mp-raised";
  raised.textContent = `Bs ${formatMoney(recaudado)} `;
  const goal = document.createElement("span");
  goal.className = "mp-goal";
  goal.textContent = `de Bs ${formatMoney(meta)}`;
  leftInfo.appendChild(raised);
  leftInfo.appendChild(goal);

  const pctEl = document.createElement("span");
  pctEl.className = "mp-pct";
  pctEl.textContent = `${pct}%`;

  info.appendChild(leftInfo);
  info.appendChild(pctEl);

  progressBox.appendChild(track);
  progressBox.appendChild(info);
  content.appendChild(progressBox);

  // Botones de acción
  const actions = document.createElement("div");
  actions.className = "mp-actions";

  if (p.estado_aprobacion === "publicado") {
    if (p.estado_campana === "no_iniciada" || p.estado_campana === "en_pausa") {
      const btnIniciar = document.createElement("button");
      btnIniciar.type = "button";
      btnIniciar.className = "mp-btn mp-btn-success";
      btnIniciar.textContent =
        p.estado_campana === "en_pausa" ? "Reanudar campaña" : "Iniciar campaña";
      btnIniciar.addEventListener("click", () =>
        cambiarEstadoCampana(p.id, "en_progreso", btnIniciar)
      );
      actions.appendChild(btnIniciar);
    }

    if (p.estado_campana === "en_progreso") {
      const btnPausar = document.createElement("button");
      btnPausar.type = "button";
      btnPausar.className = "mp-btn mp-btn-warning";
      btnPausar.textContent = "Pausar campaña";
      btnPausar.addEventListener("click", () =>
        cambiarEstadoCampana(p.id, "en_pausa", btnPausar)
      );
      actions.appendChild(btnPausar);
    }

    const btnVer = document.createElement("a");
    btnVer.href = `projects-details.html?id=${encodeURIComponent(p.id)}`;
    btnVer.className = "mp-btn mp-btn-secondary";
    btnVer.textContent = "Ver publicación";
    actions.appendChild(btnVer);
  } else if (
    p.estado_aprobacion === "borrador" ||
    p.estado_aprobacion === "observado"
  ) {
    const btnEdit = document.createElement("a");
    btnEdit.href = `edit-project.html?id=${encodeURIComponent(p.id)}`;
    btnEdit.className = "mp-btn mp-btn-primary";
    btnEdit.textContent =
      p.estado_aprobacion === "observado" ? "Corregir proyecto" : "Editar";
    actions.appendChild(btnEdit);

    if (p.estado_aprobacion === "borrador") {
      const btnEnviar = document.createElement("button");
      btnEnviar.type = "button";
      btnEnviar.className = "mp-btn mp-btn-secondary";
      btnEnviar.textContent = "Enviar a revisión";
      btnEnviar.addEventListener("click", () => enviarARevision(p.id, btnEnviar));
      actions.appendChild(btnEnviar);
    }
  } else if (p.estado_aprobacion === "en_revision") {
    const note = document.createElement("span");
    note.className = "mp-status-note";
    note.textContent = "Tu campaña está siendo revisada por el equipo.";
    actions.appendChild(note);
  } else if (p.estado_aprobacion === "rechazado") {
    const note = document.createElement("span");
    note.className = "mp-status-note";
    note.textContent = "Esta campaña no fue aprobada.";
    actions.appendChild(note);
  }

  const btnDelete = document.createElement("button");
  btnDelete.type = "button";
  btnDelete.className = "mp-btn mp-btn-danger";
  btnDelete.textContent = "Eliminar";
  btnDelete.addEventListener("click", () => abrirModalEliminar(p));
  actions.appendChild(btnDelete);

  content.appendChild(actions);

  card.appendChild(media);
  card.appendChild(content);
  return card;
}

async function cambiarEstadoCampana(id, nuevoEstado, btnEl) {
  btnEl.disabled = true;
  try {
    const res = await apiFetch(`/api/projects/campana/${encodeURIComponent(id)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ estado: nuevoEstado }),
    });
    if (res.ok) {
      mostrarFeedback("Estado de campaña actualizado.", "success");
      await cargarMisProyectos();
    } else {
      mostrarFeedback("No se pudo actualizar el estado de campaña.", "error");
      btnEl.disabled = false;
    }
  } catch (error) {
    console.error(error);
    mostrarFeedback("Error de conexión con el servidor.", "error");
    btnEl.disabled = false;
  }
}

async function enviarARevision(id, btnEl) {
  btnEl.disabled = true;
  btnEl.textContent = "Enviando...";
  try {
    const res = await apiFetch(`/api/projects/${encodeURIComponent(id)}/enviar-revision`, {
      method: "PUT",
    });
    if (res.ok) {
      mostrarFeedback("Proyecto enviado a revisión correctamente.", "success");
      await cargarMisProyectos();
    } else {
      mostrarFeedback("No se pudo enviar el proyecto a revisión.", "error");
      btnEl.disabled = false;
      btnEl.textContent = "Enviar a revisión";
    }
  } catch (error) {
    console.error(error);
    mostrarFeedback("Error de conexión con el servidor.", "error");
    btnEl.disabled = false;
    btnEl.textContent = "Enviar a revisión";
  }
}

function mostrarFeedback(texto, tipo) {
  const box = document.getElementById("mpFeedback");
  if (!box) return;
  box.textContent = texto;
  box.className = `mp-feedback mp-feedback--${tipo}`;
  setTimeout(() => {
    box.classList.add("hidden");
  }, 4500);
}

function formatearFechaLimite(fechaStr) {
  if (!fechaStr) return "";
  const fecha = new Date(fechaStr);
  if (Number.isNaN(fecha.getTime())) return "";
  return `Límite ${fecha.toLocaleDateString("es-BO", {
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
