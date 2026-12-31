let html5QrcodeScanner = null;

document.addEventListener("DOMContentLoaded", () => {
  const btnScan = document.getElementById("btn-scan");
  const btnStopScan = document.getElementById("btn-stop-scan");
  const manualForm = document.getElementById("manualForm");
  const manualInput = document.getElementById("manualId");

  btnScan.addEventListener("click", startScanner);
  btnStopScan.addEventListener("click", stopScanner);

  manualForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const id = manualInput.value.trim();
    if (!id) {
      showAlert("Ingresa un código de pago válido.", "error");
      return;
    }
    loadPayment(id);
  });

  // Si viene ?id=... en la URL, cargarlo directamente
  const params = new URLSearchParams(window.location.search);
  const urlId = params.get("id");
  if (urlId) {
    manualInput.value = urlId;
    loadPayment(urlId);
  }
});

async function loadPayment(id) {
  hideAlert();
  const paymentInfo = document.getElementById("paymentInfo");
  paymentInfo.classList.add("hidden");

  try {
    const response = await fetch(`/payments/${encodeURIComponent(id)}`);
    if (!response.ok) {
      showAlert("No encontramos ningún pago con ese código.", "error");
      return;
    }

    const data = await response.json();
    renderPaymentInfo(data);
  } catch (error) {
    console.error(error);
    showAlert("Error de conexión con la pasarela de pagos.", "error");
  }
}

function renderPaymentInfo(data) {
  const paymentInfo = document.getElementById("paymentInfo");
  paymentInfo.innerHTML = "";

  const heading = document.createElement("h2");
  heading.className = "payment-info-title";
  heading.textContent = "Detalle de la orden";

  const list = document.createElement("div");
  list.className = "payment-detail-list";

  list.appendChild(createDetailRow("Código", data.id));
  list.appendChild(
    createDetailRow(
      "Monto",
      `Bs ${Number(data.monto || 0).toFixed(2)}`,
      "detail-amount"
    )
  );
  list.appendChild(
    createDetailRow(
      "Estado",
      data.estado === "CONFIRMED" ? "Confirmado" : "Pendiente",
      data.estado === "CONFIRMED" ? "ok" : "pending"
    )
  );
  list.appendChild(
    createDetailRow("Registro", new Date(data.fechaRegistro).toLocaleString("es-BO"))
  );

  if (data.fechaPago) {
    list.appendChild(
      createDetailRow("Fecha de pago", new Date(data.fechaPago).toLocaleString("es-BO"))
    );
  }

  paymentInfo.appendChild(heading);
  paymentInfo.appendChild(list);

  if (data.estado !== "CONFIRMED") {
    const btnConfirm = document.createElement("button");
    btnConfirm.type = "button";
    btnConfirm.className = "btn btn-success";
    btnConfirm.textContent = "Confirmar pago";
    btnConfirm.addEventListener("click", () => confirmPayment(data.id, btnConfirm));
    paymentInfo.appendChild(btnConfirm);
  } else {
    const btnReset = document.createElement("button");
    btnReset.type = "button";
    btnReset.className = "btn btn-secondary";
    btnReset.textContent = "Consultar otro pago";
    btnReset.addEventListener("click", resetView);
    paymentInfo.appendChild(btnReset);
  }

  paymentInfo.classList.remove("hidden");
}

function createDetailRow(label, value, extraClass = "") {
  const row = document.createElement("div");
  row.className = "payment-detail-row";

  const key = document.createElement("span");
  key.className = "detail-key";
  key.textContent = label;

  const val = document.createElement("span");
  val.className = `detail-val ${extraClass}`.trim();
  val.textContent = value;

  row.appendChild(key);
  row.appendChild(val);
  return row;
}

async function confirmPayment(id, btnEl) {
  hideAlert();
  btnEl.disabled = true;
  btnEl.textContent = "Confirmando pago...";

  try {
    const response = await fetch(`/payments/${encodeURIComponent(id)}/confirm`, {
      method: "POST",
    });

    const data = await response.json();

    if (!response.ok) {
      showAlert(data.error || "No se pudo confirmar el pago.", "error");
      btnEl.disabled = false;
      btnEl.textContent = "Confirmar pago";
      return;
    }

    showAlert("Pago confirmado correctamente.", "success");
    renderPaymentInfo(data);
  } catch (error) {
    console.error(error);
    showAlert("Error de conexión al confirmar el pago.", "error");
    btnEl.disabled = false;
    btnEl.textContent = "Confirmar pago";
  }
}

function startScanner() {
  hideAlert();
  const btnScan = document.getElementById("btn-scan");
  const btnStop = document.getElementById("btn-stop-scan");
  const scannerBox = document.getElementById("scannerContainer");

  btnScan.classList.add("hidden");
  btnStop.classList.remove("hidden");
  scannerBox.classList.remove("hidden");

  html5QrcodeScanner = new Html5QrcodeScanner(
    "reader",
    {
      fps: 10,
      qrbox: { width: 230, height: 230 },
      rememberLastUsedCamera: true,
      aspectRatio: 1,
      supportedScanTypes: [Html5QrcodeScanType.SCAN_TYPE_CAMERA],
    },
    false
  );

  html5QrcodeScanner.render(
    (decodedText) => {
      const code = (decodedText || "").trim();
      stopScanner().then(() => {
        document.getElementById("manualId").value = code;
        loadPayment(code);
      });
    },
    () => {
      // Errores continuos de frame sin QR: ignorar
    }
  );
}

async function stopScanner() {
  const btnScan = document.getElementById("btn-scan");
  const btnStop = document.getElementById("btn-stop-scan");
  const scannerBox = document.getElementById("scannerContainer");

  if (html5QrcodeScanner) {
    try {
      await html5QrcodeScanner.clear();
    } catch {
      // Ignorar si ya estaba detenido
    }
    html5QrcodeScanner = null;
  }

  scannerBox.classList.add("hidden");
  btnStop.classList.add("hidden");
  btnScan.classList.remove("hidden");
}

function resetView() {
  hideAlert();
  document.getElementById("manualId").value = "";
  document.getElementById("paymentInfo").classList.add("hidden");
}

function showAlert(message, type) {
  const alertEl = document.getElementById("walletAlert");
  alertEl.textContent = message;
  alertEl.className = `wallet-alert wallet-alert--${type}`;
}

function hideAlert() {
  const alertEl = document.getElementById("walletAlert");
  alertEl.textContent = "";
  alertEl.className = "wallet-alert hidden";
}
