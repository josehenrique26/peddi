"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AuthShell } from "@/components/AuthShell";
import { Icon } from "@/components/Icon";
import { useToast } from "@/components/ToastProvider";
import {
  destinoSeguro,
  HOME_DO_PERFIL,
  normalizarPerfil,
  perfilDaRota,
  type Perfil,
} from "@/lib/auth";
import { formatarTelefone } from "@/lib/format";
import { cadastroSchema } from "@/lib/schemas";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

type CadastroFormData = z.infer<typeof cadastroSchema>;

const OPCOES_PERFIL: {
  role: Perfil;
  rotulo: string;
  icone: string;
  descricao: string;
}[] = [
  {
    role: "cliente",
    rotulo: "Cliente",
    icone: "user",
    descricao: "Peço e acompanho",
  },
  {
    role: "empresa",
    rotulo: "Loja",
    icone: "store",
    descricao: "Vendo e entrego",
  },
  {
    role: "entregador",
    rotulo: "Entregador",
    icone: "bike",
    descricao: "Faço entregas",
  },
];

const TIPOS_NEGOCIO = [
  "Pizzaria",
  "Hamburgueria",
  "Marmitaria",
  "Lanchonete",
  "Doceria",
  "Restaurante",
] as const;

function CadastroForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const roleUrl = searchParams.get("role");
  const redirectTo = searchParams.get("redirectTo");
  const { avisar } = useToast();

  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [mostrarSenha, setMostrarSenha] = useState(false);

  const roleInicial: Perfil =
    roleUrl === "admin" ? "empresa" : normalizarPerfil(roleUrl);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    formState: { errors },
  } = useForm<CadastroFormData>({
    resolver: zodResolver(cadastroSchema),
    defaultValues: {
      role: roleInicial,
      nome: "",
      email: "",
      telefone: "",
      nomeEmpresa: "",
      tipoNegocio: "Pizzaria",
      enderecoEmpresa: "",
      password: "",
      confirm: "",
    },
  });

  useEffect(() => {
    if (roleUrl) {
      setValue(
        "role",
        roleUrl === "admin" ? "empresa" : normalizarPerfil(roleUrl)
      );
    }
  }, [roleUrl, setValue]);

  const roleAtual = watch("role");

  async function onSubmit(data: CadastroFormData) {
    try {
      setCarregando(true);
      setErro("");

      const emailNorm = data.email.trim().toLowerCase();
      const codigoEmpresaNorm = (data.codigoEmpresa || "").trim().toUpperCase();
      let establishmentIdEntregador: string | undefined;

      if (data.role === "entregador" && isSupabaseConfigured) {
        const { data: loja, error: errLoja } = await supabase
          .from("establishments")
          .select("id")
          .ilike("codigo_conexao", codigoEmpresaNorm)
          .maybeSingle();

        if (errLoja) throw errLoja;
        if (!loja) {
          setError("codigoEmpresa", {
            message: "Código da empresa não encontrado. Confira com o estabelecimento.",
          });
          return;
        }
        establishmentIdEntregador = loja.id;
      }

      const { data: authData, error } = await supabase.auth.signUp({
        email: emailNorm,
        password: data.password,
        options: {
          data: {
            nome: data.nome.trim(),
            telefone: formatarTelefone(data.telefone),
            role: data.role,
            nome_empresa:
              data.role === "empresa"
                ? (data.nomeEmpresa || data.nome).trim()
                : undefined,
            tipo_negocio:
              data.role === "empresa" ? data.tipoNegocio : undefined,
            endereco_empresa:
              data.role === "empresa"
                ? (data.enderecoEmpresa || "").trim()
                : undefined,
            codigo_empresa:
              data.role === "entregador" ? codigoEmpresaNorm : undefined,
            establishment_id:
              data.role === "entregador" ? establishmentIdEntregador : undefined,
          },
        },
      });

      if (error) {
        if (
          error.message.toLowerCase().includes("already registered") ||
          error.message.toLowerCase().includes("user already")
        ) {
          setError("email", {
            message: "Já existe uma conta com este e-mail. Tente entrar.",
          });
          return;
        }
        throw error;
      }

      avisar("Conta criada. Bem-vindo ao Peddi!");

      if (authData.session) {
        const proximo = destinoSeguro(redirectTo);
        const donoProximo = proximo ? perfilDaRota(proximo) : null;
        const destino =
          proximo && (!donoProximo || donoProximo === data.role)
            ? proximo
            : HOME_DO_PERFIL[data.role];
        router.push(destino);
        router.refresh();
        return;
      }

      const loginHref = redirectTo
        ? `/login?redirectTo=${encodeURIComponent(redirectTo)}`
        : "/login";
      router.push(loginHref);
    } catch (err: any) {
      setErro(err?.message || "Não foi possível concluir o cadastro.");
    } finally {
      setCarregando(false);
    }
  }

  const loginHref = redirectTo
    ? `/login?redirectTo=${encodeURIComponent(redirectTo)}`
    : "/login";

  return (
    <AuthShell
      tipo={roleAtual}
      titulo="Uma comanda para cada papel. Escolha o seu."
      rodape={
        <p className="small" style={{ marginTop: 20 }}>
          Já tem conta? <Link href={loginHref}>Entrar</Link>
        </p>
      }
    >
      <h1>Criar conta</h1>

      <div className="roles" role="radiogroup" aria-label="Tipo de conta">
        {OPCOES_PERFIL.map((opcao) => {
          const selecionado = roleAtual === opcao.role;
          return (
            <button
              key={opcao.role}
              type="button"
              className="rolecard"
              role="radio"
              aria-checked={selecionado}
              onClick={() =>
                setValue("role", opcao.role, { shouldValidate: false })
              }
            >
              <Icon name={opcao.icone} size={22} />
              <strong>{opcao.rotulo}</strong>
              <span className="small muted">{opcao.descricao}</span>
            </button>
          );
        })}
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="field">
          <label htmlFor="f-name">
            Nome completo<span className="req" aria-hidden="true"> *</span>
          </label>
          <input
            id="f-name"
            type="text"
            aria-required="true"
            aria-invalid={Boolean(errors.nome)}
            aria-describedby="e-name"
            {...register("nome")}
          />
          <p className="err" id="e-name" role="alert">
            {errors.nome?.message || ""}
          </p>
        </div>

        <div className="field">
          <label htmlFor="f-email">
            E-mail<span className="req" aria-hidden="true"> *</span>
          </label>
          <input
            id="f-email"
            type="email"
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
          <label htmlFor="f-phone">
            Telefone com DDD<span className="req" aria-hidden="true"> *</span>
          </label>
          <input
            id="f-phone"
            type="tel"
            inputMode="tel"
            placeholder="(83) 90000-0000"
            aria-required="true"
            aria-invalid={Boolean(errors.telefone)}
            aria-describedby="e-phone"
            {...register("telefone", {
              onChange: (e) => {
                setValue("telefone", formatarTelefone(e.target.value), {
                  shouldValidate: false,
                });
              },
            })}
          />
          <p className="err" id="e-phone" role="alert">
            {errors.telefone?.message || ""}
          </p>
        </div>

        {roleAtual === "empresa" ? (
          <>
            <div className="field">
              <label htmlFor="f-business">
                Nome do estabelecimento
                <span className="req" aria-hidden="true"> *</span>
              </label>
              <input
                id="f-business"
                type="text"
                aria-required="true"
                aria-invalid={Boolean(errors.nomeEmpresa)}
                aria-describedby="e-business"
                {...register("nomeEmpresa")}
              />
              <p className="err" id="e-business" role="alert">
                {errors.nomeEmpresa?.message || ""}
              </p>
            </div>

            <div className="field">
              <label htmlFor="f-category">Tipo de negócio</label>
              <select id="f-category" {...register("tipoNegocio")}>
                {TIPOS_NEGOCIO.map((tipo) => (
                  <option key={tipo} value={tipo}>
                    {tipo}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="f-address">
                Endereço do estabelecimento
                <span className="req" aria-hidden="true"> *</span>
              </label>
              <input
                id="f-address"
                type="text"
                aria-required="true"
                aria-invalid={Boolean(errors.enderecoEmpresa)}
                aria-describedby="e-address"
                {...register("enderecoEmpresa")}
              />
              <p className="err" id="e-address" role="alert">
                {errors.enderecoEmpresa?.message || ""}
              </p>
            </div>
          </>
        ) : roleAtual === "entregador" ? (
          <div className="field">
            <label htmlFor="f-codigo-empresa">
              Código da empresa
              <span className="req" aria-hidden="true"> *</span>
            </label>
            <input
              id="f-codigo-empresa"
              type="text"
              placeholder="Ex.: VILA482"
              autoCapitalize="characters"
              style={{ textTransform: "uppercase" }}
              aria-required="true"
              aria-invalid={Boolean(errors.codigoEmpresa)}
              aria-describedby="e-codigo-empresa h-codigo-empresa"
              {...register("codigoEmpresa")}
            />
            <p className="hint" id="h-codigo-empresa">
              Solicite o código de conexão ao estabelecimento onde você vai trabalhar.
            </p>
            <p className="err" id="e-codigo-empresa" role="alert">
              {errors.codigoEmpresa?.message || ""}
            </p>
          </div>
        ) : null}

        <div className="field">
          <label htmlFor="f-password">
            Senha<span className="req" aria-hidden="true"> *</span>
          </label>
          <input
            id="f-password"
            type={mostrarSenha ? "text" : "password"}
            autoComplete="new-password"
            aria-required="true"
            aria-invalid={Boolean(errors.password)}
            aria-describedby="e-password h-password"
            {...register("password")}
          />
          <p className="hint" id="h-password">
            Mínimo de 6 caracteres.
          </p>
          <p className="err" id="e-password" role="alert">
            {errors.password?.message || ""}
          </p>
        </div>

        <div className="field">
          <label htmlFor="f-confirm">
            Confirmar senha<span className="req" aria-hidden="true"> *</span>
          </label>
          <input
            id="f-confirm"
            type={mostrarSenha ? "text" : "password"}
            autoComplete="new-password"
            aria-required="true"
            aria-invalid={Boolean(errors.confirm)}
            aria-describedby="e-confirm"
            {...register("confirm")}
          />
          <p className="err" id="e-confirm" role="alert">
            {errors.confirm?.message || ""}
          </p>
        </div>

        <label className="chk">
          <input
            type="checkbox"
            checked={mostrarSenha}
            onChange={(e) => setMostrarSenha(e.target.checked)}
          />{" "}
          Mostrar senha
        </label>

        {erro ? (
          <p className="err" role="alert" style={{ marginBottom: 12 }}>
            {erro}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={carregando}
          className="btn btn-primary btn-lg btn-block"
        >
          {carregando ? "Cadastrando..." : "Criar conta"}
        </button>
      </form>
    </AuthShell>
  );
}

// Rota: /cadastro — Registro de conta por perfil fiel ao protótipo v2
export default function CadastroPage() {
  return (
    <Suspense fallback={<div className="container gate">Carregando...</div>}>
      <CadastroForm />
    </Suspense>
  );
}
