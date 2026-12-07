// RF-GEN-04 | Proteção de rotas e restrição de acesso por perfil (Next.js Middleware + @supabase/ssr)
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  destinoSeguro,
  HOME_DO_PERFIL,
  normalizarPerfil,
  perfilDaRota,
} from "@/lib/auth";

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // Se o ambiente local estiver rodando sem chaves do Supabase, permite navegação para demonstração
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

  // Propaga cookies renovados pelo @supabase/ssr para respostas de rewrite/redirect
  function comCookies(resposta: NextResponse): NextResponse {
    for (const cookie of supabaseResponse.cookies.getAll()) {
      resposta.cookies.set(cookie);
    }
    return resposta;
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname, search } = request.nextUrl;
  const caminhoCompleto = `${pathname}${search}`;
  const perfilExigido = perfilDaRota(pathname);
  const isRotaAuth =
    pathname.startsWith("/login") || pathname.startsWith("/cadastro");

  // 1) Visitante sem sessão tentando acessar área restrita:
  //    Exibe o aviso "Entre para continuar" do protótipo (mantendo a URL original via rewrite).
  if (!user && perfilExigido) {
    const gateUrl = request.nextUrl.clone();
    gateUrl.pathname = "/acesso";
    gateUrl.search = "";
    gateUrl.searchParams.set("perfil", perfilExigido);
    gateUrl.searchParams.set("next", caminhoCompleto);
    return comCookies(NextResponse.rewrite(gateUrl));
  }

  // 2) Usuário autenticado: valida papel na tabela profiles (com fallback para user_metadata no 1º acesso)
  if (user && (perfilExigido || isRotaAuth)) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("nome, role")
      .eq("id", user.id)
      .maybeSingle();

    const role = normalizarPerfil(profile?.role ?? user.user_metadata?.role);
    const nome =
      profile?.nome ||
      user.user_metadata?.nome ||
      user.email?.split("@")[0] ||
      "usuário";

    // Se já está autenticado e acessa /login ou /cadastro, envia para o destino compatível ou painel do perfil
    if (isRotaAuth) {
      const redirectTo = destinoSeguro(
        request.nextUrl.searchParams.get("redirectTo")
      );
      const donoDoDestino = redirectTo ? perfilDaRota(redirectTo) : null;
      const destinoPermitido =
        redirectTo && (!donoDoDestino || donoDoDestino === role)
          ? redirectTo
          : HOME_DO_PERFIL[role];

      return comCookies(
        NextResponse.redirect(new URL(destinoPermitido, request.url))
      );
    }

    // Se está autenticado em outro perfil (ex.: cliente tentando acessar /admin/*),
    // exibe o aviso "Esta área é para..." com opção "Trocar de conta" (igual à função gate() do protótipo).
    if (perfilExigido && role !== perfilExigido) {
      const gateUrl = request.nextUrl.clone();
      gateUrl.pathname = "/acesso";
      gateUrl.search = "";
      gateUrl.searchParams.set("perfil", perfilExigido);
      gateUrl.searchParams.set("next", caminhoCompleto);
      gateUrl.searchParams.set("atual", role);
      gateUrl.searchParams.set("nome", nome);
      return comCookies(NextResponse.rewrite(gateUrl));
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/area-cliente",
    "/cardapio/:path*",
    "/admin/:path*",
    "/entregador/:path*",
    "/pedidos/:path*",
    "/checkout",
    "/checkout/:path*",
    "/login",
    "/cadastro",
  ],
};
