import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { entornoPublico } from "@/lib/env";

const RUTAS_PUBLICAS = ["/login"];

/**
 * Refresca la sesión de Supabase en cada request y protege las rutas:
 * sin sesión solo se puede entrar a /login; con sesión, /login lleva al inicio.
 * Es solo la primera barrera: la autorización real está en la base (RLS + RPC)
 * y en requerirPerfil() de cada layout.
 */
export async function actualizarSesion(request: NextRequest) {
  let respuesta = NextResponse.next({ request });

  const supabase = createServerClient(
    entornoPublico.NEXT_PUBLIC_SUPABASE_URL,
    entornoPublico.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(lista) {
          lista.forEach(({ name, value }) => request.cookies.set(name, value));
          respuesta = NextResponse.next({ request });
          lista.forEach(({ name, value, options }) => respuesta.cookies.set(name, value, options));
        },
      },
    },
  );

  // No pongas código entre createServerClient y getClaims(): refresca el token si hace falta.
  const { data } = await supabase.auth.getClaims();
  const haySesion = Boolean(data?.claims);
  const ruta = request.nextUrl.pathname;
  const esPublica = RUTAS_PUBLICAS.includes(ruta);

  if (!haySesion && !esPublica) {
    return redirigir(request, "/login", respuesta);
  }
  if (haySesion && ruta === "/login") {
    return redirigir(request, "/", respuesta);
  }
  return respuesta;
}

function redirigir(request: NextRequest, destino: string, base: NextResponse) {
  const url = request.nextUrl.clone();
  url.pathname = destino;
  url.search = "";
  const redireccion = NextResponse.redirect(url);
  // Conserva las cookies de sesión que el cliente haya refrescado.
  base.cookies.getAll().forEach((c) => redireccion.cookies.set(c));
  return redireccion;
}
