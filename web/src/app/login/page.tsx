"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema } from "@/lib/schemas";
import { z } from "zod";
import { supabase } from "@/lib/supabase";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/Icon";

type LoginFormData = z.infer<typeof loginSchema>;

type PerfilUsuario = "cliente" | "empresa" | "entregador";

function destinoPorPerfil(role: PerfilUsuario) {
  if (role === "empresa") return "/admin/dashboard";
  if (role === "entregador") return "/entregador/disponiveis";
  return "/cardapio";
}

function redirectPermitido(role: PerfilUsuario, redirectTo: string | null) {
  if (!redirectTo || !redirectTo.startsWith("/")) return null;

  const permitido =
    role === "empresa"
      ? redirectTo.startsWith("/admin")
      : role === "entregador"
      ? redirectTo.startsWith("/entregador")
      : redirectTo.startsWith("/cardapio") ||
        redirectTo.startsWith("/pedidos") ||
        redirectTo.startsWith("/carrinho");

  return permitido ? redirectTo : null;
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get("redirectTo");
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  });

  async function onSubmit(data: LoginFormData) {
    try {
      setCarregando(true);
      setErro("");

      const { data: authData, error } = await supabase.auth.signInWithPassword({
        email: data.email,
        password: data.password,
      });

      if (error) throw error;

      // Descobre o papel do usuário na tabela profiles para direcioná-lo ao painel correto
      let role = authData.user?.user_metadata?.role || "cliente";
      if (authData.user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", authData.user.id)
          .maybeSingle();
        if (profile?.role) role = profile.role;
      }

      const perfil = role as PerfilUsuario;
      const destino =
        redirectPermitido(perfil, redirectTo) || destinoPorPerfil(perfil);

      router.push(destino);
      router.refresh();
    } catch (err: any) {
      const msg =
        err?.message === "Invalid login credentials"
          ? "E-mail ou senha incorretos. Verifique suas credenciais."
          : err?.message || "Erro ao realizar login. Verifique suas credenciais.";
      setErro(msg);
    } finally {
      setCarregando(false);
    }
  }

  return (
    <div className="container py-10" style={{ maxWidth: 460 }}>
      <section className="panel stack" style={{ padding: "28px 24px" }}>
        <div className="stack" style={{ gap: 6 }}>
          <span className="badge b-orange" style={{ alignSelf: "flex-start" }}>
            <Icon name="key" size={14} /> Acesso ao sistema
          </span>
          <h1 style={{ fontSize: "1.9rem" }}>Entrar no Peddi</h1>
          <p className="muted small">
            Entre com sua conta de cliente, estabelecimento ou entregador.
          </p>
        </div>

        {erro ? (
          <div className="banner bn-err" role="alert">
            <Icon name="alert" size={18} />
            <div>{erro}</div>
          </div>
        ) : null}

        <form onSubmit={handleSubmit(onSubmit)} className="stack" noValidate>
          <div className="field">
            <label htmlFor="login-email">
              E-mail<span className="req" aria-hidden="true"> *</span>
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              placeholder="seu@email.com"
              aria-invalid={Boolean(errors.email)}
              {...register("email")}
            />
            {errors.email ? (
              <p className="err" role="alert">
                {errors.email.message}
              </p>
            ) : null}
          </div>

          <div className="field">
            <label htmlFor="login-password">
              Senha<span className="req" aria-hidden="true"> *</span>
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••"
              aria-invalid={Boolean(errors.password)}
              {...register("password")}
            />
            {errors.password ? (
              <p className="err" role="alert">
                {errors.password.message}
              </p>
            ) : null}
          </div>

          <button
            type="submit"
            disabled={carregando}
            className="btn btn-primary btn-lg btn-block"
          >
            {carregando ? "Entrando..." : "Acessar conta"}
          </button>
        </form>

        <p className="muted small" style={{ textAlign: "center" }}>
          Ainda não tem conta?{" "}
          <Link href="/cadastro" className="strong">
            Criar conta agora
          </Link>
        </p>
      </section>
    </div>
  );
}

// Rota: /login — Autenticação com Supabase Auth
export default function LoginPage() {
  return (
    <Suspense fallback={<div className="container py-10">Carregando...</div>}>
      <LoginForm />
    </Suspense>
  );
}
