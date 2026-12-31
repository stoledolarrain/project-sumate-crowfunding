let adminActual = null;
let proyectosAdmin = [];
let adminsLista = [];
let estadoFiltro = "todos";
let busquedaProyectos = "";
let proyectoAObservar = null;
let accionConfirmacion = null;

const ETIQUETAS_ESTADO = {
  borrador: "Borrador",
  en_revision: "En revisión",
  observado: "Observado",
  publicado: "Publicado",
  rechazado: "Rechazado",
};

document.addEventListener("DOMContentLoaded", async () => {
  try {
    const raw = localStorage.getItem("usuario");
    if (!raw) {
      window.location.href = "login.html";
      return;
    }
    adminActual = JSON.parse(raw);
    if (adminActual.rol !== "admin") {
      window.location.href = "index.html";
      return;
    }
  } catch {
    localStorage.removeItem("usuario");
    window.location.href = "login.html";
    return;
  }

  enlazarTabs();
  enlazarFiltrosProyectos();
  enlazarFormularioAdmin();
  enlazarModales();

  await Promise.all([cargarTablaProyectos(), cargarTablaAdmins()]);
});

function enlazarTabs() {
  const tabs = document.querySelectorAll(".admin-tab");
  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const target = tab.dataset.section;
      tabs.forEach((t) => {
        const active = t === tab;
        t.classList.toggle("is-active", active);
        t.setAttribute("aria-selected", String(active));
      });

      document
        .getElementById("section-proyectos")
        .classList.toggle("hidden", target !== "proyectos");
      document
        .getElementById("section-admins")
        .classList.toggle("hidden", target !== "admins");

      if (target === "proyectos") cargarTablaProyectos();
      if (target === "admins") cargarTablaAdmins();
    });
  });
}

function enlazarFiltrosProyectos() {
  const searchInput = document.getElementById("searchProjects");
  const chipsWrap = document.getElementById("projectStatusChips");

  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      busquedaProyectos = e.target.value.trim().toLowerCase();
      renderizarTablaProyectos();
    });
  }

  if (chipsWrap) {
    chipsWrap.addEventListener("click", (e) => {
      const chip = e.target.closest(".filter-chip");
      if (!chip) return;
      estadoFiltro = chip.dataset.status || "todos";
      chipsWrap.querySelectorAll(".filter-chip").forEach((c) => {
        c.classList.toggle("is-active", c === chip);
      });
      renderizarTablaProyectos();
    });
  }
}

function enlazarFormularioAdmin() {
  const btnNew = document.getElementById("btnNewAdmin");
  const btnCancel = document.getElementById("btnCancelAdminForm");
  const form = document.getElementById("formAdmin");
  const toggleBtn = document.getElementById("toggleAdminPass");
  const passInput = document.getElementById("adminPass");

  btnNew.addEventListener("click", () => mostrarFormAdmin());
  btnCancel.addEventListener("click", () => ocultarFormAdmin());

  toggleBtn.addEventListener("click", () => {
    const isPass = passInput.type === "password";
    passInput.type = isPass ? "text" : "password";
    toggleBtn.textContent = isPass ? "Ocultar" : "Mostrar";
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    ocultarErrorFormAdmin();

    const id = document.getElementById("adminId").value;
    const nombre = document.getElementById("adminNombre").value.trim();
    const email = document.getElementById("adminEmail").value.trim();
    const password = passInput.value;

    if (!nombre || !email) {
      mostrarErrorFormAdmin("Completa el nombre y el correo electrónico.");
      return;
    }

    if (!id && password.length < 6) {
      mostrarErrorFormAdmin("La contraseña debe tener al menos 6 caracteres.");
      return;
    }

    if (id && password && password.length < 6) {
      mostrarErrorFormAdmin("La nueva contraseña debe tener al menos 6 caracteres.");
      return;
    }

    const method = id ? "PUT" : "POST";
    const url = id
      ? `/api/admin/usuarios/${encodeURIComponent(id)}`
      : "/api/admin/usuarios";

    const btnSave = document.getElementById("btnSaveAdmin");
    btnSave.disabled = true;
    btnSave.textContent = "Guardando...";

    try {
      const res = await apiFetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nombre, email, password }),
      });
      const data = await res.json();

      if (res.ok) {
        ocultarFormAdmin();
        mostrarFeedback(
          id
            ? "Administrador actualizado correctamente."
            : "Administrador creado correctamente.",
          "success"
        );
        await cargarTablaAdmins();
      } else {
        mostrarErrorFormAdmin(data.message || "No se pudo guardar el administrador.");
      }
    } catch (error) {
      console.error(error);
      mostrarErrorFormAdmin("Error de conexión con el servidor.");
    } finally {
      btnSave.disabled = false;
      btnSave.textContent = "Guardar";
    }
  });
}

