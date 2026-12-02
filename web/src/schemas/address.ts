import { z } from "zod";

// Expressões regulares (RegExp) explícitas para validação de formatos brasileiros no Checkout
export const REGEX_CEP = /^\d{5}-\d{3}$/;
export const REGEX_TELEFONE = /^\(\d{2}\)\s9?\d{4}-\d{4}$/;

export const OPCOES_PAGAMENTO = [
  {
    valor: "pix" as const,
    rotulo: "PIX (simulado)",
    detalhe: "Pagamento rápido na confirmação ou na entrega",
  },
  {
    valor: "cartao" as const,
    rotulo: "Cartão na entrega",
    detalhe: "Crédito ou débito na maquininha do entregador",
  },
  {
    valor: "dinheiro" as const,
    rotulo: "Dinheiro na entrega",
    detalhe: "Pagamento em espécie diretamente ao entregador",
  },
];

export const checkoutSchema = z.object({
  nome: z
    .string()
    .trim()
    .min(3, "Informe seu nome completo (mínimo de 3 caracteres)."),
  telefone: z
    .string()
    .trim()
    .regex(
      REGEX_TELEFONE,
      "Informe um telefone válido com DDD. Ex.: (83) 99999-9999.",
    ),
  cep: z
    .string()
    .trim()
    .regex(REGEX_CEP, "Informe o CEP no formato 99999-999."),
  logradouro: z
    .string()
    .trim()
    .min(3, "Informe a rua ou avenida para entrega."),
  numero: z
    .string()
    .trim()
    .min(1, "Informe o número do imóvel (ou S/N)."),
  bairro: z
    .string()
    .trim()
    .min(2, "Informe o bairro."),
  cidade: z
    .string()
    .trim()
    .min(2, "Informe a cidade."),
  complemento: z
    .string()
    .trim()
    .max(80, "O complemento deve ter no máximo 80 caracteres.")
    .optional()
    .or(z.literal("")),
  formaPagamento: z.enum(["pix", "cartao", "dinheiro"], {
    errorMap: () => ({ message: "Selecione uma forma de pagamento." }),
  }),
});

export type CheckoutFormData = z.infer<typeof checkoutSchema>;
