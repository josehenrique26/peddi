import { z } from "zod";
import { apenasDigitos, lerPreco, normalizarSlug } from "./format";
export {
  checkoutSchema,
  type CheckoutFormData,
  OPCOES_PAGAMENTO,
  REGEX_CEP,
  REGEX_TELEFONE,
} from "@/schemas/address";

// 1. Validação de Login (mensagens idênticas ao protótipo)
export const loginSchema = z.object({
  email: z.string().trim().email("Informe um e-mail válido."),
  password: z.string().min(1, "Informe a senha."),
});

// 2. Validação de Cadastro (mensagens e campos condicionais idênticos ao viewRegister do protótipo)
export const cadastroSchema = z
  .object({
    nome: z.string().trim().min(3, "Informe seu nome completo."),
    email: z.string().trim().email("Informe um e-mail válido."),
    telefone: z
      .string()
      .refine(
        (v) => /^\d{2}9?\d{8}$/.test(v.replace(/\D/g, "")),
        "Informe um telefone válido com DDD."
      ),
    role: z.enum(["cliente", "empresa", "entregador"], {
      errorMap: () => ({ message: "Selecione um perfil de acesso." }),
    }),
    nomeEmpresa: z.string().optional().default(""),
    tipoNegocio: z.string().optional().default("Pizzaria"),
    enderecoEmpresa: z.string().optional().default(""),
    codigoEmpresa: z.string().optional().default(""),
    password: z.string().min(6, "Use ao menos 6 caracteres."),
    confirm: z.string().min(1, "Confirme a senha."),
  })
  .superRefine((dados, ctx) => {
    if (dados.confirm !== dados.password) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["confirm"],
        message: "As senhas não conferem.",
      });
    }
    if (dados.role === "empresa") {
      if ((dados.nomeEmpresa || "").trim().length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["nomeEmpresa"],
          message: "Informe o nome do estabelecimento.",
        });
      }
      if ((dados.enderecoEmpresa || "").trim().length < 5) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["enderecoEmpresa"],
          message: "Informe o endereço.",
        });
      }
    }
    if (dados.role === "entregador") {
      if ((dados.codigoEmpresa || "").trim().length < 4) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["codigoEmpresa"],
          message: "Informe o código de conexão da empresa.",
        });
      }
    }
  });

// 3. Validação do Checkout (definida em @/schemas/address e reexportada acima)

// 4. Validação de Produto (CRUD da empresa). O formulário recebe reais e transforma em centavos.
function converterPrecoCentavos(valor: string): number {
  const [reais, fracao = ""] = valor.replace(",", ".").split(".");
  return Number(reais) * 100 + Number(fracao.padEnd(2, "0"));
}

const precoProdutoReaisSchema = z
  .string()
  .trim()
  .regex(/^\d+(?:[,.]\d{1,2})?$/, "Informe um preço válido, como 45,90.")
  .refine(
    (valor) => {
      const centavos = converterPrecoCentavos(valor);
      return Number.isSafeInteger(centavos) && centavos > 0;
    },
    "O preço deve ser maior que zero e ter no máximo duas casas decimais.",
  );

export const produtoFormSchema = z.object({
  nome: z.string().trim().min(2, "Informe o nome do produto.").max(100),
  descricao: z.string().trim().max(500, "A descrição deve ter até 500 caracteres."),
  preco: precoProdutoReaisSchema,
  categoryId: z.string().uuid("Selecione uma categoria válida."),
  disponivel: z.boolean(),
});

export const produtoSchema = produtoFormSchema.transform((dados) => ({
  ...dados,
  preco: converterPrecoCentavos(dados.preco),
}));

export const produtoPayloadSchema = z.object({
  nome: z.string().trim().min(2).max(100),
  descricao: z.string().trim().max(500).default(""),
  preco: z.number().int().positive(),
  categoryId: z.string().uuid(),
  disponivel: z.boolean(),
  imagem_url: z.string().url().nullable().optional(),
  icone_emoji: z.string().max(16).default("🍕"),
});

export const categoriaSchema = z.object({
  nome: z.string().trim().min(2, "Informe o nome da categoria.").max(60),
});

// 5. Validação do Código de Entrega (4 dígitos)
export const codigoEntregaSchema = z.object({
  codigo: z.string().regex(/^\d{4}$/, "O código deve conter exatamente 4 dígitos"),
});

// 6. Validação das Configurações da Empresa (espelha vanilla/src/utils/validate.js)
export const configEmpresaSchema = z.object({
  nome: z
    .string()
    .trim()
    .min(2, "Informe o nome do estabelecimento."),
  tipo_negocio: z.string().min(1, "Selecione a categoria do negócio."),
  endereco: z
    .string()
    .trim()
    .min(5, "Informe o endereço."),
  descricao: z
    .string()
    .max(160, "A descrição deve ter no máximo 160 caracteres.")
    .optional()
    .default(""),
  slug: z
    .string()
    .transform((v) => normalizarSlug(v))
    .refine(
      (v) => v.length >= 3 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(v),
      "Use ao menos 3 caracteres: letras minúsculas, números e hífen."
    ),
  taxa_campo: z
    .string()
    .refine(
      (v) => !Number.isNaN(lerPreco(v)) && lerPreco(v) >= 0,
      "Informe um valor válido, como 6,00 (use 0 para entrega grátis)."
    ),
  ativo: z.boolean().default(true),
  cor_marca: z.string().default("#FF6A1A"),
  icone_marca: z.string().default("🍕"),
});

// 7. Validação de Entregadores (RF-EMP-10)
export const entregadorSchema = z.object({
  nome: z
    .string()
    .trim()
    .min(2, "Informe o nome do entregador.")
    .max(100, "O nome deve ter até 100 caracteres."),
  telefone: z
    .string()
    .transform((v) => apenasDigitos(v))
    .refine(
      (v) => /^\d{2}9?\d{8}$/.test(v),
      "Informe um telefone com DDD. Ex.: (83) 90000-0000.",
    ),
});

export type EntregadorFormData = z.infer<typeof entregadorSchema>;
