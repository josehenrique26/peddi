// RF-GEN-04 | Proteção de rotas e redirecionamento por perfil (Next.js Middleware + @supabase/ssr)
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // Se o ambiente local ainda não tiver as chaves configuradas, permite navegação para demonstração/testes
  if (!supabaseUrl || !supabaseAnonKey || supabaseUrl.includes("placeholder")) {
    return supabaseResponse;
  }

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options?: any }[]) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        supabaseResponse = NextResponse.next({
          request,
        });
        for (const { name, value, options } of cookiesToSet) {
          supabaseResponse.cookies.set(name, value, options);
        }
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  const isRotaAdmin = pathname.startsWith("/admin");
  const isRotaEntregador = pathname.startsWith("/entregador");
  const isRotaClienteProtegida = pathname.startsWith("/pedidos");
  const isRotaAuth = pathname.startsWith("/login") || pathname.startsWith("/cadastro");

  // 1) Redireciona para /login se tentar acessar rota restrita sem sessão ativa
  if (!user && (isRotaAdmin || isRotaEntregador || isRotaClienteProtegida)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("redirectTo", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // 2) Se autenticado, verifica o papel na tabela profiles (com fallback para user_metadata no 1º acesso)
  if (user && (isRotaAdmin || isRotaEntregador || isRotaAuth)) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    const role = (profile?.role || user.user_metadata?.role || "cliente") as
      | "cliente"
      | "empresa"
      | "entregador";

    const homeDoPerfil =
      role === "empresa"
        ? "/admin/dashboard"
        : role === "entregador"
        ? "/entregador/disponiveis"
        : "/cardapio";

    // Se já estiver logado e acessar /login ou /cadastro, vai direto para o painel do seu perfil
    if (isRotaAuth) {
      const destUrl = request.nextUrl.clone();
      destUrl.pathname = homeDoPerfil;
      destUrl.search = "";
      return NextResponse.redirect(destUrl);
    }

    // Isolamento de área administrativa (/admin/* apenas para perfil 'empresa')
    if (isRotaAdmin && role !== "empresa") {
      const destUrl = request.nextUrl.clone();
      destUrl.pathname = homeDoPerfil;
      return NextResponse.redirect(destUrl);
    }

    // Isolamento de área do entregador (/entregador/* apenas para perfil 'entregador')
    if (isRotaEntregador && role !== "entregador") {
      const destUrl = request.nextUrl.clone();
      destUrl.pathname = homeDoPerfil;
      return NextResponse.redirect(destUrl);
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/entregador/:path*",
    "/pedidos/:path*",
    "/login",
    "/cadastro",
  ],
};
