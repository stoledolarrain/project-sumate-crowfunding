document.addEventListener("DOMContentLoaded", async () => {
  const usuarioString = localStorage.getItem("usuario");
  if (!usuarioString) {
    window.location.href = "login.html";
    return;
  }

  const params = new URLSearchParams(window.location.search);
  const projectId = params.get("id");

  if (!projectId) {
    window.location.href = "projects-lists.html";
    return;
  }

  const btnCancelar = document.getElementById("btnCancelar");
  const form = document.getElementById("formPago");
  const inputMonto = document.getElementById("monto");
  const errorMonto = document.getElementById("errorMonto");
  const globalError = document.getElementById("globalError");
  const btnPay = document.getElementById("btnPay");
  const presetWrap = document.getElementById("presetAmounts");

  btnCancelar.href = `projects-details.html?id=${encodeURIComponent(projectId)}`;

  // Cargar resumen del proyecto
  try {
    const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}`);
    if (!res.ok) throw new Error("Proyecto no encontrado");
    const proyecto = await res.json();

    const img = document.getElementById("summaryImg");
    img.src = proyecto.imagen_url || "img/logos/sumateLogo500x500.png";
    img.alt = proyecto.titulo || "Proyecto";
    img.onerror = () => {
      img.src = "img/logos/sumateLogo500x500.png";
    };

    document.getElementById("summaryTitle").textContent = proyecto.titulo;

    const rec = parseFloat(proyecto.monto_recaudado) || 0;
    const meta = parseFloat(proyecto.meta_financiera) || 0;
    document.getElementById("summaryMeta").textContent = `Recaudado Bs ${formatMoney(
      rec
    )} de Bs ${formatMoney(meta)}`;

    if (
      proyecto.estado_aprobacion !== "publicado" ||
      proyecto.estado_campana === "finalizada" ||
      proyecto.estado_campana === "en_pausa"
    ) {
      globalError.textContent =
        "Esta campaña no está recibiendo donaciones en este momento.";
      globalError.classList.remove("hidden");
      btnPay.disabled = true;
    }
  } catch (error) {
    console.error(error);
    document.getElementById("summaryTitle").textContent = "Campaña seleccionada";
  }

  // Botones de montos sugeridos
  presetWrap.addEventListener("click", (e) => {
    const btn = e.target.closest(".preset-btn");
    if (!btn) return;
    inputMonto.value = btn.dataset.amount;
    errorMonto.textContent = "";
    inputMonto.classList.remove("is-invalid");
    presetWrap
      .querySelectorAll(".preset-btn")
      .forEach((b) => b.classList.toggle("is-selected", b === btn));
  });

  // Limpiar selección de preset si el usuario escribe otro monto
  inputMonto.addEventListener("input", () => {
    errorMonto.textContent = "";
    inputMonto.classList.remove("is-invalid");
    const val = inputMonto.value.trim();
    presetWrap
      .querySelectorAll(".preset-btn")
      .forEach((b) => b.classList.toggle("is-selected", b.dataset.amount === val));
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    errorMonto.textContent = "";
    inputMonto.classList.remove("is-invalid");

    const montoValor = inputMonto.value.trim();
    const montoNum = parseFloat(montoValor);

    if (montoValor === "" || Number.isNaN(montoNum)) {
      errorMonto.textContent = "Ingresa un monto válido para continuar.";
      inputMonto.classList.add("is-invalid");
      return;
    }

    if (montoNum < 1) {
      errorMonto.textContent = "El monto mínimo de aporte es Bs 1.";
      inputMonto.classList.add("is-invalid");
      return;
    }

    window.location.href = `cobro.html?id=${encodeURIComponent(
      projectId
    )}&monto=${encodeURIComponent(montoNum.toFixed(2))}`;
  });
});

function formatMoney(value) {
  return Number(value || 0).toLocaleString("es-BO", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}
