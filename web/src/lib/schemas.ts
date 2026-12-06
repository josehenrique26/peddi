import { z } from "zod";
import { apenasDigitos, lerPreco, normalizarCodigo, normalizarSlug } from "./format";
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
        (v) => v.replace(/\D/g, "").length >= 10,
        "Informe um telefone com DDD."
      ),
    role: z.enum(["cliente", "empresa", "entregador"], {
      errorMap: () => ({ message: "Selecione um perfil de acesso." }),
    }),
    nomeEmpresa: z.string().optional().default(""),
    tipoNegocio: z.string().optional().default("Pizzaria"),
    enderecoEmpresa: z.string().optional().default(""),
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
  });

// 3. Validação do Checkout (definida em @/schemas/address e reexportada acima)

// 4. Validação de Produto (CRUD da empresa)
export const produtoSchema = z.object({
  nome: z.string().min(2, "Nome do produto é obrigatório"),
  descricao: z.string().optional(),
  preco: z.coerce.number().positive("O preço deve ser maior que zero"),
  categoryId: z.string().min(1, "Selecione uma categoria"),
  disponivel: z.boolean().default(true),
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
  codigo_conexao: z
    .string()
    .transform((v) => normalizarCodigo(v))
    .refine(
      (v) => /^[A-Z0-9]{4,10}$/.test(v),
      "Use de 4 a 10 letras ou números, sem espaços."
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
