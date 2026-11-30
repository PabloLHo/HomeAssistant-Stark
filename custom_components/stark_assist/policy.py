"""Credential-free failure classification and circuit policy, independent of HA."""
from dataclasses import dataclass, asdict
import re
import time

PROFILES = {
    "jarvis": ("Jarvis", "Señor, "),
    "friday": ("Friday", ""),
    "edith": ("Edith", ""),
    "vision": ("Vision", ""),
}

ERRORS = {
    400: ("peticion_invalida", "No he podido procesar esa consulta. Prueba a formularla de otra manera.", 15),
    401: ("credenciales_invalidas", "El servicio de IA no ha aceptado las credenciales. Las órdenes domésticas locales siguen disponibles.", 300),
    403: ("acceso_denegado", "El servicio de IA ha denegado el acceso. Las órdenes domésticas locales siguen disponibles.", 300),
    404: ("modelo_no_disponible", "El modelo de IA configurado no está disponible. Puedes seguir usando las órdenes domésticas locales.", 300),
    408: ("tiempo_agotado", "El servicio de IA ha tardado demasiado en responder. No puedo confirmar que se haya completado la petición.", 30),
    429: ("cuota_limitada", "El servicio de IA ha alcanzado su límite de uso. Las órdenes domésticas locales siguen disponibles.", 120),
    500: ("error_del_motor", "El motor de IA ha tenido un fallo. No puedo confirmar el resultado de la petición.", 45),
    502: ("error_de_conexion", "No he podido comunicarme correctamente con el servicio de IA. Las órdenes domésticas locales siguen disponibles.", 45),
    503: ("motor_saturado", "El servicio de IA está saturado o temporalmente fuera de servicio. Las órdenes domésticas locales siguen disponibles.", 30),
    504: ("tiempo_agotado", "El servicio de IA no ha respondido a tiempo. No puedo confirmar que se haya completado la petición.", 30),
    0: ("sin_conexion", "No he podido conectar con el servicio de IA. Las órdenes domésticas locales siguen disponibles.", 45),
    -1: ("error_del_motor", "No he podido obtener una respuesta de la IA. No puedo confirmar el resultado de la petición.", 30),
}


def classify(error):
    """Walk chained SDK exceptions, keeping HTTP status out of spoken messages."""
    if isinstance(error, int):
        return error if error in ERRORS else 500 if 500 <= error < 600 else -1
    if isinstance(error, (TimeoutError,)):
        return 408
    seen = set()
    current = error
    texts = []
    while current is not None and id(current) not in seen:
        seen.add(id(current))
        if isinstance(current, TimeoutError):
            return 408
        for key in ("code", "status_code", "status"):
            try:
                code = int(getattr(current, key, 0))
            except (TypeError, ValueError):
                continue
            if 400 <= code <= 599:
                return classify(code)
        texts.append(str(current))
        current = getattr(current, "__cause__", None) or getattr(current, "__context__", None)
    text = " ".join(texts).lower()
    match = re.search(r"\b(400|401|403|404|408|429|50[0-9])\b", text)
    if match:
        return classify(int(match[1]))
    for words, code in [(("resource_exhausted", "quota", "rate limit"), 429), (("model not found",), 404), (("permission_denied", "api_key_invalid"), 403), (("unavailable", "overloaded", "high demand"), 503), (("timed out", "timeout", "deadline"), 408), (("connection error", "network", "dns", "socket"), 0)]:
        if any(word in text for word in words):
            return code
    return 0 if isinstance(error, ConnectionError) else -1


def spoken_failure(profile, code, blocked=False):
    prefix = PROFILES.get(profile, PROFILES["jarvis"])[1]
    if code == -2:
        message = "El modo sólo local está activado. Puedes darme órdenes domésticas compatibles o reactivar la IA en el panel."
    elif blocked:
        message = "El servicio de IA sigue temporalmente en modo local. Puedes darme órdenes domésticas compatibles."
    else:
        message = ERRORS.get(code, ERRORS[-1])[1]
    if prefix:
        message = message[0].lower() + message[1:]
    return prefix + message


@dataclass
class EngineState:
    status: str = "sin_comprobar"
    code: int | None = None
    retry_at: float = 0
    checked_at: str | None = None
    last_error_at: str | None = None
    last_error_code: int | None = None
    successes: int = 0
    failures: int = 0
    latency: float | None = None

    def blocked(self, now=None):
        return self.retry_at > (time.time() if now is None else now)

    def fail(self, code, timestamp, now=None):
        self.code = code
        self.last_error_code = code
        self.last_error_at = timestamp
        self.checked_at = timestamp
        self.status, _, seconds = ERRORS.get(code, ERRORS[-1])
        self.retry_at = (time.time() if now is None else now) + seconds
        self.failures += 1

    def succeed(self, latency, timestamp):
        self.status = "operativo"
        self.code = None
        self.retry_at = 0
        self.checked_at = timestamp
        self.latency = round(latency, 3)
        self.successes += 1

    def as_dict(self):
        return asdict(self)