function enlazarModales() {
  // Modal observar
  const observeModal = document.getElementById("observeModal");
  const observeForm = document.getElementById("observeForm");
  const observeReason = document.getElementById("observeReason");
  const observeError = document.getElementById("observeError");
  const btnCancelObserve = document.getElementById("btnCancelObserve");

  btnCancelObserve.addEventListener("click", cerrarModalObservar);
  observeModal.addEventListener("click", (e) => {
    if (e.target === observeModal) cerrarModalObservar();
  });

  observeReason.addEventListener("input", () => {
    observeError.textContent = "";
  });

  observeForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!proyectoAObservar) return;

    const motivo = observeReason.value.trim();
    if (motivo.length < 5) {
      observeError.textContent = "Escribe un motivo claro de al menos 5 caracteres.";
      return;
    }

    const btnConfirm = document.getElementById("btnConfirmObserve");
    btnConfirm.disabled = true;
    btnConfirm.textContent = "Enviando...";

    const ok = await ejecutarCambioEstado(proyectoAObservar.id, "observado", motivo);
    btnConfirm.disabled = false;
    btnConfirm.textContent = "Enviar observación";

    if (ok) {
      cerrarModalObservar();
      mostrarFeedback("Proyecto marcado como observado.", "success");
    }
  });

  // Modal confirmación genérica
  const confirmModal = document.getElementById("confirmModal");
  const btnCancelConfirm = document.getElementById("btnCancelConfirm");
  const btnAcceptConfirm = document.getElementById("btnAcceptConfirm");

  btnCancelConfirm.addEventListener("click", cerrarModalConfirmacion);
  confirmModal.addEventListener("click", (e) => {
    if (e.target === confirmModal) cerrarModalConfirmacion();
  });

  btnAcceptConfirm.addEventListener("click", async () => {
    if (!accionConfirmacion) return;
    btnAcceptConfirm.disabled = true;
    await accionConfirmacion();
    btnAcceptConfirm.disabled = false;
    cerrarModalConfirmacion();
  });
}

/* =========================================
   PROYECTOS
   ========================================= */
async function cargarTablaProyectos() {
  const tableBody = document.getElementById("adminTableBody");
  try {
    const response = await apiFetch("/api/projects/admin/todos");
    if (!response.ok) throw new Error("Error cargando proyectos");
    proyectosAdmin = await response.json();
    actualizarResumenProyectos();
    renderizarTablaProyectos();
  } catch (error) {
    console.error(error);
    tableBody.innerHTML = "";
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 5;
    td.className = "loading-cell";
    td.textContent = "Error al cargar los proyectos.";
    tr.appendChild(td);
    tableBody.appendChild(tr);
  }
}

function actualizarResumenProyectos() {
  const pendientes = proyectosAdmin.filter(
    (p) => p.estado_aprobacion === "en_revision" || p.estado_aprobacion === "borrador"
  ).length;
  const publicados = proyectosAdmin.filter(
    (p) => p.estado_aprobacion === "publicado"
  ).length;
  const observados = proyectosAdmin.filter(
    (p) => p.estado_aprobacion === "observado"
  ).length;

  document.getElementById("countPending").textContent = String(pendientes);
  document.getElementById("countPublished").textContent = String(publicados);
  document.getElementById("countObserved").textContent = String(observados);
}

