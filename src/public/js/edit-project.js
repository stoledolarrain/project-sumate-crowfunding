document.addEventListener("DOMContentLoaded", async () => {
  const usuarioRaw = localStorage.getItem("usuario");
  if (!usuarioRaw) {
    window.location.href = "login.html";
    return;
  }

  const params = new URLSearchParams(window.location.search);
  const projectId = params.get("id");
  if (!projectId) {
    window.location.href = "my-projects.html";
    return;
  }

  const form = document.getElementById("formEditarProyecto");
  const inputTitulo = document.getElementById("titulo");
  const inputCategoria = document.getElementById("categoria_id");
  const inputMeta = document.getElementById("meta");
  const inputFecha = document.getElementById("fecha_limite");
  const inputDesc = document.getElementById("descripcion");
  const charCounter = document.getElementById("charCounter");
  const btnSubmit = document.getElementById("btnSubmit");
  const formAlert = document.getElementById("formAlert");

  inputDesc.addEventListener("input", () => {
    charCounter.textContent = `${inputDesc.value.length} caracteres`;
    limpiarError(inputDesc, "errorDescripcion");
  });
  inputTitulo.addEventListener("input", () => limpiarError(inputTitulo, "errorTitulo"));
  inputMeta.addEventListener("input", () => limpiarError(inputMeta, "errorMeta"));
  inputFecha.addEventListener("input", () => limpiarError(inputFecha, "errorFecha"));

  inicializarPrevisualizacion();

  // Cargar datos actuales del proyecto
  try {
    const res = await apiFetch(`/api/projects/${encodeURIComponent(projectId)}`);
    if (!res.ok) throw new Error("Proyecto no encontrado");
    const proyecto = await res.json();

    inputTitulo.value = proyecto.titulo || "";
    inputCategoria.value = String(proyecto.categoria_id || "2");
    inputMeta.value = proyecto.meta_financiera || "";
    if (proyecto.fecha_limite) {
      inputFecha.value = proyecto.fecha_limite.split("T")[0];
    }
    inputDesc.value = proyecto.descripcion || "";
    charCounter.textContent = `${inputDesc.value.length} caracteres`;

    // Mostrar observación si existe
    if (proyecto.estado_aprobacion === "observado" && proyecto.observaciones_admin) {
      document.getElementById("obsBannerText").textContent =
        proyecto.observaciones_admin;
      document.getElementById("obsBanner").classList.remove("hidden");
    }

    // Mostrar fotos actuales en cada slot
    mostrarFotoExistente("imagen1", proyecto.imagen_url);
    mostrarFotoExistente("imagen2", proyecto.imagen2_url);
    mostrarFotoExistente("imagen3", proyecto.imagen3_url);
    mostrarFotoExistente("imagen4", proyecto.imagen4_url);
  } catch (error) {
    console.error(error);
    mostrarAlerta("No pudimos cargar los datos del proyecto.", "error");
  }

  // Enviar actualización (incluye categoría y fotos opcionales)
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    ocultarAlerta();

    if (!validarFormulario()) return;

    const formData = new FormData(form);

    btnSubmit.disabled = true;
    btnSubmit.textContent = "Guardando cambios...";

    try {
      const res = await apiFetch(`/api/projects/${encodeURIComponent(projectId)}`, {
        method: "PUT",
        body: formData,
      });

      const data = await res.json();

      if (res.ok) {
        window.location.href = "my-projects.html";
        return;
      }

      mostrarAlerta(data.message || "No se pudieron guardar los cambios.", "error");
    } catch (error) {
      console.error(error);
      mostrarAlerta("Error de conexión al guardar los cambios.", "error");
    } finally {
      btnSubmit.disabled = false;
      btnSubmit.textContent = "Guardar cambios y enviar a revisión";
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

    return valido;
  }

  function mostrarFotoExistente(slotName, url) {
    if (!url) return;
    const slot = document.querySelector(`[data-slot="${slotName}"]`);
    if (!slot) return;
    const previewBox = slot.querySelector(".photo-preview-box");
    const chooseLabel = slot.querySelector(".btn-choose-photo");

    previewBox.innerHTML = "";
    const img = document.createElement("img");
    img.src = url;
    img.alt = "Foto actual";
    img.onerror = () => {
      previewBox.innerHTML = "";
      const span = document.createElement("span");
      span.className = "photo-placeholder";
      span.textContent = "Sin imagen";
      previewBox.appendChild(span);
    };
    previewBox.appendChild(img);
    slot.classList.add("has-image");
    if (chooseLabel) chooseLabel.textContent = "Cambiar foto";
  }

  function inicializarPrevisualizacion() {
    document.querySelectorAll(".photo-slot").forEach((slot) => {
      const fileInput = slot.querySelector(".photo-file-input");
      const previewBox = slot.querySelector(".photo-preview-box");
      const chooseLabel = slot.querySelector(".btn-choose-photo");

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

        const reader = new FileReader();
        reader.onload = (ev) => {
          previewBox.innerHTML = "";
          const img = document.createElement("img");
          img.src = ev.target.result;
          img.alt = "Nueva vista previa";
          previewBox.appendChild(img);
          slot.classList.add("has-image");
          if (chooseLabel) chooseLabel.textContent = "Cambiar foto";
        };
        reader.readAsDataURL(file);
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
