document.addEventListener("DOMContentLoaded", () => {
  configurarBotonesCrear();
  cargarInicio();
});

function configurarBotonesCrear() {
  const usuario = localStorage.getItem("usuario");
  const destino = usuario ? "crear-project.html" : "register.html";
  document.querySelectorAll("[data-cta-crear]").forEach((btn) => {
    btn.setAttribute("href", destino);
  });
}

async function cargarInicio() {
  const featuredContainer = document.getElementById("featuredProjects");
  const spotlightContainer = document.getElementById("heroSpotlight");

  try {
    const res = await fetch("/api/projects");
    if (!res.ok) throw new Error("No se pudieron cargar los proyectos");
    const proyectos = await res.json();

    if (proyectos.length > 0) {
      // Destacar el proyecto con mayor avance o el más reciente
      const ordenados = [...proyectos].sort(
        (a, b) => Number(b.monto_recaudado || 0) - Number(a.monto_recaudado || 0)
      );
      renderSpotlight(spotlightContainer, ordenados[0]);
      renderDestacados(featuredContainer, proyectos.slice(0, 3));
    } else {
      renderSpotlightFallback(spotlightContainer);
      renderEmptyFeatured(featuredContainer);
    }
  } catch (error) {
    console.error("Error cargando inicio:", error);
    renderSpotlightFallback(spotlightContainer);
    renderEmptyFeatured(featuredContainer, true);
  }
}

function renderSpotlight(container, proyecto) {
  if (!container) return;
  container.innerHTML = "";

  const recaudado = parseFloat(proyecto.monto_recaudado) || 0;
  const meta = parseFloat(proyecto.meta_financiera) || 0;
  const pct = meta > 0 ? Math.round((recaudado / meta) * 100) : 0;
  const barWidth = Math.min(pct, 100);

  const media = document.createElement("div");
  media.className = "spotlight-media";

  const img = document.createElement("img");
  img.src = proyecto.imagen_url || "img/logos/sumateLogo500x500.png";
  img.alt = proyecto.titulo || "Campaña destacada";
  img.onerror = () => {
    img.src = "img/logos/sumateLogo500x500.png";
    media.classList.add("spotlight-media--logo");
  };

  const pill = document.createElement("span");
  pill.className = "spotlight-pill";
  pill.textContent = "Campaña destacada";

  media.appendChild(img);
  media.appendChild(pill);

  const body = document.createElement("div");
  body.className = "spotlight-body";

  const metaRow = document.createElement("div");
  metaRow.className = "spotlight-meta";

  const catSpan = document.createElement("span");
  catSpan.className = "spotlight-category";
  catSpan.textContent = proyecto.categoria || "Causa solidaria";

  const authorSpan = document.createElement("span");
  authorSpan.textContent = `Por ${proyecto.autor || "Comunidad Súmate"}`;

  metaRow.appendChild(catSpan);
  metaRow.appendChild(authorSpan);

  const title = document.createElement("h2");
  title.className = "spotlight-title";
  title.textContent = proyecto.titulo;

  const desc = document.createElement("p");
  desc.className = "spotlight-desc";
  desc.textContent = proyecto.descripcion || "Conoce esta historia y apoya su meta.";

  const track = document.createElement("div");
  track.className = "progress-track";
  const fill = document.createElement("div");
  fill.className = "progress-fill";
  fill.style.width = `${barWidth}%`;
  track.appendChild(fill);

  const stats = document.createElement("div");
  stats.className = "progress-stats";

  const leftStat = document.createElement("div");
  const raisedSpan = document.createElement("span");
  raisedSpan.className = "progress-raised";
  raisedSpan.textContent = `Bs ${formatMoney(recaudado)} `;
  const goalSpan = document.createElement("span");
  goalSpan.className = "progress-goal";
  goalSpan.textContent = `de Bs ${formatMoney(meta)}`;
  leftStat.appendChild(raisedSpan);
  leftStat.appendChild(goalSpan);

  const pctSpan = document.createElement("span");
  pctSpan.className = "progress-pct";
  pctSpan.textContent = `${pct}%`;

  stats.appendChild(leftStat);
  stats.appendChild(pctSpan);

  const cta = document.createElement("a");
  cta.className = "spotlight-cta";
  cta.href = `projects-details.html?id=${encodeURIComponent(proyecto.id)}`;
  cta.textContent = "Ver campaña y donar";

  body.appendChild(metaRow);
  body.appendChild(title);
  body.appendChild(desc);
  body.appendChild(track);
  body.appendChild(stats);
  body.appendChild(cta);

  container.appendChild(media);
  container.appendChild(body);
}

