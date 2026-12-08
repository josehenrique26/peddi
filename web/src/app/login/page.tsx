"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AuthShell } from "@/components/AuthShell";
import { Icon } from "@/components/Icon";
import { useToast } from "@/components/ToastProvider";
import {
  CONTAS_DEMO,
  destinoSeguro,
  HOME_DO_PERFIL,
  normalizarPerfil,
  perfilDaRota,
  SENHA_DEMO,
} from "@/lib/auth";
import { loginSchema } from "@/lib/schemas";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

type LoginFormData = z.infer<typeof loginSchema>;

const FORNO_VILA_ID = "11111111-1111-4111-8111-111111111101";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get("redirectTo");
  const { avisar } = useToast();

  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [mostrarSenha, setMostrarSenha] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    setFocus,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  });

  function preencherLoginDemo(email: string) {
    setErro("");
    setValue("email", email, { shouldValidate: true });
    setValue("password", SENHA_DEMO, { shouldValidate: true });
    window.setTimeout(() => setFocus("password"), 10);
  }

  async function onSubmit(data: LoginFormData) {
    try {
      setCarregando(true);
      setErro("");

      const emailNorm = data.email.trim().toLowerCase();
      const contaDemo = CONTAS_DEMO.find((c) => c.email === emailNorm);

      // Modo offline / sem variáveis do Supabase configuradas
      if (!isSupabaseConfigured && contaDemo && data.password === SENHA_DEMO) {
        const primeiroNome = contaDemo.nome.split(" ")[0];
        avisar(`Olá, ${primeiroNome}!`);
        const proximo = destinoSeguro(redirectTo);
        const donoProximo = proximo ? perfilDaRota(proximo) : null;
        const destino =
          proximo && (!donoProximo || donoProximo === contaDemo.role)
            ? proximo
            : HOME_DO_PERFIL[contaDemo.role];
        router.push(destino);
        return;
      }

      let { data: authData, error } = await supabase.auth.signInWithPassword({
        email: emailNorm,
        password: data.password,
      });

      // Auto-provisionamento das 3 contas de demonstração (senha peddi123):
      // Se ainda não existirem no Supabase Auth, cria na hora e vincula o Estabelecimento ao Forno da Vila (seed.sql)
      if (error && contaDemo && data.password === SENHA_DEMO) {
        const { data: signUpData, error: signUpError } =
          await supabase.auth.signUp({
            email: contaDemo.email,
            password: data.password,
            options: {
              data: {
                nome: contaDemo.nome,
                telefone: contaDemo.telefone,
                role: contaDemo.role,
                nome_empresa: contaDemo.nomeEmpresa,
              },
            },
          });

        if (!signUpError && signUpData.user) {
          if (signUpData.session) {
            authData = {
              user: signUpData.user,
              session: signUpData.session,
            };
            error = null;
          } else {
            const retry = await supabase.auth.signInWithPassword({
              email: emailNorm,
              password: data.password,
            });
            authData = retry.data;
            error = retry.error;
          }
        }
      }

      if (error) throw error;

      // Garante que a conta demo de empresa (forno@peddi.app) aponte para o Forno da Vila já populado com dados mocados
      if (authData?.user && emailNorm === "forno@peddi.app") {
        await supabase
          .from("establishments")
          .update({ owner_id: authData.user.id })
          .eq("id", FORNO_VILA_ID);

        await supabase
          .from("profiles")
          .update({ role: "empresa", establishment_id: FORNO_VILA_ID })
          .eq("id", authData.user.id);
      }

      let role = normalizarPerfil(
        contaDemo?.role ?? authData?.user?.user_metadata?.role
      );
      let nomeUsuario =
        contaDemo?.nome ||
        authData?.user?.user_metadata?.nome ||
        emailNorm.split("@")[0];

      if (authData?.user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("nome, role")
          .eq("id", authData.user.id)
          .maybeSingle();

        if (profile?.role) role = normalizarPerfil(profile.role);
        if (profile?.nome) nomeUsuario = profile.nome;
      }

      const primeiroNome = String(nomeUsuario).trim().split(" ")[0] || "você";
      avisar(`Olá, ${primeiroNome}!`);

      const proximo = destinoSeguro(redirectTo);
      const donoProximo = proximo
        ? perfilDaRota(proximo) ||
          (proximo.startsWith("/carrinho") ? "cliente" : null)
        : null;
      const destinoFinal =
        proximo && (!donoProximo || donoProximo === role)
          ? proximo
          : HOME_DO_PERFIL[role];

      router.push(destinoFinal);
      router.refresh();
    } catch (err: any) {
      const msgBruta = String(err?.message || "");
      if (msgBruta.toLowerCase().includes("email not confirmed")) {
        setErro(
          "Confirme seu e-mail no Supabase ou desative 'Confirm email' em Authentication -> Providers -> Email."
        );
      } else {
        setErro(
          "E-mail ou senha incorretos. Confira os dados e tente de novo."
        );
      }
    } finally {
      setCarregando(false);
    }
  }

  const cadastroHref = redirectTo
    ? `/cadastro?redirectTo=${encodeURIComponent(redirectTo)}`
    : "/cadastro";

  return (
    <AuthShell
      tipo="login"
      titulo="Bem-vindo de volta. Seu pedido está te esperando."
      rodape={
        <p className="small" style={{ marginTop: 20 }}>
          Ainda não tem conta? <Link href={cadastroHref}>Criar conta</Link>
        </p>
      }
    >
      <h1>Entrar</h1>
      <p className="muted" style={{ margin: "0 0 20px" }}>
        Use o e-mail e a senha da sua conta.
      </p>

      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="field">
          <label htmlFor="f-email">
            E-mail<span className="req" aria-hidden="true"> *</span>
          </label>
          <input
            id="f-email"
            type="email"
            placeholder="voce@email.com"
            autoComplete="username"
            aria-required="true"
            aria-invalid={Boolean(errors.email)}
            aria-describedby="e-email"
            {...register("email")}
          />
          <p className="err" id="e-email" role="alert">
            {errors.email?.message || ""}
          </p>
        </div>

        <div className="field">
          <label htmlFor="f-password">
            Senha<span className="req" aria-hidden="true"> *</span>
          </label>
          <div style={{ position: "relative" }}>
            <input
              id="f-password"
              type={mostrarSenha ? "text" : "password"}
              autoComplete="current-password"
              aria-required="true"
              aria-invalid={Boolean(errors.password)}
              aria-describedby="e-password"
              style={{ paddingRight: 44 }}
              {...register("password")}
            />
            <button
              type="button"
              onClick={() => setMostrarSenha((prev) => !prev)}
              aria-label={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
              title={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
              style={{
                position: "absolute",
                right: 10,
                top: "50%",
                transform: "translateY(-50%)",
                background: "transparent",
                border: 0,
                padding: 4,
                display: "grid",
                placeItems: "center",
                color: "var(--muted)",
                cursor: "pointer",
              }}
            >
              <Icon name={mostrarSenha ? "eyeOff" : "eye"} size={18} />
            </button>
          </div>
          <p className="err" id="e-password" role="alert">
            {errors.password?.message || ""}
          </p>
        </div>

        {erro ? (
          <p className="err" id="e-form" role="alert" style={{ marginBottom: 12 }}>
            {erro}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={carregando}
          className="btn btn-primary btn-lg btn-block"
        >
          {carregando ? "Entrando..." : "Entrar"}
        </button>
      </form>

      <div className="demo-acc">
        <div className="small muted">
          Contas de demonstração · senha {SENHA_DEMO}
        </div>
        <div className="row">
          {CONTAS_DEMO.map((conta) => (
            <button
              key={conta.email}
              type="button"
              className="chip"
              onClick={() => preencherLoginDemo(conta.email)}
            >
              {conta.rotulo}
            </button>
          ))}
        </div>
      </div>
    </AuthShell>
  );
}

// Rota: /login — Autenticação com Supabase Auth fiel ao protótipo v2
export default function LoginPage() {
  return (
    <Suspense fallback={<div className="container gate">Carregando...</div>}>
      <LoginForm />
    </Suspense>
  );
}
