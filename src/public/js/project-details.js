document.addEventListener("DOMContentLoaded", async () => {
  const params = new URLSearchParams(window.location.search);
  const projectId = params.get("id");

  if (!projectId) {
    window.location.href = "projects-lists.html";
    return;
  }

  let usuario = null;
  try {
    const raw = localStorage.getItem("usuario");
    if (raw) usuario = JSON.parse(raw);
  } catch {
    localStorage.removeItem("usuario");
  }

  const loadingMsg = document.getElementById("loadingMsg");
  const contentWrapper = document.getElementById("contentWrapper");

  try {
    const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}`);
    if (!response.ok) throw new Error("Proyecto no encontrado");
    const proyecto = await response.json();

    document.title = `Súmate | ${proyecto.titulo}`;
    document.getElementById("breadcrumbTitle").textContent = proyecto.titulo;
    document.getElementById("projectTitle").textContent = proyecto.titulo;
    document.getElementById("projectAuthor").textContent =
      proyecto.autor_nombre || "Comunidad Súmate";
    document.getElementById("authorInitial").textContent = (
      proyecto.autor_nombre || "S"
    )
      .trim()
      .charAt(0)
      .toUpperCase();
    document.getElementById("projectCategory").textContent =
      proyecto.categoria || "Proyecto";
    document.getElementById("projectDescription").textContent =
      proyecto.descripcion || "Sin descripción disponible.";

    // Progreso
    const recaudado = parseFloat(proyecto.monto_recaudado) || 0;
    const meta = parseFloat(proyecto.meta_financiera) || 0;
    const porcentaje = meta > 0 ? Math.round((recaudado / meta) * 100) : 0;
    const barWidth = Math.min(porcentaje, 100);

    document.getElementById("amountRaised").textContent = `Bs ${formatMoney(recaudado)}`;
    document.getElementById("amountGoal").textContent = `Bs ${formatMoney(meta)}`;
    document.getElementById("progressPercent").textContent = `${porcentaje}% logrado`;
    document.getElementById("projectDeadline").textContent = formatearFechaLimite(
      proyecto.fecha_limite
    );

    requestAnimationFrame(() => {
      document.getElementById("progressBar").style.width = `${barWidth}%`;
    });

    // Estado de campaña
    const statusBadge = document.getElementById("projectStatus");
    const btnDonate = document.getElementById("btnDonate");
    const estaCerrada =
      proyecto.estado_campana === "finalizada" ||
      proyecto.estado_campana === "en_pausa" ||
      proyecto.estado_aprobacion !== "publicado";

    if (proyecto.estado_campana === "finalizada") {
      statusBadge.textContent = "Campaña finalizada";
      statusBadge.classList.add("detail-status--closed");
      btnDonate.disabled = true;
      btnDonate.textContent = "Campaña completada";
    } else if (proyecto.estado_campana === "en_pausa") {
      statusBadge.textContent = "En pausa";
      statusBadge.classList.add("detail-status--closed");
      btnDonate.disabled = true;
      btnDonate.textContent = "Campaña en pausa";
    } else if (proyecto.estado_aprobacion !== "publicado") {
      statusBadge.textContent = proyecto.estado_aprobacion.replace("_", " ");
      statusBadge.classList.add("detail-status--closed");
      btnDonate.disabled = true;
      btnDonate.textContent = "Aún no disponible para donaciones";
    } else {
      statusBadge.textContent = "Activa";
    }

    // Galería
    const mainImg = document.getElementById("mainImage");
    const galleryContainer = document.getElementById("galleryContainer");
    const imgPortada = proyecto.imagen_url || "img/logos/sumateLogo500x500.png";
    mainImg.src = imgPortada;
    mainImg.alt = proyecto.titulo;
    mainImg.onerror = () => {
      mainImg.src = "img/logos/sumateLogo500x500.png";
    };

    const todasLasFotos = [
      imgPortada,
      proyecto.imagen2_url,
      proyecto.imagen3_url,
      proyecto.imagen4_url,
    ].filter(Boolean);

    galleryContainer.innerHTML = "";
    if (todasLasFotos.length > 1) {
      todasLasFotos.forEach((fotoUrl, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `miniatura${idx === 0 ? " is-active" : ""}`;
        btn.setAttribute("aria-label", `Ver foto ${idx + 1}`);

        const thumbImg = document.createElement("img");
        thumbImg.src = fotoUrl;
        thumbImg.alt = `Miniatura ${idx + 1}`;
        thumbImg.onerror = () => {
          thumbImg.src = "img/logos/sumateLogo500x500.png";
        };
        btn.appendChild(thumbImg);

        btn.addEventListener("click", () => {
          mainImg.style.opacity = "0.5";
          setTimeout(() => {
            mainImg.src = fotoUrl;
            mainImg.style.opacity = "1";
          }, 120);
          galleryContainer
            .querySelectorAll(".miniatura")
            .forEach((m) => m.classList.remove("is-active"));
          btn.classList.add("is-active");
        });

        galleryContainer.appendChild(btn);
      });
    }

    // Mostrar contenido
    loadingMsg.classList.add("hidden");
    contentWrapper.classList.remove("hidden");

    cargarDonantes(projectId);

    // Acción Donar (un solo listener limpio)
    if (!estaCerrada) {
      btnDonate.addEventListener("click", () => {
        if (!usuario) {
          window.location.href = "login.html";
        } else {
          window.location.href = `cobro-cantidad.html?id=${encodeURIComponent(projectId)}`;
        }
      });
    }

    // Favoritos
    const btnFavorite = document.getElementById("btnFavorite");
    if (usuario && btnFavorite) {
      btnFavorite.classList.remove("hidden");
      await verificarEstadoFavorito(projectId, btnFavorite);
      btnFavorite.addEventListener("click", async () => {
        await toggleFavorito(projectId, btnFavorite);
      });
    }

    // Compartir
    const btnShare = document.getElementById("btnShare");
    const shareText = document.getElementById("shareText");
    if (btnShare) {
      btnShare.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(window.location.href);
          if (shareText) {
            shareText.textContent = "¡Enlace copiado!";
            setTimeout(() => {
              shareText.textContent = "Compartir";
            }, 2200);
          }
        } catch {
          if (shareText) shareText.textContent = "Copia desde la barra";
        }
      });
    }
  } catch (error) {
    console.error(error);
    loadingMsg.textContent = "No pudimos cargar los detalles de este proyecto.";
  }
});

async function verificarEstadoFavorito(proyectoId, btn) {
  try {
    // fetch normal: esta página es pública y no debe exigir volver a iniciar sesión.
    const res = await fetch(`/api/favoritos/check/${encodeURIComponent(proyectoId)}`);
    if (!res.ok) return;
    const data = await res.json();
    const label = document.getElementById("favoriteText");

    if (data.esFavorito) {
      btn.classList.add("is-favorited");
      if (label) label.textContent = "En favoritos";
    } else {
      btn.classList.remove("is-favorited");
      if (label) label.textContent = "Guardar en favoritos";
    }
  } catch (error) {
    console.error(error);
  }
}

async function toggleFavorito(proyectoId, btn) {
  try {
    const res = await apiFetch("/api/favoritos/toggle", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ proyecto_id: proyectoId }),
    });

    if (res.ok) {
      await verificarEstadoFavorito(proyectoId, btn);
    }
  } catch (error) {
    console.error(error);
  }
}

async function cargarDonantes(proyectoId) {
  const resumen = document.getElementById("donorsSummary");
  const lista = document.getElementById("donorsList");

  try {
    const res = await fetch(`/api/projects/${encodeURIComponent(proyectoId)}/donantes`);
    if (!res.ok) throw new Error("Error al consultar donantes");
    const { total_donantes, total_donaciones, donaciones } = await res.json();

    if (total_donaciones === 0) {
      resumen.textContent = "Todavía no hay donaciones. ¡Sé la primera persona en aportar!";
      return;
    }

    const personas = total_donantes === 1 ? "1 persona" : `${total_donantes} personas`;
    const aportes = total_donaciones === 1 ? "1 donación" : `${total_donaciones} donaciones`;
    resumen.textContent =
      donaciones.length < total_donaciones
        ? `${aportes} de ${personas}. Se muestran las ${donaciones.length} más recientes.`
        : `${aportes} de ${personas}.`;

    donaciones.forEach((d) => lista.appendChild(crearFilaDonante(d)));
  } catch (error) {
    console.error(error);
    resumen.textContent = "No pudimos cargar los donantes.";
  }
}

function crearFilaDonante({ nombre, monto, fecha }) {
  const li = document.createElement("li");
  li.className = "donor-row";

  const avatar = document.createElement("span");
  avatar.className = "creator-avatar";
  avatar.textContent = nombre.charAt(0).toUpperCase();

  const info = document.createElement("div");
  info.className = "creator-info";
  const nombreEl = document.createElement("strong");
  nombreEl.className = "creator-name";
  nombreEl.textContent = nombre;
  const fechaEl = document.createElement("span");
  fechaEl.className = "creator-label";
  fechaEl.textContent = new Date(fecha).toLocaleDateString("es-BO", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  info.append(nombreEl, fechaEl);

  const montoEl = document.createElement("strong");
  montoEl.className = "donor-amount";
  montoEl.textContent = `Bs ${formatMoney(monto)}`;

  li.append(avatar, info, montoEl);
  return li;
}

function formatearFechaLimite(fechaStr) {
  if (!fechaStr) return "";
  const fecha = new Date(fechaStr);
  if (Number.isNaN(fecha.getTime())) return "";
  return `Límite: ${fecha.toLocaleDateString("es-BO", {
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
