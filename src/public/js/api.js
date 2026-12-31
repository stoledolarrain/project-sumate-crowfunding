// fetch para los endpoints que requieren sesión. La sesión real es una cookie
// HttpOnly; "usuario" en localStorage solo sirve para mostrar datos en pantalla.
async function apiFetch(url, opciones) {
  const res = await fetch(url, opciones);
  if (res.status === 401) {
    localStorage.removeItem("usuario");
    window.location.href = "login.html";
    throw new Error("La sesión expiró");
  }
  return res;
}
