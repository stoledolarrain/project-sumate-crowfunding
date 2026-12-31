document.addEventListener("DOMContentLoaded", async () => {
  const params = new URLSearchParams(window.location.search);
  const projectId = params.get("id");
  const monto = params.get("monto");

  const usuarioString = localStorage.getItem("usuario");
  if (!usuarioString || !projectId || !monto || parseFloat(monto) <= 0) {
    window.location.href = "projects-lists.html";
    return;
  }

  try {
    JSON.parse(usuarioString);
  } catch {
    localStorage.removeItem("usuario");
    window.location.href = "login.html";
    return;
  }

  const qrStage = document.getElementById("qrStage");
  const qrLoader = document.getElementById("qrLoader");
  const qrImage = document.getElementById("qrImage");
  const montoDisplay = document.getElementById("montoDisplay");
  const projectRef = document.getElementById("projectRef");
  const statusPill = document.getElementById("statusPill");
  const statusText = document.getElementById("statusText");
  const qrError = document.getElementById("qrError");
  const paymentCodeBox = document.getElementById("paymentCodeBox");
  const paymentIdText = document.getElementById("paymentIdText");
  const btnCopyCode = document.getElementById("btnCopyCode");
  const btnVolver = document.getElementById("btnVolver");
  const btnVerProyecto = document.getElementById("btnVerProyecto");
  const instruccionesText = document.getElementById("instruccionesText");

  const detailUrl = `projects-details.html?id=${encodeURIComponent(projectId)}`;
  btnVolver.href = `cobro-cantidad.html?id=${encodeURIComponent(projectId)}`;
  btnVerProyecto.href = detailUrl;
  montoDisplay.textContent = `Bs ${parseFloat(monto).toFixed(2)}`;

  // Cargar nombre del proyecto en paralelo
  fetch(`/api/projects/${encodeURIComponent(projectId)}`)
    .then((r) => (r.ok ? r.json() : null))
    .then((proj) => {
      if (proj && proj.titulo) {
        projectRef.textContent = `Aporte para: ${proj.titulo}`;
      } else {
        projectRef.textContent = "Donación solidaria en Súmate";
      }
    })
    .catch(() => {
      projectRef.textContent = "Donación solidaria en Súmate";
    });

  // Crear intención de pago en backend
  try {
    const res = await apiFetch("/api/pagos/crear", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        proyecto_id: projectId,
        monto: parseFloat(monto),
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.message || "No se pudo generar el código QR.");
    }

    qrImage.onload = () => {
      qrLoader.classList.add("hidden");
      qrImage.classList.remove("hidden");
    };
    qrImage.onerror = () => {
      qrLoader.classList.add("hidden");
      mostrarError(
        "No se pudo cargar la imagen del QR. Verifica que la pasarela de pagos esté activa."
      );
    };
    qrImage.src = data.qr_url;

    // Mostrar código de pago copiable
    paymentIdText.textContent = data.payment_id;
    paymentCodeBox.classList.remove("hidden");
    btnCopyCode.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(data.payment_id);
        btnCopyCode.textContent = "Copiado";
        setTimeout(() => {
          btnCopyCode.textContent = "Copiar";
        }, 2000);
      } catch {
        btnCopyCode.textContent = "Selecciona el texto";
      }
    });

    iniciarSondeo(data.payment_id);
  } catch (error) {
    console.error(error);
    qrLoader.classList.add("hidden");
    mostrarError(error.message || "No se pudo conectar con el servidor de pagos.");
  }

  function iniciarSondeo(paymentId) {
    const MAX_INTENTOS = 200; // ~10 minutos cada 3 segundos
    let intentos = 0;

    const intervalo = setInterval(async () => {
      intentos += 1;
      if (intentos > MAX_INTENTOS) {
        clearInterval(intervalo);
        mostrarError(
          "El tiempo de espera para este QR ha expirado. Genera un nuevo código para continuar."
        );
        return;
      }

      try {
        const res = await apiFetch(
          `/api/pagos/estado/${encodeURIComponent(paymentId)}`
        );

        if (res.status === 404) {
          clearInterval(intervalo);
          mostrarError("La orden de pago expiró o ya no está disponible.");
          return;
        }

        if (!res.ok) return;
        const estadoData = await res.json();

        if (estadoData.estado === "confirmado") {
          clearInterval(intervalo);
          mostrarExito();
        }
      } catch (err) {
        console.error("Error verificando estado:", err);
      }
    }, 3000);
  }

  function mostrarExito() {
    qrStage.innerHTML = "";
    const box = document.createElement("div");
    box.className = "qr-success-box";

    const h2 = document.createElement("h2");
    h2.className = "qr-success-title";
    h2.textContent = "Pago confirmado";

    const p = document.createElement("p");
    p.className = "qr-success-sub";
    p.textContent =
      "Tu aporte fue registrado correctamente y ya suma al progreso de la campaña. Serás redirigido en unos segundos.";

    box.appendChild(h2);
    box.appendChild(p);
    qrStage.appendChild(box);

    statusPill.className = "status-pill status-pill--success";
    statusText.textContent = "Donación acreditada";
    paymentCodeBox.classList.add("hidden");
    instruccionesText.classList.add("hidden");
    btnVolver.classList.add("hidden");
    btnVerProyecto.classList.remove("hidden");

    setTimeout(() => {
      window.location.href = detailUrl;
    }, 3500);
  }

  function mostrarError(mensaje) {
    statusPill.className = "status-pill status-pill--error";
    statusText.textContent = "No disponible";
    qrError.textContent = mensaje;
    qrError.classList.remove("hidden");
  }
});
