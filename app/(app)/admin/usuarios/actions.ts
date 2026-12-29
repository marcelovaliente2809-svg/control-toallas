"use server";

import { revalidatePath } from "next/cache";
import { obtenerPerfil } from "@/lib/auth/sesion";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { crearClienteServidor } from "@/lib/supabase/server";
import {
  erroresPorCampo,
  esquemaActualizarUsuario,
  esquemaNuevoUsuario,
  type EstadoFormulario,
} from "@/lib/validacion/acceso";

/** Solo un admin activo (comprobado contra la base) puede administrar usuarios. */
async function esAdminActivo(): Promise<boolean> {
  const perfil = await obtenerPerfil();
  return Boolean(perfil && perfil.activo && perfil.rol === "admin");
}

export async function crearUsuario(
  _previo: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  if (!(await esAdminActivo())) return { error: "No tienes permiso para crear usuarios." };

  const crudo = {
    nombre: formData.get("nombre"),
    email: formData.get("email"),
    password: formData.get("password"),
    rol: formData.get("rol"),
  };
  const valores = {
    nombre: String(crudo.nombre ?? ""),
    email: String(crudo.email ?? ""),
    rol: String(crudo.rol ?? ""),
  };

  const entrada = esquemaNuevoUsuario.safeParse(crudo);
  if (!entrada.success) return { campos: erroresPorCampo(entrada.error), valores };

  // El rol viaja en app_metadata (solo escribible desde la API de admin); el trigger
  // crear_perfil_de_usuario() lo lee para crear el perfil.
  const { error } = await crearClienteAdmin().auth.admin.createUser({
    email: entrada.data.email,
    password: entrada.data.password,
    email_confirm: true,
    user_metadata: { nombre: entrada.data.nombre },
    app_metadata: { rol: entrada.data.rol },
  });

  if (error) {
    if (error.code === "email_exists" || error.code === "user_already_exists") {
      return { campos: { email: "Ya existe un usuario con ese correo." }, valores };
    }
    if (error.code === "weak_password") {
      return { campos: { password: "La contraseña es muy débil. Usa letras, números y símbolos." }, valores };
    }
    return { error: `No se pudo crear el usuario: ${error.message}`, valores };
  }

  revalidatePath("/admin/usuarios");
  return { exito: `Usuario ${entrada.data.email} creado. Entrégale la contraseña temporal en persona.` };
}

export async function actualizarUsuario(
  _previo: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  if (!(await esAdminActivo())) return { error: "No tienes permiso para modificar usuarios." };

  const entrada = esquemaActualizarUsuario.safeParse({
    id: formData.get("id"),
    nombre: formData.get("nombre"),
    rol: formData.get("rol"),
    activo: formData.get("activo"),
  });
  if (!entrada.success) return { error: Object.values(erroresPorCampo(entrada.error))[0] };

  // Va por la RPC (con la sesión del admin): la base vuelve a validar el rol y
  // evita que un admin se desactive o se quite el rol a sí mismo.
  const supabase = await crearClienteServidor();
  const { error } = await supabase.rpc("actualizar_perfil", {
    p_id: entrada.data.id,
    p_nombre: entrada.data.nombre,
    p_rol: entrada.data.rol,
    p_activo: entrada.data.activo,
  });
  if (error) return { error: error.message };

  revalidatePath("/admin/usuarios");
  return { exito: "Cambios guardados." };
}
