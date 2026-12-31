document.addEventListener("DOMContentLoaded", async () => {
  if (!localStorage.getItem("usuario")) {
    window.location.href = "login.html";
    return;
  }

  const resumen = document.getElementById("donationsSummary");
  const lista = document.getElementById("donationsList");

  try {
    const res = await apiFetch("/api/donaciones/mias");
    if (!res.ok) throw new Error("Error al consultar donaciones");
    const donaciones = await res.json();

    if (donaciones.length === 0) {
      resumen.textContent = "0 donaciones realizadas";
      lista.replaceWith(crearEstadoVacio());
      return;
    }

    const total = donaciones.reduce((suma, d) => suma + Number(d.monto), 0);
    const cantidad =
      donaciones.length === 1 ? "1 donación" : `${donaciones.length} donaciones`;
    resumen.textContent = `${cantidad} por un total de Bs ${formatMoney(total)}`;
    donaciones.forEach((d) => lista.appendChild(crearFilaDonacion(d)));
  } catch (error) {
    console.error(error);
    resumen.textContent =
      "No pudimos cargar tus donaciones. Intenta recargar la página.";
  }
});

function crearFilaDonacion(d) {
  const li = document.createElement("li");
  li.className = "donation-row";

  const img = document.createElement("img");
  img.src = d.imagen_url || "img/logos/sumateLogo500x500.png";
  img.alt = "";
  img.loading = "lazy";
  img.onerror = () => {
    img.onerror = null;
    img.src = "img/logos/sumateLogo500x500.png";
  };

  const info = document.createElement("div");
  info.className = "donation-info";

  const titulo = document.createElement("a");
  titulo.className = "donation-title";
  titulo.href = `projects-details.html?id=${encodeURIComponent(d.proyecto_id)}`;
  titulo.textContent = d.titulo;

  const meta = document.createElement("p");
  meta.className = "donation-meta";
  const fecha = new Date(d.fecha).toLocaleString("es-BO", {
    dateStyle: "medium",
    timeStyle: "short",
  });
  meta.textContent = [
    fecha,
    d.categoria,
    d.estado_campana === "finalizada" ? "Campaña finalizada" : null,
  ]
    .filter(Boolean)
    .join(" · ");

  info.append(titulo, meta);

  if (d.pago_id) {
    const codigo = document.createElement("p");
    codigo.className = "donation-code";
    codigo.textContent = `Código de pago: ${d.pago_id}`;
    info.appendChild(codigo);
  }

  const monto = document.createElement("strong");
  monto.className = "donation-amount";
  monto.textContent = `Bs ${formatMoney(d.monto)}`;

  li.append(img, info, monto);
  return li;
}

function crearEstadoVacio() {
  const box = document.createElement("div");
  box.className = "empty-favorites";

  const h3 = document.createElement("h3");
  h3.textContent = "Todavía no hiciste donaciones";
  const p = document.createElement("p");
  p.textContent = "Explora las campañas disponibles y apoya la que más te inspire.";
  const cta = document.createElement("a");
  cta.href = "projects-lists.html";
  cta.className = "btn-empty-cta";
  cta.textContent = "Explorar Proyectos";

  box.append(h3, p, cta);
  return box;
}

function formatMoney(value) {
  return Number(value || 0).toLocaleString("es-BO", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}
