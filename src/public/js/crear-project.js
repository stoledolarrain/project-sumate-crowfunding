document.addEventListener("DOMContentLoaded", () => {
  const usuarioRaw = localStorage.getItem("usuario");
  if (!usuarioRaw) {
    window.location.href = "login.html";
    return;
  }

  try {
    JSON.parse(usuarioRaw);
  } catch {
    localStorage.removeItem("usuario");
    window.location.href = "login.html";
    return;
  }

  const form = document.getElementById("formCrearProyecto");
  const inputTitulo = document.getElementById("titulo");
  const inputMeta = document.getElementById("meta");
  const inputFecha = document.getElementById("fecha_limite");
  const inputDesc = document.getElementById("descripcion");
  const charCounter = document.getElementById("charCounter");
  const btnSubmit = document.getElementById("btnSubmit");
  const formAlert = document.getElementById("formAlert");

  // Fecha mínima: hoy
  const hoy = new Date().toISOString().split("T")[0];
  inputFecha.min = hoy;

  // Contador de caracteres
  inputDesc.addEventListener("input", () => {
    charCounter.textContent = `${inputDesc.value.length} caracteres`;
    limpiarError(inputDesc, "errorDescripcion");
  });

  inputTitulo.addEventListener("input", () => limpiarError(inputTitulo, "errorTitulo"));
  inputMeta.addEventListener("input", () => limpiarError(inputMeta, "errorMeta"));
  inputFecha.addEventListener("input", () => limpiarError(inputFecha, "errorFecha"));

  // Configurar vista previa de fotos
  inicializarSlotsFotos();

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    ocultarAlerta();

    if (!validarFormulario()) return;

    const formData = new FormData(form);

    btnSubmit.disabled = true;
    btnSubmit.textContent = "Guardando proyecto...";

    try {
      const response = await apiFetch("/api/projects", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (response.ok) {
        window.location.href = "my-projects.html";
        return;
      }

      mostrarAlerta(data.message || "No se pudo guardar el proyecto.", "error");
    } catch (error) {
      console.error(error);
      mostrarAlerta("Error de conexión con el servidor. Intenta de nuevo.", "error");
    } finally {
      btnSubmit.disabled = false;
      btnSubmit.textContent = "Guardar proyecto";
    }
  });

  function validarFormulario() {
    let valido = true;

    if (inputTitulo.value.trim().length < 4) {
      marcarError(inputTitulo, "errorTitulo", "Escribe un título de al menos 4 caracteres.");
      valido = false;
    }

    const metaNum = parseFloat(inputMeta.value);
    if (Number.isNaN(metaNum) || metaNum <= 0) {
      marcarError(inputMeta, "errorMeta", "Ingresa una meta mayor a Bs 0.");
      valido = false;
    }

    if (!inputFecha.value) {
      marcarError(inputFecha, "errorFecha", "Selecciona una fecha límite.");
      valido = false;
    }

    if (inputDesc.value.trim().length < 20) {
      marcarError(
        inputDesc,
        "errorDescripcion",
        "Describe tu campaña con al menos 20 caracteres."
      );
      valido = false;
    }

    const fotoPortada = document.getElementById("foto1");
    const errorFotos = document.getElementById("errorFotos");
    if (!fotoPortada.files || fotoPortada.files.length === 0) {
      errorFotos.textContent = "Debes subir al menos la foto de portada (Foto 1).";
      valido = false;
    } else {
      errorFotos.textContent = "";
    }

    return valido;
  }

  function inicializarSlotsFotos() {
    document.querySelectorAll(".photo-slot").forEach((slot) => {
      const fileInput = slot.querySelector(".photo-file-input");
      const previewBox = slot.querySelector(".photo-preview-box");
      const chooseLabel = slot.querySelector(".btn-choose-photo");
      const clearBtn = slot.querySelector(".btn-clear-photo");

      fileInput.addEventListener("change", () => {
        const file = fileInput.files && fileInput.files[0];
        if (!file) return;

        if (!file.type.startsWith("image/")) {
          mostrarAlerta("Solo se permiten archivos de imagen (JPG, PNG).", "error");
          fileInput.value = "";
          return;
        }

        if (file.size > 5 * 1024 * 1024) {
          mostrarAlerta("Cada imagen debe pesar máximo 5 MB.", "error");
          fileInput.value = "";
          return;
        }

        document.getElementById("errorFotos").textContent = "";
        const reader = new FileReader();
        reader.onload = (ev) => {
          previewBox.innerHTML = "";
          const img = document.createElement("img");
          img.src = ev.target.result;
          img.alt = "Vista previa";
          previewBox.appendChild(img);
          slot.classList.add("has-image");
          chooseLabel.textContent = "Cambiar foto";
          clearBtn.classList.remove("hidden");
        };
        reader.readAsDataURL(file);
      });

      clearBtn.addEventListener("click", () => {
        fileInput.value = "";
        previewBox.innerHTML = "";
        const span = document.createElement("span");
        span.className = "photo-placeholder";
        span.textContent = "Sin imagen seleccionada";
        previewBox.appendChild(span);
        slot.classList.remove("has-image");
        chooseLabel.textContent = "Seleccionar foto";
        clearBtn.classList.add("hidden");
      });
    });
  }

  function marcarError(input, errId, msg) {
    input.classList.add("is-invalid");
    const err = document.getElementById(errId);
    if (err) err.textContent = msg;
  }

  function limpiarError(input, errId) {
    input.classList.remove("is-invalid");
    const err = document.getElementById(errId);
    if (err) err.textContent = "";
  }

  function mostrarAlerta(texto, tipo) {
    formAlert.textContent = texto;
    formAlert.className = `form-alert is-visible form-alert--${tipo}`;
  }

  function ocultarAlerta() {
    formAlert.textContent = "";
    formAlert.className = "form-alert";
  }
});