function renderizarTablaProyectos() {
  const tableBody = document.getElementById("adminTableBody");
  const countEl = document.getElementById("projectsCount");
  tableBody.innerHTML = "";

  const lista = proyectosAdmin.filter((p) => {
    if (estadoFiltro !== "todos" && p.estado_aprobacion !== estadoFiltro) {
      return false;
    }
    if (busquedaProyectos) {
      const idStr = String(p.id);
      const titulo = (p.titulo || "").toLowerCase();
      const autor = (p.autor_nombre || "").toLowerCase();
      const cat = (p.categoria || "").toLowerCase();
      return (
        idStr.includes(busquedaProyectos) ||
        titulo.includes(busquedaProyectos) ||
        autor.includes(busquedaProyectos) ||
        cat.includes(busquedaProyectos)
      );
    }
    return true;
  });

  if (countEl) {
    countEl.textContent =
      lista.length === 1
        ? "Mostrando 1 proyecto"
        : `Mostrando ${lista.length} proyectos`;
  }

  if (lista.length === 0) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 5;
    td.className = "loading-cell";
    td.textContent = "No hay proyectos que coincidan con los filtros.";
    tr.appendChild(td);
    tableBody.appendChild(tr);
    return;
  }

  lista.forEach((p) => {
    const tr = document.createElement("tr");

    // 1. Proyecto (miniatura + título + ID + categoría + observación)
    const tdProject = document.createElement("td");
    tdProject.dataset.label = "Proyecto";

    const projCell = document.createElement("div");
    projCell.className = "project-cell";

    const img = document.createElement("img");
    img.className = "project-thumb";
    img.src = p.imagen_url || "img/logos/sumateLogo500x500.png";
    img.alt = p.titulo || "Proyecto";
    img.onerror = () => {
      img.src = "img/logos/sumateLogo500x500.png";
    };

    const info = document.createElement("div");
    info.className = "project-cell-info";

    const link = document.createElement("a");
    link.className = "project-link";
    link.href = `projects-details.html?id=${encodeURIComponent(p.id)}`;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = p.titulo;

    const sub = document.createElement("span");
    sub.className = "project-submeta";
    sub.textContent = `#${p.id}${p.categoria ? ` · ${p.categoria}` : ""}`;

    info.appendChild(link);
    info.appendChild(sub);

    if (p.estado_aprobacion === "observado" && p.observaciones_admin) {
      const obs = document.createElement("span");
      obs.className = "obs-note";
      obs.textContent = `Obs: ${p.observaciones_admin}`;
      info.appendChild(obs);
    }

    projCell.appendChild(img);
    projCell.appendChild(info);
    tdProject.appendChild(projCell);

    // 2. Autor
    const tdAutor = document.createElement("td");
    tdAutor.dataset.label = "Autor";
    tdAutor.textContent = p.autor_nombre || "Sin autor";

    // 3. Meta / Recaudado
    const tdMoney = document.createElement("td");
    tdMoney.dataset.label = "Meta / Avance";
    const meta = parseFloat(p.meta_financiera) || 0;
    const rec = parseFloat(p.monto_recaudado) || 0;
    const pct = meta > 0 ? Math.round((rec / meta) * 100) : 0;

    const moneyMain = document.createElement("span");
    moneyMain.className = "money-main";
    moneyMain.textContent = `Bs ${formatMoney(meta)}`;
    const moneySub = document.createElement("span");
    moneySub.className = "money-sub";
    moneySub.textContent = `Recaudado: Bs ${formatMoney(rec)} (${pct}%)`;
    tdMoney.appendChild(moneyMain);
    tdMoney.appendChild(moneySub);

    // 4. Estado
    const tdEstado = document.createElement("td");
    tdEstado.dataset.label = "Estado";
    const badge = document.createElement("span");
    badge.className = `badge bg-${p.estado_aprobacion}`;
    badge.textContent =
      ETIQUETAS_ESTADO[p.estado_aprobacion] || p.estado_aprobacion;
    tdEstado.appendChild(badge);

    // 5. Acciones
    const tdAcciones = document.createElement("td");
    tdAcciones.dataset.label = "Acciones";
    const actionsGroup = document.createElement("div");
    actionsGroup.className = "actions-group";

    if (p.estado_aprobacion !== "publicado" && p.estado_aprobacion !== "rechazado") {
      const btnApprove = document.createElement("button");
      btnApprove.type = "button";
      btnApprove.className = "btn-action btn-approve";
      btnApprove.textContent = "Aprobar";
      btnApprove.addEventListener("click", async () => {
        btnApprove.disabled = true;
        const ok = await ejecutarCambioEstado(p.id, "publicado");
        if (ok) mostrarFeedback(`"${p.titulo}" aprobado y publicado.`, "success");
      });

      const btnObserve = document.createElement("button");
      btnObserve.type = "button";
      btnObserve.className = "btn-action btn-observe";
      btnObserve.textContent = "Observar";
      btnObserve.addEventListener("click", () => abrirModalObservar(p));

      const btnReject = document.createElement("button");
      btnReject.type = "button";
      btnReject.className = "btn-action btn-reject-outline";
      btnReject.textContent = "Rechazar";
      btnReject.addEventListener("click", () => {
        abrirModalConfirmacion(
          "Rechazar proyecto",
          `¿Seguro que deseas rechazar "${p.titulo}"? Esta decisión cierra la solicitud del creador.`,
          "Rechazar",
          async () => {
            const ok = await ejecutarCambioEstado(p.id, "rechazado");
            if (ok) mostrarFeedback(`"${p.titulo}" marcado como rechazado.`, "success");
          }
        );
      });

      actionsGroup.appendChild(btnApprove);
      actionsGroup.appendChild(btnObserve);
      actionsGroup.appendChild(btnReject);
    } else {
      const btnView = document.createElement("a");
      btnView.href = `projects-details.html?id=${encodeURIComponent(p.id)}`;
      btnView.target = "_blank";
      btnView.rel = "noopener noreferrer";
      btnView.className = "btn-action btn-neutral";
      btnView.textContent = "Ver detalle";
      actionsGroup.appendChild(btnView);
    }

    tdAcciones.appendChild(actionsGroup);

    tr.appendChild(tdProject);
    tr.appendChild(tdAutor);
    tr.appendChild(tdMoney);
    tr.appendChild(tdEstado);
    tr.appendChild(tdAcciones);
    tableBody.appendChild(tr);
  });
}

