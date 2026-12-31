const form = document.getElementById("registerForm");
const inputName = document.getElementById("name");
const errorName = document.getElementById("errorName");
const inputEmail = document.getElementById("email");
const errorEmail = document.getElementById("errorEmail");
const inputPassword = document.getElementById("password");
const errorPassword = document.getElementById("errorPassword");
const inputConfirmPassword = document.getElementById("confirmPassword");
const errorConfirmPassword = document.getElementById("errorConfirmPassword");
const mensajeGlobal = document.getElementById("mensajeGlobal");
const btnSubmit = document.getElementById("btnSubmit");

// Mostrar / ocultar contraseñas
document.querySelectorAll("[data-toggle-password]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const target = document.getElementById(btn.dataset.togglePassword);
    if (!target) return;
    const isPassword = target.type === "password";
    target.type = isPassword ? "text" : "password";
    btn.textContent = isPassword ? "Ocultar" : "Mostrar";
  });
});

// Limpiar errores al escribir
[
  [inputName, errorName],
  [inputEmail, errorEmail],
  [inputPassword, errorPassword],
  [inputConfirmPassword, errorConfirmPassword],
].forEach(([input, err]) => {
  input.addEventListener("input", () => {
    err.textContent = "";
    input.classList.remove("is-invalid");
  });
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  limpiarErrores();

  let hayErrores = false;
  const nombreVal = inputName.value.trim();
  const emailVal = inputEmail.value.trim();
  const passwordVal = inputPassword.value;
  const confirmVal = inputConfirmPassword.value;

  if (nombreVal === "") {
    marcarError(inputName, errorName, "Ingresa tu nombre completo.");
    hayErrores = true;
  }

  if (emailVal === "" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)) {
    marcarError(inputEmail, errorEmail, "Ingresa un correo electrónico válido.");
    hayErrores = true;
  }

  if (passwordVal.length < 6) {
    marcarError(
      inputPassword,
      errorPassword,
      "La contraseña debe tener al menos 6 caracteres."
    );
    hayErrores = true;
  }

  if (confirmVal !== passwordVal) {
    marcarError(
      inputConfirmPassword,
      errorConfirmPassword,
      "Las contraseñas no coinciden."
    );
    hayErrores = true;
  }

  if (hayErrores) return;

  btnSubmit.disabled = true;
  btnSubmit.textContent = "Creando cuenta...";

  try {
    const respuesta = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nombre: nombreVal,
        email: emailVal,
        password: passwordVal,
      }),
    });

    const datos = await respuesta.json();

    if (respuesta.ok) {
      mensajeGlobal.innerHTML = "";
      mensajeGlobal.className = "auth-alert is-visible auth-alert--success";

      const p = document.createElement("p");
      p.textContent = "Registro exitoso. Revisa el correo de verificación para activar tu cuenta.";
      mensajeGlobal.appendChild(p);

      if (datos.emailPreview && datos.emailPreview !== "#") {
        const link = document.createElement("a");
        link.href = datos.emailPreview;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "Abrir correo de activación";
        mensajeGlobal.appendChild(link);
      }

      form.reset();
    } else {
      mostrarErrorGlobal(datos.message || "No se pudo completar el registro.");
    }
  } catch (error) {
    console.error(error);
    mostrarErrorGlobal("No pudimos conectarnos con el servidor. Intenta de nuevo.");
  } finally {
    btnSubmit.disabled = false;
    btnSubmit.textContent = "Registrarse";
  }
});

function marcarError(input, errEl, texto) {
  input.classList.add("is-invalid");
  errEl.textContent = texto;
}

function limpiarErrores() {
  [
    [inputName, errorName],
    [inputEmail, errorEmail],
    [inputPassword, errorPassword],
    [inputConfirmPassword, errorConfirmPassword],
  ].forEach(([input, err]) => {
    input.classList.remove("is-invalid");
    err.textContent = "";
  });
  mensajeGlobal.textContent = "";
  mensajeGlobal.className = "auth-alert";
}

function mostrarErrorGlobal(texto) {
  mensajeGlobal.textContent = texto;
  mensajeGlobal.className = "auth-alert is-visible auth-alert--error";
}
