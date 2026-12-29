"use server";

import { redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";
import { erroresPorCampo, esquemaLogin, type EstadoFormulario } from "@/lib/validacion/acceso";

export async function iniciarSesion(
  _previo: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  const entrada = esquemaLogin.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!entrada.success) {
    return {
      campos: erroresPorCampo(entrada.error),
      valores: { email: String(formData.get("email") ?? "") },
    };
  }

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.auth.signInWithPassword(entrada.data);

  if (error || !data.user) {
    const credenciales = error?.code === "invalid_credentials";
    return {
      // Mensaje genérico a propósito: no revela si el correo existe.
      error: credenciales
        ? "Correo o contraseña incorrectos."
        : "No se pudo iniciar sesión. Intenta de nuevo en unos minutos.",
      valores: { email: entrada.data.email },
    };
  }

  // Un usuario desactivado tiene credenciales válidas pero no debe entrar.
  const { data: perfil } = await supabase
    .from("perfiles")
    .select("activo")
    .eq("id", data.user.id)
    .maybeSingle();

  if (!perfil || !perfil.activo) {
    await supabase.auth.signOut();
    return {
      error: "Tu cuenta está desactivada o no tiene perfil. Habla con el administrador.",
      valores: { email: entrada.data.email },
    };
  }

  redirect("/");
}

export async function cerrarSesion() {
  const supabase = await crearClienteServidor();
  await supabase.auth.signOut();
  redirect("/login");
}