async function ejecutarCambioEstado(id, nuevoEstado, observacion = null) {
  try {
    const bodyData = { nuevoEstado };
    if (observacion) bodyData.observacion = observacion;

    const res = await apiFetch(
      `/api/projects/admin/estado/${encodeURIComponent(id)}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bodyData),
      }
    );

    if (res.ok) {
      await cargarTablaProyectos();
      return true;
    }

    const data = await res.json();
    mostrarFeedback(data.message || "No se pudo actualizar el estado.", "error");
    return false;
  } catch (error) {
    console.error(error);
    mostrarFeedback("Error de conexión con el servidor.", "error");
    return false;
  }
}

/* =========================================
   ADMINISTRADORES
   ========================================= */
async function cargarTablaAdmins() {
  const tableBody = document.getElementById("adminsTableBody");
  try {
    const response = await apiFetch("/api/admin/usuarios");
    if (!response.ok) throw new Error("Error cargando administradores");
    adminsLista = await response.json();

    document.getElementById("countAdmins").textContent = String(adminsLista.length);
    renderizarTablaAdmins();
  } catch (error) {
    console.error(error);
    tableBody.innerHTML = "";
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 5;
    td.className = "loading-cell";
    td.textContent = "Error al cargar los administradores.";
    tr.appendChild(td);
    tableBody.appendChild(tr);
  }
}

function renderizarTablaAdmins() {
  const tableBody = document.getElementById("adminsTableBody");
  tableBody.innerHTML = "";

  if (adminsLista.length === 0) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 5;
    td.className = "loading-cell";
    td.textContent = "No hay administradores registrados.";
    tr.appendChild(td);
    tableBody.appendChild(tr);
    return;
  }

  adminsLista.forEach((a) => {
    const tr = document.createElement("tr");
    const esCuentaPropia = Number(a.id) === Number(adminActual.id);

    const tdId = document.createElement("td");
    tdId.dataset.label = "ID";
    tdId.textContent = `#${a.id}`;

    const tdNombre = document.createElement("td");
    tdNombre.dataset.label = "Administrador";
    const userWrap = document.createElement("div");
    userWrap.className = "admin-user-cell";

    const avatar = document.createElement("span");
    avatar.className = "admin-avatar";
    avatar.textContent = (a.nombre_completo || "A").trim().charAt(0).toUpperCase();

    const nameStrong = document.createElement("strong");
    nameStrong.textContent = a.nombre_completo;

    userWrap.appendChild(avatar);
    userWrap.appendChild(nameStrong);

    if (esCuentaPropia) {
      const youTag = document.createElement("span");
      youTag.className = "you-tag";
      youTag.textContent = "Tú";
      userWrap.appendChild(youTag);
    }
    tdNombre.appendChild(userWrap);

    const tdEmail = document.createElement("td");
    tdEmail.dataset.label = "Correo";
    tdEmail.textContent = a.email;

    const tdFecha = document.createElement("td");
    tdFecha.dataset.label = "Registro";
    tdFecha.textContent = a.fecha_registro
      ? new Date(a.fecha_registro).toLocaleDateString("es-BO", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        })
      : "—";

    const tdAcciones = document.createElement("td");
    tdAcciones.dataset.label = "Acciones";
    const actionsGroup = document.createElement("div");
    actionsGroup.className = "actions-group";

    const btnEdit = document.createElement("button");
    btnEdit.type = "button";
    btnEdit.className = "btn-action btn-neutral";
    btnEdit.textContent = "Editar";
    btnEdit.addEventListener("click", () => prepararEdicionAdmin(a));
    actionsGroup.appendChild(btnEdit);

    if (!esCuentaPropia) {
      const btnDelete = document.createElement("button");
      btnDelete.type = "button";
      btnDelete.className = "btn-action btn-reject-outline";
      btnDelete.textContent = "Eliminar";
      btnDelete.addEventListener("click", () => {
        abrirModalConfirmacion(
          "Eliminar administrador",
          `¿Seguro que deseas eliminar la cuenta de ${a.nombre_completo} (${a.email})?`,
          "Eliminar",
          async () => {
            await eliminarAdmin(a.id);
          }
        );
      });
      actionsGroup.appendChild(btnDelete);
    }

    tdAcciones.appendChild(actionsGroup);

    tr.appendChild(tdId);
    tr.appendChild(tdNombre);
    tr.appendChild(tdEmail);
    tr.appendChild(tdFecha);
    tr.appendChild(tdAcciones);
    tableBody.appendChild(tr);
  });
}

