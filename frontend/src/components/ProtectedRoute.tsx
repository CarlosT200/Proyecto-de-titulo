import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/auth";
import type { Rol } from "../types";
import { Spinner } from "./ui";
import { CambioPasswordObligatorio } from "./CambioPasswordObligatorio";

export function ProtectedRoute({ roles, children }: { roles?: Rol[]; children: React.ReactNode }) {
  const { usuario, cargando } = useAuth();
  const { pathname, search } = useLocation();

  if (cargando) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner />
      </div>
    );
  }

  if (!usuario) {
    // Despues de iniciar sesion se vuelve a la seccion pedida (por ejemplo, desde una notificacion).
    return <Navigate to="/login" replace state={{ volverA: `${pathname}${search}` }} />;
  }

  // Contraseña temporal: hasta elegir una propia no se puede usar nada mas.
  if (usuario.debeCambiarPassword) {
    return <CambioPasswordObligatorio />;
  }

  if (roles && !roles.includes(usuario.rol)) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}
