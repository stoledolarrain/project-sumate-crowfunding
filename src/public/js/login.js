const form = document.getElementById("formLogin");
const inputEmail = document.getElementById("email");
const inputPassword = document.getElementById("password");
const mensajeGlobal = document.getElementById("mensajeGlobal");
const errorEmail = document.getElementById("errorEmail");
const errorPassword = document.getElementById("errorPassword");
const btnSubmit = document.getElementById("btnSubmit");

// Mostrar / ocultar contraseña
document.querySelectorAll("[data-toggle-password]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const target = document.getElementById(btn.dataset.togglePassword);
    if (!target) return;
    const isPassword = target.type === "password";
    target.type = isPassword ? "text" : "password";
    btn.textContent = isPassword ? "Ocultar" : "Mostrar";
  });
});

// Limpiar error del campo mientras el usuario escribe
inputEmail.addEventListener("input", () => {
  errorEmail.textContent = "";
  inputEmail.classList.remove("is-invalid");
});

inputPassword.addEventListener("input", () => {
  errorPassword.textContent = "";
  inputPassword.classList.remove("is-invalid");
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();

  errorEmail.textContent = "";
  errorPassword.textContent = "";
  inputEmail.classList.remove("is-invalid");
  inputPassword.classList.remove("is-invalid");
  ocultarAlerta();

  let hayErrores = false;
  const emailVal = inputEmail.value.trim();
  const passwordVal = inputPassword.value;

  if (emailVal === "") {
    errorEmail.textContent = "Ingresa tu correo electrónico.";
    inputEmail.classList.add("is-invalid");
    hayErrores = true;
  }

  if (passwordVal.trim() === "") {
    errorPassword.textContent = "Ingresa tu contraseña.";
    inputPassword.classList.add("is-invalid");
    hayErrores = true;
  }

  if (hayErrores) return;

  btnSubmit.disabled = true;
  btnSubmit.textContent = "Ingresando...";

  try {
    const respuesta = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: emailVal,
        password: passwordVal,
      }),
    });

    const datos = await respuesta.json();

    if (respuesta.ok) {
      localStorage.setItem("usuario", JSON.stringify(datos.usuario));

      if (datos.usuario.rol === "admin") {
        window.location.href = "admin-dashboard.html";
      } else {
        window.location.href = "projects-lists.html";
      }
      return;
    }

    mostrarAlerta(datos.message || "Correo o contraseña incorrectos.", "error");
  } catch (error) {
    console.error(error);
    mostrarAlerta("No pudimos conectarnos con el servidor. Intenta de nuevo.", "error");
  } finally {
    btnSubmit.disabled = false;
    btnSubmit.textContent = "Ingresar";
  }
});

function mostrarAlerta(texto, tipo) {
  mensajeGlobal.textContent = texto;
  mensajeGlobal.className = `auth-alert is-visible auth-alert--${tipo}`;
}

function ocultarAlerta() {
  mensajeGlobal.textContent = "";
  mensajeGlobal.className = "auth-alert";
}