function mostrarFormAdmin() {
  const container = document.getElementById("formAdminContainer");
  const form = document.getElementById("formAdmin");
  const passInput = document.getElementById("adminPass");

  form.reset();
  ocultarErrorFormAdmin();
  document.getElementById("adminId").value = "";
  document.getElementById("formAdminTitle").textContent = "Nuevo Administrador";
  document.getElementById("adminPassLabel").textContent = "Contraseña";
  passInput.placeholder = "Mínimo 6 caracteres";
  passInput.required = true;
  passInput.type = "password";
  document.getElementById("toggleAdminPass").textContent = "Mostrar";

  container.classList.remove("hidden");
  document.getElementById("adminNombre").focus();
}

function prepararEdicionAdmin(admin) {
  const container = document.getElementById("formAdminContainer");
  const passInput = document.getElementById("adminPass");

  ocultarErrorFormAdmin();
  document.getElementById("formAdminTitle").textContent = "Editar Administrador";
  document.getElementById("adminId").value = admin.id;
  document.getElementById("adminNombre").value = admin.nombre_completo;
  document.getElementById("adminEmail").value = admin.email;
  document.getElementById("adminPassLabel").textContent = "Nueva contraseña (opcional)";
  passInput.value = "";
  passInput.placeholder = "Dejar vacío para mantener";
  passInput.required = false;
  passInput.type = "password";
  document.getElementById("toggleAdminPass").textContent = "Mostrar";

  container.classList.remove("hidden");
  container.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function ocultarFormAdmin() {
  document.getElementById("formAdminContainer").classList.add("hidden");
  ocultarErrorFormAdmin();
}

async function eliminarAdmin(id) {
  try {
    const res = await apiFetch(`/api/admin/usuarios/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (res.ok) {
      mostrarFeedback("Administrador eliminado correctamente.", "success");
      await cargarTablaAdmins();
    } else {
      mostrarFeedback(data.message || "No se pudo eliminar el administrador.", "error");
    }
  } catch (error) {
    console.error(error);
    mostrarFeedback("Error de conexión con el servidor.", "error");
  }
}

/* =========================================
   MODALES Y FEEDBACK
   ========================================= */
function abrirModalObservar(proyecto) {
  proyectoAObservar = proyecto;
  document.getElementById("observeProjectName").textContent = proyecto.titulo;
  document.getElementById("observeReason").value = proyecto.observaciones_admin || "";
  document.getElementById("observeError").textContent = "";
  document.getElementById("observeModal").classList.remove("hidden");
  document.getElementById("observeReason").focus();
}

function cerrarModalObservar() {
  proyectoAObservar = null;
  document.getElementById("observeModal").classList.add("hidden");
}

function abrirModalConfirmacion(titulo, texto, labelBoton, callback) {
  accionConfirmacion = callback;
  document.getElementById("confirmModalTitle").textContent = titulo;
  document.getElementById("confirmModalText").textContent = texto;
  document.getElementById("btnAcceptConfirm").textContent = labelBoton;
  document.getElementById("confirmModal").classList.remove("hidden");
}

function cerrarModalConfirmacion() {
  accionConfirmacion = null;
  document.getElementById("confirmModal").classList.add("hidden");
}

function mostrarFeedback(texto, tipo) {
  const box = document.getElementById("adminFeedback");
  box.textContent = texto;
  box.className = `admin-feedback admin-feedback--${tipo}`;
  setTimeout(() => {
    box.classList.add("hidden");
  }, 4500);
}

function mostrarErrorFormAdmin(texto) {
  const box = document.getElementById("formAdminError");
  box.textContent = texto;
  box.classList.remove("hidden");
}

function ocultarErrorFormAdmin() {
  const box = document.getElementById("formAdminError");
  box.textContent = "";
  box.classList.add("hidden");
}

function formatMoney(value) {
  return Number(value || 0).toLocaleString("es-BO", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}
