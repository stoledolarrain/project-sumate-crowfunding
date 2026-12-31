// Error con código HTTP; el manejador global lo convierte en { message }.
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

module.exports = HttpError;
