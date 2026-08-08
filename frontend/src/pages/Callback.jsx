import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { GATEWAY } from "../api";

export default function Callback() {
  const navigate = useNavigate();
  const called = useRef(false); // evita que useEffect corra dos veces en dev

  useEffect(() => {
    if (called.current) return;
    called.current = true;

    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    const error = params.get("error");

    if (error || !code) {
      navigate("/?error=spotify_denied");
      return;
    }

    fetch(`${GATEWAY}/auth/callback`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    })
      .then((res) => {
        if (!res.ok) throw new Error("Error en autenticación");
        return res.json();
      })
      .then((data) => {
        localStorage.setItem("token", data.access_token);
        localStorage.setItem("user", JSON.stringify(data.user));

        // Sincronizar liked songs de Spotify → nuestra BD, en SEGUNDO PLANO.
        // No la esperamos (nada de await): importar toda la biblioteca puede tardar
        // varios segundos y no debe bloquear la entrada al dashboard. Si falla, se
        // reintenta en el próximo login (el historial es aditivo).
        fetch(`${GATEWAY}/music/interactions/sync`, {
          method: "POST",
          headers: { Authorization: `Bearer ${data.access_token}` },
        }).catch((e) => {
          console.warn("Sync de liked songs falló, se reintentará en el próximo login:", e);
        });

        navigate("/home");
      })
      .catch(() => {
        navigate("/?error=auth_failed");
      });
  }, [navigate]);

  return <p>Iniciando sesión...</p>;
}