function renderSpotlightFallback(container) {
  if (!container) return;
  container.innerHTML = "";

  const media = document.createElement("div");
  media.className = "spotlight-media spotlight-media--logo";
  const img = document.createElement("img");
  img.src = "img/logos/sumateLogo500x500.png";
  img.alt = "Logo Súmate";
  media.appendChild(img);

  const body = document.createElement("div");
  body.className = "spotlight-body";

  const title = document.createElement("h2");
  title.className = "spotlight-title";
  title.textContent = "Tu aporte impulsa cambios reales";

  const desc = document.createElement("p");
  desc.className = "spotlight-desc";
  desc.textContent =
    "Explora las campañas activas o publica tu propia iniciativa para recibir apoyo con pagos QR.";

  const cta = document.createElement("a");
  cta.className = "spotlight-cta";
  cta.href = "projects-lists.html";
  cta.textContent = "Explorar proyectos";

  body.appendChild(title);
  body.appendChild(desc);
  body.appendChild(cta);

  container.appendChild(media);
  container.appendChild(body);
}

function renderDestacados(container, lista) {
  if (!container) return;
  container.innerHTML = "";

  lista.forEach((proyecto) => {
    const recaudado = parseFloat(proyecto.monto_recaudado) || 0;
    const meta = parseFloat(proyecto.meta_financiera) || 0;
    const pct = meta > 0 ? Math.round((recaudado / meta) * 100) : 0;
    const barWidth = Math.min(pct, 100);

    const card = document.createElement("article");
    card.className = "campaign-card";

    const media = document.createElement("div");
    media.className = "campaign-media";

    const img = document.createElement("img");
    img.src = proyecto.imagen_url || "img/logos/sumateLogo500x500.png";
    img.alt = proyecto.titulo || "Proyecto";
    img.loading = "lazy";
    img.onerror = () => {
      img.src = "img/logos/sumateLogo500x500.png";
    };

    const badge = document.createElement("span");
    badge.className = "campaign-badge";
    badge.textContent = proyecto.categoria || "Proyecto";

    media.appendChild(img);
    media.appendChild(badge);

    const body = document.createElement("div");
    body.className = "campaign-body";

    const author = document.createElement("span");
    author.className = "campaign-author";
    author.textContent = `Por ${proyecto.autor || "Creador verificado"}`;

    const title = document.createElement("h3");
    title.className = "campaign-title";
    title.textContent = proyecto.titulo;

    const desc = document.createElement("p");
    desc.className = "campaign-desc";
    desc.textContent = proyecto.descripcion || "Sin descripción disponible.";

    const footer = document.createElement("div");
    footer.className = "campaign-footer";

    const track = document.createElement("div");
    track.className = "progress-track";
    const fill = document.createElement("div");
    fill.className = "progress-fill";
    fill.style.width = `${barWidth}%`;
    track.appendChild(fill);

    const stats = document.createElement("div");
    stats.className = "progress-stats";

    const leftStat = document.createElement("div");
    const raised = document.createElement("span");
    raised.className = "progress-raised";
    raised.textContent = `Bs ${formatMoney(recaudado)} `;
    const goal = document.createElement("span");
    goal.className = "progress-goal";
    goal.textContent = `/ Bs ${formatMoney(meta)}`;
    leftStat.appendChild(raised);
    leftStat.appendChild(goal);

    const pctEl = document.createElement("span");
    pctEl.className = "progress-pct";
    pctEl.textContent = `${pct}%`;

    stats.appendChild(leftStat);
    stats.appendChild(pctEl);

    const btn = document.createElement("a");
    btn.className = "campaign-btn";
    btn.href = `projects-details.html?id=${encodeURIComponent(proyecto.id)}`;
    btn.textContent = "Ver detalles y donar";

    footer.appendChild(track);
    footer.appendChild(stats);
    footer.appendChild(btn);

    body.appendChild(author);
    body.appendChild(title);
    body.appendChild(desc);
    body.appendChild(footer);

    card.appendChild(media);
    card.appendChild(body);
    container.appendChild(card);
  });
}

function renderEmptyFeatured(container, isError = false) {
  if (!container) return;
  container.innerHTML = "";
  const div = document.createElement("div");
  div.className = "featured-empty";
  div.textContent = isError
    ? "No pudimos cargar las campañas en este momento. Intenta recargar la página."
    : "Aún no hay campañas publicadas. ¡Sé el primero en crear una!";
  container.appendChild(div);
}

function formatMoney(value) {
  return Number(value || 0).toLocaleString("es-BO", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}
