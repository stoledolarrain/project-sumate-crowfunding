document.addEventListener("DOMContentLoaded", () => {
  initNavbar();
});

function initNavbar() {
  const navToggle = document.getElementById("navToggle");
  const navMenu = document.getElementById("navMenu");
  const navLinks = document.getElementById("navLinks");
  const navActions = document.getElementById("navActions");

  if (!navLinks || !navActions) return;

  const usuario = getStoredUser();
  const currentPage = window.location.pathname.split("/").pop() || "index.html";

  // Construir enlaces de navegación
  const links = [
    { href: "index.html", label: "Inicio" },
    { href: "projects-lists.html", label: "Explorar Proyectos" },
  ];

  if (usuario) {
    links.push({ href: "my-projects.html", label: "Mis Proyectos" });
    links.push({ href: "mis-donaciones.html", label: "Mis Donaciones" });
    links.push({ href: "favoritos.html", label: "Favoritos" });
    if (usuario.rol === "admin") {
      links.push({ href: "admin-dashboard.html", label: "Panel Admin" });
    }
  } else {
    links.push({ href: "index.html#como-funciona", label: "Cómo Funciona" });
    links.push({ href: "index.html#categorias", label: "Categorías" });
  }

  navLinks.innerHTML = "";
  links.forEach((item) => {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.href = item.href;
    a.textContent = item.label;

    const itemFile = item.href.split("#")[0];
    if (!item.href.includes("#") && currentPage === itemFile) {
      a.classList.add("nav-active");
    }

    a.addEventListener("click", () => {
      closeMobileMenu(navToggle, navMenu);
    });

    li.appendChild(a);
    navLinks.appendChild(li);
  });

  // Construir acciones derechas (login/registro o usuario logueado)
  navActions.innerHTML = "";
  if (usuario) {
    const chip = document.createElement("div");
    chip.className = "user-chip";

    const avatar = document.createElement("span");
    avatar.className = "user-avatar";
    const inicial = (usuario.nombre || "U").trim().charAt(0).toUpperCase();
    avatar.textContent = inicial;

    const nameSpan = document.createElement("span");
    const primerNombre = (usuario.nombre || "Usuario").trim().split(" ")[0];
    nameSpan.textContent = primerNombre;

    chip.appendChild(avatar);
    chip.appendChild(nameSpan);

    const logoutBtn = document.createElement("button");
    logoutBtn.type = "button";
    logoutBtn.className = "btn-nav-logout";
    logoutBtn.textContent = "Salir";
    logoutBtn.addEventListener("click", async () => {
      try {
        await fetch("/api/auth/logout", { method: "POST" });
      } catch (error) {
        console.error(error);
      }
      localStorage.removeItem("usuario");
      window.location.href = "login.html";
    });

    navActions.appendChild(chip);
    navActions.appendChild(logoutBtn);
  } else {
    const loginLink = document.createElement("a");
    loginLink.href = "login.html";
    loginLink.className = "btn-nav-ghost";
    loginLink.textContent = "Iniciar Sesión";

    const registerLink = document.createElement("a");
    registerLink.href = "register.html";
    registerLink.className = "btn-nav-primary";
    registerLink.textContent = "Registrarse";

    navActions.appendChild(loginLink);
    navActions.appendChild(registerLink);
  }

  // Menú móvil
  if (navToggle && navMenu) {
    navToggle.addEventListener("click", (e) => {
      e.stopPropagation();
      const isOpen = navMenu.classList.toggle("is-open");
      navToggle.classList.toggle("is-open", isOpen);
      navToggle.setAttribute("aria-expanded", String(isOpen));
    });

    document.addEventListener("click", (e) => {
      if (
        navMenu.classList.contains("is-open") &&
        !navMenu.contains(e.target) &&
        !navToggle.contains(e.target)
      ) {
        closeMobileMenu(navToggle, navMenu);
      }
    });
  }
}

function closeMobileMenu(navToggle, navMenu) {
  if (!navToggle || !navMenu) return;
  navMenu.classList.remove("is-open");
  navToggle.classList.remove("is-open");
  navToggle.setAttribute("aria-expanded", "false");
}

function getStoredUser() {
  try {
    const raw = localStorage.getItem("usuario");
    return raw ? JSON.parse(raw) : null;
  } catch {
    localStorage.removeItem("usuario");
    return null;
  }
}
