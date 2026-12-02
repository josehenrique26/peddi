"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { cadastroSchema } from "@/lib/schemas";
import { formatarTelefone } from "@/lib/format";
import { z } from "zod";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/Icon";

type CadastroFormData = z.infer<typeof cadastroSchema>;

// Rota: /cadastro — Registro de novo usuário com perfil (cliente, empresa ou entregador)
export default function CadastroPage() {
  const router = useRouter();
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");
  const [carregando, setCarregando] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CadastroFormData>({
    resolver: zodResolver(cadastroSchema),
    defaultValues: {
      role: "cliente",
      nomeEmpresa: "",
    },
  });

  const roleSelecionada = watch("role");

  async function onSubmit(data: CadastroFormData) {
    try {
      setCarregando(true);
      setErro("");
      setSucesso("");

      const { data: authData, error } = await supabase.auth.signUp({
        email: data.email,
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
          },
        },
      });

      if (error) throw error;

      // Caso o Supabase já inicie a sessão automaticamente (Confirm email desativado)
      if (authData.session) {
        const destino =
          data.role === "empresa"
            ? "/admin/dashboard"
            : data.role === "entregador"
            ? "/entregador/disponiveis"
            : "/cardapio";
        router.push(destino);
        router.refresh();
        return;
      }

      setSucesso("Conta criada com sucesso! Redirecionando para o login...");
      setTimeout(() => {
        router.push("/login");
      }, 1200);
    } catch (err: any) {
      setErro(err?.message || "Erro ao criar conta.");
    } finally {
      setCarregando(false);
    }
  }

  return (
    <div className="container py-8" style={{ maxWidth: 520 }}>
      <section className="panel stack" style={{ padding: "28px 24px" }}>
        <div className="stack" style={{ gap: 6 }}>
          <span className="badge b-orange" style={{ alignSelf: "flex-start" }}>
            <Icon name="user" size={14} /> Novo cadastro
          </span>
          <h1 style={{ fontSize: "1.9rem" }}>Criar conta no Peddi</h1>
          <p className="muted small">
            Escolha seu perfil e preencha seus dados para acessar o sistema.
          </p>
        </div>

        {erro ? (
          <div className="banner bn-err" role="alert">
            <Icon name="alert" size={18} />
            <div>{erro}</div>
          </div>
        ) : null}

        {sucesso ? (
          <div className="banner bn-ok" role="status">
            <Icon name="check" size={18} />
            <div>{sucesso}</div>
          </div>
        ) : null}

        <form onSubmit={handleSubmit(onSubmit)} className="stack" noValidate>
          <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="lbl" style={{ marginBottom: 6 }}>
              Perfil de acesso<span className="req" aria-hidden="true"> *</span>
            </legend>
            <div className="radio-cards">
              <label className="rc">
                <input type="radio" value="cliente" {...register("role")} />
                <div>
                  <strong>Cliente</strong>
                  <div className="muted small">Ver cardápio, montar carrinho e acompanhar pedidos</div>
                </div>
              </label>
              <label className="rc">
                <input type="radio" value="empresa" {...register("role")} />
                <div>
                  <strong>Estabelecimento (Empresa)</strong>
                  <div className="muted small">Configurar loja, gerenciar cardápio, Kanban e Dashboard</div>
                </div>
              </label>
              <label className="rc">
                <input type="radio" value="entregador" {...register("role")} />
                <div>
                  <strong>Entregador</strong>
                  <div className="muted small">Reservar até 3 pedidos prontos e confirmar entregas por código</div>
                </div>
              </label>
            </div>
          </fieldset>

          <div className="field">
            <label htmlFor="cad-nome">
              Seu nome completo<span className="req" aria-hidden="true"> *</span>
            </label>
            <input
              id="cad-nome"
              type="text"
              placeholder="Ex.: Ana Beatriz Lima"
              aria-invalid={Boolean(errors.nome)}
              {...register("nome")}
            />
            {errors.nome ? (
              <p className="err" role="alert">
                {errors.nome.message}
              </p>
            ) : null}
          </div>

          {roleSelecionada === "empresa" ? (
            <div className="field">
              <label htmlFor="cad-empresa">Nome do estabelecimento</label>
              <input
                id="cad-empresa"
                type="text"
                placeholder="Ex.: Forno da Vila"
                {...register("nomeEmpresa")}
              />
              <p className="hint">
                Você poderá alterar categoria, endereço, taxa, cores e ícone em Configurações.
              </p>
            </div>
          ) : null}

          <div className="two">
            <div className="field">
              <label htmlFor="cad-telefone">
                Telefone / WhatsApp<span className="req" aria-hidden="true"> *</span>
              </label>
              <input
                id="cad-telefone"
                type="tel"
                placeholder="(83) 99999-9999"
                aria-invalid={Boolean(errors.telefone)}
                {...register("telefone", {
                  onChange: (e) => {
                    setValue("telefone", formatarTelefone(e.target.value), {
                      shouldValidate: false,
                    });
                  },
                })}
              />
              {errors.telefone ? (
                <p className="err" role="alert">
                  {errors.telefone.message}
                </p>
              ) : null}
            </div>

            <div className="field">
              <label htmlFor="cad-senha">
                Senha<span className="req" aria-hidden="true"> *</span>
              </label>
              <input
                id="cad-senha"
                type="password"
                placeholder="Mínimo 6 caracteres"
                aria-invalid={Boolean(errors.password)}
                {...register("password")}
              />
              {errors.password ? (
                <p className="err" role="alert">
                  {errors.password.message}
                </p>
              ) : null}
            </div>
          </div>

          <div className="field">
            <label htmlFor="cad-email">
              E-mail<span className="req" aria-hidden="true"> *</span>
            </label>
            <input
              id="cad-email"
              type="email"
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

          <button
            type="submit"
            disabled={carregando}
            className="btn btn-primary btn-lg btn-block"
          >
            {carregando ? "Cadastrando..." : "Concluir cadastro"}
          </button>
        </form>

        <p className="muted small" style={{ textAlign: "center" }}>
          Já possui uma conta?{" "}
          <Link href="/login" className="strong">
            Fazer login
          </Link>
        </p>
      </section>
    </div>
  );
}
